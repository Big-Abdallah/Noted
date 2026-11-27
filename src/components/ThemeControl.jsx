import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/useTheme.js'

const options = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
]

function ThemeControl() {
  const { theme, setTheme, storageError } = useTheme()

  return (
    <div className="grid gap-2">
      <div
        className="inline-flex w-fit max-w-full flex-wrap rounded-[10px] border border-border bg-page p-1"
        role="radiogroup"
        aria-label="Color theme"
      >
        {options.map(({ value, label, Icon }) => {
          const selected = theme === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(value)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-[8px] px-4 text-[13px] font-semibold transition-colors ${
                selected
                  ? 'bg-surface text-text shadow-xs'
                  : 'text-muted hover:text-text'
              }`}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>
      {storageError && <span className="text-[13px] font-normal text-error" role="status">{storageError}</span>}
    </div>
  )
}

export default ThemeControl
