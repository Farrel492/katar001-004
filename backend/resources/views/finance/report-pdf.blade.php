<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Kas Karang Taruna RT 001 RW 004</title>
    <style>
        @page {
            margin: 18mm 14mm 20mm 14mm;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9.5px;
            color: #1f2937;
            line-height: 1.4;
        }
        .header {
            border-bottom: 2px solid #111827;
            padding-bottom: 8px;
            margin-bottom: 12px;
        }
        .title {
            font-size: 14px;
            font-weight: bold;
            margin: 0;
            color: #111827;
        }
        .subtitle {
            font-size: 10px;
            margin: 3px 0 0 0;
            color: #4b5563;
        }
        .summary-box {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .summary-box td {
            border: 1px solid #d1d5db;
            padding: 6px 8px;
            width: 25%;
        }
        .summary-label {
            font-size: 8px;
            color: #6b7280;
            text-transform: uppercase;
        }
        .summary-value {
            font-size: 10.5px;
            font-weight: bold;
            margin-top: 2px;
        }
        .month-title {
            font-size: 11px;
            font-weight: bold;
            margin: 12px 0 6px 0;
            color: #111827;
        }
        table.tx-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        table.tx-table th,
        table.tx-table td {
            border: 1px solid #d1d5db;
            padding: 4px 6px;
            vertical-align: top;
        }
        table.tx-table th {
            background-color: #f3f4f6;
            font-weight: bold;
            text-align: left;
        }
        .num {
            text-align: right;
            white-space: nowrap;
        }
        .total-row td {
            font-weight: bold;
            background-color: #f9fafb;
        }
        .empty-note {
            border: 1px dashed #d1d5db;
            padding: 8px;
            color: #6b7280;
            margin-bottom: 10px;
            font-style: italic;
        }
        .footer {
            position: fixed;
            bottom: -12mm;
            left: 0;
            right: 0;
            font-size: 8px;
            color: #6b7280;
            border-top: 1px solid #e5e7eb;
            padding-top: 4px;
        }
        .footer-right {
            float: right;
        }
        .page-num:after {
            content: counter(page);
        }
        .page-total:after {
            content: counter(pages);
        }
    </style>
</head>
<body>
    <div class="footer">
        <span>Dicetak {{ $printedAt }} WIB</span>
        <span class="footer-right">Halaman <span class="page-num"></span> / <span class="page-total"></span></span>
    </div>

    <div class="header">
        <p class="title">Laporan Kas Karang Taruna RT 001 RW 004</p>
        <p class="subtitle">Periode: {{ $periodLabel }}</p>
    </div>

    <table class="summary-box">
        <tr>
            <td>
                <div class="summary-label">Saldo Awal</div>
                <div class="summary-value">Rp {{ number_format($period['opening'], 0, ',', '.') }}</div>
            </td>
            <td>
                <div class="summary-label">Total Pemasukan</div>
                <div class="summary-value">Rp {{ number_format($period['income'], 0, ',', '.') }}</div>
            </td>
            <td>
                <div class="summary-label">Total Pengeluaran</div>
                <div class="summary-value">Rp {{ number_format($period['expense'], 0, ',', '.') }}</div>
            </td>
            <td>
                <div class="summary-label">Saldo Akhir</div>
                <div class="summary-value">Rp {{ number_format($period['ending'], 0, ',', '.') }}</div>
            </td>
        </tr>
    </table>

    @foreach ($period['months'] as $mData)
        <div class="month-title">{{ $mData['month_name'] }} {{ $mData['year'] }}</div>

        @if ($mData['transactions']->isEmpty())
            <div class="empty-note">Tidak ada transaksi terbit</div>
        @else
            <table class="tx-table">
                <thead>
                    <tr>
                        <th style="width: 13%;">Tanggal</th>
                        <th style="width: 31%;">Keterangan</th>
                        <th style="width: 17%;">Kategori</th>
                        <th class="num" style="width: 13%;">Pemasukan</th>
                        <th class="num" style="width: 13%;">Pengeluaran</th>
                        <th class="num" style="width: 13%;">Saldo berjalan</th>
                    </tr>
                </thead>
                <tbody>
                    @php
                        $running = $mData['opening'];
                    @endphp
                    @foreach ($mData['transactions'] as $tx)
                        @php
                            $amount = (int) $tx->amount;
                            $income = $tx->type === 'income' ? $amount : 0;
                            $expense = $tx->type === 'expense' ? $amount : 0;
                            $running = $running + $income - $expense;
                            $dateText = $tx->transaction_date instanceof \DateTimeInterface
                                ? $tx->transaction_date->format('d/m/Y')
                                : date('d/m/Y', strtotime((string) $tx->transaction_date));
                        @endphp
                        <tr>
                            <td>{{ $dateText }}</td>
                            <td>{{ $tx->description }}</td>
                            <td>{{ $tx->category ? $tx->category->name : '-' }}</td>
                            <td class="num">{{ $income > 0 ? number_format($income, 0, ',', '.') : '-' }}</td>
                            <td class="num">{{ $expense > 0 ? number_format($expense, 0, ',', '.') : '-' }}</td>
                            <td class="num">{{ number_format($running, 0, ',', '.') }}</td>
                        </tr>
                    @endforeach
                    <tr class="total-row">
                        <td colspan="3">Total {{ $mData['month_name'] }} {{ $mData['year'] }}</td>
                        <td class="num">{{ number_format($mData['income'], 0, ',', '.') }}</td>
                        <td class="num">{{ number_format($mData['expense'], 0, ',', '.') }}</td>
                        <td class="num">{{ number_format($mData['ending'], 0, ',', '.') }}</td>
                    </tr>
                </tbody>
            </table>
        @endif
    @endforeach
</body>
</html>
