<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\FinanceCategory;
use App\Models\FinanceSetting;
use App\Models\FinanceTransaction;
use App\Services\FinanceAccessService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class FinanceController extends Controller
{
    public function __construct(
        private readonly FinanceAccessService $accessService,
    ) {}

    private function noStoreJson(mixed $data, int $status = 200): JsonResponse
    {
        return response()->json($data, $status)
            ->header('Cache-Control', 'private, no-store')
            ->header('Vary', 'Cookie');
    }

    private function withRefreshedAccess(Request $request, FinanceSetting $settings, JsonResponse $response): JsonResponse
    {
        $refreshedCookie = $this->accessService->refreshAccessCookieIfNeeded($request, $settings);
        if ($refreshedCookie !== null) {
            $response->withCookie($refreshedCookie);
        }

        return $response;
    }

    private function denyIfLocked(Request $request, FinanceSetting $settings): ?JsonResponse
    {
        if ($settings->public_mode === 'hidden') {
            return $this->noStoreJson(['mode' => 'hidden'], 403);
        }

        if (! $this->accessService->isUnlocked($request, $settings)) {
            return $this->noStoreJson([
                'mode' => 'code',
                'locked' => true,
            ], 403);
        }

        return null;
    }

    public function status(Request $request): JsonResponse
    {
        $settings = FinanceSetting::getSettings();
        $unlocked = $this->accessService->isUnlocked($request, $settings);

        $response = $this->noStoreJson([
            'mode' => $settings->public_mode,
            'unlocked' => $unlocked,
        ]);

        return $unlocked
            ? $this->withRefreshedAccess($request, $settings, $response)
            : $response;
    }

    public function unlock(Request $request): JsonResponse
    {
        $request->validate([
            'code' => ['required', 'string', 'max:32'],
        ], [
            'code.required' => 'Kode akses wajib diisi.',
        ]);

        $settings = FinanceSetting::getSettings();

        if ($settings->public_mode === 'hidden') {
            return $this->noStoreJson([
                'mode' => 'hidden',
                'message' => 'Laporan keuangan tidak ditampilkan untuk umum.',
            ], 403);
        }

        $inputCode = FinanceSetting::normalizeAccessCode((string) $request->input('code'));
        $expectedCode = FinanceSetting::normalizeAccessCode($settings->getPlainAccessCode());

        if ($settings->public_mode === 'code' && ! hash_equals($expectedCode, $inputCode)) {
            return $this->noStoreJson([
                'message' => 'Kode akses tidak valid.',
            ], 403);
        }

        $cookie = $this->accessService->makeAccessCookie($request, $settings);

        return $this->noStoreJson([
            'mode' => $settings->public_mode,
            'unlocked' => true,
            'message' => 'Akses laporan keuangan dibuka.',
        ])->withCookie($cookie);
    }

    public function lock(Request $request): JsonResponse
    {
        $expiredCookie = $this->accessService->makeExpiredCookie($request);

        return $this->noStoreJson([
            'locked' => true,
            'message' => 'Laporan keuangan dikunci kembali pada perangkat ini.',
        ])->withCookie($expiredCookie);
    }

    public function summary(Request $request): JsonResponse
    {
        $settings = FinanceSetting::getSettings();
        if ($locked = $this->denyIfLocked($request, $settings)) {
            return $locked;
        }

        $currentYear = (int) Carbon::now('Asia/Jakarta')->year;
        $year = (int) $request->query('year', $currentYear);

        $openingBalance = (int) $settings->opening_balance;
        $openingDate = $settings->opening_date instanceof \DateTimeInterface
            ? $settings->opening_date->format('Y-m-d')
            : (string) $settings->opening_date;

        // Daftar tahun yang memiliki transaksi terbit + tahun berjalan (lintas SQLite & MySQL)
        $publishedDates = FinanceTransaction::where('status', 'published')
            ->select('transaction_date')
            ->distinct()
            ->pluck('transaction_date');

        $yearSet = [$currentYear => true];
        foreach ($publishedDates as $dateVal) {
            $dateStr = $dateVal instanceof \DateTimeInterface
                ? $dateVal->format('Y-m-d')
                : (string) $dateVal;
            $y = (int) substr($dateStr, 0, 4);
            if ($y >= 2000) {
                $yearSet[$y] = true;
            }
        }
        $availableYears = array_keys($yearSet);
        rsort($availableYears);

        // Total seluruh transaksi published (semua waktu)
        $totalIncomeAll = (int) FinanceTransaction::where('status', 'published')
            ->where('type', 'income')
            ->sum('amount');

        $totalExpenseAll = (int) FinanceTransaction::where('status', 'published')
            ->where('type', 'expense')
            ->sum('amount');

        // Saldo Saat Ini = saldo awal + total pemasukan - total pengeluaran
        $currentBalance = $openingBalance + $totalIncomeAll - $totalExpenseAll;

        // Transaksi published di tahun yang diminta
        $yearTransactions = FinanceTransaction::where('status', 'published')
            ->whereYear('transaction_date', $year)
            ->get();

        $totalIncomeYear = (int) $yearTransactions->where('type', 'income')->sum('amount');
        $totalExpenseYear = (int) $yearTransactions->where('type', 'expense')->sum('amount');
        $netYear = $totalIncomeYear - $totalExpenseYear;

        // Rincian per bulan (1 - 12)
        $monthly = [];
        for ($m = 1; $m <= 12; $m++) {
            $monthPad = str_pad((string) $m, 2, '0', STR_PAD_LEFT);
            $prefix = "{$year}-{$monthPad}";

            $mTx = $yearTransactions->filter(function ($tx) use ($prefix) {
                $dateStr = is_string($tx->transaction_date) ? $tx->transaction_date : $tx->transaction_date->toDateString();

                return str_starts_with($dateStr, $prefix);
            });

            $inc = (int) $mTx->where('type', 'income')->sum('amount');
            $exp = (int) $mTx->where('type', 'expense')->sum('amount');

            $monthly[] = [
                'month' => $m,
                'income' => $inc,
                'expense' => $exp,
                'net' => $inc - $exp,
            ];
        }

        // Rincian per kategori untuk tahun ini
        $categories = FinanceCategory::all()->keyBy('id');

        $byCategoryIncome = [];
        $byCategoryExpense = [];

        $groupedCategory = $yearTransactions->groupBy('category_id');
        foreach ($groupedCategory as $catId => $txs) {
            $cat = $categories->get($catId);
            $catName = $cat ? $cat->name : 'Lainnya';
            $type = $cat ? $cat->type : ($txs->first()->type ?? 'expense');
            $sum = (int) $txs->sum('amount');

            $item = [
                'category_id' => $catId,
                'name' => $catName,
                'total' => $sum,
            ];

            if ($type === 'income') {
                $byCategoryIncome[] = $item;
            } else {
                $byCategoryExpense[] = $item;
            }
        }

        usort($byCategoryIncome, fn ($a, $b) => $b['total'] <=> $a['total']);
        usort($byCategoryExpense, fn ($a, $b) => $b['total'] <=> $a['total']);

        // Waktu publish transaksi terbit paling baru (null bila belum ada)
        $rawLastPublished = FinanceTransaction::where('status', 'published')
            ->max('published_at');
        $lastPublishedAt = $rawLastPublished
            ? Carbon::parse($rawLastPublished)->toIso8601String()
            : null;

        $response = $this->noStoreJson([
            'opening_balance' => $openingBalance,
            'opening_date' => $openingDate,
            'total_income' => $totalIncomeAll,
            'total_expense' => $totalExpenseAll,
            'balance' => $currentBalance,
            'last_published_at' => $lastPublishedAt,
            'year' => $year,
            'available_years' => $availableYears,
            'total_income_year' => $totalIncomeYear,
            'total_expense_year' => $totalExpenseYear,
            'net_year' => $netYear,
            'monthly' => $monthly,
            'by_category' => [
                'income' => $byCategoryIncome,
                'expense' => $byCategoryExpense,
            ],
        ]);

        return $this->withRefreshedAccess($request, $settings, $response);
    }

    public function transactions(Request $request): JsonResponse
    {
        $settings = FinanceSetting::getSettings();
        if ($locked = $this->denyIfLocked($request, $settings)) {
            return $locked;
        }

        $query = FinanceTransaction::query()
            ->where('status', 'published')
            ->with('category:id,name,type');

        if ($request->filled('month')) {
            $month = trim($request->query('month')); // format YYYY-MM atau YYYY
            $query->where('transaction_date', 'like', "{$month}%");
        }

        if ($request->filled('type')) {
            $query->where('type', $request->query('type'));
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', $request->query('category_id'));
        }

        $paginated = $query->orderBy('transaction_date', 'desc')
            ->orderBy('id', 'desc')
            ->paginate(20);

        $paginated->getCollection()->transform(function ($item) {
            return [
                'id' => $item->id,
                'transaction_date' => is_string($item->transaction_date) ? $item->transaction_date : $item->transaction_date->toDateString(),
                'type' => $item->type,
                'category' => $item->category ? $item->category->name : '-',
                'category_id' => $item->category_id,
                'amount' => (int) $item->amount,
                'description' => $item->description,
                'counterparty_label' => $item->counterparty_public ? $item->counterparty : ($item->counterparty ? 'Warga/Donatur' : null),
                'is_correction' => $item->corrects_id !== null,
                'corrects_id' => $item->corrects_id,
                'correction_reason' => $item->correction_reason,
            ];
        });

        return $this->withRefreshedAccess($request, $settings, $this->noStoreJson($paginated));
    }

    public function categories(Request $request): JsonResponse
    {
        $settings = FinanceSetting::getSettings();
        if ($locked = $this->denyIfLocked($request, $settings)) {
            return $locked;
        }

        $categories = FinanceCategory::where('is_active', true)
            ->select('id', 'name', 'type')
            ->orderBy('type')
            ->orderBy('name')
            ->get();

        return $this->withRefreshedAccess($request, $settings, $this->noStoreJson($categories));
    }
}
