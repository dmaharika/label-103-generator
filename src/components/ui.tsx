import type { ReactNode } from 'react'

export function Card({ title, step, children, actions }: {
  title: string
  step?: number
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white shadow-sm">
      <header className="flex items-center justify-between gap-3 border-b border-stone-100 px-5 py-3.5">
        <h2 className="flex items-center gap-2.5 text-[15px] font-semibold text-stone-800">
          {step !== undefined && (
            <span className="grid size-6 place-items-center rounded-full bg-teal-700 text-xs font-bold text-white">
              {step}
            </span>
          )}
          {title}
        </h2>
        {actions}
      </header>
      <div className="p-5">{children}</div>
    </section>
  )
}

export function NumberField({ label, value, onChange, step = 0.5, min, max, suffix = 'mm', hint }: {
  label: string
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
  hint?: string
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-stone-600">{label}</span>
      <div className="flex items-center rounded-lg border border-stone-300 bg-white focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20">
        <input
          type="number"
          inputMode="decimal"
          className="w-full min-w-0 rounded-lg bg-transparent px-2.5 py-1.5 text-sm tabular-nums outline-none"
          value={Number.isFinite(value) ? value : ''}
          step={step}
          min={min}
          max={max}
          onChange={(e) => {
            const n = parseFloat(e.target.value.replace(',', '.'))
            if (Number.isFinite(n)) onChange(n)
          }}
        />
        {suffix && <span className="pr-2.5 text-xs text-stone-400">{suffix}</span>}
      </div>
      {hint && <span className="mt-1 block text-[11px] leading-snug text-stone-400">{hint}</span>}
    </label>
  )
}

export function TextField({ label, value, onChange }: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-stone-600">{label}</span>
      <input
        type="text"
        className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div>
      <span className="mb-1 block text-xs font-medium text-stone-600">{label}</span>
      <div className="flex rounded-lg border border-stone-300 bg-stone-50 p-0.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-md px-2 py-1 text-sm transition ${
              value === o.value ? 'bg-white font-medium text-teal-800 shadow-sm' : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Button({ children, onClick, variant = 'secondary', disabled, type = 'button' }: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'ghost'
  disabled?: boolean
  type?: 'button' | 'submit'
}) {
  const styles = {
    primary: 'bg-teal-700 text-white hover:bg-teal-800 shadow-sm disabled:bg-stone-300',
    secondary: 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 disabled:text-stone-400',
    ghost: 'text-teal-700 hover:bg-teal-50 disabled:text-stone-400',
  }[variant]
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed ${styles}`}
    >
      {children}
    </button>
  )
}
