import { useEffect, useId, useRef, useState } from 'react'

/**
 * Keyboard-accessible action menu supporting ArrowUp/ArrowDown/Home/End/Escape and focus restoration.
 */
function ActionMenu({
  label,
  triggerContent,
  triggerClassName = '',
  menuClassName = '',
  align = 'end',
  items = [],
  footer = null,
}) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)

  function getMenuItems() {
    if (!menuRef.current) return []
    return Array.from(menuRef.current.querySelectorAll('[role="menuitem"]:not([disabled])'))
  }

  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false)
      }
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
      const elements = getMenuItems()
      elements[0]?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  function handleMenuKeyDown(event) {
    const elements = getMenuItems()
    if (!elements.length) return
    const currentIndex = elements.indexOf(document.activeElement)

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      elements[(currentIndex + 1) % elements.length]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      elements[(currentIndex - 1 + elements.length) % elements.length]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      elements[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      elements[elements.length - 1]?.focus()
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => {
          event.stopPropagation()
          setOpen((prev) => !prev)
        }}
        className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] border border-transparent bg-transparent text-[13px] font-semibold text-muted transition-colors hover:bg-page hover:text-text ${triggerClassName}`}
      >
        {triggerContent}
      </button>
      {open && (
        <div
          id={menuId}
          ref={menuRef}
          role="menu"
          aria-label={label}
          onKeyDown={handleMenuKeyDown}
          onClick={(event) => event.stopPropagation()}
          className={`absolute top-full z-30 mt-1.5 min-w-[200px] rounded-[11px] border border-border bg-surface p-1.5 shadow-lg ${
            align === 'start' ? 'start-0' : 'end-0'
          } ${menuClassName}`}
        >
          {items.map((item) => {
            if (item.hidden) return null
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false)
                  item.onSelect?.()
                }}
                className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-[7px] border-0 bg-transparent px-3 py-2 text-start text-[13px] font-medium transition-colors disabled:opacity-50 ${
                  item.destructive
                    ? 'text-error hover:bg-error/10'
                    : 'text-text hover:bg-page'
                }`}
              >
                {Icon && <Icon size={16} className="shrink-0" aria-hidden="true" />}
                <span className="flex-1">{item.label}</span>
              </button>
            )
          })}
          {footer && (
            <div className="mt-1 border-t border-border pt-1.5">
              {footer(() => setOpen(false))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default ActionMenu
