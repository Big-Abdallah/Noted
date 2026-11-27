import { useEffect, useRef, useState } from 'react'
import { Archive, Settings, StickyNote, Trash2 } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { api } from '../api.js'
import Brand from './Brand.jsx'
import UserMenu from './UserMenu.jsx'

const navItems = [
  { to: '/notes', label: 'Notes', Icon: StickyNote },
  { to: '/archive', label: 'Archive', Icon: Archive },
  { to: '/trash', label: 'Trash', Icon: Trash2 },
]

function routeTitle(pathname) {
  if (pathname === '/notes/new') return 'New note · Noted'
  if (pathname.startsWith('/notes/')) return 'Note · Noted'
  if (pathname === '/notes') return 'Notes · Noted'
  if (pathname === '/archive') return 'Archive · Noted'
  if (pathname === '/trash') return 'Trash · Noted'
  if (pathname === '/settings') return 'Settings · Noted'
  return 'Noted'
}

function AppLayout({ children }) {
  const { user, setUser, error: authError } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [signOutError, setSignOutError] = useState('')
  const prevPathnameRef = useRef(location.pathname)

  useEffect(() => {
    document.title = routeTitle(location.pathname)

    if (prevPathnameRef.current !== location.pathname) {
      prevPathnameRef.current = location.pathname
      if (location.pathname !== '/notes/new') {
        requestAnimationFrame(() => {
          const heading = document.querySelector('#main-content h1')
          if (heading instanceof HTMLElement) {
            if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
            heading.focus({ preventScroll: true })
          }
        })
      }
    }
  }, [location.pathname])

  async function handleSignOut() {
    setSignOutError('')
    try {
      await api.post('/api/auth/logout')
      setUser(null)
      navigate('/login')
    } catch (requestError) {
      setSignOutError(requestError.message)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-[9px] focus:bg-brand focus:px-4 focus:py-2.5 focus:text-[14px] focus:font-bold focus:text-brand-foreground focus:shadow-lg"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-4 border-b border-border bg-surface/95 px-[max(6vw,calc((100vw-1080px)/2))] py-2.5 backdrop-blur max-[640.01px]:px-4">
        <Brand compact />
        <nav className="flex items-center gap-1.5 max-[640.01px]:hidden" aria-label="Main navigation">
          {navItems.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `inline-flex min-h-[40px] items-center gap-2 rounded-[9px] px-3.5 py-2 text-[14px] font-semibold no-underline transition-colors ${
                  isActive
                    ? 'bg-brand-soft text-brand'
                    : 'text-muted hover:bg-page hover:text-text'
                }`
              }
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <UserMenu user={user} onSignOut={handleSignOut} />
      </header>
      {(authError || signOutError) && (
        <div
          className="mx-auto mt-4 w-[min(100%-48px,1020px)] rounded-[10px] border border-error/30 bg-surface px-4 py-3 text-[13px] text-error max-[640.01px]:w-[calc(100%-36px)]"
          role="alert"
        >
          {authError || signOutError}
        </div>
      )}
      {children ?? <Outlet />}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 hidden grid-cols-4 border-t border-border bg-surface/95 px-2 py-1 backdrop-blur max-[640.01px]:grid"
        aria-label="Mobile navigation"
      >
        {[...navItems, { to: '/settings', label: 'Settings', Icon: Settings }].map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[8px] px-1 py-1 text-[13px] font-semibold no-underline transition-colors ${
                isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:text-text'
              }`
            }
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

export default AppLayout
