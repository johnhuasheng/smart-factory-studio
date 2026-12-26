import { useEffect, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useStore } from '../state'

import { meta } from '../core/catalog'
export function useT() {
  let en = useStore((s) => s.en)
  return (zh: string, english: string) => (en ? english : zh)
}
export function IconBtn({
  children,
  title,
  onClick,
  active = false,
  disabled = false,
  cls = '',
}: {
  children: ReactNode
  title: string
  onClick: () => void
  active?: boolean
  disabled?: boolean
  cls?: string
}) {
  return (
    <button
      type="button"
      className={'iconbtn ' + (active ? 'active ' : '') + cls}
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
export function Thumb({ kind }: { kind: string }) {
  return (
    <img
      className="thumb"
      draggable={false}
      src={import.meta.env.BASE_URL + 'previews/' + kind + '.png'}
      alt=""
    />
  )
}
export const nameOf = (d: { name: string; kind: string }, en: boolean) =>
  en && d.name === meta(d.kind).name ? meta(d.kind).en : d.name
export function Numeric({
  value,
  onChange,
  step = 0.1,
  min = -999,
  max = 999,
  disabled = false,
  label,
}: {
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
  disabled?: boolean
  label: string
}) {
  let [v, set] = useState(String(+value.toFixed(3)))
  useEffect(() => set(String(+value.toFixed(3))), [value])
  return (
    <input
      type="number"
      aria-label={label}
      disabled={disabled}
      step={step}
      min={min}
      max={max}
      value={v}
      onChange={(e) => set(e.target.value)}
      onBlur={() => {
        let n = Number(v)
        if (v.trim() && Number.isFinite(n)) {
          n = Math.min(max, Math.max(min, n))
          set(String(n))
          if (n !== value) onChange(n)
        } else set(String(value))
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    let fn = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [onClose])
  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-label={title}
        className={'dialog ' + (wide ? 'wide' : '')}
      >
        <header>
          <h2>{title}</h2>
          <IconBtn title="Close" onClick={onClose}>
            <X />
          </IconBtn>
        </header>
        {children}
      </section>
    </div>
  )
}
export function time(v: number) {
  let s = Math.floor(v)
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
