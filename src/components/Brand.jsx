import { Link } from 'react-router-dom'

function Brand({ compact = false }) {
  return (
    <Link
      className={`relative z-[1] inline-flex min-h-[40px] items-center font-extrabold text-inherit no-underline ${compact ? 'gap-[9px] text-[18px] tracking-[-0.8px]' : 'gap-[10px] text-[19px] tracking-[-0.8px]'}`}
      style={{ fontFamily: 'var(--font-heading)' }}
      to="/notes"
      aria-label="Noted home"
    >
      <span className={`grid place-items-center bg-brand-chip font-extrabold tracking-[-1px] text-brand ${compact ? 'size-8 rounded-[10px] text-[16px]' : 'size-[35px] rounded-[12px] text-[18px]'}`} aria-hidden="true">n.</span>
      <span>noted</span>
    </Link>
  )
}

export default Brand
