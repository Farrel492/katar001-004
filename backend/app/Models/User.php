<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Database\Eloquent\SoftDeletes;
use App\Enums\UserRole;

#[Fillable(['name', 'email', 'password', 'username', 'role', 'bidang', 'permissions', 'is_active', 'must_change_password', 'last_login_at'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    public const ONLINE_WINDOW_MINUTES = 5;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => \App\Enums\UserRole::class,
            'permissions' => 'array',
            'is_active' => 'boolean',
            'must_change_password' => 'boolean',
            'last_login_at' => 'datetime',
            'last_seen_at' => 'datetime',
            'activity_seen_at' => 'datetime',
        ];
    }

    public function isOnline(): bool
    {
        return $this->last_seen_at !== null
            && $this->last_seen_at->gt(now()->subMinutes(self::ONLINE_WINDOW_MINUTES));
    }

    public function roleString(): string
    {
        return $this->role instanceof \BackedEnum ? $this->role->value : (string) $this->role;
    }

    public function bidangLabel(): ?string
    {
        if (! $this->bidang) {
            return null;
        }

        return config("permissions.bidang.{$this->bidang}");
    }

    /**
     * Daftar izin efektif akun ini.
     * Admin & Superadmin memiliki seluruh izin; Pengurus memakai kolom permissions atau preset bidangnya.
     *
     * @return array<int, string>
     */
    public function effectivePermissions(): array
    {
        $allPermissions = array_keys(config('permissions.permissions', []));
        $role = $this->roleString();

        if (in_array($role, ['admin', 'superadmin'], true)) {
            return $allPermissions;
        }

        if ($role !== 'pengurus') {
            return [];
        }

        if (is_array($this->permissions)) {
            return array_values(array_intersect($allPermissions, $this->permissions));
        }

        if ($this->bidang) {
            $preset = config("permissions.presets.{$this->bidang}", []);
            return array_values(array_intersect($allPermissions, $preset));
        }

        return [];
    }

    public function hasPermission(string $permission): bool
    {
        $role = $this->roleString();

        if (in_array($role, ['admin', 'superadmin'], true)) {
            return true;
        }

        return in_array($permission, $this->effectivePermissions(), true);
    }
}
