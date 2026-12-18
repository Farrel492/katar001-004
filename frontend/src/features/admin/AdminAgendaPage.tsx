import { useState, useEffect, useCallback } from 'react'
import {
  Calendar,
  Plus,
  Search,
  Edit,
  Trash2,
  Clock,
  MapPin,
} from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Input,
  Select,
  Textarea,
  Badge,
  Modal,
  ConfirmDialog,
  FormField,
  ImageUploadField,
  Toast,
  type ToastType,
  Spinner,
  EmptyState,
  DateTimePicker,
} from '@/components/ui'
import { BIDANG_OPTIONS } from '@/lib/bidang'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import {
  getAdminEvents,
  createAdminEvent,
  updateAdminEvent,
  deleteAdminEvent,
  uploadEventCover,
  deleteEventCover,
  publishAdminEvent,
  unpublishAdminEvent,
  type EventData,
} from '@/lib/api'
import { formatDateTime } from '@/lib/format'

export default function AdminAgendaPage() {
  useDocumentTitle('Manajemen Agenda', true)

  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null)
  const showToast = (message: string, type: ToastType) => {
    setToast({ message, type })
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr))
    }, 4500)
  }

  const [events, setEvents] = useState<EventData[]>([])
  const [isLoadingEvents, setIsLoadingEvents] = useState(true)
  const [eventSearch, setEventSearch] = useState('')
  const [eventStatusFilter, setEventStatusFilter] = useState('')
  const [eventPage, setEventPage] = useState(1)
  const [eventTotalPages, setEventTotalPages] = useState(1)

  // Modal Event Form
  const [isEventModalOpen, setIsEventModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<EventData | null>(null)
  const [eventFormData, setEventFormData] = useState({
    title: '',
    summary: '',
    description: '',
    category: 'Kegiatan',
    organizer_bidang: '',
    starts_at: '',
    ends_at: '',
    location: '',
    status: 'draft' as 'draft' | 'published',
  })
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null)
  const [pendingCoverPreview, setPendingCoverPreview] = useState<string | null>(null)
  const [isSavingEvent, setIsSavingEvent] = useState(false)
  const [eventFormErrors, setEventFormErrors] = useState<Record<string, string>>({})
  const [isEventDirty, setIsEventDirty] = useState(false)
  useUnsavedChanges(isEventDirty)

  // Dialog Konfirmasi Event
  const [confirmDeleteEvent, setConfirmDeleteEvent] = useState<EventData | null>(null)
  const [confirmPublishEvent, setConfirmPublishEvent] = useState<EventData | null>(null)
  const [isConfirmModalPublishOpen, setIsConfirmModalPublishOpen] = useState(false)
  const [isTogglingPublish, setIsTogglingPublish] = useState(false)

  const clearPendingCover = useCallback(() => {
    setPendingCoverFile(null)
    setPendingCoverPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
  }, [])

  useEffect(() => {
    return () => {
      if (pendingCoverPreview) {
        URL.revokeObjectURL(pendingCoverPreview)
      }
    }
  }, [pendingCoverPreview])

  const fetchEvents = useCallback(async () => {
    setIsLoadingEvents(true)
    try {
      const res = await getAdminEvents({
        search: eventSearch,
        status: eventStatusFilter,
        page: eventPage,
      })
      setEvents(res.data)
      setEventTotalPages(res.last_page)
    } catch {
      showToast('Gagal memuat daftar agenda.', 'error')
    } finally {
      setIsLoadingEvents(false)
    }
  }, [eventSearch, eventStatusFilter, eventPage])

  useEffect(() => {
    fetchEvents()
  }, [fetchEvents])

  const openCreateEventModal = () => {
    setEditingEvent(null)
    clearPendingCover()
    setEventFormData({
      title: '',
      summary: '',
      description: '',
      category: 'Kegiatan',
      organizer_bidang: '',
      starts_at: '',
      ends_at: '',
      location: '',
      status: 'draft',
    })
    setEventFormErrors({})
    setIsEventDirty(false)
    setIsEventModalOpen(true)
  }

  const openEditEventModal = (event: EventData) => {
    setEditingEvent(event)
    clearPendingCover()
    const formatForInput = (iso: string | null) => {
      if (!iso) return ''
      const d = new Date(iso)
      const tzOffset = d.getTimezoneOffset() * 60000
      const localISOTime = new Date(d.getTime() - tzOffset).toISOString().slice(0, 16)
      return localISOTime
    }

    setEventFormData({
      title: event.title,
      summary: event.summary,
      description: event.description,
      category: event.category,
      organizer_bidang: event.organizer_bidang || '',
      starts_at: formatForInput(event.starts_at),
      ends_at: formatForInput(event.ends_at),
      location: event.location || '',
      status: event.status,
    })
    setEventFormErrors({})
    setIsEventDirty(false)
    setIsEventModalOpen(true)
  }

  const executeSaveEvent = async () => {
    setIsSavingEvent(true)
    try {
      const basePayload = {
        title: eventFormData.title.trim(),
        summary: eventFormData.summary.trim(),
        description: eventFormData.description.trim(),
        category: eventFormData.category,
        organizer_bidang: eventFormData.organizer_bidang || null,
        starts_at: new Date(eventFormData.starts_at).toISOString(),
        ends_at: eventFormData.ends_at ? new Date(eventFormData.ends_at).toISOString() : null,
        location: eventFormData.location.trim() || null,
      }

      if (editingEvent) {
        await updateAdminEvent(editingEvent.id, {
          ...basePayload,
          status: eventFormData.status,
        })
        showToast('Agenda berhasil diperbarui.', 'success')
      } else {
        // Selalu simpan sebagai draft lebih dulu agar aman bila unggah sampul gagal
        const created = await createAdminEvent({
          ...basePayload,
          status: 'draft',
        })

        if (pendingCoverFile) {
          try {
            await uploadEventCover(created.data.id, pendingCoverFile)
          } catch {
            clearPendingCover()
            setIsEventDirty(false)
            setIsEventModalOpen(false)
            setIsConfirmModalPublishOpen(false)
            fetchEvents()
            showToast('Agenda tersimpan, sampul gagal diunggah, coba lagi dari Ubah', 'error')
            return
          }
        }

        if (eventFormData.status === 'published') {
          await publishAdminEvent(created.data.id)
          showToast('Agenda berhasil dibuat dan diterbitkan.', 'success')
        } else {
          showToast('Agenda berhasil dibuat sebagai draf.', 'success')
        }
      }

      clearPendingCover()
      setIsEventDirty(false)
      setIsEventModalOpen(false)
      setIsConfirmModalPublishOpen(false)
      fetchEvents()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan agenda.'
      showToast(msg, 'error')
    } finally {
      setIsSavingEvent(false)
    }
  }

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    setEventFormErrors({})

    if (!eventFormData.title.trim()) {
      setEventFormErrors((prev) => ({ ...prev, title: 'Judul agenda wajib diisi.' }))
      return
    }
    if (!eventFormData.starts_at) {
      setEventFormErrors((prev) => ({ ...prev, starts_at: 'Waktu mulai acara wajib diisi.' }))
      return
    }

    const needsPublishConfirm =
      (!editingEvent && eventFormData.status === 'published') ||
      (editingEvent && editingEvent.status !== eventFormData.status)

    if (needsPublishConfirm) {
      setIsConfirmModalPublishOpen(true)
      return
    }

    await executeSaveEvent()
  }

  const handleDeleteEvent = async () => {
    if (!confirmDeleteEvent) return
    try {
      await deleteAdminEvent(confirmDeleteEvent.id)
      showToast('Agenda berhasil dihapus.', 'success')
      setConfirmDeleteEvent(null)
      fetchEvents()
    } catch {
      showToast('Gagal menghapus agenda.', 'error')
    }
  }

  const handleConfirmTogglePublishEvent = async () => {
    if (!confirmPublishEvent) return
    setIsTogglingPublish(true)
    try {
      if (confirmPublishEvent.status === 'published') {
        await unpublishAdminEvent(confirmPublishEvent.id)
        showToast(`Publikasi "${confirmPublishEvent.title}" dibatalkan.`, 'info')
      } else {
        await publishAdminEvent(confirmPublishEvent.id)
        showToast(`Agenda "${confirmPublishEvent.title}" berhasil diterbitkan.`, 'success')
      }
      setConfirmPublishEvent(null)
      fetchEvents()
    } catch {
      showToast('Gagal mengubah status publikasi agenda.', 'error')
    } finally {
      setIsTogglingPublish(false)
    }
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      <Toast
        message={toast?.message ?? null}
        type={toast?.type}
        onDismiss={() => setToast(null)}
      />

      {/* Header Utama */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div>
              <h1 className="text-2xl font-extrabold text-[var(--text-main)] tracking-tight flex items-center gap-2.5">
                <Calendar className="w-6 h-6 text-[var(--primary)]" />
                Manajemen Agenda Kegiatan
              </h1>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                Kelola jadwal kegiatan, rapat, dan kerja bakti warga RT 001 RW 004.
              </p>
          </div>

            <Button onClick={openCreateEventModal} className="flex items-center gap-2 shadow-sm">
              <Plus className="w-4 h-4" />
              Tambah Agenda Baru
            </Button>
        </div>

        {/* Bar Filter & Pencarian */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[var(--bg-surface)]/60 p-4 rounded-2xl border border-[var(--border-hairline)]">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari judul kegiatan..."
                value={eventSearch}
                onChange={(e) => {
                  setEventSearch(e.target.value)
                  setEventPage(1)
                }}
                className="w-full bg-[var(--bg-base)] border border-[var(--border-hairline)] rounded-xl pl-10 pr-4 py-2 text-sm text-[var(--text-main)] placeholder:text-[var(--text-faint)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
            <div>
              <Select
                value={eventStatusFilter}
                onChange={(e) => {
                  setEventStatusFilter(e.target.value)
                  setEventPage(1)
                }}
                options={[
                  { value: '', label: 'Semua Status' },
                  { value: 'published', label: 'Terbit (Published)' },
                  { value: 'draft', label: 'Draft' },
                ]}
              />
            </div>
          </div>

          {/* Konten Agenda */}
          {isLoadingEvents ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3">
              <Spinner size="lg" />
              <p className="text-sm text-[var(--text-muted)]">Memuat daftar agenda...</p>
            </div>
          ) : events.length === 0 ? (
            <EmptyState
              icon={<Calendar className="w-8 h-8 text-[var(--primary)]" />}
              title="Belum Ada Agenda Kegiatan"
              description="Buat agenda baru untuk mengumumkan rencana kegiatan warga RT 001."
              action={
                <Button onClick={openCreateEventModal} className="flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Buat Agenda Pertama
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((event) => {
                const isUpcoming = new Date(event.starts_at) >= new Date()
                return (
                    <Card key={event.id} className="flex flex-col justify-between border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 hover:border-[var(--border-strong)] transition-all">
                      <div>
                          <div className="relative aspect-video w-full rounded-t-2xl overflow-hidden bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)]">
                            {event.cover_url ? (
                              <img
                                src={event.cover_url}
                                alt={event.title}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--text-faint)]">
                        <Calendar className="w-10 h-10 opacity-30" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
                      <Badge variant={event.status === 'published' ? 'published' : 'draft'}>
                        {event.status === 'published' ? 'Terbit' : 'Draft'}
                      </Badge>
                      <Badge variant="info">
                        {event.category}
                      </Badge>
                      {event.organizer_label && <Badge variant="preview">{event.organizer_label}</Badge>}
                    </div>
                  </div>

                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2 text-xs text-[var(--accent)] font-medium mb-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatDateTime(event.starts_at)}
                      <span className={`px-1.5 py-0.5 rounded text-[10px] ${isUpcoming ? 'bg-[var(--warning-surface)] text-[var(--accent)] border border-[var(--warning-border)]' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'}`}>
                        {isUpcoming ? 'Akan Datang' : 'Sudah Lewat'}
                      </span>
                    </div>
                    <CardTitle className="text-lg line-clamp-1">{event.title}</CardTitle>
                    <CardDescription className="line-clamp-2 mt-1">{event.summary}</CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-2 text-xs text-[var(--text-muted)]">
                    {event.location && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[var(--text-faint)] shrink-0" />
                        <span className="line-clamp-1">{event.location}</span>
                      </div>
                    )}
                  </CardContent>
                </div>

                            <div className="p-4 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 bg-[var(--bg-base)]/40">
                              <Button
                                variant={event.status === 'published' ? 'secondary' : 'primary'}
                                size="sm"
                                onClick={() => setConfirmPublishEvent(event)}
                                className="text-xs"
                              >
                                {event.status === 'published' ? 'Batal Terbit' : 'Terbitkan'}
                              </Button>

                              <div className="flex items-center gap-1.5">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openEditEventModal(event)}
                                  title="Ubah Agenda"
                                >
                                  <Edit className="w-4 h-4 text-[var(--accent)]" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setConfirmDeleteEvent(event)}
                                  title="Hapus Agenda"
                                >
                                  <Trash2 className="w-4 h-4 text-[var(--danger-text)]" />
                                </Button>
                              </div>
                            </div>
                          </Card>
                          )
          })}
                        </div>
      )}

                        {/* Paginasi Event */}
                        {eventTotalPages > 1 && (
                          <div className="flex justify-center items-center gap-2 pt-4">
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={eventPage <= 1}
                              onClick={() => setEventPage((p) => Math.max(1, p - 1))}
                            >
                              Sebelumnya
                            </Button>
                            <span className="text-xs text-[var(--text-muted)] px-2">
                              Halaman {eventPage} dari {eventTotalPages}
                            </span>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={eventPage >= eventTotalPages}
                              onClick={() => setEventPage((p) => Math.min(eventTotalPages, p + 1))}
                            >
                              Selanjutnya
                            </Button>
                          </div>
                        )}

                        {/* Modal Form Tambah / Ubah Event */}
                        <Modal
                          isOpen={isEventModalOpen}
                          onClose={() => {
                            clearPendingCover()
                            setIsEventModalOpen(false)
                          }}
                          title={editingEvent ? 'Ubah Agenda Kegiatan' : 'Tambah Agenda Kegiatan Baru'}
                          size="lg"
                        >
                          <form onSubmit={handleSaveEvent} className="space-y-4">
                            <FormField label="Judul Agenda" required errorMessage={eventFormErrors.title}>
                              <Input
                                value={eventFormData.title}
                                onChange={(e) => {
                                  setEventFormData({ ...eventFormData, title: e.target.value })
                                  setIsEventDirty(true)
                                }}
                                placeholder="Contoh: Kerja Bakti Akbar Lingkungan RT 001"
                                maxLength={150}
                              />
                            </FormField>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <FormField label="Kategori" required>
                                <Select
                                  value={eventFormData.category}
                                  onChange={(e) => {
                                    setEventFormData({ ...eventFormData, category: e.target.value })
                                    setIsEventDirty(true)
                                  }}
                                  options={[
                                    { value: 'Kegiatan', label: 'Kegiatan Umum' },
                                    { value: 'Bakti Sosial', label: 'Bakti Sosial' },
                                    { value: 'Rapat', label: 'Rapat Koordinasi' },
                                    { value: 'Olahraga', label: 'Olahraga / Seni' },
                                    { value: 'Lainnya', label: 'Lainnya' },
                                  ]}
                                />
                              </FormField>

                              <FormField label="Bidang Penyelenggara" helperText="Opsional. Tampil di halaman agenda warga.">
                                <Select
                                  value={eventFormData.organizer_bidang}
                                  onChange={(e) => {
                                    setEventFormData({ ...eventFormData, organizer_bidang: e.target.value })
                                    setIsEventDirty(true)
                                  }}
                                  options={[{ value: '', label: 'Tidak ditentukan' }, ...BIDANG_OPTIONS]}
                                />
                              </FormField>

                              <FormField label="Status Publikasi">
                                <Select
                                  value={eventFormData.status}
                                  onChange={(e) => {
                                    setEventFormData({ ...eventFormData, status: e.target.value as 'draft' | 'published' })
                                    setIsEventDirty(true)
                                  }}
                                  options={[
                                    { value: 'draft', label: 'Draft (Belum Tampil di Publik)' },
                                    { value: 'published', label: 'Terbitkan Langsung' },
                                  ]}
                                />
                              </FormField>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <DateTimePicker
                                label="Tanggal Mulai *"
                                value={eventFormData.starts_at}
                                errorMessage={eventFormErrors.starts_at}
                                onChange={(v) => {
                                  setEventFormData({ ...eventFormData, starts_at: v })
                                  setIsEventDirty(true)
                                }}
                              />

                              <DateTimePicker
                                label="Tanggal Selesai (Opsional)"
                                value={eventFormData.ends_at}
                                onChange={(v) => {
                                  setEventFormData({ ...eventFormData, ends_at: v })
                                  setIsEventDirty(true)
                                }}
                              />
                            </div>

                            <FormField label="Lokasi Acara">
                              <Input
                                value={eventFormData.location}
                                onChange={(e) => {
                                  setEventFormData({ ...eventFormData, location: e.target.value })
                                  setIsEventDirty(true)
                                }}
                                placeholder="Contoh: Balai Warga RW 004 / Sepanjang Jalan Utama RT 001"
                                maxLength={150}
                              />
                            </FormField>

                            <FormField label="Ringkasan Singkat (maks 300 karakter)" required>
                              <Textarea
                                value={eventFormData.summary}
                                onChange={(e) => {
                                  setEventFormData({ ...eventFormData, summary: e.target.value })
                                  setIsEventDirty(true)
                                }}
                                placeholder="Ringkasan singkat yang akan muncul pada kartu kegiatan..."
                                maxLength={300}
                                rows={2}
                              />
                            </FormField>

                            <FormField label="Deskripsi Lengkap Acara" required>
                              <Textarea
                                value={eventFormData.description}
                                onChange={(e) => {
                                  setEventFormData({ ...eventFormData, description: e.target.value })
                                  setIsEventDirty(true)
                                }}
                                placeholder="Jelaskan detail susunan acara, perlengkapan yang perlu dibawa, dll..."
                                rows={4}
                              />
                            </FormField>

                            {editingEvent ? (
                              <ImageUploadField
                                label="Foto Sampul Acara (JPG/PNG/WebP, maks 2 MB)"
                                currentUrl={editingEvent.cover_url}
                                aspect="16:9"
                                onUpload={async (file) => {
                                  await uploadEventCover(editingEvent.id, file)
                                  showToast('Foto sampul berhasil diperbarui.', 'success')
                                  fetchEvents()
                                }}
                                onDelete={async () => {
                                  await deleteEventCover(editingEvent.id)
                                  showToast('Foto sampul berhasil dihapus.', 'success')
                                  fetchEvents()
                                }}
                              />
                            ) : (
                              <ImageUploadField
                                label="Foto Sampul Acara (JPG/PNG/WebP, maks 2 MB)"
                                currentUrl={pendingCoverPreview}
                                aspect="16:9"
                                helperText="Opsional. Sampul diunggah setelah agenda tersimpan."
                                onUpload={async (file) => {
                                  const objectUrl = URL.createObjectURL(file)
                                  setPendingCoverFile(file)
                                  setPendingCoverPreview((prev) => {
                                    if (prev) URL.revokeObjectURL(prev)
                                    return objectUrl
                                  })
                                  setIsEventDirty(true)
                                }}
                                onDelete={
                                  pendingCoverPreview
                                    ? async () => {
                                        clearPendingCover()
                                      }
                                    : undefined
                                }
                              />
                            )}

                              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-hairline)]">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() => {
                                    clearPendingCover()
                                    setIsEventModalOpen(false)
                                  }}
                                >
                                  Batal
                                </Button>
                                <Button type="submit" disabled={isSavingEvent}>
                                  {isSavingEvent && <Spinner size="sm" className="mr-2" />}
                                  {editingEvent ? 'Simpan Perubahan' : 'Buat Agenda'}
                                </Button>
                              </div>
                          </form>
                        </Modal>

                        {/* Dialog Konfirmasi Hapus Event */}
                        <ConfirmDialog
                          isOpen={!!confirmDeleteEvent}
                          title="Hapus Agenda Kegiatan?"
                          description={`Apakah Anda yakin ingin menghapus agenda "${confirmDeleteEvent?.title}"? Tindakan ini akan mengarsipkan agenda (soft delete).`}
                          confirmLabel="Hapus Agenda"
                          variant="danger"
                          onConfirm={handleDeleteEvent}
                          onClose={() => setConfirmDeleteEvent(null)}
                        />

                        {/* Dialog Konfirmasi Terbitkan / Batal Terbit Event */}
                        <ConfirmDialog
                          isOpen={!!confirmPublishEvent}
                          title={confirmPublishEvent?.status === 'published' ? 'Batalkan Publikasi Agenda?' : 'Terbitkan Agenda Kegiatan?'}
                          description={
                            confirmPublishEvent?.status === 'published'
                              ? `Agenda "${confirmPublishEvent?.title}" akan disembunyikan dari warga dan kembali berstatus draf.`
                              : `Agenda "${confirmPublishEvent?.title}" akan terlihat oleh semua warga di halaman publik.`
                          }
                          confirmLabel={confirmPublishEvent?.status === 'published' ? 'Ya, Batal Terbit' : 'Ya, Terbitkan'}
                          variant={confirmPublishEvent?.status === 'published' ? 'danger' : 'primary'}
                          isLoading={isTogglingPublish}
                          onConfirm={handleConfirmTogglePublishEvent}
                          onClose={() => {
                            if (!isTogglingPublish) setConfirmPublishEvent(null)
                          }}
                        />

                        {/* Dialog Konfirmasi Perubahan Status Publikasi dari Form */}
                        <ConfirmDialog
                          isOpen={isConfirmModalPublishOpen}
                          title={eventFormData.status === 'published' ? 'Terbitkan Agenda Kegiatan?' : 'Simpan sebagai Draf (Sembunyikan)?'}
                          description={
                            eventFormData.status === 'published'
                              ? `Agenda "${eventFormData.title.trim() || 'ini'}" akan terlihat oleh semua warga di halaman publik.`
                              : `Agenda "${eventFormData.title.trim() || 'ini'}" akan disembunyikan dari warga.`
                          }
                          confirmLabel={eventFormData.status === 'published' ? 'Ya, Terbitkan' : 'Ya, Sembunyikan'}
                          variant={eventFormData.status === 'published' ? 'primary' : 'danger'}
                          isLoading={isSavingEvent}
                          onConfirm={executeSaveEvent}
                          onClose={() => {
                            if (!isSavingEvent) setIsConfirmModalPublishOpen(false)
                          }}
                        />
                      </div >
                      )
}
