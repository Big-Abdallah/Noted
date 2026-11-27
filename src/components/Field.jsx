import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

function Field({
  label,
  id,
  type = 'text',
  error,
  registration,
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false)
  const password = type === 'password'

  return (
    <div className="grid gap-2 text-[14px] font-semibold text-text">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={password && showPassword ? 'text' : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`h-[50px] w-full rounded-[10px] border bg-input px-[15px] text-[14px] text-text outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted ${password ? 'pe-12' : ''} ${error ? 'border-error focus:border-error focus:ring-[3px] focus:ring-error/15' : 'border-border focus:border-brand focus:ring-[3px] focus:ring-brand/15'} ${className}`}
          {...registration}
          {...props}
        />
        {password && (
          <button
            type="button"
            className="absolute inset-y-0 end-1.5 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] text-muted hover:text-text"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {error && <span id={`${id}-error`} className="text-[13px] font-normal leading-[1.55] text-error">{error}</span>}
    </div>
  )
}

export default Field
