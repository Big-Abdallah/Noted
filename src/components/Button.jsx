import { LoaderCircle } from 'lucide-react'

const variants = {
  primary: 'min-h-[44px] px-[18px] text-[14px] font-bold bg-brand text-brand-foreground hover:bg-brand-hover',
  secondary: 'min-h-[44px] px-[16px] text-[14px] font-semibold border border-border bg-surface text-text hover:bg-page',
  wide: 'min-h-[48px] w-full justify-center mt-[3px] px-[17px] text-[14px] font-bold bg-brand text-brand-foreground hover:bg-brand-hover',
  smallPrimary: 'min-h-[40px] max-[640.01px]:min-h-[44px] min-w-[105px] px-[18px] text-[13px] font-bold bg-brand text-brand-foreground hover:bg-brand-hover',
  newNote: 'min-h-[44px] px-[18px] text-[14px] font-bold bg-brand text-brand-foreground hover:bg-brand-hover',
  danger: 'min-h-[44px] px-[18px] text-[14px] font-bold bg-error text-white hover:opacity-90',
  text: 'min-h-[40px] max-[640.01px]:min-h-[44px] w-fit px-2.5 py-2 text-[13px] font-semibold bg-transparent text-brand-soft-text hover:bg-brand-soft/60 hover:underline',
  delete: 'min-h-[40px] max-[640.01px]:min-h-[44px] px-2.5 py-2 text-[13px] font-semibold bg-transparent text-error hover:bg-error/10 hover:underline',
  signOut: 'min-h-[40px] max-[640.01px]:min-h-[44px] px-2.5 py-2 text-[13px] font-semibold bg-transparent text-brand-soft-text hover:bg-brand-soft/60 hover:underline',
}

function Button({
  as: Component = 'button',
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
  children,
  ...props
}) {
  return (
    <Component
      className={`inline-flex items-center justify-center gap-2 rounded-[9px] transition-[background-color,transform,opacity] duration-150 enabled:hover:-translate-y-px motion-reduce:enabled:hover:translate-y-0 disabled:cursor-not-allowed disabled:opacity-[0.65] ${variants[variant]} ${className}`}
      disabled={Component === 'button' ? disabled || loading : undefined}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
      {children}
    </Component>
  )
}

export default Button
