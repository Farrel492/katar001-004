<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\OrganizationDivision;
use App\Models\OrganizationMember;
use App\Models\OrganizationProfile;
use Illuminate\Http\JsonResponse;

class ProfileController extends Controller
{
    /**
     * Tampilkan profil organisasi untuk publik (tanpa field internal seperti updated_by / logo_path).
     */
    public function profile(): JsonResponse
    {
        $profile = OrganizationProfile::first();

        if (! $profile) {
            return response()->json([
                'data' => null,
            ])->header('Cache-Control', 'public, max-age=60');
        }

        return response()->json([
            'data' => [
                'name' => $profile->name,
                'short_name' => $profile->short_name,
                'tagline' => $profile->tagline,
                'about' => $profile->about,
                'history' => $profile->history,
                'vision' => $profile->vision,
                'missions' => $profile->missions ?? [],
                'values' => $profile->values ?? [],
                'address' => $profile->address,
                'region_label' => $profile->region_label,
                'whatsapp' => $profile->whatsapp,
                'email' => $profile->email,
                'instagram' => $profile->instagram,
                'facebook' => $profile->facebook,
                'youtube' => $profile->youtube,
                'logo_url' => $profile->logo_url,
                'updated_at' => $profile->updated_at?->toIso8601String(),
            ],
        ])->header('Cache-Control', 'public, max-age=60');
    }

    /**
     * Tampilkan daftar pengurus publik terkelompok per tingkat & divisi
     * (hanya is_visible = true dan belum dihapus), tanpa kontak pribadi atau field internal.
     */
    public function members(): JsonResponse
    {
        $visibleMembers = OrganizationMember::query()
            ->where('is_visible', true)
            ->orderBy('sort_order', 'asc')
            ->orderBy('id', 'asc')
            ->get(['name', 'position', 'tier', 'division_id', 'division', 'period', 'bio', 'photo_path']);

        $divisions = OrganizationDivision::query()
            ->orderBy('sort_order', 'asc')
            ->orderBy('id', 'asc')
            ->get(['id', 'name', 'icon_key']);

        $divisionNameMap = $divisions->pluck('name', 'id');

        $formatPublicMember = fn (OrganizationMember $member): array => [
            'name' => $member->name,
            'position' => $member->position,
            'tier' => $member->tier ?? 'anggota',
            'division_id' => $member->division_id,
            'division' => $member->division_id
                ? ($divisionNameMap->get($member->division_id) ?? $member->division)
                : $member->division,
            'period' => $member->period,
            'bio' => $member->bio,
            'photo_url' => $member->photo_url,
        ];

        $byTier = [
            'pelindung' => [],
            'ketua' => [],
            'pembina' => [],
            'wakil' => [],
            'inti' => [],
        ];

        $membersByDivision = [];

        foreach ($visibleMembers as $member) {
            $tier = $member->tier ?? 'anggota';
            if (array_key_exists($tier, $byTier)) {
                $byTier[$tier][] = $formatPublicMember($member);
            } elseif ($tier === 'anggota' && $member->division_id !== null) {
                $membersByDivision[(int) $member->division_id][] = $formatPublicMember($member);
            }
        }

        $groupedDivisions = $divisions->map(fn (OrganizationDivision $div) => [
            'id' => $div->id,
            'name' => $div->name,
            'icon_key' => $div->icon_key,
            'members' => $membersByDivision[$div->id] ?? [],
        ])->values()->all();

        return response()->json([
            'pelindung' => $byTier['pelindung'],
            'ketua' => $byTier['ketua'],
            'pembina' => $byTier['pembina'],
            'wakil' => $byTier['wakil'],
            'inti' => $byTier['inti'],
            'divisions' => $groupedDivisions,
        ])->header('Cache-Control', 'public, max-age=60');
    }
}
