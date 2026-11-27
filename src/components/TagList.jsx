import { X } from 'lucide-react'

function TagList({ tags = [], onRemove, className = '' }) {
  if (!tags.length) return null

  return (
    <div className={`flex flex-wrap gap-2 ${className}`} aria-label="Note tags">
      {tags.map((tag) => (
        <span
          key={tag}
          dir="auto"
          className={`inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/75 text-[13px] font-semibold text-brand-soft-text ${onRemove ? 'min-h-[40px] ps-3 pe-1' : 'px-3 py-1'}`}
        >
          <span>{tag}</span>
          {onRemove && (
            <button
              className="grid min-h-[40px] min-w-[40px] place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:bg-error/10 hover:text-error"
              type="button"
              onClick={() => onRemove(tag)}
              aria-label={`Remove ${tag} tag`}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </span>
      ))}
    </div>
  )
}

export default TagList
