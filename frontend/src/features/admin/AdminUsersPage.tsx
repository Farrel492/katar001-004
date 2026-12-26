import React, { useState, useEffect, useCallback } from 'react';
import { UserRoleFields, permsPayload, type RoleFieldsValue } from './UserRoleFields';
import {
  Users,
  UserPlus,
  Edit2,
  KeyRound,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  Loader2,
  ShieldCheck,
  Shield,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  PageHeader,
  Input,
  Skeleton,
  EmptyState,
  ErrorState,
  Modal,
  ConfirmDialog,
  Toast,
} from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  getUsers,
  getUserOptions,
  type UserOptions,
  createUser,
  updateUser,
  resetUserPassword,
  deleteUser,
  type ManagedUser,
  ApiError,
} from '@/lib/api';
import { cn } from '@/lib/utils';

function formatIndonesianDate(isoString: string | null): string {
  if (!isoString) return 'Belum pernah';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return 'Belum pernah';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return 'Belum pernah';
  }
}

function PresenceBadge({ online, lastSeen }: { online: boolean; lastSeen: string | null }) {
  return online ? (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-[var(--success-surface)] text-[var(--success-text)] border-[var(--success-border)]">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--success)] opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--success)]" />
      </span>
      Online
    </span>
  ) : (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]"
      title={lastSeen ? `Terakhir aktif ${formatIndonesianDate(lastSeen)}` : 'Belum pernah aktif atau sudah keluar'}
    >
      <span className="h-2 w-2 rounded-full bg-[var(--text-faint)]" aria-hidden="true" />
      Offline
    </span>
  )
}

export default function AdminUsersPage() {
  useDocumentTitle('Manajemen Akun Pengguna', true);

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Notifikasi sukses
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modal Tambah
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addUsername, setAddUsername] = useState('');
  const [addFields, setAddFields] = useState<RoleFieldsValue>({ role: 'admin', bidang: '', perms: [] });
  const [userOptions, setUserOptions] = useState<UserOptions | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [addValidationErrors, setAddValidationErrors] = useState<Record<string, string[]>>({});
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);

  // Modal Kata Sandi Sementara (Memory State ONLY - dihapus saat modal ditutup)
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [tempPasswordOwner, setTempPasswordOwner] = useState<string>('');
  const [isCopied, setIsCopied] = useState(false);

  // Modal Edit
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editFields, setEditFields] = useState<RoleFieldsValue>({ role: 'admin', bidang: '', perms: [] });
  const [editIsActive, setEditIsActive] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);
  const [editValidationErrors, setEditValidationErrors] = useState<Record<string, string[]>>({});
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Modal Reset Sandi (Otomatis / Kustom)
  const [resetTargetUser, setResetTargetUser] = useState<ManagedUser | null>(null);
  const [resetMode, setResetMode] = useState<'auto' | 'custom'>('auto');
  const [resetCustomPassword, setResetCustomPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetValidationErrors, setResetValidationErrors] = useState<Record<string, string[]>>({});

  // Dialog Konfirmasi Hapus
  const [deleteTargetUser, setDeleteTargetUser] = useState<ManagedUser | null>(null);
  const [isSubmittingDelete, setIsSubmittingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await getUsers();
      setUsers(res.data);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setLoadError(err.message);
      } else {
        setLoadError('Gagal memuat daftar akun. Silakan coba lagi.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Segarkan status online/offline tanpa menampilkan skeleton
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      getUsers().then((res) => setUsers(res.data)).catch(() => { });
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    getUserOptions().then(setUserOptions).catch(() => setUserOptions(null));
  }, []);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Handler Buka Tambah
  const handleOpenAdd = () => {
    setAddName('');
    setAddUsername('');
    setAddFields({ role: 'admin', bidang: '', perms: [] });
    setAddError(null);
    setAddValidationErrors({});
    setIsAddOpen(true);
  };

  const handleCloseAdd = () => {
    if (isSubmittingAdd) return;
    setIsAddOpen(false);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setAddValidationErrors({});
    setIsSubmittingAdd(true);

    try {
      const res = await createUser({
        name: addName.trim(),
        username: addUsername.trim(),
        role: addFields.role,
        bidang: addFields.role === 'pengurus' ? addFields.bidang || null : null,
        permissions: permsPayload(addFields, userOptions),
      });

      setIsAddOpen(false);
      // Tampilkan modal kata sandi sementara (hanya di memori)
      setTempPassword(res.temporary_password);
      setTempPasswordOwner(res.data.name);
      setIsCopied(false);
      showToast(`Akun ${res.data.name} berhasil dibuat.`);
      await loadData();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 422) {
        const payload = err.data as { message?: string; errors?: Record<string, string[]> };
        setAddError(payload.message || 'Validasi gagal. Periksa isian form.');
        if (payload.errors) {
          setAddValidationErrors(payload.errors);
        }
      } else if (err instanceof ApiError) {
        setAddError(err.message);
      } else {
        setAddError('Terjadi kesalahan saat menambahkan akun.');
      }
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  // Handler Modal Kata Sandi Sementara
  const closeTempPasswordModal = () => {
    setTempPassword(null);
    setTempPasswordOwner('');
    setIsCopied(false);
  };

  const handleCopyPassword = async () => {
    if (!tempPassword) return;
    try {
      await navigator.clipboard.writeText(tempPassword);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      // Fallback
    }
  };

  // Handler Buka Edit
  const handleOpenEdit = (user: ManagedUser) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditFields({
      role: user.role === 'pengurus' ? 'pengurus' : 'admin',
      bidang: user.bidang ?? '',
      perms: user.permissions ?? [],
    });
    setEditIsActive(user.is_active);
    setEditError(null);
    setEditValidationErrors({});
  };

  const handleCloseEdit = () => {
    if (isSubmittingEdit) return;
    setEditingUser(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setEditError(null);
    setEditValidationErrors({});
    setIsSubmittingEdit(true);

    try {
      await updateUser(editingUser.id, {
        name: editName.trim(),
        ...(editingUser.role === 'superadmin'
          ? {}
          : {
              role: editFields.role,
              bidang: editFields.role === 'pengurus' ? editFields.bidang || null : null,
              permissions: permsPayload(editFields, userOptions),
            }),
        is_active: editIsActive,
      });

      setEditingUser(null);
      showToast(`Akun ${editName} berhasil diperbarui.`);
      await loadData();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 422) {
        const payload = err.data as { message?: string; errors?: Record<string, string[]> };
        setEditError(payload.message || 'Gagal memperbarui akun.');
        if (payload.errors) {
          setEditValidationErrors(payload.errors);
        }
      } else if (err instanceof ApiError) {
        setEditError(err.message);
      } else {
        setEditError('Terjadi kesalahan saat menyimpan perubahan.');
      }
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  // Handler Reset Sandi
  const handleOpenReset = (user: ManagedUser) => {
    setResetTargetUser(user);
    setResetMode('auto');
    setResetCustomPassword('');
    setShowResetPassword(false);
    setResetError(null);
    setResetValidationErrors({});
  };

  const handleCloseReset = () => {
    if (isSubmittingReset) return;
    setResetTargetUser(null);
    setResetCustomPassword('');
    setShowResetPassword(false);
    setResetError(null);
    setResetValidationErrors({});
  };

  const handleConfirmReset = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!resetTargetUser) return;

    if (resetMode === 'custom') {
      const errs: string[] = [];
      if (resetCustomPassword.length < 12) {
        errs.push('Kata sandi minimal 12 karakter.');
      }
      if (
        resetTargetUser.username &&
        resetCustomPassword.toLowerCase().includes(resetTargetUser.username.toLowerCase())
      ) {
        errs.push('Kata sandi tidak boleh mengandung username pengguna.');
      }
      if (errs.length > 0) {
        setResetValidationErrors({ password: errs });
        return;
      }
    }

    setIsSubmittingReset(true);
    setResetError(null);
    setResetValidationErrors({});

    try {
      const res = await resetUserPassword(
        resetTargetUser.id,
        resetMode === 'custom' ? { password: resetCustomPassword } : undefined,
      );
      const targetName = resetTargetUser.name;
      setResetTargetUser(null);
      setResetCustomPassword('');
      setShowResetPassword(false);

      if (res.temporary_password) {
        setTempPassword(res.temporary_password);
        setTempPasswordOwner(targetName);
        setIsCopied(false);
      }

      showToast(res.message || `Kata sandi untuk ${targetName} berhasil diatur ulang.`);
      await loadData();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 422) {
        const payload = err.data as { message?: string; errors?: Record<string, string[]> } | null;
        if (payload?.errors) {
          setResetValidationErrors(payload.errors);
        }
        setResetError(payload?.message || 'Validasi kata sandi gagal.');
      } else if (err instanceof ApiError) {
        setResetError(err.message);
      } else {
        setResetError('Gagal mereset kata sandi akun.');
      }
    } finally {
      setIsSubmittingReset(false);
    }
  };

  // Handler Hapus Akun
  const handleOpenDelete = (user: ManagedUser) => {
    setDeleteTargetUser(user);
    setDeleteError(null);
  };

  const handleCloseDelete = () => {
    if (isSubmittingDelete) return;
    setDeleteTargetUser(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetUser) return;
    setIsSubmittingDelete(true);
    setDeleteError(null);

    try {
      await deleteUser(deleteTargetUser.id);
      setDeleteTargetUser(null);
      showToast(`Akun ${deleteTargetUser.name} berhasil dihapus.`);
      await loadData();
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setDeleteError(err.message);
      } else {
        setDeleteError('Gagal menghapus akun.');
      }
    } finally {
      setIsSubmittingDelete(false);
    }
  };

  const activeSuperadminCount = users.filter((u) => u.role === 'superadmin' && u.is_active).length;

  return (
    <div className="space-y-6">
      {/* Toast Notifikasi Sukses */}
      <Toast
        message={toastMessage}
        type="success"
        onDismiss={() => setToastMessage(null)}
      />

      {/* Header Halaman */}
      <PageHeader
        title="Manajemen Akun"
        description="Kelola akun pengurus Karang Taruna RT 001 RW 004, atur peran otorisasi, status aktif, dan reset kata sandi."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wide border select-none bg-[var(--warning-surface)] text-[var(--accent)] border-[var(--warning-border)]">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Khusus Superadmin
          </span>
        }
        actions={
          <Button
            onClick={handleOpenAdd}
            className="min-h-[44px] cursor-pointer"
          >
            <UserPlus className="w-4 h-4 mr-2" aria-hidden="true" />
            Tambah Akun
          </Button>
        }
      />

      {/* Konten Utama */}
      {isLoading ? (
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
          </CardHeader>
          <CardContent className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : loadError ? (
        <ErrorState
          title="Gagal Memuat Akun Pengguna"
          message={loadError}
          retryLabel="Coba Lagi"
          onRetry={loadData}
        />
      ) : users.length === 0 ? (
        <EmptyState
          title="Belum Ada Akun Pengguna"
          description="Tambahkan akun pengurus pertama untuk mulai mengelola akses sistem."
          icon={<Users className="w-8 h-8 text-[var(--text-muted)]" />}
          action={
            <Button onClick={handleOpenAdd} className="min-h-[44px]">
              <UserPlus className="w-4 h-4 mr-2" aria-hidden="true" />
              Tambah Akun Sekarang
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm" aria-label="Tabel Manajemen Akun">
              <thead className="bg-[var(--bg-elevated)]/80 border-b border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-6 py-4">Nama Pengurus</th>
                  <th scope="col" className="px-6 py-4">Username</th>
                  <th scope="col" className="px-6 py-4">Peran</th>
                  <th scope="col" className="px-6 py-4">Status Akun</th>
                  <th scope="col" className="px-6 py-4">Kehadiran</th>
                  <th scope="col" className="px-6 py-4">Login Terakhir</th>
                  <th scope="col" className="px-6 py-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {users.map((u) => {
                  const isLastActiveSuperadmin =
                    u.role === 'superadmin' && u.is_active && activeSuperadminCount <= 1;

                  return (
                    <tr
                      key={u.id}
                      className={cn(
                        'hover:bg-[var(--bg-elevated)]/40 transition-colors',
                        u.is_self && 'bg-[var(--warning-surface)]/40',
                      )}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[var(--text-main)]">{u.name}</span>
                          {u.is_self && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[var(--warning-surface)] border border-[var(--warning-border)] text-[var(--accent)]">
                              Anda
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-sans text-xs text-[var(--text-muted)]">
                        @{u.username}
                      </td>
                      <td className="px-6 py-4">
                        {u.role === 'superadmin' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border select-none bg-[var(--warning-surface)] border-[var(--warning-border)] text-[var(--accent)]">
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Superadmin
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border select-none bg-[var(--bg-elevated)] border-[var(--border-strong)] text-[var(--text-main)]">
                            <Shield className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                            {u.role === 'pengurus' ? `Pengurus · ${u.bidang_label ?? '-'}` : 'Admin'}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {u.is_active ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-[var(--success-surface)] text-[var(--success-text)] border-[var(--success-border)]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)]" />
                            Aktif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-faint)]" />
                            Nonaktif
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <PresenceBadge online={Boolean(u.is_online)} lastSeen={u.last_seen_at ?? null} />
                      </td>
                      <td className="px-6 py-4 text-xs text-[var(--text-muted)] tabular-nums">
                        {formatIndonesianDate(u.last_login_at)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Ubah */}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleOpenEdit(u)}
                            className="min-h-[44px] px-2.5 cursor-pointer"
                            title={`Ubah profil ${u.name}`}
                            aria-label={`Ubah akun ${u.name}`}
                          >
                            <Edit2 className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                          </Button>

                          {/* Reset Kata Sandi */}
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={u.is_self}
                            onClick={() => handleOpenReset(u)}
                            className="min-h-[44px] px-2.5 cursor-pointer disabled:opacity-40"
                            title={
                              u.is_self
                                ? 'Gunakan menu Pengaturan Kata Sandi untuk akun sendiri'
                                : `Reset kata sandi ${u.name}`
                            }
                            aria-label={`Reset kata sandi ${u.name}`}
                          >
                            <KeyRound className="w-4 h-4 text-[var(--warning)]" aria-hidden="true" />
                          </Button>

                          {/* Hapus */}
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={u.is_self || isLastActiveSuperadmin}
                            onClick={() => handleOpenDelete(u)}
                            className="min-h-[44px] px-2.5 cursor-pointer hover:bg-[var(--danger-surface)] hover:border-[var(--danger-border)] disabled:opacity-40"
                            title={
                              u.is_self
                                ? 'Tidak dapat menghapus akun sendiri'
                                : isLastActiveSuperadmin
                                  ? 'Tidak dapat menghapus superadmin aktif terakhir'
                                  : `Hapus akun ${u.name}`
                            }
                            aria-label={`Hapus akun ${u.name}`}
                          >
                            <Trash2 className="w-4 h-4 text-[var(--danger)]" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Card View */}
          <div className="md:hidden divide-y divide-[var(--border-hairline)]">
            {users.map((u) => {
              const isLastActiveSuperadmin =
                u.role === 'superadmin' && u.is_active && activeSuperadminCount <= 1;

              return (
                <div key={u.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-[var(--text-main)] text-base">{u.name}</h4>
                        {u.is_self && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[var(--warning-surface)] border border-[var(--warning-border)] text-[var(--accent)]">
                            Anda
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-sans text-[var(--text-muted)] mt-0.5">@{u.username}</p>
                    </div>

                    <div>
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-[var(--success-surface)] text-[var(--success-text)] border-[var(--success-border)]">
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]">
                          Nonaktif
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)] pt-1">
                    <div>
                      {u.role === 'superadmin' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border select-none bg-[var(--warning-surface)] border-[var(--warning-border)] text-[var(--accent)]">
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          Superadmin
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border select-none bg-[var(--bg-elevated)] border-[var(--border-strong)] text-[var(--text-main)]">
                          <Shield className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                          {u.role === 'pengurus' ? `Pengurus · ${u.bidang_label ?? '-'}` : 'Admin'}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <PresenceBadge online={Boolean(u.is_online)} lastSeen={u.last_seen_at ?? null} />
                      <span className="text-[11px] tabular-nums">Login: {formatIndonesianDate(u.last_login_at)}</span>
                    </div>
                  </div>

                  {/* Tombol Aksi Mobile (Target sentuh min 44px) */}
                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenEdit(u)}
                      className="flex-1 min-h-[44px] text-xs cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 mr-1.5 text-[var(--accent)]" aria-hidden="true" />
                      Ubah
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={u.is_self}
                      onClick={() => handleOpenReset(u)}
                      className="flex-1 min-h-[44px] text-xs cursor-pointer disabled:opacity-40"
                    >
                      <KeyRound className="w-3.5 h-3.5 mr-1.5 text-[var(--warning)]" aria-hidden="true" />
                      Reset
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={u.is_self || isLastActiveSuperadmin}
                      onClick={() => handleOpenDelete(u)}
                      className="min-h-[44px] px-3.5 cursor-pointer text-[var(--danger)] hover:bg-[var(--danger-surface)] disabled:opacity-40"
                      aria-label={`Hapus ${u.name}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* ======================================================== */}
      {/* 1. Modal Tambah Akun                                     */}
      {/* ======================================================== */}
      <Modal
        isOpen={isAddOpen}
        onClose={handleCloseAdd}
        title="Tambah Akun Pengurus Baru"
        size="md"
        closeOnOverlayClick={!isSubmittingAdd}
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          {addError && (
            <div
              className="p-3.5 rounded-xl bg-[var(--danger-surface)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs flex items-start gap-2.5"
              role="alert"
            >
              <AlertTriangle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>{addError}</div>
            </div>
          )}

          <Input
            label="Nama Lengkap Pengurus"
            placeholder="Contoh: Muhammad Budi"
            value={addName}
            onChange={(e) => setAddName(e.target.value)}
            errorMessage={addValidationErrors.name?.[0]}
            required
            maxLength={100}
            autoFocus
          />

          <Input
            label="Username"
            placeholder="contoh: budi.katar"
            value={addUsername}
            onChange={(e) => setAddUsername(e.target.value)}
            helperText="Format: 3-50 karakter (huruf kecil, angka, titik, strip, underscore)."
            errorMessage={addValidationErrors.username?.[0]}
            required
          />

          <UserRoleFields value={addFields} onChange={setAddFields} options={userOptions} errors={addValidationErrors} />

          <div className="p-3.5 rounded-xl bg-[var(--info-surface)] border border-[var(--info-border)] text-[var(--info-text)] text-xs">
            Kata sandi sementara akan dibuat otomatis oleh sistem dan ditampilkan kepada Anda setelah akun berhasil disimpan.
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-hairline)]">
            <Button
              type="button"
              variant="ghost"
              onClick={handleCloseAdd}
              disabled={isSubmittingAdd}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isSubmittingAdd}
              className="min-h-[44px]"
            >
              {isSubmittingAdd ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                  Menyimpan...
                </>
              ) : (
                'Simpan Akun'
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ======================================================== */}
      {/* 2. Modal Kata Sandi Sementara                            */}
      {/* ======================================================== */}
      <Modal
        isOpen={Boolean(tempPassword)}
        onClose={closeTempPasswordModal}
        title="Kata Sandi Sementara"
        size="sm"
      >
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--warning-surface)] border border-[var(--warning-border)] text-[var(--accent)] flex items-center justify-center mx-auto">
            <KeyRound className="w-6 h-6" aria-hidden="true" />
          </div>
          {tempPasswordOwner && (
            <p className="text-xs text-[var(--text-muted)]">
              Untuk akun: <strong className="text-[var(--text-main)]">{tempPasswordOwner}</strong>
            </p>
          )}

          {/* Box Kata Sandi */}
          <div className="mt-4 p-4 rounded-xl bg-[var(--bg-base)] border border-[var(--warning-border)] text-center space-y-2">
            <span className="block text-xl font-mono font-bold tracking-wider text-[var(--accent)] select-all">
              {tempPassword}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCopyPassword}
              className="w-full min-h-[44px] cursor-pointer"
            >
              {isCopied ? (
                <>
                  <Check className="w-4 h-4 mr-2 text-[var(--success)]" aria-hidden="true" />
                  Berhasil Disalin!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 mr-2" aria-hidden="true" />
                  Salin Kata Sandi
                </>
              )}
            </Button>
          </div>

          {/* Peringatan Wajib PRD */}
          <div className="p-3.5 rounded-xl bg-[var(--warning-surface)] border border-[var(--warning-border)] text-[var(--warning-text)] text-xs text-left leading-relaxed">
            <strong className="block text-[var(--text-main)] font-semibold mb-1">
              Penting:
            </strong>
            Hanya ditampilkan sekali. Serahkan langsung ke pemilik akun; ia wajib menggantinya saat login pertama.
          </div>

          <div className="pt-3">
            <Button
              onClick={closeTempPasswordModal}
              className="w-full min-h-[44px]"
            >
              Saya Sudah Menyimpan Sandi Ini
            </Button>
          </div>
        </div>
      </Modal>

      {/* ======================================================== */}
      {/* 3. Modal Ubah Akun                                       */}
      {/* ======================================================== */}
      <Modal
        isOpen={Boolean(editingUser)}
        onClose={handleCloseEdit}
        title={editingUser ? `Ubah Data Akun: ${editingUser.name}` : 'Ubah Data Akun'}
        size="md"
        closeOnOverlayClick={!isSubmittingEdit}
      >
        {editingUser && (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            {editError && (
              <div
                className="p-3.5 rounded-xl bg-[var(--danger-surface)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs flex items-start gap-2.5"
                role="alert"
              >
                <AlertTriangle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" aria-hidden="true" />
                <div>{editError}</div>
              </div>
            )}

            <Input
              label="Nama Lengkap"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              errorMessage={editValidationErrors.name?.[0]}
              required
              maxLength={100}
              autoFocus
            />

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[var(--text-main)]">
                Username
              </label>
              <input
                type="text"
                value={editingUser.username}
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-base)]/60 text-[var(--text-muted)] border border-[var(--border-hairline)] text-sm cursor-not-allowed min-h-[44px]"
              />
              <p className="text-xs text-[var(--text-faint)]">
                Username bersifat permanen dan tidak dapat diubah setelah dibuat.
              </p>
            </div>

            {editingUser.role === 'superadmin' ? (
              <p className="text-xs text-[var(--text-muted)]">Akun Superadmin memiliki akses penuh dan jenisnya tidak dapat diubah dari sini.</p>
            ) : (
              <UserRoleFields
                value={editFields}
                onChange={setEditFields}
                options={userOptions}
                errors={editValidationErrors}
                roleDisabled={editingUser.is_self}
                roleHelper={editingUser.is_self ? 'Anda tidak dapat mengubah jenis akun Anda sendiri.' : undefined}
              />
            )}

            {/* Status Aktif */}
            <div className="space-y-1.5 pt-1">
              <label className="block text-sm font-medium text-[var(--text-main)]">
                Status Akun
              </label>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer text-sm text-[var(--text-main)]">
                  <input
                    type="radio"
                    name="is_active"
                    checked={editIsActive === true}
                    onChange={() => setEditIsActive(true)}
                    disabled={editingUser.is_self}
                    className="w-4 h-4 text-[var(--primary)] focus:ring-[var(--accent)]"
                  />
                  <span>Aktif</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm text-[var(--text-main)]">
                  <input
                    type="radio"
                    name="is_active"
                    checked={editIsActive === false}
                    onChange={() => setEditIsActive(false)}
                    disabled={
                      editingUser.is_self ||
                      (editingUser.role === 'superadmin' &&
                        editingUser.is_active &&
                        activeSuperadminCount <= 1)
                    }
                    className="w-4 h-4 text-[var(--primary)] focus:ring-[var(--accent)]"
                  />
                  <span>Nonaktif</span>
                </label>
              </div>
              {editingUser.is_self && (
                <p className="text-xs text-[var(--text-faint)]">
                  Anda tidak dapat menonaktifkan akun Anda sendiri.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-hairline)]">
              <Button
                type="button"
                variant="ghost"
                onClick={handleCloseEdit}
                disabled={isSubmittingEdit}
                className="min-h-[44px]"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingEdit}
                className="min-h-[44px]"
              >
                {isSubmittingEdit ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                    Menyimpan...
                  </>
                ) : (
                  'Simpan Perubahan'
                )}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* ======================================================== */}
      {/* 4. Modal Reset Sandi (Otomatis / Tentukan Sendiri)        */}
      {/* ======================================================== */}
      <Modal
        isOpen={Boolean(resetTargetUser)}
        onClose={handleCloseReset}
        title="Reset Kata Sandi Pengurus"
        size="md"
        closeOnOverlayClick={!isSubmittingReset}
      >
        {resetTargetUser && (
          <form onSubmit={handleConfirmReset} className="space-y-4">
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Pilih cara pengaturan ulang kata sandi untuk{' '}
              <strong className="text-[var(--text-main)]">@{resetTargetUser.username}</strong>{' '}
              ({resetTargetUser.name}). Semua sesi aktif akun ini akan dicabut dan pengguna wajib
              mengganti kata sandinya saat login berikutnya.
            </p>

            {resetError && (
              <div
                className="p-3.5 rounded-xl bg-[var(--danger-surface)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs flex items-start gap-2.5"
                role="alert"
              >
                <AlertTriangle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" aria-hidden="true" />
                <div>{resetError}</div>
              </div>
            )}

            <div className="space-y-2">
              <span className="block text-sm font-medium text-[var(--text-main)]">
                Metode Reset Sandi
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label
                  className={cn(
                    'flex items-start gap-2.5 p-3 rounded-[var(--radius-sm)] border cursor-pointer transition-colors min-h-[44px]',
                    resetMode === 'auto'
                      ? 'bg-[var(--warning-surface)] border-[var(--accent)] text-[var(--text-main)]'
                      : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--text-muted)]',
                  )}
                >
                  <input
                    type="radio"
                    name="reset-mode"
                    checked={resetMode === 'auto'}
                    onChange={() => {
                      setResetMode('auto');
                      setResetValidationErrors({});
                      setResetError(null);
                    }}
                    className="mt-0.5 w-4 h-4 text-[var(--primary)] focus:ring-[var(--accent)]"
                  />
                  <span className="text-xs leading-relaxed">
                    <strong className="block text-sm font-semibold text-[var(--text-main)]">
                      Buat otomatis
                    </strong>
                    Sistem membuat sandi acak dan menampilkannya sekali.
                  </span>
                </label>

                <label
                  className={cn(
                    'flex items-start gap-2.5 p-3 rounded-[var(--radius-sm)] border cursor-pointer transition-colors min-h-[44px]',
                    resetMode === 'custom'
                      ? 'bg-[var(--warning-surface)] border-[var(--accent)] text-[var(--text-main)]'
                      : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--text-muted)]',
                  )}
                >
                  <input
                    type="radio"
                    name="reset-mode"
                    checked={resetMode === 'custom'}
                    onChange={() => {
                      setResetMode('custom');
                      setResetValidationErrors({});
                      setResetError(null);
                    }}
                    className="mt-0.5 w-4 h-4 text-[var(--primary)] focus:ring-[var(--accent)]"
                  />
                  <span className="text-xs leading-relaxed">
                    <strong className="block text-sm font-semibold text-[var(--text-main)]">
                      Tentukan sendiri
                    </strong>
                    Masukkan sandi sementara pilihan Anda.
                  </span>
                </label>
              </div>
            </div>

            {resetMode === 'custom' && (
              <div className="space-y-3 pt-1">
                <div>
                  <label
                    htmlFor="reset-custom-password"
                    className="block text-sm font-medium text-[var(--text-main)] mb-1.5"
                  >
                    Kata Sandi Sementara Baru <span className="text-[var(--danger)]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="reset-custom-password"
                      type={showResetPassword ? 'text' : 'password'}
                      value={resetCustomPassword}
                      onChange={(e) => {
                        setResetCustomPassword(e.target.value);
                        setResetValidationErrors({});
                      }}
                      placeholder="Minimal 12 karakter"
                      autoComplete="new-password"
                      className="w-full h-11 pl-3.5 pr-12 rounded-[var(--radius-sm)] bg-[var(--bg-base)] border border-[var(--border-strong)] text-sm text-[var(--text-main)] placeholder:text-[var(--text-faint)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((prev) => !prev)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                      aria-label={showResetPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    >
                      {showResetPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {resetValidationErrors.password?.[0] && (
                    <p className="mt-1.5 text-xs text-[var(--danger-text)]" role="alert">
                      {resetValidationErrors.password[0]}
                    </p>
                  )}
                </div>

                <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] space-y-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    {resetCustomPassword.length >= 12 ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[var(--text-faint)] shrink-0" aria-hidden="true" />
                    )}
                    <span className={resetCustomPassword.length >= 12 ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)]'}>
                      Minimal 12 karakter
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {resetCustomPassword.length > 0 &&
                    !resetCustomPassword.toLowerCase().includes(resetTargetUser.username.toLowerCase()) ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[var(--text-faint)] shrink-0" aria-hidden="true" />
                    )}
                    <span
                      className={
                        resetCustomPassword.length > 0 &&
                        !resetCustomPassword.toLowerCase().includes(resetTargetUser.username.toLowerCase())
                          ? 'text-[var(--text-main)]'
                          : 'text-[var(--text-muted)]'
                      }
                    >
                      Tidak mengandung username (@{resetTargetUser.username})
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-hairline)]">
              <Button
                type="button"
                variant="ghost"
                onClick={handleCloseReset}
                disabled={isSubmittingReset}
                className="min-h-[44px]"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingReset}
                className="min-h-[44px]"
              >
                {isSubmittingReset ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                    Memproses...
                  </>
                ) : (
                  'Ya, Reset Kata Sandi'
                )}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* ======================================================== */}
      {/* 5. Dialog Konfirmasi Hapus Akun                          */}
      {/* ======================================================== */}
      <ConfirmDialog
        isOpen={Boolean(deleteTargetUser)}
        onClose={handleCloseDelete}
        onConfirm={handleConfirmDelete}
        title="Hapus Akun Pengurus?"
        variant="danger"
        confirmLabel="Hapus Akun Sekarang"
        cancelLabel="Batal"
        isLoading={isSubmittingDelete}
        errorMessage={deleteError}
        description={
          deleteTargetUser ? (
            <span>
              Anda akan menghapus akun{' '}
              <strong className="text-[var(--text-main)]">{deleteTargetUser.name}</strong> (@{deleteTargetUser.username}).
              Akun akan dinonaktifkan, seluruh sesi login akan ditutup, dan dicatat pada audit log.
            </span>
          ) : null
        }
      />
    </div>
  );
}
