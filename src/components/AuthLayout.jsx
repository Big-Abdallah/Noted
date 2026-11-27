import { useEffect, useRef } from 'react'
import { Sparkles } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import Brand from './Brand.jsx'

function AuthLayout({
  eyebrow,
  title,
  description,
  pageTitle,
  showHero = false,
  children,
  footer,
}) {
  const location = useLocation()
  const prevPathRef = useRef(location.pathname)
  const headingRef = useRef(null)

  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} · Noted` : 'Noted'
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname
      requestAnimationFrame(() => {
        headingRef.current?.focus({ preventScroll: true })
      })
    }
  }, [location.pathname, pageTitle])

  return (
    <div className="min-h-screen bg-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-[9px] focus:bg-brand focus:px-4 focus:py-2.5 focus:text-[14px] focus:font-bold focus:text-brand-foreground focus:shadow-lg"
      >
        Skip to content
      </a>
      {showHero ? (
        <div className="grid min-h-screen grid-cols-[minmax(350px,0.95fr)_minmax(470px,1.05fr)] bg-surface max-[821px]:grid-cols-[minmax(280px,0.8fr)_minmax(420px,1.2fr)] max-[640.01px]:block">
          <section className="relative isolate flex min-h-screen flex-col overflow-hidden bg-brand-soft px-[clamp(36px,6vw,90px)] py-[45px] text-text max-[821px]:px-8 max-[821px]:py-[35px] max-[640.01px]:min-h-0 max-[640.01px]:px-5 max-[640.01px]:py-4">
            <div className="flex items-center justify-between gap-3">
              <Brand />
              <span className="hidden text-[13px] font-semibold text-brand-soft-text max-[640.01px]:inline">
                A calm space for notes
              </span>
            </div>
            <div className="relative z-[1] mt-auto mb-[42px] max-w-[460px] max-[640.01px]:hidden">
              <span className="text-[12px] font-bold uppercase tracking-[1.65px] text-brand-soft-text">A little space for you</span>
              <p className="mb-[17px] mt-[18px] max-w-[430px] text-[clamp(40px,4.8vw,64px)] font-semibold leading-[1.06] tracking-[-3px] text-text max-[821px]:text-[44px] max-[821px]:tracking-[-2.4px]" style={{ fontFamily: 'var(--font-heading)' }}>
                Make room for every thought.
              </p>
              <p className="m-0 max-w-[355px] text-[15px] leading-[1.75] text-muted">
                Keep your ideas, lists, and little reminders together in one calm place.
              </p>
            </div>
            <div className="relative z-[1] max-w-[395px] rounded-[18px] border border-brand/15 bg-surface/75 px-[26px] pt-[23px] pb-[21px] shadow-md max-[640.01px]:hidden">
              <Sparkles size={20} className="text-brand-soft-text" aria-hidden="true" />
              <p className="mb-[18px] mt-[13px] text-[15px] leading-[1.6] text-text" style={{ fontFamily: 'var(--font-heading)' }}>
                “A thought becomes an idea when you give it somewhere to land.”
              </p>
              <span className="text-[12px] font-bold tracking-[1.1px] text-muted">YOUR SPACE, YOUR PACE</span>
            </div>
            <div className="absolute right-[-135px] top-[16%] z-[-1] size-[390px] rounded-full border border-brand/15 max-[640.01px]:hidden" />
            <div className="absolute right-[-72px] top-[22%] z-[-1] size-[260px] rounded-full border border-brand/15 max-[640.01px]:hidden" />
          </section>
          <main
            id="main-content"
            className="flex min-h-screen flex-col items-center justify-center bg-surface px-[40px] py-[44px] max-[821px]:px-7 max-[821px]:py-[36px] max-[640.01px]:min-h-0 max-[640.01px]:items-stretch max-[640.01px]:px-5 max-[640.01px]:pt-7 max-[640.01px]:pb-8"
          >
            <div className="w-[min(100%,420px)] max-[640.01px]:w-full">
              <span className="text-[12px] font-bold uppercase tracking-[1.5px] text-brand-soft-text">{eyebrow}</span>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="mb-[9px] mt-3 text-[clamp(28px,3vw,36px)] font-semibold leading-[1.2] tracking-[-1.2px] text-text outline-none max-[640.01px]:text-[28px]"
              >
                {title}
              </h1>
              <p className="mb-7 mt-0 text-[14px] leading-[1.65] text-muted">{description}</p>
              {children}
              {footer && <p className="mb-0 mt-6 text-center text-[14px] text-muted">{footer}</p>}
            </div>
            <p className="mb-0 mt-10 text-center text-[13px] text-muted max-[640.01px]:mt-8">Your thoughts are yours. Always.</p>
          </main>
        </div>
      ) : (
        <div className="flex min-h-screen flex-col bg-page">
          <header className="flex min-h-16 items-center justify-between border-b border-border bg-surface px-6 py-3 max-[640.01px]:px-5">
            <Brand compact />
          </header>
          <main id="main-content" className="flex flex-1 flex-col items-center justify-center px-5 py-10 max-[640.01px]:py-7">
            <div className="w-[min(100%,440px)] rounded-[14px] border border-border bg-surface p-7 shadow-sm max-[640.01px]:p-5">
              <span className="text-[12px] font-bold uppercase tracking-[1.5px] text-brand-soft-text">{eyebrow}</span>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="mb-2 mt-2.5 text-[28px] font-semibold leading-[1.2] tracking-[-1px] text-text outline-none"
              >
                {title}
              </h1>
              <p className="mb-6 mt-0 text-[14px] leading-[1.6] text-muted">{description}</p>
              {children}
              {footer && <p className="mb-0 mt-6 text-center text-[14px] text-muted">{footer}</p>}
            </div>
          </main>
        </div>
      )}
    </div>
  )
}

export default AuthLayout
