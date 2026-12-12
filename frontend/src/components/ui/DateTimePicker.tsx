import { useId } from 'react'
import { cn } from '@/lib/utils'
import { DatePicker } from './DatePicker'

interface DateTimePickerProps {
  label: string
  /** 'YYYY-MM-DDTHH:mm' atau kosong */
  value: string
  onChange: (value: string) => void
  errorMessage?: string
  className?: string
}

/** Tanggal lewat kalender kustom + jam lewat input waktu (ikon jam terlihat di tema gelap). */
export function DateTimePicker({ label, value, onChange, errorMessage, className }: DateTimePickerProps) {
  const timeId = useId()
  const [date = '', time = ''] = value ? value.split('T') : []
  const setDate = (d: string) => onChange(d ? `${d}T${time || '00:00'}` : '')
  const setTime = (t: string) => onChange(date ? `${date}T${t || '00:00'}` : '')

  return (
    <div className={className}>
      <div className="grid grid-cols-[1fr_8.5rem] gap-2 items-end">
        <DatePicker label={label} value={date} onChange={setDate} errorMessage={errorMessage} />
        <div>
          <label htmlFor={timeId} className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">Jam</label>
          <input
            id={timeId}
            type="time"
            value={time}
            disabled={!date}
            onChange={(e) => setTime(e.target.value)}
            className={cn(
              'min-h-[44px] w-full rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-main)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 disabled:opacity-50',
            )}
          />
        </div>
      </div>
    </div>
  )
}
