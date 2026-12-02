<?php

namespace App\Services;

use App\Models\FinanceSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Symfony\Component\HttpFoundation\Cookie;

class FinanceAccessService
{
    public const COOKIE_NAME = 'katar_finance_access';

    /**
     * Cookie berlaku 3 hari sejak terakhir dipakai (geser).
     */
    public const IDLE_DAYS = 3;

    /**
     * Batas mutlak cookie: 14 hari sejak kode pertama kali dimasukkan.
     */
    public const MAX_DAYS = 14;

    private function getSigningKey(): string
    {
        $appKey = (string) config('app.key', '');
        if (str_starts_with($appKey, 'base64:')) {
            $decoded = base64_decode(substr($appKey, 7), true);
            if ($decoded !== false) {
                $appKey = $decoded;
            }
        }

        return $appKey;
    }

    private function computeSignature(int $accessVersion, int $issuedAt, int $lastUsedAt): string
    {
        $payload = "finance-access|{$accessVersion}|{$issuedAt}|{$lastUsedAt}";

        return hash_hmac('sha256', $payload, $this->getSigningKey());
    }

    /**
     * Buat nilai token cookie bertandatangan HMAC dengan versi, waktu awal, dan waktu pakai terakhir.
     */
    public function makeToken(int $accessVersion, int $issuedAt, int $lastUsedAt): string
    {
        $signature = $this->computeSignature($accessVersion, $issuedAt, $lastUsedAt);

        return "{$accessVersion}.{$issuedAt}.{$lastUsedAt}.{$signature}";
    }

    /**
     * Parse dan validasi cookie terhadap HMAC, access_version, idle window (IDLE_DAYS), dan batas mutlak (MAX_DAYS).
     *
     * @return array{access_version:int,issued_at:int,last_used_at:int}|null
     */
    public function parseValidCookie(Request $request, FinanceSetting $settings): ?array
    {
        $raw = $request->cookie(self::COOKIE_NAME);
        if (! is_string($raw) || $raw === '') {
            return null;
        }

        $parts = explode('.', $raw);
        if (count($parts) !== 4) {
            return null;
        }

        [$versionRaw, $issuedRaw, $lastUsedRaw, $sigRaw] = $parts;
        if (! ctype_digit($versionRaw) || ! ctype_digit($issuedRaw) || ! ctype_digit($lastUsedRaw) || $sigRaw === '') {
            return null;
        }

        $version = (int) $versionRaw;
        $issuedAt = (int) $issuedRaw;
        $lastUsedAt = (int) $lastUsedRaw;

        if ($version !== (int) $settings->access_version) {
            return null;
        }

        $expectedSig = $this->computeSignature($version, $issuedAt, $lastUsedAt);
        if (! hash_equals($expectedSig, $sigRaw)) {
            return null;
        }

        $now = Carbon::now()->timestamp;
        if ($issuedAt > $now || $lastUsedAt > $now || $lastUsedAt < $issuedAt) {
            return null;
        }

        $absoluteDeadline = $issuedAt + (self::MAX_DAYS * 86400);
        if ($now >= $absoluteDeadline) {
            return null;
        }

        $idleDeadline = $lastUsedAt + (self::IDLE_DAYS * 86400);
        if ($now >= $idleDeadline) {
            return null;
        }

        return [
            'access_version' => $version,
            'issued_at' => $issuedAt,
            'last_used_at' => $lastUsedAt,
        ];
    }

    public function hasValidCookie(Request $request, FinanceSetting $settings): bool
    {
        return $this->parseValidCookie($request, $settings) !== null;
    }

    /**
     * Pengecekan tunggal akses publik: hanya open, atau code dengan cookie valid.
     */
    public function isUnlocked(Request $request, FinanceSetting $settings): bool
    {
        return match ($settings->public_mode) {
            'open' => true,
            'code' => $this->hasValidCookie($request, $settings),
            default => false,
        };
    }

    /**
     * Buat cookie baru saat kode warga dimasukkan.
     */
    public function makeAccessCookie(Request $request, FinanceSetting $settings): Cookie
    {
        $now = Carbon::now()->timestamp;

        return $this->buildCookieObject($request, (int) $settings->access_version, $now, $now);
    }

    /**
     * Perbarui waktu pakai terakhir sambil mempertahankan waktu awal (issuedAt) dan batas mutlak MAX_DAYS.
     */
    public function refreshAccessCookieIfNeeded(Request $request, FinanceSetting $settings): ?Cookie
    {
        if ($settings->public_mode !== 'code') {
            return null;
        }

        $parsed = $this->parseValidCookie($request, $settings);
        if ($parsed === null) {
            return null;
        }

        $now = Carbon::now()->timestamp;

        return $this->buildCookieObject($request, (int) $settings->access_version, $parsed['issued_at'], $now);
    }

    /**
     * Buat cookie kedaluwarsa untuk menghapus akses pada perangkat ini.
     */
    public function makeExpiredCookie(Request $request): Cookie
    {
        return Cookie::create(
            name: self::COOKIE_NAME,
            value: '',
            expire: 1,
            path: '/',
            domain: null,
            secure: $request->isSecure(),
            httpOnly: true,
            raw: false,
            sameSite: Cookie::SAMESITE_LAX,
        );
    }

    private function buildCookieObject(Request $request, int $accessVersion, int $issuedAt, int $lastUsedAt): Cookie
    {
        $token = $this->makeToken($accessVersion, $issuedAt, $lastUsedAt);
        $idleExpiry = $lastUsedAt + (self::IDLE_DAYS * 86400);
        $maxExpiry = $issuedAt + (self::MAX_DAYS * 86400);
        $expiresAt = min($idleExpiry, $maxExpiry);

        return Cookie::create(
            name: self::COOKIE_NAME,
            value: $token,
            expire: $expiresAt,
            path: '/',
            domain: null,
            secure: $request->isSecure(),
            httpOnly: true,
            raw: false,
            sameSite: Cookie::SAMESITE_LAX,
        );
    }
}
