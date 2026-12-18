<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateFinanceSettingsRequest;
use App\Models\FinanceSetting;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Validation\ValidationException;

class FinanceSettingController extends Controller
{
    private function formatSettings(FinanceSetting $settings): array
    {
        $openingDate = $settings->opening_date instanceof \DateTimeInterface
            ? $settings->opening_date->format('Y-m-d')
            : (string) $settings->opening_date;

        $plainCode = $settings->getPlainAccessCode();

        return [
            'id' => $settings->id,
            'opening_balance' => (int) $settings->opening_balance,
            'opening_date' => $openingDate,
            'public_mode' => $settings->public_mode,
            'access_code' => $plainCode,
            'access_code_display' => FinanceSetting::formatAccessCodeDisplay($plainCode),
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

    public function updateCustomCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'min:6', 'max:32', 'regex:/^[A-Za-z0-9-]+$/'],
        ], [
            'code.required' => 'Kode akses wajib diisi.',
            'code.min' => 'Kode akses minimal 6 karakter.',
            'code.max' => 'Kode akses maksimal 32 karakter.',
            'code.regex' => 'Kode akses hanya boleh berisi huruf, angka, dan tanda hubung tanpa spasi.',
        ]);

        $normalized = FinanceSetting::normalizeAccessCode($validated['code']);

        if (strlen($normalized) < 6) {
            throw ValidationException::withMessages([
                'code' => ['Kode akses minimal harus memiliki 6 huruf atau angka.'],
            ]);
        }

        $banned = [
            '123456', '1234567', '12345678', '123456789', '1234567890',
            '654321', '000000', '111111', '222222', '333333', '444444',
            '555555', '666666', '777777', '888888', '999999',
            'PASSWORD', 'KATAR', 'KATAR123', 'KATAR01', 'KARANGTARUNA',
            'QWERTY', 'QWERTY123', 'ADMIN', 'ADMIN123', 'RAHASIA', 'WARGA', 'WARGA123',
            'RT001', 'RW004',
        ];

        if (in_array($normalized, $banned, true) || preg_match('/^(.)\1+$/', $normalized) === 1) {
            throw ValidationException::withMessages([
                'code' => ['Kode akses terlalu umum atau mudah ditebak. Gunakan kombinasi lain.'],
            ]);
        }

        $hasLetter = preg_match('/[A-Z]/', $normalized) === 1;
        $hasDigit = preg_match('/[0-9]/', $normalized) === 1;
        $len = strlen($normalized);

        if (($len >= 10 && $hasLetter && $hasDigit) || $len >= 12) {
            $strength = 'strong';
        } elseif ($len >= 8 || ($len >= 6 && $hasLetter && $hasDigit)) {
            $strength = 'ok';
        } else {
            $strength = 'weak';
        }

        $settings = FinanceSetting::getSettings();
        $oldVersion = (int) $settings->access_version;
        $newVersion = $oldVersion + 1;

        $settings->forceFill([
            'access_code' => Crypt::encryptString($normalized),
            'access_version' => $newVersion,
            'access_code_created_at' => now(),
            'updated_by' => $request->user()->id,
        ])->save();

        AuditLogger::log($request->user(), 'finance_access_code_changed', $request, [
            'old_version' => $oldVersion,
            'new_version' => $newVersion,
            'mode' => 'custom',
        ]);

        $settings->load('updater:id,name,username');

        return response()->json(array_merge($this->formatSettings($settings), [
            'strength' => $strength,
            'message' => 'Kode akses warga kustom berhasil disimpan. Warga harus memasukkan kode baru.',
        ]));
    }
}
