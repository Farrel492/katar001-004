<?php

namespace Database\Seeders;

use App\Models\OrganizationDivision;
use Illuminate\Database\Seeder;

class OrganizationDivisionSeeder extends Seeder
{
    /**
     * Seeder 5 divisi baku Karang Taruna tanpa memasukkan nama orang.
     */
    public function run(): void
    {
        $divisions = [
            ['name' => 'Humas', 'icon_key' => 'humas', 'sort_order' => 1],
            ['name' => 'Acara', 'icon_key' => 'acara', 'sort_order' => 2],
            ['name' => 'Kesenian & Olahraga', 'icon_key' => 'kesenian', 'sort_order' => 3],
            ['name' => 'Kewirausahaan Dana & Usaha', 'icon_key' => 'usaha', 'sort_order' => 4],
            ['name' => 'Logistik', 'icon_key' => 'logistik', 'sort_order' => 5],
        ];

        foreach ($divisions as $division) {
            OrganizationDivision::firstOrCreate(
                ['name' => $division['name']],
                [
                    'icon_key' => $division['icon_key'],
                    'sort_order' => $division['sort_order'],
                ]
            );
        }
    }
}
