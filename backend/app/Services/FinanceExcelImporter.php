<?php

namespace App\Services;

use App\Models\FinanceCategory;
use App\Models\FinanceTransaction;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Reader\Xlsx as XlsxReader;
use PhpOffice\PhpSpreadsheet\Shared\Date as ExcelDate;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx as XlsxWriter;

class FinanceExcelImporter
{
    private const MAX_DATA_ROWS = 1000;

    private const MAX_RESPONSE_ROWS = 200;

    private const CACHE_TTL_MINUTES = 30;

    private const HEADER_ALIASES = [
        'tanggal' => 'date',
        'tgl' => 'date',
        'date' => 'date',
        'keterangan' => 'description',
        'uraian' => 'description',
        'deskripsi' => 'description',
        'description' => 'description',
        'kategori' => 'category',
        'category' => 'category',
        'pemasukan' => 'income',
        'masuk' => 'income',
        'income' => 'income',
        'pengeluaran' => 'expense',
        'keluar' => 'expense',
        'expense' => 'expense',
    ];

    private const ID_MONTHS = [
        'januari' => 1, 'jan' => 1,
        'februari' => 2, 'feb' => 2,
        'maret' => 3, 'mar' => 3,
        'april' => 4, 'apr' => 4,
        'mei' => 5,
        'juni' => 6, 'jun' => 6,
        'juli' => 7, 'jul' => 7,
        'agustus' => 8, 'agu' => 8, 'agt' => 8,
        'september' => 9, 'sep' => 9, 'sept' => 9,
        'oktober' => 10, 'okt' => 10,
        'november' => 11, 'nov' => 11,
        'desember' => 12, 'des' => 12,
    ];

    public function generateTemplate(): string
    {
        $spreadsheet = new Spreadsheet();

        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Transaksi');

        $headers = ['Tanggal', 'Keterangan', 'Kategori', 'Pemasukan', 'Pengeluaran'];
        foreach ($headers as $idx => $label) {
            $col = chr(65 + $idx);
            $sheet->setCellValueExplicit("{$col}1", $label, DataType::TYPE_STRING);
        }
        $sheet->getStyle('A1:E1')->getFont()->setBold(true);

        $sampleIncomeCat = FinanceCategory::where('type', 'income')->value('name') ?? 'Iuran Warga';
        $sampleExpenseCat = FinanceCategory::where('type', 'expense')->value('name') ?? 'Operasional';

        $sheet->setCellValueExplicit('A2', '2026-01-05', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('B2', 'Iuran kas bulanan warga', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('C2', (string) $sampleIncomeCat, DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('D2', 150000, DataType::TYPE_NUMERIC);
        $sheet->setCellValueExplicit('E2', 0, DataType::TYPE_NUMERIC);

        $sheet->setCellValueExplicit('A3', '2026-01-10', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('B3', 'Pembelian perlengkapan rapat', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('C3', (string) $sampleExpenseCat, DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('D3', 0, DataType::TYPE_NUMERIC);
        $sheet->setCellValueExplicit('E3', 75000, DataType::TYPE_NUMERIC);

        foreach (range('A', 'E') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $guide = $spreadsheet->createSheet();
        $guide->setTitle('Petunjuk');
        $guideLines = [
            'Petunjuk Impor Transaksi Kas Karang Taruna',
            '1. Gunakan kolom Tanggal, Keterangan, Kategori, Pemasukan, Pengeluaran.',
            '2. Format tanggal yang didukung: YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, atau "5 Januari 2026".',
            '3. Isi nominal bilangan bulat Rupiah (> 0) di salah satu kolom Pemasukan atau Pengeluaran saja.',
            '4. Nama kategori harus sama persis dengan kategori yang sudah ada (tidak peka huruf besar/kecil).',
            '5. Jangan gunakan rumus Excel (=). Semua transaksi hasil impor disimpan sebagai draf.',
        ];
        foreach ($guideLines as $idx => $line) {
            $rowNum = $idx + 1;
            $guide->setCellValueExplicit("A{$rowNum}", $line, DataType::TYPE_STRING);
        }
        $guide->getStyle('A1')->getFont()->setBold(true);
        $guide->getColumnDimension('A')->setAutoSize(true);

        $spreadsheet->setActiveSheetIndex(0);

        $writer = new XlsxWriter($spreadsheet);
        ob_start();
        $writer->save('php://output');
        $binary = (string) ob_get_clean();
        $spreadsheet->disconnectWorksheets();

        return $binary;
    }

    /**
     * @return array{
     *     token:string,
     *     summary:array{total:int,valid:int,duplicate:int,error:int},
     *     rows:array<int, array<string, mixed>>
     * }
     */
    public function preview(UploadedFile $file, int $userId): array
    {
        $reader = new XlsxReader();
        $reader->setReadDataOnly(true);

        try {
            $spreadsheet = $reader->load($file->getRealPath());
        } catch (\Throwable) {
            throw ValidationException::withMessages([
                'file' => ['Berkas Excel tidak dapat dibaca atau rusak.'],
            ]);
        }

        $categories = FinanceCategory::query()->get(['id', 'name', 'type']);
        $categoryMap = [];
        foreach ($categories as $cat) {
            $key = $cat->type . '|' . mb_strtolower(trim((string) $cat->name));
            $categoryMap[$key] = $cat->id;
        }

        $rawEntries = [];
        $dataRowCount = 0;

        foreach ($spreadsheet->getWorksheetIterator() as $worksheet) {
            $sheetName = $worksheet->getTitle();
            $rows = $worksheet->toArray(null, false, false, false);
            $headerInfo = $this->detectHeaderRow($rows);
            if ($headerInfo === null) {
                continue;
            }

            $headerRowIdx = $headerInfo['row_index'];
            $colMap = $headerInfo['columns'];

            for ($i = $headerRowIdx + 1, $len = count($rows); $i < $len; $i++) {
                $row = $rows[$i];
                if ($this->isEmptyRow($row, $colMap) || $this->isSummaryRow($row, $colMap)) {
                    continue;
                }

                $dataRowCount++;
                if ($dataRowCount > self::MAX_DATA_ROWS) {
                    $spreadsheet->disconnectWorksheets();
                    throw ValidationException::withMessages([
                        'file' => ['Jumlah baris data melebihi batas maksimal 1000 baris.'],
                    ]);
                }

                $rawEntries[] = [
                    'sheet' => $sheetName,
                    'row_number' => $i + 1,
                    'row' => $row,
                    'columns' => $colMap,
                ];
            }
        }

        $spreadsheet->disconnectWorksheets();

        $parsedCandidates = [];
        $dates = [];

        foreach ($rawEntries as $entry) {
            $parsed = $this->parseAndValidateRow($entry['row'], $entry['columns'], $categoryMap);
            $parsedCandidates[] = [
                'sheet' => $entry['sheet'],
                'row_number' => $entry['row_number'],
                'result' => $parsed,
            ];
            if ($parsed['status'] === 'ok') {
                $dates[] = $parsed['parsed']['transaction_date'];
            }
        }

        $existingFingerprints = $this->loadExistingFingerprints($dates);
        $seenInFile = [];

        $okRows = [];
        $detailRows = [];
        $validCount = 0;
        $duplicateCount = 0;
        $errorCount = 0;

        foreach ($parsedCandidates as $candidate) {
            $res = $candidate['result'];
            $status = $res['status'];
            $message = $res['message'];
            $parsedData = $res['parsed'];

            if ($status === 'ok') {
                $fp = $this->makeFingerprint(
                    $parsedData['transaction_date'],
                    $parsedData['type'],
                    $parsedData['amount'],
                    $parsedData['description']
                );

                if (isset($existingFingerprints[$fp]) || isset($seenInFile[$fp])) {
                    $status = 'duplicate';
                    $message = 'Transaksi serupa sudah ada atau duplikat di dalam berkas.';
                    $duplicateCount++;
                } else {
                    $seenInFile[$fp] = true;
                    $validCount++;
                    $okRows[] = $parsedData;
                }
            } else {
                $errorCount++;
            }

            if (count($detailRows) < self::MAX_RESPONSE_ROWS) {
                $detailRows[] = [
                    'row_number' => $candidate['row_number'],
                    'sheet' => $candidate['sheet'],
                    'parsed' => $parsedData,
                    'status' => $status,
                    'message' => $message,
                ];
            }
        }

        $token = bin2hex(random_bytes(24));
        Cache::put(
            $this->cacheKey($token),
            [
                'user_id' => $userId,
                'filename' => $file->getClientOriginalName(),
                'ok_rows' => $okRows,
                'skipped' => $duplicateCount + $errorCount,
            ],
            now()->addMinutes(self::CACHE_TTL_MINUTES)
        );

        return [
            'token' => $token,
            'summary' => [
                'total' => count($parsedCandidates),
                'valid' => $validCount,
                'duplicate' => $duplicateCount,
                'error' => $errorCount,
            ],
            'rows' => $detailRows,
        ];
    }

    /**
     * @return array{created:int,skipped:int,filename:string}
     */
    public function commit(string $token, int $userId): array
    {
        $payload = Cache::get($this->cacheKey($token));

        if (! is_array($payload)) {
            throw ValidationException::withMessages([
                'token' => ['Token pratinjau impor tidak ditemukan atau sudah kedaluwarsa.'],
            ]);
        }

        if ((int) ($payload['user_id'] ?? 0) !== $userId) {
            abort(403, 'Token impor bukan milik akun Anda.');
        }

        Cache::forget($this->cacheKey($token));

        $okRows = $payload['ok_rows'] ?? [];
        $skipped = (int) ($payload['skipped'] ?? 0);
        $filename = (string) ($payload['filename'] ?? 'impor.xlsx');

        $created = 0;
        DB::transaction(function () use ($okRows, $userId, &$created): void {
            foreach ($okRows as $row) {
                FinanceTransaction::create([
                    'type' => $row['type'],
                    'category_id' => $row['category_id'],
                    'amount' => $row['amount'],
                    'transaction_date' => $row['transaction_date'],
                    'description' => $row['description'],
                    'counterparty' => null,
                    'counterparty_public' => false,
                    'status' => 'draft',
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
                $created++;
            }
        });

        return [
            'created' => $created,
            'skipped' => $skipped,
            'filename' => $filename,
        ];
    }

    private function cacheKey(string $token): string
    {
        return "finance_import:{$token}";
    }

    /**
     * @param  array<int, array<int, mixed>>  $rows
     * @return array{row_index:int,columns:array<string, int>}|null
     */
    private function detectHeaderRow(array $rows): ?array
    {
        $limit = min(10, count($rows));

        for ($r = 0; $r < $limit; $r++) {
            $colMap = [];
            foreach ($rows[$r] as $colIdx => $cell) {
                if (! is_string($cell) && ! is_numeric($cell)) {
                    continue;
                }
                $normalized = mb_strtolower(trim((string) $cell));
                if (isset(self::HEADER_ALIASES[$normalized])) {
                    $field = self::HEADER_ALIASES[$normalized];
                    if (! isset($colMap[$field])) {
                        $colMap[$field] = (int) $colIdx;
                    }
                }
            }

            if (
                isset($colMap['date'], $colMap['description'], $colMap['category'])
                && (isset($colMap['income']) || isset($colMap['expense']))
            ) {
                return [
                    'row_index' => $r,
                    'columns' => $colMap,
                ];
            }
        }

        return null;
    }

    /**
     * @param  array<int, mixed>  $row
     * @param  array<string, int>  $colMap
     */
    private function isEmptyRow(array $row, array $colMap): bool
    {
        foreach ($colMap as $idx) {
            $val = $row[$idx] ?? null;
            if ($val !== null && trim((string) $val) !== '') {
                return false;
            }
        }

        return true;
    }

    /**
     * @param  array<int, mixed>  $row
     * @param  array<string, int>  $colMap
     */
    private function isSummaryRow(array $row, array $colMap): bool
    {
        $dateText = mb_strtolower(trim((string) ($row[$colMap['date']] ?? '')));
        $descText = mb_strtolower(trim((string) ($row[$colMap['description']] ?? '')));

        foreach (['total', 'jumlah', 'saldo'] as $prefix) {
            if (str_starts_with($dateText, $prefix) || str_starts_with($descText, $prefix)) {
                return true;
            }
        }

        if ($dateText === '') {
            foreach ($colMap as $idx) {
                $cellText = mb_strtolower(trim((string) ($row[$idx] ?? '')));
                foreach (['total', 'jumlah', 'saldo'] as $prefix) {
                    if (str_starts_with($cellText, $prefix)) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    /**
     * @param  array<int, mixed>  $row
     * @param  array<string, int>  $colMap
     * @param  array<string, int>  $categoryMap
     * @return array{status:string,message:string,parsed:array<string, mixed>}
     */
    private function parseAndValidateRow(array $row, array $colMap, array $categoryMap): array
    {
        $rawDate = $row[$colMap['date']] ?? null;
        $rawDesc = $row[$colMap['description']] ?? null;
        $rawCat = $row[$colMap['category']] ?? null;
        $rawIncome = isset($colMap['income']) ? ($row[$colMap['income']] ?? null) : null;
        $rawExpense = isset($colMap['expense']) ? ($row[$colMap['expense']] ?? null) : null;

        foreach ([$rawDate, $rawDesc, $rawCat, $rawIncome, $rawExpense] as $cell) {
            if (is_string($cell) && str_starts_with(ltrim($cell), '=')) {
                return [
                    'status' => 'error',
                    'message' => 'Rumus tidak diizinkan.',
                    'parsed' => [
                        'transaction_date' => null,
                        'description' => strip_tags(trim((string) $rawDesc)),
                        'category' => trim((string) $rawCat),
                        'type' => null,
                        'amount' => null,
                    ],
                ];
            }
        }

        $date = $this->parseDate($rawDate);
        $description = strip_tags(trim((string) ($rawDesc ?? '')));
        $categoryName = trim((string) ($rawCat ?? ''));

        $parsedBase = [
            'transaction_date' => $date,
            'description' => $description,
            'category' => $categoryName,
            'category_id' => null,
            'type' => null,
            'amount' => null,
        ];

        if ($date === null) {
            return ['status' => 'error', 'message' => 'Format tanggal tidak valid.', 'parsed' => $parsedBase];
        }

        if ($description === '' || mb_strlen($description) > 200) {
            return ['status' => 'error', 'message' => 'Keterangan wajib diisi (maksimal 200 karakter).', 'parsed' => $parsedBase];
        }

        $incomeParsed = $this->parseAmount($rawIncome);
        $expenseParsed = $this->parseAmount($rawExpense);

        if ($incomeParsed === false || $expenseParsed === false) {
            return ['status' => 'error', 'message' => 'Nominal harus berupa bilangan bulat Rupiah tanpa desimal atau nilai negatif.', 'parsed' => $parsedBase];
        }

        $hasIncome = is_int($incomeParsed) && $incomeParsed > 0;
        $hasExpense = is_int($expenseParsed) && $expenseParsed > 0;

        if ($hasIncome && $hasExpense) {
            return ['status' => 'error', 'message' => 'Pemasukan dan pengeluaran tidak boleh terisi bersamaan.', 'parsed' => $parsedBase];
        }

        if (! $hasIncome && ! $hasExpense) {
            return ['status' => 'error', 'message' => 'Nominal pemasukan atau pengeluaran harus lebih dari 0.', 'parsed' => $parsedBase];
        }

        $type = $hasIncome ? 'income' : 'expense';
        $amount = $hasIncome ? $incomeParsed : $expenseParsed;

        $parsedBase['type'] = $type;
        $parsedBase['amount'] = $amount;

        if ($amount > 1000000000) {
            return ['status' => 'error', 'message' => 'Nominal transaksi maksimal Rp 1.000.000.000.', 'parsed' => $parsedBase];
        }

        $catKey = $type . '|' . mb_strtolower($categoryName);
        if ($categoryName === '' || ! isset($categoryMap[$catKey])) {
            return ['status' => 'error', 'message' => 'Kategori tidak ditemukan.', 'parsed' => $parsedBase];
        }

        $parsedBase['category_id'] = $categoryMap[$catKey];

        return [
            'status' => 'ok',
            'message' => 'Siap diimpor sebagai draf.',
            'parsed' => $parsedBase,
        ];
    }

    private function parseDate(mixed $raw): ?string
    {
        if ($raw === null || trim((string) $raw) === '') {
            return null;
        }

        if (is_numeric($raw)) {
            $num = (float) $raw;
            if ($num > 20000 && $num < 100000) {
                try {
                    return ExcelDate::excelToDateTimeObject($num)->format('Y-m-d');
                } catch (\Throwable) {
                    return null;
                }
            }

            return null;
        }

        $str = trim((string) $raw);

        foreach (['Y-m-d', 'd/m/Y', 'd-m-Y'] as $fmt) {
            try {
                $dt = Carbon::createFromFormat("!{$fmt}", $str);
                if ($dt !== false && $dt->format($fmt) === $str) {
                    return $dt->format('Y-m-d');
                }
            } catch (\Throwable) {
                // lanjut coba format lain
            }
        }

        if (preg_match('/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})$/u', $str, $m)) {
            $day = (int) $m[1];
            $monthKey = mb_strtolower($m[2]);
            $year = (int) $m[3];
            if (isset(self::ID_MONTHS[$monthKey])) {
                $month = self::ID_MONTHS[$monthKey];
                if (checkdate($month, $day, $year)) {
                    return sprintf('%04d-%02d-%02d', $year, $month, $day);
                }
            }
        }

        return null;
    }

    /**
     * @return int|null|false null = kosong, false = format salah (desimal/negatif), int = nominal valid (>= 0)
     */
    private function parseAmount(mixed $raw): int|null|false
    {
        if ($raw === null) {
            return null;
        }

        if (is_int($raw)) {
            return $raw < 0 ? false : $raw;
        }

        if (is_float($raw)) {
            if ($raw < 0 || floor($raw) !== $raw) {
                return false;
            }

            return (int) $raw;
        }

        $str = trim((string) $raw);
        if ($str === '' || $str === '-') {
            return null;
        }

        if (str_contains($str, '-')) {
            return false;
        }

        $clean = preg_replace('/^(rp\.?\s*)/i', '', $str);
        $clean = str_replace([' ', "\u{00A0}"], '', (string) $clean);

        if (str_contains($clean, ',')) {
            return false;
        }

        if (preg_match('/^\d{1,3}(\.\d{3})+$/', $clean)) {
            return (int) str_replace('.', '', $clean);
        }

        if (preg_match('/^\d+$/', $clean)) {
            return (int) $clean;
        }

        return false;
    }

    /**
     * @param  array<int, string>  $dates
     * @return array<string, true>
     */
    private function loadExistingFingerprints(array $dates): array
    {
        if (empty($dates)) {
            return [];
        }

        $minDate = min($dates);
        $maxDate = max($dates);

        $existing = FinanceTransaction::query()
            ->whereBetween('transaction_date', [$minDate, $maxDate])
            ->get(['transaction_date', 'type', 'amount', 'description']);

        $map = [];
        foreach ($existing as $tx) {
            $dateStr = $tx->transaction_date instanceof \DateTimeInterface
                ? $tx->transaction_date->format('Y-m-d')
                : substr((string) $tx->transaction_date, 0, 10);
            $fp = $this->makeFingerprint($dateStr, (string) $tx->type, (int) $tx->amount, (string) $tx->description);
            $map[$fp] = true;
        }

        return $map;
    }

    private function makeFingerprint(string $date, string $type, int $amount, string $description): string
    {
        return $date . '|' . $type . '|' . $amount . '|' . mb_strtolower(trim($description));
    }
}
