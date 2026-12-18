import React, { useState, useEffect, useCallback } from 'react'
import {
  UserPlus,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Camera,
  AlertTriangle,
  FolderPlus,
  Layers,
  ChevronDown,
} from 'lucide-react'
import {
  Button,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Modal,
  ConfirmDialog,
  Input,
  Select,
  Textarea,
  Skeleton,
  EmptyState,
  ErrorState,
  ImageUploadField,
} from '@/components/ui'
import {
  getAdminMembers,
  createAdminMember,
  updateAdminMember,
  deleteAdminMember,
  uploadMemberPhoto,
  deleteMemberPhoto,
  reorderAdminMembers,
  getAdminDivisions,
  createAdminDivision,
  updateAdminDivision,
  deleteAdminDivision,
  reorderAdminDivisions,
  type OrganizationMemberData,
  type OrganizationDivisionData,
  type MemberPayload,
  type MemberTier,
  type DivisionIconKey,
  ApiError,
} from '@/lib/api'

interface OrganizationMembersTabProps {
  onSuccess: (message: string) => void
  onError: (message: string) => void
}

const NON_DIVISION_TIERS: Array<{ tier: Exclude<MemberTier, 'anggota'>; label: string }> = [
  { tier: 'pelindung', label: 'Pelindung' },
  { tier: 'ketua', label: 'Ketua' },
  { tier: 'pembina', label: 'Pembina' },
  { tier: 'wakil', label: 'Wakil Ketua' },
  { tier: 'inti', label: 'Pengurus Inti' },
]

const ICON_OPTIONS: Array<{ value: DivisionIconKey; label: string }> = [
  { value: 'humas', label: 'Humas' },
  { value: 'acara', label: 'Acara' },
  { value: 'kesenian', label: 'Kesenian & Olahraga' },
  { value: 'usaha', label: 'Kewirausahaan Dana & Usaha' },
  { value: 'logistik', label: 'Logistik' },
  { value: 'lainnya', label: 'Lainnya' },
]

const INITIAL_MEMBER_FORM: MemberPayload = {
  name: '',
  position: '',
  tier: 'anggota',
  division_id: null,
  period: '',
  bio: '',
  is_visible: true,
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
}

export default function OrganizationMembersTab({
  onSuccess,
  onError,
}: OrganizationMembersTabProps) {
  const [members, setMembers] = useState<OrganizationMemberData[]>([])
  const [divisions, setDivisions] = useState<OrganizationDivisionData[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isReordering, setIsReordering] = useState(false)

  // Modal Tambah / Ubah Pengurus
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<OrganizationMemberData | null>(null)
  const [form, setForm] = useState<MemberPayload>(INITIAL_MEMBER_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [isSubmittingForm, setIsSubmittingForm] = useState(false)

  // Modal Foto
  const [photoTarget, setPhotoTarget] = useState<OrganizationMemberData | null>(null)
  const [viewPhoto, setViewPhoto] = useState<OrganizationMemberData | null>(null)
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())

  // Satu pilihan "Kelompok" menentukan tingkat sekaligus divisi: 'tier:inti' atau 'div:3'
  const [kelompok, setKelompok] = useState<string>('')

  // Konfirmasi Hapus Pengurus
  const [deleteTarget, setDeleteTarget] = useState<OrganizationMemberData | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Modal Divisi (Tambah / Ubah)
  const [isDivModalOpen, setIsDivModalOpen] = useState(false)
  const [editingDivision, setEditingDivision] = useState<OrganizationDivisionData | null>(null)
  const [divName, setDivName] = useState('')
  const [divIconKey, setDivIconKey] = useState<DivisionIconKey>('lainnya')
  const [divFormError, setDivFormError] = useState<string | null>(null)
  const [isSubmittingDiv, setIsSubmittingDiv] = useState(false)
  const [isReorderingDiv, setIsReorderingDiv] = useState(false)

  // Hapus Divisi (kosong vs pindahkan anggota)
  const [deleteDivTarget, setDeleteDivTarget] = useState<OrganizationDivisionData | null>(null)
  const [moveToDivisionId, setMoveToDivisionId] = useState<string>('')
  const [isDeletingDiv, setIsDeletingDiv] = useState(false)
  const [deleteDivError, setDeleteDivError] = useState<string | null>(null)

  const loadAll = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const [membersRes, divisionsRes] = await Promise.all([
        getAdminMembers(),
        getAdminDivisions(),
      ])
      setMembers(membersRes.data)
      setDivisions(divisionsRes.data)
    } catch (err: unknown) {
      setLoadError(err instanceof ApiError ? err.message : 'Gagal memuat struktur pengurus.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  // --- Handler Pengurus ---

  const openAddModal = () => {
    setEditingMember(null)
    setForm({ ...INITIAL_MEMBER_FORM, tier: 'inti', division_id: null })
    setKelompok('')
    setFormError(null)
    setFieldErrors({})
    setIsFormOpen(true)
  }

  const openEditModal = (member: OrganizationMemberData) => {
    setEditingMember(member)
    const memberTier = member.tier || 'anggota'
    setForm({
      name: member.name,
      position: member.position,
      tier: memberTier,
      division_id: memberTier === 'anggota' ? (member.division_id ?? null) : null,
      period: member.period || '',
      bio: member.bio || '',
      is_visible: Boolean(member.is_visible),
    })
    setKelompok(
      memberTier === 'anggota'
        ? member.division_id
          ? `div:${member.division_id}`
          : ''
        : `tier:${memberTier}`,
    )
    setFormError(null)
    setFieldErrors({})
    setIsFormOpen(true)
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFieldErrors({})

    if (!kelompok) {
      setFieldErrors({ kelompok: ['Pilih kelompok agar pengurus tampil di tempat yang benar.'] })
      return
    }
    const isDiv = kelompok.startsWith('div:')
    const chosenTier: MemberTier = isDiv ? 'anggota' : (kelompok.slice(5) as MemberTier)
    const chosenDivision = isDiv ? Number(kelompok.slice(4)) : null

    setIsSubmittingForm(true)
    const payload: MemberPayload = {
      name: form.name.trim(),
      position: form.position.trim(),
      tier: chosenTier,
      division_id: chosenDivision,
      period: form.period?.trim() || null,
      bio: form.bio?.trim() || null,
      is_visible: form.is_visible,
    }

    try {
      if (editingMember && editingMember.id) {
        const res = await updateAdminMember(editingMember.id, payload)
        onSuccess(res.message || 'Data pengurus berhasil diperbarui.')
      } else {
        const res = await createAdminMember(payload)
        onSuccess(res.message || 'Pengurus baru berhasil ditambahkan.')
      }
      setIsFormOpen(false)
      await loadAll()
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 422) {
        const data = err.data as { message?: string; errors?: Record<string, string[]> }
        setFormError(data.message || 'Periksa kembali isian formulir.')
        if (data.errors) setFieldErrors(data.errors)
      } else {
        setFormError(err instanceof ApiError ? err.message : 'Gagal menyimpan data pengurus.')
      }
    } finally {
      setIsSubmittingForm(false)
    }
  }

  const handleToggleVisible = async (member: OrganizationMemberData) => {
    if (!member.id) return
    try {
      const next = !member.is_visible
      await updateAdminMember(member.id, { is_visible: next })
      onSuccess(
        next
          ? `${member.name} sekarang ditampilkan di halaman publik.`
          : `${member.name} disembunyikan dari halaman publik.`,
      )
      await loadAll()
    } catch (err: unknown) {
      onError(err instanceof ApiError ? err.message : 'Gagal mengubah status tampil.')
    }
  }

  const handleMoveInGroup = async (
    groupMembers: OrganizationMemberData[],
    index: number,
    direction: -1 | 1,
  ) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= groupMembers.length) return

    const reorderedGroup = [...groupMembers]
    const temp = reorderedGroup[index]
    reorderedGroup[index] = reorderedGroup[targetIndex]
    reorderedGroup[targetIndex] = temp

    const ids = reorderedGroup.map((m) => m.id).filter((id): id is number => typeof id === 'number')
    setIsReordering(true)
    try {
      const res = await reorderAdminMembers(ids)
      setMembers(res.data)
      onSuccess('Urutan kelompok pengurus berhasil diperbarui.')
    } catch (err: unknown) {
      onError(err instanceof ApiError ? err.message : 'Gagal menyimpan urutan.')
      await loadAll()
    } finally {
      setIsReordering(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) return
    setIsDeleting(true)
    setDeleteError(null)
    try {
      const res = await deleteAdminMember(deleteTarget.id)
      setDeleteTarget(null)
      onSuccess(res.message || 'Pengurus berhasil dihapus.')
      await loadAll()
    } catch (err: unknown) {
      setDeleteError(err instanceof ApiError ? err.message : 'Gagal menghapus pengurus.')
    } finally {
      setIsDeleting(false)
    }
  }

  // --- Handler Divisi ---

  const openAddDivision = () => {
    setEditingDivision(null)
    setDivName('')
    setDivIconKey('lainnya')
    setDivFormError(null)
    setIsDivModalOpen(true)
  }

  const openEditDivision = (div: OrganizationDivisionData) => {
    setEditingDivision(div)
    setDivName(div.name)
    setDivIconKey((div.icon_key as DivisionIconKey) || 'lainnya')
    setDivFormError(null)
    setIsDivModalOpen(true)
  }

  const handleSaveDivision = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!divName.trim()) {
      setDivFormError('Nama divisi wajib diisi.')
      return
    }
    setIsSubmittingDiv(true)
    setDivFormError(null)
    try {
      if (editingDivision) {
        const res = await updateAdminDivision(editingDivision.id, {
          name: divName.trim(),
          icon_key: divIconKey,
        })
        onSuccess(res.message || 'Divisi berhasil diperbarui.')
      } else {
        const res = await createAdminDivision({
          name: divName.trim(),
          icon_key: divIconKey,
        })
        onSuccess(res.message || 'Divisi baru berhasil ditambahkan.')
      }
      setIsDivModalOpen(false)
      await loadAll()
    } catch (err: unknown) {
      setDivFormError(err instanceof ApiError ? err.message : 'Gagal menyimpan divisi.')
    } finally {
      setIsSubmittingDiv(false)
    }
  }

  const handleMoveDivision = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= divisions.length) return
    const next = [...divisions]
    const tmp = next[index]
    next[index] = next[target]
    next[target] = tmp

    setDivisions(next)
    setIsReorderingDiv(true)
    try {
      const res = await reorderAdminDivisions(next.map((d) => d.id))
      setDivisions(res.data)
      onSuccess('Urutan divisi berhasil diperbarui.')
    } catch (err: unknown) {
      onError(err instanceof ApiError ? err.message : 'Gagal mengurutkan divisi.')
      await loadAll()
    } finally {
      setIsReorderingDiv(false)
    }
  }

  const openDeleteDivision = (div: OrganizationDivisionData) => {
    setDeleteDivTarget(div)
    setDeleteDivError(null)
    const firstAlternative = divisions.find((d) => d.id !== div.id)
    setMoveToDivisionId(firstAlternative ? String(firstAlternative.id) : '')
  }

  const handleConfirmDeleteDivision = async () => {
    if (!deleteDivTarget) return
    const memberCount = deleteDivTarget.members_count ?? 0
    if (memberCount > 0 && !moveToDivisionId) {
      setDeleteDivError('Pilih divisi tujuan untuk memindahkan anggota terlebih dahulu.')
      return
    }

    setIsDeletingDiv(true)
    setDeleteDivError(null)
    try {
      const res = await deleteAdminDivision(
        deleteDivTarget.id,
        memberCount > 0 ? Number(moveToDivisionId) : null,
      )
      setDeleteDivTarget(null)
      onSuccess(res.message || 'Divisi berhasil dihapus.')
      await loadAll()
    } catch (err: unknown) {
      setDeleteDivError(err instanceof ApiError ? err.message : 'Gagal menghapus divisi.')
    } finally {
      setIsDeletingDiv(false)
    }
  }

  // Pengelompokan daftar anggota
  const groups: Array<{
    key: string
    title: string
    subtitle?: string
    items: OrganizationMemberData[]
  }> = [
    ...NON_DIVISION_TIERS.map(({ tier, label }) => ({
      key: `tier-${tier}`,
      title: label,
      items: members.filter((m) => (m.tier || 'anggota') === tier),
    })),
    ...divisions.map((div) => ({
      key: `div-${div.id}`,
      title: `Divisi ${div.name}`,
      subtitle: 'Anggota Divisi',
      items: members.filter(
        (m) => (m.tier || 'anggota') === 'anggota' && m.division_id === div.id,
      ),
    })),
  ]

  const legacyUnassigned = members.filter(
    (m) => (m.tier || 'anggota') === 'anggota' && !m.division_id,
  )
  if (legacyUnassigned.length > 0) {
    groups.push({
      key: 'legacy-unassigned',
      title: 'Anggota Belum Masuk Divisi',
      subtitle: 'Silakan sunting untuk menetapkan divisi',
      items: legacyUnassigned,
    })
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (loadError) {
    return <ErrorState message={loadError} onRetry={() => void loadAll()} retryLabel="Coba lagi" />
  }

  const otherDivisionsForMove = deleteDivTarget
    ? divisions.filter((d) => d.id !== deleteDivTarget.id)
    : []

  return (
    <div className="space-y-8">
      {/* Bagian 1: Pengelolaan Divisi */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <Layers className="w-5 h-5 text-[var(--accent)]" aria-hidden="true" />
              Daftar Divisi Organisasi
            </CardTitle>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Kelola divisi untuk anggota. Divisi yang masih memiliki anggota perlu memindahkan anggotanya sebelum dihapus.
            </p>
          </div>
          <Button type="button" variant="secondary" onClick={openAddDivision} className="min-h-[44px] shrink-0">
            <FolderPlus className="w-4 h-4 mr-2" aria-hidden="true" />
            Tambah Divisi
          </Button>
        </CardHeader>
        <CardContent>
          {divisions.length === 0 ? (
            <EmptyState
              icon={<Layers className="w-7 h-7 text-[var(--accent)]" />}
              title="Belum Ada Divisi"
              description="Tambahkan divisi terlebih dahulu sebelum menambahkan Anggota Divisi."
            />
          ) : (
            <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-xl overflow-hidden bg-[var(--bg-base)]">
              {divisions.map((div, index) => (
                <div
                  key={div.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={index === 0 || isReorderingDiv}
                        onClick={() => void handleMoveDivision(index, -1)}
                        className="min-w-[44px] min-h-[44px] px-0"
                        aria-label={`Naikkan divisi ${div.name}`}
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={index === divisions.length - 1 || isReorderingDiv}
                        onClick={() => void handleMoveDivision(index, 1)}
                        className="min-w-[44px] min-h-[44px] px-0"
                        aria-label={`Turunkan divisi ${div.name}`}
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[var(--text-main)] truncate">
                        {div.name}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {div.members_count ?? 0} anggota
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-auto">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openEditDivision(div)}
                      className="min-h-[44px] min-w-[44px] px-2.5"
                      aria-label={`Ubah divisi ${div.name}`}
                    >
                      <Edit2 className="w-4 h-4 text-[var(--accent)]" />
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openDeleteDivision(div)}
                      className="min-h-[44px] min-w-[44px] px-2.5 hover:bg-[var(--danger-surface)] hover:border-[var(--danger-border)]"
                      aria-label={`Hapus divisi ${div.name}`}
                    >
                      <Trash2 className="w-4 h-4 text-[var(--danger)]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bagian 2: Susunan Pengurus Dikelompokkan per Tingkat & Divisi */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-main)]">
              Susunan Pengurus Organisasi
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Daftar dikelompokkan per kelompok (tingkat atau divisi). Ketuk judul kelompok untuk melipat, dan atur urutan Naik/Turun di dalam kelompok.
            </p>
          </div>
          <Button type="button" onClick={openAddModal} className="min-h-[44px] shrink-0">
            <UserPlus className="w-4 h-4 mr-2" />
            Tambah Pengurus
          </Button>
        </div>

        {members.length === 0 ? (
          <EmptyState
            icon={<UserPlus className="w-8 h-8 text-[var(--accent)]" />}
            title="Belum Ada Pengurus"
            description="Tambahkan pengurus pertama untuk ditampilkan pada struktur organisasi."
            action={
              <Button type="button" onClick={openAddModal} className="min-h-[44px]">
                <UserPlus className="w-4 h-4 mr-2" />
                Tambah Pengurus
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {groups.map((group) => {
              if (group.items.length === 0) return null

              return (
                <Card key={group.key}>
                  <CardHeader className="p-0 border-b border-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedGroups((prev) => {
                          const next = new Set(prev)
                          if (next.has(group.key)) next.delete(group.key)
                          else next.add(group.key)
                          return next
                        })
                      }
                      aria-expanded={!collapsedGroups.has(group.key)}
                      className="flex w-full min-h-[56px] items-center justify-between gap-3 px-5 py-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
                    >
                      <span>
                        <CardTitle className="text-base">{group.title}</CardTitle>
                        {group.subtitle && (
                          <span className="block text-xs text-[var(--text-muted)] mt-0.5">{group.subtitle}</span>
                        )}
                      </span>
                      <span className="flex items-center gap-3">
                        <Badge variant="info">{group.items.length} orang</Badge>
                        <ChevronDown
                          className={`w-5 h-5 text-[var(--text-muted)] transition-transform motion-reduce:transition-none ${collapsedGroups.has(group.key) ? '' : 'rotate-180'}`}
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  </CardHeader>

                  <CardContent
                    className="p-0 divide-y divide-[var(--border-hairline)]"
                    hidden={collapsedGroups.has(group.key)}
                  >
                    {group.items.map((row, index) => (
                      <div
                        key={row.id ?? `${row.name}-${index}`}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={index === 0 || isReordering}
                              onClick={() => void handleMoveInGroup(group.items, index, -1)}
                              className="min-w-[44px] min-h-[44px] px-0"
                              aria-label={`Naikkan urutan ${row.name}`}
                              title="Naikkan urutan"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={index === group.items.length - 1 || isReordering}
                              onClick={() => void handleMoveInGroup(group.items, index, 1)}
                              className="min-w-[44px] min-h-[44px] px-0"
                              aria-label={`Turunkan urutan ${row.name}`}
                              title="Turunkan urutan"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </Button>
                          </div>

                          {row.photo_url ? (
                            <button
                              type="button"
                              onClick={() => setViewPhoto(row)}
                              aria-label={`Lihat foto ${row.name} lebih besar`}
                              className="shrink-0 cursor-zoom-in rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                            >
                              <img
                                src={row.photo_url}
                                alt={row.name}
                                className="w-16 h-16 rounded-full object-cover border-2 border-[var(--border-strong)]"
                              />
                            </button>
                          ) : (
                            <div className="w-16 h-16 rounded-full bg-[var(--bg-elevated)] border-2 border-[var(--border-strong)] flex items-center justify-center text-sm font-bold text-[var(--accent)] shrink-0">
                              {getInitials(row.name)}
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text-main)] truncate">
                              {row.name}
                            </div>
                            <div className="text-xs text-[var(--accent)] truncate">
                              {row.position}
                            </div>
                            {row.period && (
                              <div className="text-xs text-[var(--text-muted)] truncate">
                                Periode {row.period}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => void handleToggleVisible(row)}
                            className="min-h-[44px] inline-flex items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-full"
                            aria-label={`Ubah visibilitas ${row.name}`}
                          >
                            {row.is_visible ? (
                              <Badge variant="published">
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                Tampil
                              </Badge>
                            ) : (
                              <Badge variant="draft">
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                Tersembunyi
                              </Badge>
                            )}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setPhotoTarget(row)}
                              className="min-h-[44px] min-w-[44px] px-2.5"
                              aria-label={`Atur foto ${row.name}`}
                              title="Atur foto"
                            >
                              <Camera className="w-4 h-4 text-[var(--accent)]" />
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => openEditModal(row)}
                              className="min-h-[44px] min-w-[44px] px-2.5"
                              aria-label={`Ubah ${row.name}`}
                              title="Ubah data"
                            >
                              <Edit2 className="w-4 h-4 text-[var(--accent)]" />
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setDeleteError(null)
                                setDeleteTarget(row)
                              }}
                              className="min-h-[44px] min-w-[44px] px-2.5 hover:bg-[var(--danger-surface)] hover:border-[var(--danger-border)]"
                              aria-label={`Hapus ${row.name}`}
                              title="Hapus pengurus"
                            >
                              <Trash2 className="w-4 h-4 text-[var(--danger)]" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal Tambah / Ubah Pengurus */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => !isSubmittingForm && setIsFormOpen(false)}
        title={editingMember ? `Ubah Pengurus: ${editingMember.name}` : 'Tambah Pengurus Baru'}
        closeOnOverlayClick={!isSubmittingForm}
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div
              className="p-3.5 rounded-xl bg-[var(--danger-surface)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs flex items-start gap-2"
              role="alert"
            >
              <AlertTriangle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <Input
            label="Nama Lengkap"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            errorMessage={fieldErrors.name?.[0]}
            maxLength={100}
            required
          />

          <Select
            label="Kelompok"
            value={kelompok}
            onChange={(e) => {
              setKelompok(e.target.value)
              setFieldErrors((prev) => ({ ...prev, kelompok: [] }))
            }}
            helperText="Satu pilihan ini menentukan di mana pengurus tampil pada struktur organisasi."
            options={[
              { value: '', label: '-- Pilih kelompok --' },
              ...NON_DIVISION_TIERS.map((t) => ({ value: `tier:${t.tier}`, label: t.label })),
              ...divisions.map((d) => ({ value: `div:${d.id}`, label: `Divisi ${d.name}` })),
            ]}
            errorMessage={fieldErrors.kelompok?.[0]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Jabatan"
              value={form.position}
              onChange={(e) => setForm((p) => ({ ...p, position: e.target.value }))}
              errorMessage={fieldErrors.position?.[0]}
              placeholder="Contoh: Ketua RT, Sekretaris 1, Anggota"
              maxLength={100}
              required
            />
            <Input
              label="Periode Kepengurusan"
              value={form.period ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, period: e.target.value }))}
              errorMessage={fieldErrors.period?.[0]}
              placeholder="Contoh: 2025-2028"
              maxLength={50}
            />
          </div>

          <Textarea
            label="Bio / Tugas Singkat"
            value={form.bio ?? ''}
            onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
            errorMessage={fieldErrors.bio?.[0]}
            helperText="Maksimal 300 karakter."
            maxLength={300}
            rows={3}
          />

          <label className="flex items-center gap-3 p-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={form.is_visible}
              onChange={(e) => setForm((p) => ({ ...p, is_visible: e.target.checked }))}
              className="w-4 h-4 rounded text-[var(--primary)] focus:ring-2 focus:ring-[var(--accent)]"
            />
            <span className="text-sm text-[var(--text-main)]">
              Tampilkan di halaman publik warga
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-hairline)]">
            <Button
              type="button"
              variant="ghost"
              disabled={isSubmittingForm}
              onClick={() => setIsFormOpen(false)}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button type="submit" isLoading={isSubmittingForm} className="min-h-[44px]">
              {editingMember ? 'Simpan Perubahan' : 'Tambah Pengurus'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Foto Pengurus (Crop 1:1) */}
      <Modal
        isOpen={Boolean(photoTarget)}
        onClose={() => setPhotoTarget(null)}
        title={`Foto Pengurus: ${photoTarget?.name || ''}`}
        size="sm"
      >
        {photoTarget && photoTarget.id && (
          <div className="space-y-4">
            <ImageUploadField
              label="Unggah Foto Profil"
              aspect="1:1"
              currentUrl={photoTarget.photo_url}
              fallbackText={getInitials(photoTarget.name)}
              onUpload={async (file) => {
                const res = await uploadMemberPhoto(photoTarget.id!, file)
                setPhotoTarget(res.data)
                onSuccess(res.message || 'Foto pengurus berhasil diperbarui.')
                await loadAll()
              }}
              onDelete={
                photoTarget.photo_url
                  ? async () => {
                      const res = await deleteMemberPhoto(photoTarget.id!)
                      setPhotoTarget(res.data)
                      onSuccess(res.message || 'Foto pengurus berhasil dihapus.')
                      await loadAll()
                    }
                  : undefined
              }
            />
            <div className="flex justify-end pt-2 border-t border-[var(--border-hairline)]">
              <Button type="button" variant="secondary" onClick={() => setPhotoTarget(null)} className="min-h-[44px]">
                Selesai
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Pratinjau foto besar */}
      <Modal
        isOpen={Boolean(viewPhoto)}
        onClose={() => setViewPhoto(null)}
        title={viewPhoto?.name ?? 'Foto pengurus'}
        description={viewPhoto?.position}
        size="md"
      >
        {viewPhoto?.photo_url && (
          <img
            src={viewPhoto.photo_url}
            alt={`Foto ${viewPhoto.name}`}
            className="mx-auto max-h-[70vh] w-full rounded-xl object-contain"
          />
        )}
      </Modal>

      {/* Dialog Konfirmasi Hapus Pengurus */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Pengurus?"
        description={
          <>
            Anda yakin ingin menghapus <strong className="text-[var(--text-main)]">{deleteTarget?.name}</strong>{' '}
            ({deleteTarget?.position})? Foto pengurus juga akan dihapus permanen dari penyimpanan.
          </>
        }
        confirmLabel="Hapus Pengurus"
        variant="danger"
        isLoading={isDeleting}
        errorMessage={deleteError}
      />

      {/* Modal Tambah / Ubah Divisi */}
      <Modal
        isOpen={isDivModalOpen}
        onClose={() => !isSubmittingDiv && setIsDivModalOpen(false)}
        title={editingDivision ? `Ubah Divisi: ${editingDivision.name}` : 'Tambah Divisi Baru'}
        size="sm"
        closeOnOverlayClick={!isSubmittingDiv}
      >
        <form onSubmit={handleSaveDivision} className="space-y-4">
          {divFormError && (
            <div
              role="alert"
              className="p-3 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)]"
            >
              {divFormError}
            </div>
          )}

          <Input
            label="Nama Divisi"
            value={divName}
            onChange={(e) => setDivName(e.target.value)}
            placeholder="Contoh: Humas"
            maxLength={100}
            required
          />

          <Select
            label="Kategori Ikon"
            value={divIconKey}
            onChange={(e) => setDivIconKey(e.target.value as DivisionIconKey)}
            options={ICON_OPTIONS}
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-hairline)]">
            <Button
              type="button"
              variant="ghost"
              disabled={isSubmittingDiv}
              onClick={() => setIsDivModalOpen(false)}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button type="submit" isLoading={isSubmittingDiv} className="min-h-[44px]">
              {editingDivision ? 'Simpan Divisi' : 'Tambah Divisi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Dialog Hapus Divisi (Kosong -> ConfirmDialog; Punya Anggota -> Pilih Pindah Divisi) */}
      {deleteDivTarget && (deleteDivTarget.members_count ?? 0) === 0 ? (
        <ConfirmDialog
          isOpen={true}
          onClose={() => !isDeletingDiv && setDeleteDivTarget(null)}
          onConfirm={() => void handleConfirmDeleteDivision()}
          title="Hapus Divisi?"
          description={`Apakah Anda yakin ingin menghapus divisi "${deleteDivTarget.name}"?`}
          confirmLabel="Ya, Hapus Divisi"
          variant="danger"
          isLoading={isDeletingDiv}
          errorMessage={deleteDivError}
        />
      ) : (
        <Modal
          isOpen={Boolean(deleteDivTarget)}
          onClose={() => !isDeletingDiv && setDeleteDivTarget(null)}
          title="Pindahkan Anggota & Hapus Divisi"
          size="sm"
          closeOnOverlayClick={!isDeletingDiv}
        >
          {deleteDivTarget && (
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                Divisi <strong className="text-[var(--text-main)]">{deleteDivTarget.name}</strong> masih
                memiliki <strong className="text-[var(--text-main)]">{deleteDivTarget.members_count}</strong> anggota.
                Pilih divisi tujuan untuk memindahkan seluruh anggota sebelum divisi ini dihapus.
              </p>

              {deleteDivError && (
                <div
                  role="alert"
                  className="p-3 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)]"
                >
                  {deleteDivError}
                </div>
              )}

              {otherDivisionsForMove.length === 0 ? (
                <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--warning-surface)] border border-[var(--warning-border)] text-xs text-[var(--warning-text)]">
                  Tidak ada divisi lain yang tersedia. Tambahkan divisi baru terlebih dahulu atau ubah tingkat anggotanya.
                </div>
              ) : (
                <Select
                  label="Pindahkan Anggota ke Divisi"
                  value={moveToDivisionId}
                  onChange={(e) => setMoveToDivisionId(e.target.value)}
                  options={otherDivisionsForMove.map((d) => ({
                    value: String(d.id),
                    label: d.name,
                  }))}
                />
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-hairline)]">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={isDeletingDiv}
                  onClick={() => setDeleteDivTarget(null)}
                  className="min-h-[44px]"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={isDeletingDiv || otherDivisionsForMove.length === 0}
                  onClick={() => void handleConfirmDeleteDivision()}
                  className="min-h-[44px]"
                >
                  {isDeletingDiv ? 'Memproses...' : 'Pindahkan & Hapus'}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}
