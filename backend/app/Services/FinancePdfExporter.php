<?php

namespace App\Services;

use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Carbon;

class FinancePdfExporter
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

    public function __construct(
        private readonly FinanceExcelExporter $excelExporter,
    ) {}

    /**
     * @return array{content:string,count:int,filename:string}
     */
    public function exportYear(int $year): array
    {
        $period = $this->excelExporter->buildPeriodData($year, 1, $year, 12);

        return $this->renderPdf(
            $period,
            "Tahun {$year}",
            "kas-karang-taruna-{$year}.pdf"
        );
    }

    /**
     * @return array{content:string,count:int,filename:string}
     */
    public function exportMonth(int $year, int $month): array
    {
        $period = $this->excelExporter->buildPeriodData($year, $month, $year, $month);
        $monthPad = str_pad((string) $month, 2, '0', STR_PAD_LEFT);
        $label = self::MONTH_NAMES[$month] . " {$year}";

        return $this->renderPdf(
            $period,
            $label,
            "kas-karang-taruna-{$year}-{$monthPad}.pdf"
        );
    }

    /**
     * @return array{content:string,count:int,filename:string}
     */
    public function exportRange(int $fromYear, int $fromMonth, int $toYear, int $toMonth): array
    {
        $period = $this->excelExporter->buildPeriodData($fromYear, $fromMonth, $toYear, $toMonth);
        $fromYm = sprintf('%04d-%02d', $fromYear, $fromMonth);
        $toYm = sprintf('%04d-%02d', $toYear, $toMonth);
        $label = self::MONTH_NAMES[$fromMonth] . " {$fromYear} — " . self::MONTH_NAMES[$toMonth] . " {$toYear}";

        return $this->renderPdf(
            $period,
            $label,
            "kas-karang-taruna-{$fromYm}_{$toYm}.pdf"
        );
    }

    /**
     * @return array{content:string,count:int,filename:string}
     */
    private function renderPdf(array $period, string $periodLabel, string $filename): array
    {
        $printedAt = Carbon::now('Asia/Jakarta')->format('d/m/Y H:i');

        $pdf = Pdf::loadView('finance.report-pdf', [
            'periodLabel' => $periodLabel,
            'period' => $period,
            'printedAt' => $printedAt,
        ])
            ->setPaper('a4', 'portrait')
            ->setOptions([
                'isRemoteEnabled' => false,
                'isHtml5ParserEnabled' => true,
            ]);

        return [
            'content' => $pdf->output(),
            'count' => $period['count'],
            'filename' => $filename,
        ];
    }
}
