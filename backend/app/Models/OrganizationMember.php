<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;

class OrganizationMember extends Model
{
    use HasFactory, SoftDeletes;

    public const TIERS = [
        'pelindung',
        'ketua',
        'pembina',
        'wakil',
        'inti',
        'anggota',
    ];

    protected $fillable = [
        'name',
        'position',
        'tier',
        'division_id',
        'division',
        'period',
        'bio',
        'photo_path',
        'sort_order',
        'is_visible',
    ];

    protected function casts(): array
    {
        return [
            'division_id' => 'integer',
            'sort_order' => 'integer',
            'is_visible' => 'boolean',
        ];
    }

    protected $appends = [
        'photo_url',
    ];

    public function organizationDivision(): BelongsTo
    {
        return $this->belongsTo(OrganizationDivision::class, 'division_id');
    }

    public function getPhotoUrlAttribute(): ?string
    {
        if (! $this->photo_path) {
            return null;
        }

        return Storage::disk('public')->url($this->photo_path);
    }
}
