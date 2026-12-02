<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateFinanceSettingsRequest;
use App\Models\FinanceSetting;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;

class FinanceSettingController extends Controller
{
    private function formatSettings(FinanceSetting $settings): array
    {
        $openingDate = $settings->opening_date instanceof \DateTimeInterface
            ? $settings->opening_date->format('Y-m-d')
            : (string) $settings->opening_date;

        return [
            'id' => $settings->id,
            'opening_balance' => (int) $settings->opening_balance,
            'opening_date' => $openingDate,
            'public_mode' => $settings->public_mode,
            'access_code' => $settings->getPlainAccessCode(),
            'access_version' => (int) $settings->access_version,
            'access_code_created_at' => $settings->access_code_created_at?->toIso8601String(),
            'updated_by' => $settings->updated_by,
            'updater' => $settings->updater,
            'updated_at' => $settings->updated_at,
        ];
    }

    public function show(): JsonResponse
    {
        $settings = FinanceSetting::getSettings();
        $settings->load('updater:id,name,username');

        return response()->json($this->formatSettings($settings));
    }

    public function update(UpdateFinanceSettingsRequest $request): JsonResponse
    {
        $settings = FinanceSetting::getSettings();
        $oldBalance = (int) $settings->opening_balance;
        $oldDate = is_string($settings->opening_date)
            ? $settings->opening_date
            : $settings->opening_date->toDateString();
        $oldMode = (string) $settings->public_mode;

        $validated = $request->validated();
        $validated['updated_by'] = $request->user()->id;

        $settings->update($validated);
        $settings->refresh();
        $settings->load('updater:id,name,username');

        if (array_key_exists('opening_balance', $validated) || array_key_exists('opening_date', $validated)) {
            $newDate = is_string($settings->opening_date)
                ? $settings->opening_date
                : $settings->opening_date->toDateString();

            AuditLogger::log($request->user(), 'finance_opening_changed', $request, [
                'old_balance' => $oldBalance,
                'new_balance' => (int) $settings->opening_balance,
                'old_date' => $oldDate,
                'new_date' => $newDate,
            ]);
        }

        if (array_key_exists('public_mode', $validated) && $validated['public_mode'] !== $oldMode) {
            AuditLogger::log($request->user(), 'finance_public_mode_changed', $request, [
                'old_mode' => $oldMode,
                'new_mode' => $settings->public_mode,
            ]);
        }

        return response()->json($this->formatSettings($settings));
    }

    public function regenerateCode(Request $request): JsonResponse
    {
        $settings = FinanceSetting::getSettings();
        $oldVersion = (int) $settings->access_version;
        $newVersion = $oldVersion + 1;
        $newPlainCode = FinanceSetting::generateAccessCode();

        $settings->forceFill([
            'access_code' => Crypt::encryptString($newPlainCode),
            'access_version' => $newVersion,
            'access_code_created_at' => now(),
            'updated_by' => $request->user()->id,
        ])->save();

        // Catat audit tanpa menyimpan kode akses ke metadata
        AuditLogger::log($request->user(), 'finance_access_code_regenerated', $request, [
            'old_version' => $oldVersion,
            'new_version' => $newVersion,
        ]);

        $settings->load('updater:id,name,username');

        return response()->json(array_merge($this->formatSettings($settings), [
            'message' => 'Kode akses warga baru berhasil dibuat. Warga harus memasukkan kode baru.',
        ]));
    }
}
