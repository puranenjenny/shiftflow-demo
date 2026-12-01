import { useState } from 'react'
import { ConfirmDialog } from './ConfirmDialog'
import { toIsoDate } from '../domain/dates'
import { useApp } from '../state/AppContext'
import type { Role } from '../state/appState'

const ROLES: { value: Role; label: string }[] = [
  { value: 'supervisor', label: 'Esihenkilö' },
  { value: 'employee', label: 'Työntekijä' },
]

export function Header() {
  const { state, dispatch } = useApp()

  const [confirmOpen, setConfirmOpen] = useState(false)

  function closeDialog() {
    setConfirmOpen(false)
  }

  function handleReset() {
    dispatch({ type: 'reset-demo', today: toIsoDate(new Date()) })
    closeDialog()
  }

  return (
    <>
    <header className="app-header">
      <h1 className="app-title">ShiftFlow</h1>
      <nav aria-label="Näkymän valinta">
        <div className="role-switcher">
          {ROLES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className="role-button"
              aria-pressed={state.role === value}
              onClick={() => dispatch({ type: 'set-role', role: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>
      <button
        type="button"
        className="secondary-button"
        onClick={() => setConfirmOpen(true)}
      >
        Palauta alkutilaan
      </button>
    </header>
      <ConfirmDialog
        open={confirmOpen}
        title="Palauta alkutilaan?"
        description="Kaikki demon aikana tehdyt muutokset poistetaan ja alkuperäinen kuvitteellinen demodata palautetaan. Toimintoa ei voi perua."
        confirmLabel="Palauta alkutilaan"
        cancelLabel="Peruuta"
        onConfirm={handleReset}
        onCancel={closeDialog}
      />
    </>
  )
}
