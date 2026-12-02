<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\OrganizationDivision;
use App\Models\OrganizationMember;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class DivisionController extends Controller
{
    public function index(): JsonResponse
    {
        $divisions = OrganizationDivision::query()
            ->withCount('members')
            ->orderBy('sort_order', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        return response()->json([
            'data' => $divisions->map(fn (OrganizationDivision $div) => $this->formatDivision($div)),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge([
            'name' => trim(strip_tags((string) $request->input('name', ''))),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:organization_divisions,name'],
            'icon_key' => ['nullable', 'string', Rule::in(OrganizationDivision::VALID_ICON_KEYS)],
        ], [
            'name.required' => 'Nama divisi wajib diisi.',
            'name.max' => 'Nama divisi maksimal 100 karakter.',
            'name.unique' => 'Nama divisi sudah digunakan.',
            'icon_key.in' => 'Ikon divisi tidak valid.',
        ]);

        $nextOrder = ((int) OrganizationDivision::max('sort_order')) + 1;

        $division = OrganizationDivision::create([
            'name' => $validated['name'],
            'icon_key' => $validated['icon_key'] ?? 'lainnya',
            'sort_order' => $nextOrder,
        ]);

        AuditLogger::log($request->user(), 'division_created', $request, [
            'division_id' => $division->id,
            'name' => $division->name,
        ]);

        $division->loadCount('members');

        return response()->json([
            'data' => $this->formatDivision($division),
            'message' => 'Divisi baru berhasil ditambahkan.',
        ], 201);
    }

    public function update(Request $request, OrganizationDivision $division): JsonResponse
    {
        if ($request->has('name')) {
            $request->merge([
                'name' => trim(strip_tags((string) $request->input('name', ''))),
            ]);
        }

        $validated = $request->validate([
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:100',
                Rule::unique('organization_divisions', 'name')->ignore($division->id),
            ],
            'icon_key' => ['nullable', 'string', Rule::in(OrganizationDivision::VALID_ICON_KEYS)],
        ], [
            'name.required' => 'Nama divisi wajib diisi.',
            'name.max' => 'Nama divisi maksimal 100 karakter.',
            'name.unique' => 'Nama divisi sudah digunakan.',
            'icon_key.in' => 'Ikon divisi tidak valid.',
        ]);

        $oldName = $division->name;
        DB::transaction(function () use ($division, $validated, $oldName) {
            $division->fill($validated);
            $division->save();

            if (array_key_exists('name', $validated) && $division->name !== $oldName) {
                OrganizationMember::where('division_id', $division->id)
                    ->update(['division' => $division->name]);
            }
        });

        AuditLogger::log($request->user(), 'division_updated', $request, [
            'division_id' => $division->id,
            'name' => $division->name,
        ]);

        $division->refresh();
        $division->loadCount('members');

        return response()->json([
            'data' => $this->formatDivision($division),
            'message' => 'Divisi berhasil diperbarui.',
        ]);
    }

    public function destroy(Request $request, OrganizationDivision $division): JsonResponse
    {
        $memberCount = $division->members()->count();
        $moveToId = $request->input('move_to_division_id');
        if ($moveToId === '' || $moveToId === null) {
            $moveToId = null;
        }

        if ($memberCount > 0 && $moveToId === null) {
            throw ValidationException::withMessages([
                'move_to_division_id' => [
                    'Divisi ini masih memiliki anggota. Pindahkan anggota ke divisi lain terlebih dahulu.',
                ],
            ]);
        }

        $targetDivision = null;
        if ($moveToId !== null) {
            $validated = $request->validate([
                'move_to_division_id' => ['integer', 'exists:organization_divisions,id'],
            ], [
                'move_to_division_id.integer' => 'Divisi tujuan tidak valid.',
                'move_to_division_id.exists' => 'Divisi tujuan tidak ditemukan.',
            ]);

            if ((int) $validated['move_to_division_id'] === $division->id) {
                throw ValidationException::withMessages([
                    'move_to_division_id' => ['Divisi tujuan tidak boleh sama dengan divisi yang akan dihapus.'],
                ]);
            }

            $targetDivision = OrganizationDivision::findOrFail((int) $validated['move_to_division_id']);
        }

        $divId = $division->id;
        $divName = $division->name;

        DB::transaction(function () use ($division, $targetDivision, $memberCount) {
            if ($targetDivision && $memberCount > 0) {
                $nextOrder = (int) OrganizationMember::where('tier', 'anggota')
                    ->where('division_id', $targetDivision->id)
                    ->max('sort_order');

                $membersToMove = OrganizationMember::where('division_id', $division->id)
                    ->orderBy('sort_order', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                foreach ($membersToMove as $m) {
                    $nextOrder++;
                    $m->update([
                        'division_id' => $targetDivision->id,
                        'division' => $targetDivision->name,
                        'sort_order' => $nextOrder,
                    ]);
                }
            }

            $division->delete();
        });

        AuditLogger::log($request->user(), 'division_deleted', $request, [
            'division_id' => $divId,
            'name' => $divName,
            'moved_to_division_id' => $targetDivision?->id,
            'moved_members_count' => $targetDivision ? $memberCount : 0,
        ]);

        return response()->json([
            'message' => $targetDivision && $memberCount > 0
                ? "Divisi berhasil dihapus dan {$memberCount} anggota dipindahkan ke {$targetDivision->name}."
                : 'Divisi berhasil dihapus.',
        ]);
    }

    public function reorder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['required', 'integer', 'distinct', 'exists:organization_divisions,id'],
        ], [
            'ids.required' => 'Daftar urutan divisi wajib dikirim.',
            'ids.*.exists' => 'Salah satu ID divisi tidak ditemukan.',
        ]);

        $ids = $validated['ids'];
        DB::transaction(function () use ($ids) {
            foreach ($ids as $index => $id) {
                OrganizationDivision::where('id', $id)->update(['sort_order' => $index + 1]);
            }
        });

        AuditLogger::log($request->user(), 'division_reordered', $request, [
            'count' => count($ids),
            'ids' => $ids,
        ]);

        $divisions = OrganizationDivision::query()
            ->withCount('members')
            ->orderBy('sort_order', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        return response()->json([
            'data' => $divisions->map(fn (OrganizationDivision $div) => $this->formatDivision($div)),
            'message' => 'Urutan divisi berhasil disimpan.',
        ]);
    }

    private function formatDivision(OrganizationDivision $division): array
    {
        return [
            'id' => $division->id,
            'name' => $division->name,
            'icon_key' => $division->icon_key,
            'sort_order' => (int) $division->sort_order,
            'members_count' => (int) ($division->members_count ?? 0),
        ];
    }
}
