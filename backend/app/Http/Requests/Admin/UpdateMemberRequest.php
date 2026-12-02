<?php

namespace App\Http\Requests\Admin;

use App\Models\OrganizationMember;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $cleanString = fn (?string $val) => $val !== null ? trim(strip_tags($val)) : null;

        $updates = [];
        foreach (['name', 'position', 'division', 'period', 'bio'] as $field) {
            if ($this->has($field)) {
                $updates[$field] = $cleanString($this->input($field));
            }
        }

        if ($this->has('tier')) {
            $updates['tier'] = trim(strtolower((string) $this->input('tier')));
        }

        if ($this->has('division_id')) {
            $div = $this->input('division_id');
            $updates['division_id'] = ($div === '' || $div === null) ? null : $div;
        }

        if (! empty($updates)) {
            $this->merge($updates);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'position' => ['sometimes', 'required', 'string', 'max:100'],
            'tier' => ['sometimes', 'required', 'string', Rule::in(OrganizationMember::TIERS)],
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
            /** @var OrganizationMember|null $member */
            $member = $this->route('member');
            $effectiveTier = $this->has('tier')
                ? $this->input('tier')
                : ($member?->tier ?? 'anggota');

            $effectiveDivisionId = $this->has('division_id')
                ? $this->input('division_id')
                : ($this->has('tier') && $effectiveTier !== 'anggota' ? null : $member?->division_id);

            if ($effectiveTier === 'anggota' && empty($effectiveDivisionId)) {
                $validator->errors()->add('division_id', 'Divisi wajib dipilih untuk Anggota Divisi.');
            }

            if ($effectiveTier !== 'anggota' && $this->has('division_id') && ! empty($this->input('division_id'))) {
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
