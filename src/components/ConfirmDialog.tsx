import { Fragment, useEffect, useId, useRef } from 'react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  /** Optional labelled rows shown between the title and the description. */
  details?: { label: string; value: string }[]
  confirmLabel: string
  cancelLabel: string
  /** Visual tone of the confirm button; defaults to the destructive style. */
  confirmTone?: 'danger' | 'primary'
  onConfirm: () => void
  onCancel: () => void
}

/** Modal confirmation built on the native <dialog>: focus trap, Esc and inert background come for free. */
export function ConfirmDialog({
  open,
  title,
  description,
  details,
  confirmLabel,
  cancelLabel,
  confirmTone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const uid = useId()
  const titleId = `${uid}-title`
  const descriptionId = `${uid}-description`

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialog.showModal()
      // Safe default: focus the non-destructive action, not the first button.
      cancelRef.current?.focus()
    }
    if (!open && dialog.open) {
      dialog.close()
      returnFocusRef.current?.focus()
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {details && (
        <dl className="dialog-details">
          {details.map(({ label, value }) => (
            <Fragment key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </Fragment>
          ))}
        </dl>
      )}
      <p id={descriptionId} className="dialog-description">
        {description}
      </p>
      <div className="dialog-actions">
        <button ref={cancelRef} type="button" className="cancel-button" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={confirmTone === 'primary' ? 'primary-button' : 'danger-button'} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
