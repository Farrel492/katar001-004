<?php

namespace App\Services;

use App\Models\FinanceSetting;
use App\Models\FinanceTransaction;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Shared\Date as ExcelDate;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class FinanceExcelExporter
{
    private const MONTH_NAMES = [
        1 => 'Januari',
        2 => 'Februari',
        3 => 'Maret',
        4 => 'April',
        5 => 'Mei',
        6 => 'Juni',
        7 => 'Juli',
        8 => 'Agustus',
        9 => 'September',
        10 => 'Oktober',
        11 => 'November',
        12 => 'Desember',
    ];

    private const CURRENCY_FORMAT = '#,##0';

    /**
     * Hasilkan binary .xlsx untuk satu tahun (sheet Ringkasan + Januari s.d. bulan terakhir berdata terbit).
     *
     * @return array{content:string,count:int,filename:string}
     */
    public function exportYear(int $year): array
    {
        $yearStart = sprintf('%04d-01-01', $year);
        $yearEnd = sprintf('%04d-12-31', $year);

        $transactions = FinanceTransaction::query()
            ->where('status', 'published')
            ->whereBetween('transaction_date', [$yearStart, $yearEnd])
            ->with('category:id,name')
            ->orderBy('transaction_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $byMonth = [];
        $lastMonth = 0;

        foreach ($transactions as $tx) {
            $dateStr = $this->formatDateString($tx->transaction_date);
            $m = (int) substr($dateStr, 5, 2);
            if ($m >= 1 && $m <= 12) {
                $byMonth[$m][] = $tx;
                if ($m > $lastMonth) {
                    $lastMonth = $m;
                }
            }
        }

        $spreadsheet = new Spreadsheet();
        $summarySheet = $spreadsheet->getActiveSheet();
        $summarySheet->setTitle('Ringkasan');

        $this->writeStringCell($summarySheet, 'A1', "Kas Karang Taruna RT 001 RW 004 — Ringkasan Tahun {$year}");
        $summarySheet->getStyle('A1')->getFont()->setBold(true)->setSize(13);

        $headers = ['Bulan', 'Saldo Awal', 'Total Pemasukan', 'Total Pengeluaran', 'Saldo Akhir'];
        foreach ($headers as $idx => $label) {
            $col = $this->colLetter($idx + 1);
            $this->writeStringCell($summarySheet, "{$col}3", $label);
        }
        $summarySheet->getStyle('A3:E3')->getFont()->setBold(true);
        $summarySheet->freezePane('A4');

        $janOpening = $this->calculateBalanceBefore($yearStart);
        $runningOpening = $janOpening;
        $totalIncomeYear = 0;
        $totalExpenseYear = 0;

        if ($lastMonth === 0) {
            $this->writeStringCell($summarySheet, 'A4', 'Belum ada transaksi terbit pada tahun ini');
            $this->writeCurrencyCell($summarySheet, 'B4', $janOpening);
            $this->writeCurrencyCell($summarySheet, 'C4', 0);
            $this->writeCurrencyCell($summarySheet, 'D4', 0);
            $this->writeCurrencyCell($summarySheet, 'E4', $janOpening);
        } else {
            $summaryRow = 4;
            for ($m = 1; $m <= $lastMonth; $m++) {
                $monthItems = collect($byMonth[$m] ?? []);
                $monthSheet = $spreadsheet->createSheet();
                $monthName = self::MONTH_NAMES[$m];
                $monthSheet->setTitle($monthName);

                $stats = $this->populateMonthSheet($monthSheet, $year, $m, $runningOpening, $monthItems);

                $this->writeStringCell($summarySheet, "A{$summaryRow}", $monthName);
                $this->writeCurrencyCell($summarySheet, "B{$summaryRow}", $stats['opening']);
                $this->writeCurrencyCell($summarySheet, "C{$summaryRow}", $stats['income']);
                $this->writeCurrencyCell($summarySheet, "D{$summaryRow}", $stats['expense']);
                $this->writeCurrencyCell($summarySheet, "E{$summaryRow}", $stats['ending']);

                $totalIncomeYear += $stats['income'];
                $totalExpenseYear += $stats['expense'];
                $runningOpening = $stats['ending'];
                $summaryRow++;
            }

            $this->writeStringCell($summarySheet, "A{$summaryRow}", 'Total');
            $this->writeCurrencyCell($summarySheet, "B{$summaryRow}", $janOpening);
            $this->writeCurrencyCell($summarySheet, "C{$summaryRow}", $totalIncomeYear);
            $this->writeCurrencyCell($summarySheet, "D{$summaryRow}", $totalExpenseYear);
            $this->writeCurrencyCell($summarySheet, "E{$summaryRow}", $runningOpening);
            $summarySheet->getStyle("A{$summaryRow}:E{$summaryRow}")->getFont()->setBold(true);
        }

        foreach (range('A', 'E') as $col) {
            $summarySheet->getColumnDimension($col)->setAutoSize(true);
        }

        $spreadsheet->setActiveSheetIndex(0);

        return [
            'content' => $this->renderXlsxBinary($spreadsheet),
            'count' => $transactions->count(),
            'filename' => "kas-karang-taruna-{$year}.xlsx",
        ];
    }

    /**
     * Hasilkan binary .xlsx untuk rentang bulan (from..to).
     *
     * @return array{content:string,count:int,filename:string}
     */
    public function exportRange(int $fromYear, int $fromMonth, int $toYear, int $toMonth): array
    {
        $period = $this->buildPeriodData($fromYear, $fromMonth, $toYear, $toMonth);
        $fromYm = sprintf('%04d-%02d', $fromYear, $fromMonth);
        $toYm = sprintf('%04d-%02d', $toYear, $toMonth);

        $spreadsheet = new Spreadsheet();
        $summarySheet = $spreadsheet->getActiveSheet();
        $summarySheet->setTitle('Ringkasan');

        $fromLabel = self::MONTH_NAMES[$fromMonth] . " {$fromYear}";
        $toLabel = self::MONTH_NAMES[$toMonth] . " {$toYear}";
        $this->writeStringCell($summarySheet, 'A1', "Kas Karang Taruna RT 001 RW 004 — Ringkasan {$fromLabel} s.d. {$toLabel}");
        $summarySheet->getStyle('A1')->getFont()->setBold(true)->setSize(13);

        $headers = ['Bulan', 'Saldo Awal', 'Total Pemasukan', 'Total Pengeluaran', 'Saldo Akhir'];
        foreach ($headers as $idx => $label) {
            $col = $this->colLetter($idx + 1);
            $this->writeStringCell($summarySheet, "{$col}3", $label);
        }
        $summarySheet->getStyle('A3:E3')->getFont()->setBold(true);
        $summarySheet->freezePane('A4');

        $summaryRow = 4;
        foreach ($period['months'] as $mData) {
            $mLabel = self::MONTH_NAMES[$mData['month']] . ' ' . $mData['year'];
            $this->writeStringCell($summarySheet, "A{$summaryRow}", $mLabel);
            $this->writeCurrencyCell($summarySheet, "B{$summaryRow}", $mData['opening']);
            $this->writeCurrencyCell($summarySheet, "C{$summaryRow}", $mData['income']);
            $this->writeCurrencyCell($summarySheet, "D{$summaryRow}", $mData['expense']);
            $this->writeCurrencyCell($summarySheet, "E{$summaryRow}", $mData['ending']);
            $summaryRow++;

            if ($mData['transactions']->isNotEmpty()) {
                $monthSheet = $spreadsheet->createSheet();
                $monthSheet->setTitle($mLabel);
                $this->populateMonthSheet(
                    $monthSheet,
                    $mData['year'],
                    $mData['month'],
                    $mData['opening'],
                    $mData['transactions']
                );
            }
        }

        $this->writeStringCell($summarySheet, "A{$summaryRow}", 'Total');
        $this->writeCurrencyCell($summarySheet, "B{$summaryRow}", $period['opening']);
        $this->writeCurrencyCell($summarySheet, "C{$summaryRow}", $period['income']);
        $this->writeCurrencyCell($summarySheet, "D{$summaryRow}", $period['expense']);
        $this->writeCurrencyCell($summarySheet, "E{$summaryRow}", $period['ending']);
        $summarySheet->getStyle("A{$summaryRow}:E{$summaryRow}")->getFont()->setBold(true);

        foreach (range('A', 'E') as $col) {
            $summarySheet->getColumnDimension($col)->setAutoSize(true);
        }

        $spreadsheet->setActiveSheetIndex(0);

        return [
            'content' => $this->renderXlsxBinary($spreadsheet),
            'count' => $period['count'],
            'filename' => "kas-karang-taruna-{$fromYm}_{$toYm}.xlsx",
        ];
    }

    /**
     * Kumpulkan data terstruktur periode (dipakai bersama oleh ekspor Excel rentang & PDF).
     *
     * @return array{
     *     opening:int,
     *     income:int,
     *     expense:int,
     *     ending:int,
     *     count:int,
     *     months:array<int, array{year:int,month:int,month_name:string,opening:int,income:int,expense:int,ending:int,transactions:Collection<int, FinanceTransaction>}>
     * }
     */
    public function buildPeriodData(int $fromYear, int $fromMonth, int $toYear, int $toMonth): array
    {
        $rangeStart = sprintf('%04d-%02d-01', $fromYear, $fromMonth);
        $rangeEnd = Carbon::createFromDate($toYear, $toMonth, 1)->endOfMonth()->toDateString();

        $transactions = FinanceTransaction::query()
            ->where('status', 'published')
            ->whereBetween('transaction_date', [$rangeStart, $rangeEnd])
            ->with('category:id,name')
            ->orderBy('transaction_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $grouped = [];
        foreach ($transactions as $tx) {
            $ym = substr($this->formatDateString($tx->transaction_date), 0, 7);
            $grouped[$ym][] = $tx;
        }

        $periodOpening = $this->calculateBalanceBefore($rangeStart);
        $runningOpening = $periodOpening;
        $totalIncome = 0;
        $totalExpense = 0;
        $months = [];

        $cursor = Carbon::createFromDate($fromYear, $fromMonth, 1);
        $endCursor = Carbon::createFromDate($toYear, $toMonth, 1);

        while ($cursor->lessThanOrEqualTo($endCursor)) {
            $y = (int) $cursor->year;
            $m = (int) $cursor->month;
            $ym = $cursor->format('Y-m');
            $items = collect($grouped[$ym] ?? []);

            $mIncome = (int) $items->where('type', 'income')->sum('amount');
            $mExpense = (int) $items->where('type', 'expense')->sum('amount');
            $mEnding = $runningOpening + $mIncome - $mExpense;

            $months[] = [
                'year' => $y,
                'month' => $m,
                'month_name' => self::MONTH_NAMES[$m],
                'opening' => $runningOpening,
                'income' => $mIncome,
                'expense' => $mExpense,
                'ending' => $mEnding,
                'transactions' => $items,
            ];

            $totalIncome += $mIncome;
            $totalExpense += $mExpense;
            $runningOpening = $mEnding;
            $cursor->addMonth();
        }

        return [
            'opening' => $periodOpening,
            'income' => $totalIncome,
            'expense' => $totalExpense,
            'ending' => $runningOpening,
            'count' => $transactions->count(),
            'months' => $months,
        ];
    }

    /**
     * Hasilkan binary .xlsx untuk satu bulan saja (YYYY-MM).
     *
     * @return array{content:string,count:int,filename:string}
     */
    public function exportMonth(int $year, int $month): array
    {
        $monthPad = str_pad((string) $month, 2, '0', STR_PAD_LEFT);
        $periodStart = sprintf('%04d-%02d-01', $year, $month);
        $periodEnd = Carbon::createFromDate($year, $month, 1)->endOfMonth()->toDateString();

        $transactions = FinanceTransaction::query()
            ->where('status', 'published')
            ->whereBetween('transaction_date', [$periodStart, $periodEnd])
            ->with('category:id,name')
            ->orderBy('transaction_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $monthOpening = $this->calculateBalanceBefore($periodStart);

        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle(self::MONTH_NAMES[$month] . " {$year}");

        $this->populateMonthSheet($sheet, $year, $month, $monthOpening, $transactions);

        return [
            'content' => $this->renderXlsxBinary($spreadsheet),
            'count' => $transactions->count(),
            'filename' => "kas-karang-taruna-{$year}-{$monthPad}.xlsx",
        ];
    }

    /**
     * @param  Collection<int, FinanceTransaction>  $transactions
     * @return array{opening:int,income:int,expense:int,ending:int}
     */
    private function populateMonthSheet(
        Worksheet $sheet,
        int $year,
        int $month,
        int $openingBalance,
        Collection $transactions,
    ): array {
        $monthName = self::MONTH_NAMES[$month];

        $this->writeStringCell($sheet, 'A1', "Kas Karang Taruna RT 001 RW 004 — {$monthName} {$year}");
        $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(13);

        $this->writeStringCell($sheet, 'A2', 'Saldo awal bulan');
        $this->writeCurrencyCell($sheet, 'F2', $openingBalance);
        $sheet->getStyle('A2:F2')->getFont()->setBold(true);

        $headers = ['Tanggal', 'Keterangan', 'Kategori', 'Pemasukan', 'Pengeluaran', 'Saldo berjalan'];
        foreach ($headers as $idx => $label) {
            $col = $this->colLetter($idx + 1);
            $this->writeStringCell($sheet, "{$col}4", $label);
        }
        $sheet->getStyle('A4:F4')->getFont()->setBold(true);
        $sheet->getStyle('D4:F4')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
        $sheet->freezePane('A5');

        $row = 5;
        $runningBalance = $openingBalance;
        $totalIncome = 0;
        $totalExpense = 0;

        foreach ($transactions as $tx) {
            $dateStr = $this->formatDateString($tx->transaction_date);
            $excelDate = ExcelDate::PHPToExcel(Carbon::parse($dateStr)->startOfDay());

            $sheet->setCellValueExplicit("A{$row}", $excelDate, DataType::TYPE_NUMERIC);
            $sheet->getStyle("A{$row}")->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_DATE_YYYYMMDD);

            $this->writeStringCell($sheet, "B{$row}", (string) $tx->description);
            $this->writeStringCell($sheet, "C{$row}", $tx->category ? (string) $tx->category->name : '-');

            $amount = (int) $tx->amount;
            $incomeVal = $tx->type === 'income' ? $amount : 0;
            $expenseVal = $tx->type === 'expense' ? $amount : 0;

            $runningBalance = $runningBalance + $incomeVal - $expenseVal;
            $totalIncome += $incomeVal;
            $totalExpense += $expenseVal;

            $this->writeCurrencyCell($sheet, "D{$row}", $incomeVal);
            $this->writeCurrencyCell($sheet, "E{$row}", $expenseVal);
            $this->writeCurrencyCell($sheet, "F{$row}", $runningBalance);

            $row++;
        }

        // Baris total di bagian bawah
        $this->writeStringCell($sheet, "A{$row}", 'Total');
        $this->writeCurrencyCell($sheet, "D{$row}", $totalIncome);
        $this->writeCurrencyCell($sheet, "E{$row}", $totalExpense);
        $this->writeCurrencyCell($sheet, "F{$row}", $runningBalance);
        $sheet->getStyle("A{$row}:F{$row}")->getFont()->setBold(true);

        foreach (range('A', 'F') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        return [
            'opening' => $openingBalance,
            'income' => $totalIncome,
            'expense' => $totalExpense,
            'ending' => $runningBalance,
        ];
    }

    private function calculateBalanceBefore(string $startDate): int
    {
        $settings = FinanceSetting::getSettings();
        $opening = (int) $settings->opening_balance;

        $incomeBefore = (int) FinanceTransaction::where('status', 'published')
            ->where('type', 'income')
            ->where('transaction_date', '<', $startDate)
            ->sum('amount');

        $expenseBefore = (int) FinanceTransaction::where('status', 'published')
            ->where('type', 'expense')
            ->where('transaction_date', '<', $startDate)
            ->sum('amount');

        return $opening + $incomeBefore - $expenseBefore;
    }

    private function formatDateString(mixed $dateVal): string
    {
        if ($dateVal instanceof \DateTimeInterface) {
            return $dateVal->format('Y-m-d');
        }

        return substr((string) $dateVal, 0, 10);
    }

    private function writeStringCell(Worksheet $sheet, string $coordinate, string $value): void
    {
        $sheet->setCellValueExplicit($coordinate, $value, DataType::TYPE_STRING);
    }

    private function writeCurrencyCell(Worksheet $sheet, string $coordinate, int $amount): void
    {
        $sheet->setCellValueExplicit($coordinate, $amount, DataType::TYPE_NUMERIC);
        $sheet->getStyle($coordinate)->getNumberFormat()->setFormatCode(self::CURRENCY_FORMAT);
    }

    private function colLetter(int $index): string
    {
        return chr(64 + $index);
    }

    private function renderXlsxBinary(Spreadsheet $spreadsheet): string
    {
        $writer = new Xlsx($spreadsheet);
        ob_start();
        $writer->save('php://output');
        $content = (string) ob_get_clean();
        $spreadsheet->disconnectWorksheets();

        return $content;
    }
}
