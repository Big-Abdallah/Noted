import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, LogOut, Settings } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

function getInitials(name, email) {
  const source = (name || email || 'U').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

function UserMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const frame = requestAnimationFrame(() => {
      menuRef.current?.querySelector('[role="menuitem"]')?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  function handleMenuKeyDown(event) {
    const items = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') ?? [])
    if (!items.length) return
    const index = items.indexOf(document.activeElement)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      items[(index + 1) % items.length]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      items[(index - 1 + items.length) % items.length]?.focus()
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  const initials = getInitials(user?.name, user?.email)
  const displayName = user?.name || user?.email || 'Account'

  return (
    <div className="relative" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Account menu for ${displayName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-[42px] max-w-[220px] items-center gap-2 rounded-full border border-border bg-surface py-1 ps-1.5 pe-3 text-[13px] font-semibold text-text transition-colors hover:bg-page"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-chip text-[13px] font-bold text-brand">
          {initials}
        </span>
        <span className="truncate max-[640.01px]:hidden">{displayName}</span>
        <ChevronDown size={15} className="shrink-0 text-muted" aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          ref={menuRef}
          role="menu"
          aria-label="Account menu"
          onKeyDown={handleMenuKeyDown}
          className="end-0 absolute top-full z-30 mt-2 w-[240px] rounded-[12px] border border-border bg-surface p-1.5 shadow-lg"
        >
          <div className="border-b border-border px-3 py-2.5">
            {user?.name && <p className="m-0 truncate text-[14px] font-bold text-text">{user.name}</p>}
            <p className="m-0 truncate text-[13px] text-muted">{user?.email}</p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                navigate('/settings')
              }}
              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[8px] border-0 bg-transparent px-3 py-2 text-start text-[13px] font-semibold text-text hover:bg-page"
            >
              <Settings size={16} className="shrink-0 text-muted" aria-hidden="true" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onSignOut()
              }}
              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[8px] border-0 bg-transparent px-3 py-2 text-start text-[13px] font-semibold text-error hover:bg-error/10"
            >
              <LogOut size={16} className="shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default UserMenu
