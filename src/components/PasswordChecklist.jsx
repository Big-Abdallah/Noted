import { Check, Circle } from 'lucide-react'

const rules = [
  { id: 'length', label: 'At least 10 characters', test: (value) => value.length >= 10 },
  { id: 'lower', label: 'Lowercase letter (a–z)', test: (value) => /[a-z]/.test(value) },
  { id: 'upper', label: 'Uppercase letter (A–Z)', test: (value) => /[A-Z]/.test(value) },
  { id: 'digit', label: 'Number (0–9)', test: (value) => /\d/.test(value) },
  { id: 'special', label: 'Special character (e.g. ! @ # $ %)', test: (value) => /[^A-Za-z0-9]/.test(value) },
]

function PasswordChecklist({ password = '' }) {
  const passedCount = rules.filter((rule) => rule.test(password)).length
  const strengthLabel = passedCount === 0
    ? 'Empty'
    : passedCount <= 2
      ? 'Weak'
      : passedCount <= 4
        ? 'Fair'
        : 'Strong'

  return (
    <div className="grid gap-2 rounded-[10px] border border-border bg-page p-3" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-semibold text-muted">Password strength</span>
        <span className={`text-[13px] font-bold ${passedCount === 5 ? 'text-success' : 'text-muted'}`}>
          {password ? strengthLabel : 'Enter a password'}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
        {rules.map((rule, index) => (
          <span
            key={rule.id}
            className={`h-1.5 rounded-full transition-colors ${
              index < passedCount
                ? passedCount === 5
                  ? 'bg-success'
                  : 'bg-brand'
                : 'bg-border'
            }`}
          />
        ))}
      </div>
      <ul className="m-0 grid list-none gap-1 p-0 sm:grid-cols-2">
        {rules.map((rule) => {
          const met = rule.test(password)
          return (
            <li
              key={rule.id}
              className={`flex items-center gap-1.5 text-[13px] ${met ? 'font-medium text-success' : 'text-muted'}`}
            >
              {met ? (
                <Check size={14} className="shrink-0" aria-hidden="true" />
              ) : (
                <Circle size={12} className="shrink-0 opacity-60" aria-hidden="true" />
              )}
              <span>{rule.label}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default PasswordChecklist
