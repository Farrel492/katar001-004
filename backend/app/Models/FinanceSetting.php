<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Crypt;

class FinanceSetting extends Model
{
    use HasFactory;

    /**
     * Alfabet kode akses warga tanpa karakter mirip (0/O, 1/I/L).
     */
    private const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    private const CODE_LENGTH = 8;

    protected $fillable = [
        'opening_balance',
        'opening_date',
        'public_mode',
        'access_code',
        'access_version',
        'access_code_created_at',
        'updated_by',
    ];

    protected $hidden = [
        'access_code',
    ];

    protected $casts = [
        'opening_balance' => 'integer',
        'opening_date' => 'date:Y-m-d',
        'access_version' => 'integer',
        'access_code_created_at' => 'datetime',
    ];

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    /**
     * Buat kode akses acak 8 karakter yang mudah dibaca warga.
     */
    public static function generateAccessCode(): string
    {
        $alphabet = self::CODE_ALPHABET;
        $maxIndex = strlen($alphabet) - 1;
        $code = '';

        for ($i = 0; $i < self::CODE_LENGTH; $i++) {
            $code .= $alphabet[random_int(0, $maxIndex)];
        }

        return $code;
    }

    /**
     * Normalisasi kode akses untuk perbandingan (huruf besar, tanpa tanda hubung).
     */
    public static function normalizeAccessCode(string $code): string
    {
        return strtoupper(str_replace('-', '', trim($code)));
    }

    /**
     * Format tampilan XXXX-XXXX untuk kode 8 karakter.
     */
    public static function formatAccessCodeDisplay(string $code): string
    {
        $clean = trim($code);
        if (strlen($clean) === 8 && ! str_contains($clean, '-')) {
            return substr($clean, 0, 4) . '-' . substr($clean, 4, 4);
        }

        return $clean;
    }

    /**
     * Ambil kode akses dalam bentuk teks biasa untuk admin/validasi.
     */
    public function getPlainAccessCode(): string
    {
        if (! empty($this->access_code)) {
            try {
                return Crypt::decryptString($this->access_code);
            } catch (\Throwable) {
                // Jika gagal dekripsi (misal data lama/rusak), regenerasi otomatis
            }
        }

        $plain = static::generateAccessCode();
        $this->forceFill([
            'access_code' => Crypt::encryptString($plain),
            'access_version' => max(1, (int) $this->access_version),
            'access_code_created_at' => $this->access_code_created_at ?? now(),
        ])->save();

        return $plain;
    }

    /**
     * Dapatkan baris pengaturan keuangan (singleton).
     */
    public static function getSettings(): static
    {
        $settings = static::first();

        if (! $settings) {
            return static::create([
                'opening_balance' => 0,
                'opening_date' => now()->startOfYear()->toDateString(),
                'public_mode' => 'code',
                'access_code' => Crypt::encryptString(static::generateAccessCode()),
                'access_version' => 1,
                'access_code_created_at' => now(),
            ]);
        }

        if (empty($settings->access_code)) {
            $settings->forceFill([
                'access_code' => Crypt::encryptString(static::generateAccessCode()),
                'access_version' => max(1, (int) $settings->access_version),
                'access_code_created_at' => $settings->access_code_created_at ?? now(),
            ])->save();
        }

        return $settings;
    }
}
