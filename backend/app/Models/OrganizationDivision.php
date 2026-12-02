<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class OrganizationDivision extends Model
{
    use HasFactory;

    public const VALID_ICON_KEYS = [
        'humas',
        'acara',
        'kesenian',
        'usaha',
        'logistik',
        'lainnya',
    ];

    protected $fillable = [
        'name',
        'icon_key',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
        ];
    }

    public function members(): HasMany
    {
        return $this->hasMany(OrganizationMember::class, 'division_id');
    }
}
