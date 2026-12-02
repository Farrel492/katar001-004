<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateFinanceSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'opening_balance' => ['sometimes', 'required', 'integer'],
            'opening_date' => ['sometimes', 'required', 'date'],
            'public_mode' => ['sometimes', 'required', Rule::in(['open', 'code', 'hidden'])],
        ];
    }

    public function messages(): array
    {
        return [
            'opening_balance.required' => 'Saldo awal kas wajib diisi.',
            'opening_balance.integer' => 'Saldo awal harus berupa bilangan bulat Rupiah.',
            'opening_date.required' => 'Tanggal saldo awal wajib diisi.',
            'opening_date.date' => 'Format tanggal saldo awal tidak valid.',
            'public_mode.required' => 'Mode tampilan publik wajib dipilih.',
            'public_mode.in' => 'Mode tampilan publik harus terbuka, kode warga, atau disembunyikan.',
        ];
    }
}
