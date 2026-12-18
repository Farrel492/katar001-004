import { Select } from '@/components/ui';
import type { UserOptions } from '@/lib/api';

export interface RoleFieldsValue {
  role: 'admin' | 'pengurus';
  bidang: string;
  perms: string[];
}

interface Props {
  value: RoleFieldsValue;
  onChange: (next: RoleFieldsValue) => void;
  options: UserOptions | null;
  errors?: Record<string, string[]>;
  roleDisabled?: boolean;
  roleHelper?: string;
}

/** Mengubah daftar izin menjadi null bila sama dengan paket bidang (backend memakai paket bawaan). */
export function permsPayload(value: RoleFieldsValue, options: UserOptions | null): string[] | null {
  if (value.role !== 'pengurus') return null;
  const preset = options?.presets[value.bidang] ?? [];
  const same = preset.length === value.perms.length && preset.every((p) => value.perms.includes(p));
  return same ? null : value.perms;
}

export function UserRoleFields({ value, onChange, options, errors = {}, roleDisabled, roleHelper }: Props) {
  const preset = options?.presets[value.bidang] ?? [];

  const toggle = (key: string) => {
    const next = value.perms.includes(key) ? value.perms.filter((p) => p !== key) : [...value.perms, key];
    onChange({ ...value, perms: next });
  };

  return (
    <div className="space-y-4">
      <Select
        label="Jenis Akun"
        value={value.role}
        disabled={roleDisabled}
        helperText={roleHelper}
        onChange={(e) => {
          const role = e.target.value as 'admin' | 'pengurus';
          onChange({ ...value, role, bidang: role === 'admin' ? '' : value.bidang, perms: role === 'admin' ? [] : value.perms });
        }}
        options={[
          { value: 'admin', label: 'Admin (akses semua menu, kecuali Manajemen Akun)' },
          { value: 'pengurus', label: 'Pengurus Bidang (akses sesuai bidang)' },
        ]}
        errorMessage={errors.role?.[0]}
      />

      {value.role === 'pengurus' && (
        <>
          <Select
            label="Bidang"
            value={value.bidang}
            onChange={(e) => {
              const bidang = e.target.value;
              onChange({ ...value, bidang, perms: options?.presets[bidang] ?? [] });
            }}
            options={[
              { value: '', label: 'Pilih bidang…' },
              ...(options?.bidang ?? []).map((b) => ({ value: b.key, label: b.label })),
            ]}
            errorMessage={errors.bidang?.[0]}
          />

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[var(--text-main)]">Hak akses</legend>
            <p className="text-xs text-[var(--text-muted)]">
              Terisi otomatis sesuai bidang. Ubah hanya bila bidang ini perlu akses tambahan atau lebih sedikit.
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {(options?.permissions ?? []).map((perm) => {
                const checked = value.perms.includes(perm.key);
                const fromPreset = preset.includes(perm.key);
                return (
                  <label
                    key={perm.key}
                    className="flex items-start gap-3 min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-base)] cursor-pointer hover:border-[var(--border-strong)]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(perm.key)}
                      className="mt-1 h-4 w-4 accent-[var(--primary)]"
                    />
                    <span className="text-sm text-[var(--text-main)]">
                      {perm.label}
                      {fromPreset && <span className="ml-2 text-[11px] font-semibold text-[var(--accent)]">paket bidang</span>}
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.permissions?.[0] && <p className="text-xs text-[var(--danger-text)]" role="alert">{errors.permissions[0]}</p>}
          </fieldset>
        </>
      )}
    </div>
  );
}
