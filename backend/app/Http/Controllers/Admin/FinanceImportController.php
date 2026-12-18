<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AuditLogger;
use App\Services\FinanceExcelImporter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class FinanceImportController extends Controller
{
    public function __construct(
        private readonly FinanceExcelImporter $importer,
    ) {}

    public function template(): Response
    {
        $binary = $this->importer->generateTemplate();

        return response($binary, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="template-impor-kas-karang-taruna.xlsx"',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function preview(Request $request): JsonResponse
    {
        $request->validate([
            'file' => [
                'required',
                'file',
                'mimes:xlsx',
                'mimetypes:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'max:2048',
            ],
        ], [
            'file.required' => 'Berkas Excel (.xlsx) wajib dipilih.',
            'file.file' => 'Unggahan harus berupa berkas yang valid.',
            'file.mimes' => 'Format berkas harus .xlsx.',
            'file.mimetypes' => 'Tipe berkas harus Excel (.xlsx).',
            'file.max' => 'Ukuran berkas maksimal 2 MB.',
        ]);

        $result = $this->importer->preview($request->file('file'), (int) $request->user()->id);

        return response()->json($result);
    }

    public function commit(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'max:100'],
        ], [
            'token.required' => 'Token pratinjau impor wajib disertakan.',
        ]);

        $result = $this->importer->commit($validated['token'], (int) $request->user()->id);

        AuditLogger::log($request->user(), 'finance_imported', $request, [
            'created' => $result['created'],
            'skipped' => $result['skipped'],
            'filename' => $result['filename'],
        ]);

        return response()->json([
            'message' => "{$result['created']} transaksi berhasil diimpor sebagai draf.",
            'created' => $result['created'],
            'skipped' => $result['skipped'],
        ]);
    }
}
