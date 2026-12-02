<?php

namespace App\Http\Requests\Admin;

use App\Models\OrganizationMember;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $cleanString = fn (?string $val) => $val !== null ? trim(strip_tags($val)) : null;

        $divisionId = $this->input('division_id');
        if ($divisionId === '' || $divisionId === null) {
            $divisionId = null;
        }

        $this->merge([
            'name' => $cleanString($this->input('name')),
            'position' => $cleanString($this->input('position')),
            'tier' => $this->has('tier') ? trim(strtolower((string) $this->input('tier'))) : null,
            'division_id' => $divisionId,
            'division' => $cleanString($this->input('division')),
            'period' => $cleanString($this->input('period')),
            'bio' => $cleanString($this->input('bio')),
        ]);
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'position' => ['required', 'string', 'max:100'],
            'tier' => ['required', 'string', Rule::in(OrganizationMember::TIERS)],
            'division_id' => ['nullable', 'integer', 'exists:organization_divisions,id'],
            'division' => ['nullable', 'string', 'max:100'],
            'period' => ['nullable', 'string', 'max:50'],
            'bio' => ['nullable', 'string', 'max:300'],
            'is_visible' => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $tier = $this->input('tier');
            $divisionId = $this->input('division_id');

            if ($tier === 'anggota' && empty($divisionId)) {
                $validator->errors()->add('division_id', 'Divisi wajib dipilih untuk Anggota Divisi.');
            }

            if ($tier !== null && $tier !== 'anggota' && ! empty($divisionId)) {
                $validator->errors()->add('division_id', 'Selain Anggota Divisi tidak boleh memiliki divisi.');
            }
        });
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Nama pengurus wajib diisi.',
            'name.max' => 'Nama pengurus maksimal 100 karakter.',
            'position.required' => 'Jabatan wajib diisi.',
            'position.max' => 'Jabatan maksimal 100 karakter.',
            'tier.required' => 'Tingkat kepengurusan wajib dipilih.',
            'tier.in' => 'Tingkat kepengurusan tidak valid.',
            'division_id.integer' => 'ID divisi tidak valid.',
            'division_id.exists' => 'Divisi yang dipilih tidak ditemukan.',
            'division.max' => 'Divisi maksimal 100 karakter.',
            'period.max' => 'Periode maksimal 50 karakter.',
            'bio.max' => 'Bio singkat maksimal 300 karakter.',
            'is_visible.boolean' => 'Status tampil di publik harus berupa benar atau salah.',
        ];
    }
}
