import { useState } from 'react'
import { normalizeTag } from '../schemas/noteSchema.js'
import TagList from './TagList.jsx'

function TagEditor({ tags = [], suggestions = [], error, onChange }) {
  const [draft, setDraft] = useState('')
  const [inputError, setInputError] = useState('')
  const [focused, setFocused] = useState(false)

  function addTag(value) {
    const tag = normalizeTag(value)
    if (tag.length < 1 || tag.length > 24) {
      setInputError('Each tag must be between 1 and 24 characters.')
      return
    }
    if (tags.includes(tag)) {
      setInputError('Tags must not contain duplicates.')
      return
    }
    if (tags.length >= 10) {
      setInputError('A note can have no more than 10 tags.')
      return
    }

    onChange([...tags, tag])
    setDraft('')
    setInputError('')
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addTag(draft)
    } else if (event.key === 'Backspace' && draft === '' && tags.length > 0) {
      event.preventDefault()
      onChange(tags.slice(0, -1))
      setInputError('')
    } else if (event.key === 'Escape') {
      setFocused(false)
    }
  }

  const normalizedDraft = normalizeTag(draft)
  const availableSuggestions = suggestions
    .filter((tag) => (
      !tags.includes(tag) &&
      (!normalizedDraft || tag.includes(normalizedDraft))
    ))
    .slice(0, 6)

  return (
    <div
      className="grid gap-2 text-[13px] text-muted"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}
    >
      <label className="font-semibold" htmlFor="note-tags">Tags</label>
      <div className="flex min-h-[44px] flex-wrap items-center gap-2 rounded-[8px] border border-border bg-input px-2.5 py-1.5 focus-within:border-brand">
        <TagList
          tags={tags}
          onRemove={(tag) => {
            onChange(tags.filter((currentTag) => currentTag !== tag))
            setInputError('')
          }}
        />
        <input
          id="note-tags"
          dir="auto"
          className="min-h-[40px] min-w-[150px] flex-1 border-0 bg-transparent p-0 text-start text-[13px] text-text outline-none placeholder:text-muted"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
            setInputError('')
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          aria-invalid={Boolean(error || inputError)}
          aria-describedby={error || inputError ? 'note-tags-error' : undefined}
          placeholder="Add tag (Enter or comma)"
          autoComplete="off"
        />
      </div>
      {(error || inputError) && (
        <span id="note-tags-error" className="text-[13px] leading-[1.5] text-error" role="alert">
          {inputError || error}
        </span>
      )}
      {focused && availableSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-border bg-surface p-2" aria-label="Tag suggestions">
          <span className="px-1 text-[13px] font-medium text-muted">Suggestions:</span>
          {availableSuggestions.map((tag) => (
            <button
              key={tag}
              className="min-h-[40px] rounded-full border border-border bg-page px-3 py-1.5 text-[13px] font-semibold text-brand-soft-text hover:bg-brand-soft"
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => addTag(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default TagEditor
