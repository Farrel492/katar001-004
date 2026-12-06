<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AuditLogger;
use App\Services\FinanceExcelExporter;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class FinanceExportController extends Controller
{
    public function __construct(
        private readonly FinanceExcelExporter $exporter,
    ) {}

    public function year(Request $request): Response
    {
        $validated = $request->validate([
            'year' => ['required', 'integer', 'between:2000,2100'],
        ], [
            'year.required' => 'Tahun ekspor wajib diisi.',
            'year.integer' => 'Format tahun harus berupa angka 4 digit.',
            'year.between' => 'Tahun ekspor harus antara 2000 hingga 2100.',
        ]);

        $year = (int) $validated['year'];
        $result = $this->exporter->exportYear($year);

        AuditLogger::log($request->user(), 'finance_exported', $request, [
            'scope' => 'year',
            'year' => $year,
            'count' => $result['count'],
        ]);

        return $this->xlsxResponse($result['content'], $result['filename']);
    }

    public function month(Request $request): Response
    {
        $validated = $request->validate([
            'month' => ['required', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
        ], [
            'month.required' => 'Bulan ekspor wajib diisi.',
            'month.regex' => 'Format bulan harus YYYY-MM (contoh: 2026-12).',
        ]);

        [$yearStr, $monthStr] = explode('-', $validated['month']);
        $year = (int) $yearStr;
        $month = (int) $monthStr;

        if ($year < 2000 || $year > 2100) {
            throw ValidationException::withMessages([
                'month' => ['Tahun pada parameter bulan harus antara 2000 hingga 2100.'],
            ]);
        }

        $result = $this->exporter->exportMonth($year, $month);

        AuditLogger::log($request->user(), 'finance_exported', $request, [
            'scope' => 'month',
            'month' => $validated['month'],
            'count' => $result['count'],
        ]);

        return $this->xlsxResponse($result['content'], $result['filename']);
    }

    private function xlsxResponse(string $content, string $filename): Response
    {
        return response($content, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
