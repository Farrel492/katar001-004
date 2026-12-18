<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AuditLogger;
use App\Services\FinanceExcelExporter;
use App\Services\FinancePdfExporter;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class FinanceExportController extends Controller
{
    public function __construct(
        private readonly FinanceExcelExporter $exporter,
        private readonly FinancePdfExporter $pdfExporter,
    ) {}

    public function year(Request $request): Response
    {
        $validated = $request->validate([
            'year' => ['required', 'integer', 'between:2000,2100'],
            'format' => ['nullable', 'string', 'in:xlsx,pdf'],
        ], [
            'year.required' => 'Tahun ekspor wajib diisi.',
            'year.integer' => 'Format tahun harus berupa angka 4 digit.',
            'year.between' => 'Tahun ekspor harus antara 2000 hingga 2100.',
            'format.in' => 'Format ekspor harus berupa xlsx atau pdf.',
        ]);

        $year = (int) $validated['year'];
        $format = $validated['format'] ?? 'xlsx';
        $result = $format === 'pdf'
            ? $this->pdfExporter->exportYear($year)
            : $this->exporter->exportYear($year);

        AuditLogger::log($request->user(), 'finance_exported', $request, [
            'scope' => 'year',
            'format' => $format,
            'year' => $year,
            'count' => $result['count'],
        ]);

        return $this->fileResponse($result['content'], $result['filename'], $format);
    }

    public function month(Request $request): Response
    {
        $validated = $request->validate([
            'month' => ['required', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'format' => ['nullable', 'string', 'in:xlsx,pdf'],
        ], [
            'month.required' => 'Bulan ekspor wajib diisi.',
            'month.regex' => 'Format bulan harus YYYY-MM (contoh: 2026-12).',
            'format.in' => 'Format ekspor harus berupa xlsx atau pdf.',
        ]);

        [$yearStr, $monthStr] = explode('-', $validated['month']);
        $year = (int) $yearStr;
        $month = (int) $monthStr;

        if ($year < 2000 || $year > 2100) {
            throw ValidationException::withMessages([
                'month' => ['Tahun pada parameter bulan harus antara 2000 hingga 2100.'],
            ]);
        }

        $format = $validated['format'] ?? 'xlsx';
        $result = $format === 'pdf'
            ? $this->pdfExporter->exportMonth($year, $month)
            : $this->exporter->exportMonth($year, $month);

        AuditLogger::log($request->user(), 'finance_exported', $request, [
            'scope' => 'month',
            'format' => $format,
            'month' => $validated['month'],
            'count' => $result['count'],
        ]);

        return $this->fileResponse($result['content'], $result['filename'], $format);
    }

    public function range(Request $request): Response
    {
        $validated = $request->validate([
            'from' => ['required', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'to' => ['required', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'format' => ['nullable', 'string', 'in:xlsx,pdf'],
        ], [
            'from.required' => 'Bulan awal (from) wajib diisi.',
            'from.regex' => 'Format bulan awal harus YYYY-MM.',
            'to.required' => 'Bulan akhir (to) wajib diisi.',
            'to.regex' => 'Format bulan akhir harus YYYY-MM.',
            'format.in' => 'Format ekspor harus berupa xlsx atau pdf.',
        ]);

        [$fromYearStr, $fromMonthStr] = explode('-', $validated['from']);
        [$toYearStr, $toMonthStr] = explode('-', $validated['to']);
        $fromYear = (int) $fromYearStr;
        $fromMonth = (int) $fromMonthStr;
        $toYear = (int) $toYearStr;
        $toMonth = (int) $toMonthStr;

        if ($fromYear < 2000 || $fromYear > 2100 || $toYear < 2000 || $toYear > 2100) {
            throw ValidationException::withMessages([
                'from' => ['Tahun pada rentang ekspor harus antara 2000 hingga 2100.'],
            ]);
        }

        $monthsSpan = (($toYear - $fromYear) * 12) + ($toMonth - $fromMonth) + 1;
        if ($monthsSpan < 1) {
            throw ValidationException::withMessages([
                'from' => ['Bulan awal tidak boleh lebih besar dari bulan akhir.'],
            ]);
        }

        if ($monthsSpan > 36) {
            throw ValidationException::withMessages([
                'to' => ['Rentang ekspor maksimal 36 bulan.'],
            ]);
        }

        $format = $validated['format'] ?? 'xlsx';
        $result = $format === 'pdf'
            ? $this->pdfExporter->exportRange($fromYear, $fromMonth, $toYear, $toMonth)
            : $this->exporter->exportRange($fromYear, $fromMonth, $toYear, $toMonth);

        AuditLogger::log($request->user(), 'finance_exported', $request, [
            'scope' => 'range',
            'format' => $format,
            'from' => $validated['from'],
            'to' => $validated['to'],
            'count' => $result['count'],
        ]);

        return $this->fileResponse($result['content'], $result['filename'], $format);
    }

    private function fileResponse(string $content, string $filename, string $format): Response
    {
        $contentType = $format === 'pdf'
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

        return response($content, 200, [
            'Content-Type' => $contentType,
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
