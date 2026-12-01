import { parseTime } from '../domain/dates'

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'))
const STANDARD_MINUTES = ['00', '15', '30', '45']

interface Props {
  id: string
  label: string
  /** "HH:MM" */
  value: string
  onChange: (value: string) => void
}

/** Accessible 24-hour time selection with separate hour and minute lists (no external dependency). */
export function TimeSelect({ id, label, value, onChange }: Props) {
  const valid = parseTime(value) !== null
  const [rawHour = '', rawMinute = ''] = valid ? value.split(':') : []
  const hour = rawHour.padStart(rawHour ? 2 : 0, '0')
  const minute = rawMinute.padStart(rawMinute ? 2 : 0, '0')
  // Keep any other valid minute value selectable so existing data is never silently changed.
  const minutes = minute && !STANDARD_MINUTES.includes(minute) ? [...STANDARD_MINUTES, minute].sort() : STANDARD_MINUTES
  const change = (nextHour: string, nextMinute: string) => onChange(`${nextHour || '00'}:${nextMinute || '00'}`)

  return (
    <div className="field time-select" role="group" aria-labelledby={`${id}-label`}>
      <span id={`${id}-label`} className="field-label">
        {label}
      </span>
      <div className="time-select-controls">
        <select id={`${id}-hour`} aria-label={`${label}, tunnit`} value={hour} onChange={(e) => change(e.target.value, minute)}>
          {!valid && <option value="">tt</option>}
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span aria-hidden="true">:</span>
        <select id={`${id}-minute`} aria-label={`${label}, minuutit`} value={minute} onChange={(e) => change(hour, e.target.value)}>
          {!valid && <option value="">mm</option>}
          {minutes.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
