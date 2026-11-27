import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  ArrowUpRight,
  MoreHorizontal,
  Palette,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import { useToast } from '../context/useToast.js'
import ActionMenu from '../components/ActionMenu.jsx'
import Button from '../components/Button.jsx'
import FormError from '../components/FormError.jsx'
import TagList from '../components/TagList.jsx'
import formatDate from '../utils/formatDate.js'

const colorClasses = {
  sage: 'bg-note-sage',
  sand: 'bg-note-sand',
  mist: 'bg-note-mist',
  lilac: 'bg-note-lilac',
}

const defaultColorClasses = ['bg-note-default', 'bg-note-sand', 'bg-note-mist', 'bg-note-lilac']

const noteColors = [
  { value: 'default', label: 'Default', swatch: 'var(--theme-note-default)' },
  { value: 'sage', label: 'Sage', swatch: 'var(--theme-note-sage)' },
  { value: 'sand', label: 'Sand', swatch: 'var(--theme-note-sand)' },
  { value: 'mist', label: 'Mist', swatch: 'var(--theme-note-mist)' },
  { value: 'lilac', label: 'Lilac', swatch: 'var(--theme-note-lilac)' },
]

function stableDefaultColorClass(noteId) {
  let hash = 0
  for (let i = 0; i < noteId.length; i += 1) {
    hash = ((hash << 5) - hash + noteId.charCodeAt(i)) | 0
  }
  return defaultColorClasses[Math.abs(hash) % defaultColorClasses.length]
}

function getCardColorClass(note) {
  if (note.color && note.color !== 'default' && colorClasses[note.color]) {
    return colorClasses[note.color]
  }
  return stableDefaultColorClass(note.id)
}

function buildNotesUrl({ view, search, tag, sort, cursor }) {
  const params = new URLSearchParams()
  if (search) params.set('q', search)
  if (tag && tag !== 'all') params.set('tag', tag)
  if (sort && sort !== 'updated') params.set('sort', sort)
  if (view === 'archived') params.set('view', 'archived')
  if (cursor) params.set('cursor', cursor)
  const query = params.toString()
  return `/api/notes${query ? `?${query}` : ''}`
}

function HighlightText({ text, query }) {
  const trimmed = query.trim()
  if (!trimmed || !text) return text
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  const parts = String(text).split(regex)
  if (parts.length === 1) return text
  const lowerQuery = trimmed.toLowerCase()
  return parts.map((part, index) => (
    part.toLowerCase() === lowerQuery ? (
      <mark key={index} className="rounded-[3px] bg-brand-chip px-0.5 text-text">
        {part}
      </mark>
    ) : (
      part
    )
  ))
}

function NoteSkeleton() {
  return (
    <div className="min-h-[220px] animate-pulse rounded-[13px] bg-skeleton p-[22px]" aria-hidden="true">
      <div className="h-3 w-1/3 rounded bg-skeleton-highlight" />
      <div className="mt-6 h-5 w-3/4 rounded bg-skeleton-highlight" />
      <div className="mt-4 h-3 w-full rounded bg-skeleton-highlight" />
      <div className="mt-2 h-3 w-5/6 rounded bg-skeleton-highlight" />
      <div className="mt-7 h-4 w-1/4 rounded bg-skeleton-highlight" />
    </div>
  )
}

const starterTemplates = [
  {
    label: 'Quick thought',
    title: 'Quick thought',
    content: '',
  },
  {
    label: 'Daily checklist',
    title: 'Today’s checklist',
    content: '- [ ] First priority\n- [ ] Follow up on\n- [ ] Wrap up',
  },
  {
    label: 'Meeting notes',
    title: 'Meeting notes',
    content: 'Attendees:\n\nKey points:\n- \n\nNext steps:\n- ',
  },
]

function NotesPage({ view = 'active' }) {
  const isArchived = view === 'archived'
  const [searchParams, setSearchParams] = useSearchParams()
  const queryString = searchParams.toString()
  const queryFromUrl = searchParams.get('q') ?? ''
  const tagFilter = searchParams.get('tag') ?? 'all'
  const sortOrder = ['updated', 'created', 'title'].includes(searchParams.get('sort'))
    ? searchParams.get('sort')
    : 'updated'
  const notesUrl = buildNotesUrl({ view, search: queryFromUrl.trim(), tag: tagFilter, sort: sortOrder })
  const tagsUrl = isArchived ? '/api/notes/tags?view=archived' : '/api/notes/tags'
  const requestKey = `${view}|${queryFromUrl.trim()}|${tagFilter}|${sortOrder}`
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [searchInput, setSearchInput] = useState(queryFromUrl)
  const [availableTags, setAvailableTags] = useState([])
  const [reloadVersion, setReloadVersion] = useState(0)
  const [resultState, setResultState] = useState({
    key: '',
    notes: [],
    totalCount: 0,
    nextCursor: null,
    loadingMore: false,
    error: '',
  })
  const [busyNoteId, setBusyNoteId] = useState('')
  const [actionError, setActionError] = useState('')
  const [tagsError, setTagsError] = useState('')
  const listRequestControllers = useRef(new Set())
  const searchInputRef = useRef(null)

  const loading = resultState.key !== requestKey
  const notes = loading ? [] : resultState.notes
  const totalCount = loading ? 0 : resultState.totalCount
  const nextCursor = loading ? null : resultState.nextCursor
  const error = loading ? '' : resultState.error

  const triggerReload = useCallback(() => {
    setResultState((current) => ({ ...current, key: '' }))
    setReloadVersion((version) => version + 1)
  }, [])

  useEffect(() => {
    const timeout = setTimeout(() => {
      const search = searchInput.trim()
      if (search === queryFromUrl) return
      const nextParams = new URLSearchParams(queryString)
      if (search) nextParams.set('q', search)
      else nextParams.delete('q')
      setSearchParams(nextParams)
    }, 300)
    return () => clearTimeout(timeout)
  }, [queryFromUrl, queryString, searchInput, setSearchParams])

  useEffect(() => {
    setSearchInput(queryFromUrl)
  }, [queryFromUrl])

  useEffect(() => {
    const controller = new AbortController()
    const controllers = listRequestControllers.current
    controllers.add(controller)
    api.get(notesUrl, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setResultState({
            key: requestKey,
            notes: result.notes,
            totalCount: result.totalCount ?? result.notes.length,
            nextCursor: result.nextCursor,
            loadingMore: false,
            error: '',
          })
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setResultState({
            key: requestKey,
            notes: [],
            totalCount: 0,
            nextCursor: null,
            loadingMore: false,
            error: requestError.message,
          })
        }
      })
      .finally(() => controllers.delete(controller))
    return () => {
      for (const pendingController of controllers) pendingController.abort()
      controllers.clear()
    }
  }, [notesUrl, reloadVersion, requestKey])

  const refreshTags = useCallback(async (signal) => {
    try {
      const { tags: currentTags } = await api.get(tagsUrl, signal ? { signal } : undefined)
      if (!signal?.aborted) {
        setAvailableTags(currentTags)
        setTagsError('')
      }
      return currentTags
    } catch (requestError) {
      if (!signal?.aborted) setTagsError(requestError.message)
      return null
    }
  }, [tagsUrl])

  useEffect(() => {
    const controller = new AbortController()
    void refreshTags(controller.signal)
    return () => controller.abort()
  }, [refreshTags, reloadVersion])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return
      }
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return

      if (event.key === '/') {
        event.preventDefault()
        searchInputRef.current?.focus()
      } else if (!isArchived && (event.key === 'n' || event.key === 'N')) {
        event.preventDefault()
        navigate('/notes/new')
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isArchived, navigate])

  async function changeArchiveStatus(note) {
    setBusyNoteId(note.id)
    setActionError('')
    const action = isArchived ? 'unarchive' : 'archive'
    const reverseAction = isArchived ? 'archive' : 'unarchive'
    try {
      await api.post(`/api/notes/${encodeURIComponent(note.id)}/${action}`, {})
      setResultState((current) => current.key === requestKey
        ? {
            ...current,
            notes: current.notes.filter((item) => item.id !== note.id),
            totalCount: Math.max(0, current.totalCount - 1),
          }
        : current)
      const currentTags = await refreshTags()
      if (currentTags && tagFilter !== 'all' && !currentTags.some(({ tag }) => tag === tagFilter)) {
        const nextParams = new URLSearchParams(queryString)
        nextParams.delete('tag')
        setSearchParams(nextParams)
      }
      showToast({
        message: isArchived ? 'Note moved back to Notes.' : 'Note archived.',
        action: {
          label: 'Undo',
          onClick: async () => {
            await api.post(`/api/notes/${encodeURIComponent(note.id)}/${reverseAction}`, {})
            triggerReload()
          },
        },
      })
    } catch (requestError) {
      setActionError(requestError.message)
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setBusyNoteId('')
    }
  }

  async function moveToTrash(note) {
    setBusyNoteId(note.id)
    setActionError('')
    try {
      await api.delete(`/api/notes/${encodeURIComponent(note.id)}`)
      setResultState((current) => current.key === requestKey
        ? {
            ...current,
            notes: current.notes.filter((item) => item.id !== note.id),
            totalCount: Math.max(0, current.totalCount - 1),
          }
        : current)
      const currentTags = await refreshTags()
      if (currentTags && tagFilter !== 'all' && !currentTags.some(({ tag }) => tag === tagFilter)) {
        const nextParams = new URLSearchParams(queryString)
        nextParams.delete('tag')
        setSearchParams(nextParams)
      }
      showToast({
        message: 'Note moved to Trash.',
        action: {
          label: 'Undo',
          onClick: async () => {
            await api.post(`/api/notes/${encodeURIComponent(note.id)}/restore`, {})
            triggerReload()
          },
        },
      })
    } catch (requestError) {
      setActionError(requestError.message)
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setBusyNoteId('')
    }
  }

  async function togglePin(note) {
    setBusyNoteId(note.id)
    setActionError('')
    const nextPinned = !note.pinned
    try {
      await api.patch(`/api/notes/${encodeURIComponent(note.id)}`, { pinned: nextPinned })
      showToast({ message: nextPinned ? 'Note pinned.' : 'Note unpinned.' })
      triggerReload()
    } catch (requestError) {
      setActionError(requestError.message)
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setBusyNoteId('')
    }
  }

  async function changeColor(note, color) {
    if (note.color === color) return
    setBusyNoteId(note.id)
    setActionError('')
    try {
      await api.patch(`/api/notes/${encodeURIComponent(note.id)}`, { color })
      setResultState((current) => current.key === requestKey
        ? {
            ...current,
            notes: current.notes.map((item) => item.id === note.id ? { ...item, color } : item),
          }
        : current)
    } catch (requestError) {
      setActionError(requestError.message)
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setBusyNoteId('')
    }
  }

  async function loadMore() {
    if (!nextCursor || resultState.loadingMore) return
    const controller = new AbortController()
    listRequestControllers.current.add(controller)
    setResultState((current) => current.key === requestKey
      ? { ...current, loadingMore: true, error: '' }
      : current)
    try {
      const result = await api.get(buildNotesUrl({
        view,
        search: queryFromUrl.trim(),
        tag: tagFilter,
        sort: sortOrder,
        cursor: nextCursor,
      }), { signal: controller.signal })
      if (!controller.signal.aborted) {
        setResultState((current) => {
          if (current.key !== requestKey) return current
          const existingIds = new Set(current.notes.map(({ id }) => id))
          const nextNotes = result.notes.filter(({ id }) => {
            if (existingIds.has(id)) return false
            existingIds.add(id)
            return true
          })
          return {
            ...current,
            notes: current.notes.concat(nextNotes),
            totalCount: result.totalCount ?? current.totalCount,
            nextCursor: result.nextCursor,
            loadingMore: false,
          }
        })
      }
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setResultState((current) => current.key === requestKey
          ? { ...current, loadingMore: false, error: requestError.message }
          : current)
      }
    } finally {
      listRequestControllers.current.delete(controller)
    }
  }

  function updateTagFilter(value) {
    const nextParams = new URLSearchParams(queryString)
    if (value === 'all') nextParams.delete('tag')
    else nextParams.set('tag', value)
    setSearchParams(nextParams)
  }

  function updateSortOrder(value) {
    const nextParams = new URLSearchParams(queryString)
    if (value === 'updated') nextParams.delete('sort')
    else nextParams.set('sort', value)
    setSearchParams(nextParams)
  }

  function clearFilters() {
    setSearchInput('')
    const nextParams = new URLSearchParams(queryString)
    nextParams.delete('q')
    nextParams.delete('tag')
    setSearchParams(nextParams)
  }

  const hasActiveFilters = Boolean(queryFromUrl.trim()) || tagFilter !== 'all'
  const pinnedNotes = isArchived ? [] : notes.filter((note) => note.pinned)
  const otherNotes = isArchived ? notes : notes.filter((note) => !note.pinned)

  function renderCard(note) {
    const isBusy = busyNoteId === note.id
    return (
      <article
        key={note.id}
        className={`group relative flex min-h-[230px] flex-col break-words rounded-[13px] border border-transparent transition-[transform,box-shadow,border-color] duration-[160ms] hover:-translate-y-[3px] hover:border-brand/20 hover:shadow-lg motion-reduce:hover:translate-y-0 ${getCardColorClass(note)}`}
      >
        <Link
          className="flex flex-1 flex-col p-[20px_20px_0] text-inherit no-underline focus-visible:rounded-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
          to={`/notes/${note.id}`}
        >
          <span className="flex items-center justify-between gap-2 text-[13px] font-medium text-muted">
            <span>{formatDate(note.updatedAt)}</span>
            {note.pinned && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-surface/75 px-2 py-0.5 text-[12px] font-semibold text-brand-soft-text"
                aria-label="Pinned"
              >
                <Pin size={12} aria-hidden="true" />
                <span>Pinned</span>
              </span>
            )}
          </span>
          <h3
            dir="auto"
            className="mt-4 mb-2 line-clamp-2 break-words text-start text-[18px] font-bold leading-[1.35] tracking-[-0.3px] text-text"
          >
            <HighlightText text={note.title} query={queryFromUrl} />
          </h3>
          <p
            dir="auto"
            className="m-0 line-clamp-4 break-words whitespace-pre-wrap text-start text-[14px] leading-[1.6] text-muted"
          >
            {note.contentExcerpt
              ? <HighlightText text={note.contentExcerpt} query={queryFromUrl} />
              : 'A fresh page is waiting for your words.'}
          </p>
          <TagList tags={note.tags ?? []} className="pt-3.5" />
        </Link>
        <div className="mt-auto flex items-center justify-between gap-2 px-4 pt-3 pb-3">
          <Link
            to={`/notes/${note.id}`}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-[8px] px-2 text-[13px] font-bold text-brand-soft-text no-underline hover:bg-surface/60"
          >
            <span>Open</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <ActionMenu
            label={`Actions for ${note.title}`}
            triggerContent={<MoreHorizontal size={18} aria-hidden="true" />}
            triggerClassName="hover:bg-surface/70"
            items={[
              {
                id: 'pin',
                hidden: isArchived,
                label: note.pinned ? 'Unpin note' : 'Pin note',
                icon: note.pinned ? PinOff : Pin,
                disabled: isBusy,
                onSelect: () => togglePin(note),
              },
              {
                id: 'archive',
                label: isArchived ? 'Unarchive' : 'Archive',
                icon: isArchived ? ArchiveRestore : Archive,
                disabled: isBusy,
                onSelect: () => changeArchiveStatus(note),
              },
              {
                id: 'trash',
                label: 'Move to Trash',
                icon: Trash2,
                destructive: true,
                disabled: isBusy,
                onSelect: () => moveToTrash(note),
              },
            ]}
            footer={(closeMenu) => (
              <div className="px-2 py-1">
                <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-muted">
                  <Palette size={13} aria-hidden="true" />
                  <span>Color</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {noteColors.map(({ value, label, swatch }) => {
                    const selected = (note.color || 'default') === value
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-label={`Set color ${label}`}
                        aria-pressed={selected}
                        disabled={isBusy}
                        onClick={() => {
                          closeMenu()
                          void changeColor(note, value)
                        }}
                        className={`grid min-h-[40px] min-w-[40px] flex-1 place-items-center rounded-[8px] border bg-transparent p-1 transition-transform hover:scale-105 ${
                          selected ? 'border-brand ring-1 ring-brand' : 'border-border'
                        }`}
                      >
                        <span
                          className="size-5 rounded-full border border-black/15"
                          style={{ backgroundColor: swatch }}
                        />
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          />
        </div>
      </article>
    )
  }

  return (
    <main
      id="main-content"
      className="mx-auto w-[min(100%-48px,1020px)] flex-1 pt-8 pb-16 max-[640.01px]:w-[calc(100%-36px)] max-[640.01px]:pt-5 max-[640.01px]:pb-24"
    >
      <section className="flex items-end justify-between gap-4 pb-5 max-[640.01px]:flex-col max-[640.01px]:items-start">
        <div>
          <span className="text-[12px] font-bold tracking-[1.5px] text-brand-soft-text">
            {isArchived ? 'YOUR ARCHIVE' : 'YOUR NOTEBOOK'}
          </span>
          <h1 className="mb-1.5 mt-2 text-[clamp(30px,3.6vw,40px)] font-semibold leading-[1.15] tracking-[-1.6px] text-text outline-none">
            {isArchived ? 'Archived notes' : 'Your notes'}
          </h1>
          <p className="m-0 text-[14px] text-muted">
            {isArchived
              ? 'Notes you want to keep out of your main notebook.'
              : 'Little ideas, reminders, and drafts in one calm place.'}
          </p>
        </div>
        {!isArchived && (
          <Button variant="newNote" type="button" onClick={() => navigate('/notes/new')}>
            <Plus size={16} aria-hidden="true" />
            <span>New note</span>
          </Button>
        )}
      </section>

      <section className="grid gap-3 border-y border-border py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="search" className="relative flex min-h-[42px] w-[min(100%,320px)] items-center gap-2 rounded-[9px] border border-border bg-surface px-3 text-muted focus-within:border-brand max-[640.01px]:w-full">
            <Search size={16} className="shrink-0" aria-hidden="true" />
            <label className="sr-only" htmlFor="notes-search">Search notes</label>
            <input
              ref={searchInputRef}
              id="notes-search"
              dir="auto"
              className="min-h-[40px] min-w-0 flex-1 bg-transparent text-start text-[14px] text-text outline-none placeholder:text-muted"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search notes (press /)"
            />
            {searchInput && (
              <button
                className="grid min-h-[40px] min-w-[40px] -me-2 place-items-center rounded-[7px] border-0 bg-transparent text-muted hover:text-text"
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Clear search"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-3 max-[640.01px]:w-full max-[640.01px]:justify-between">
            <span className="text-[13px] font-medium text-muted" aria-live="polite">
              {loading
                ? 'Loading…'
                : `${totalCount} ${totalCount === 1 ? 'note' : 'notes'}`}
            </span>
            <div className="flex items-center gap-2">
              <label className="text-[13px] font-semibold text-muted" htmlFor="notes-sort">Sort</label>
              <select
                id="notes-sort"
                className="min-h-[40px] rounded-[9px] border border-border bg-surface px-3 text-[13px] font-medium text-text"
                value={sortOrder}
                onChange={(event) => updateSortOrder(event.target.value)}
              >
                <option value="updated">Last edited</option>
                <option value="created">Date created</option>
                <option value="title">Title (A–Z)</option>
              </select>
            </div>
          </div>
        </div>
        {availableTags.length > 0 && (
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1"
            role="group"
            aria-label="Filter by tag"
          >
            <button
              type="button"
              aria-pressed={tagFilter === 'all'}
              onClick={() => updateTagFilter('all')}
              className={`min-h-[40px] shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                tagFilter === 'all'
                  ? 'border-brand bg-brand text-brand-foreground'
                  : 'border-border bg-surface text-muted hover:text-text'
              }`}
            >
              All
            </button>
            {availableTags.map(({ tag, count }) => {
              const active = tagFilter === tag
              return (
                <button
                  key={tag}
                  type="button"
                  dir="auto"
                  aria-pressed={active}
                  onClick={() => updateTagFilter(active ? 'all' : tag)}
                  className={`min-h-[40px] shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'border-brand bg-brand text-brand-foreground'
                      : 'border-border bg-surface text-brand-soft-text hover:bg-brand-soft'
                  }`}
                >
                  {tag} ({count})
                </button>
              )
            })}
          </div>
        )}
      </section>

      {(actionError || tagsError) && (
        <div className="mt-4">
          <FormError>{actionError || tagsError}</FormError>
        </div>
      )}

      {loading ? (
        <div
          className="grid grid-cols-3 gap-[17px] pt-6 max-[821px]:grid-cols-2 max-[640.01px]:grid-cols-1 max-[640.01px]:gap-3"
          aria-busy="true"
          aria-label="Loading notes"
        >
          {Array.from({ length: 6 }, (_, index) => <NoteSkeleton key={index} />)}
        </div>
      ) : error && notes.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 px-4 py-10 text-center">
          <p className="m-0 text-[15px] font-semibold text-text">Your notes could not be loaded.</p>
          <p className="m-0 max-w-[380px] text-[13px] text-error" role="alert">{error}</p>
          <Button type="button" variant="secondary" onClick={triggerReload}>
            <RotateCcw size={15} aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </div>
      ) : notes.length ? (
        <>
          {error && (
            <div className="mt-4">
              <FormError>{error}</FormError>
            </div>
          )}
          {pinnedNotes.length > 0 && (
            <section className="pt-6" aria-label="Pinned notes">
              <h2 className="mb-3 mt-0 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[1.2px] text-brand-soft-text">
                <Pin size={14} aria-hidden="true" />
                <span>Pinned</span>
              </h2>
              <div className="grid grid-cols-3 gap-[17px] max-[821px]:grid-cols-2 max-[640.01px]:grid-cols-1 max-[640.01px]:gap-3">
                {pinnedNotes.map(renderCard)}
              </div>
            </section>
          )}
          {otherNotes.length > 0 && (
            <section className="pt-6" aria-label={pinnedNotes.length > 0 ? 'Other notes' : 'Notes'}>
              {pinnedNotes.length > 0 && (
                <h2 className="mb-3 mt-0 text-[13px] font-bold uppercase tracking-[1.2px] text-muted">
                  Other notes
                </h2>
              )}
              <div className="grid grid-cols-3 gap-[17px] max-[821px]:grid-cols-2 max-[640.01px]:grid-cols-1 max-[640.01px]:gap-3">
                {otherNotes.map(renderCard)}
              </div>
            </section>
          )}
          {resultState.loadingMore && (
            <div
              className="grid grid-cols-3 gap-[17px] pt-4 max-[821px]:grid-cols-2 max-[640.01px]:grid-cols-1 max-[640.01px]:gap-3"
              aria-busy="true"
              aria-label="Loading more notes"
            >
              <NoteSkeleton />
              <NoteSkeleton />
              <NoteSkeleton />
            </div>
          )}
          {nextCursor && (
            <div className="flex justify-center pt-8">
              <Button
                type="button"
                variant="secondary"
                onClick={loadMore}
                loading={resultState.loadingMore}
                disabled={resultState.loadingMore}
              >
                Load more
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="flex min-h-[320px] flex-col items-center justify-center px-[18px] py-10 text-center">
          <span className="mb-4 grid size-12 place-items-center rounded-[16px] bg-brand-soft text-brand-soft-text" aria-hidden="true">
            {isArchived ? <Archive size={22} /> : <Sparkles size={22} />}
          </span>
          <h2 className="mb-2 mt-0 text-[20px] font-semibold tracking-[-0.4px] text-text">
            {hasActiveFilters
              ? 'No notes match your search'
              : isArchived
                ? 'Nothing in your archive yet.'
                : 'No notes yet.'}
          </h2>
          <p className="mb-5 mt-0 max-w-[380px] text-[14px] leading-[1.6] text-muted">
            {hasActiveFilters
              ? 'Try a different keyword or clear your active filters.'
              : isArchived
                ? 'Notes you archive will appear here, separate from your main notebook.'
                : 'Create your first note or start from a quick template below.'}
          </p>
          {hasActiveFilters ? (
            <Button type="button" variant="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : isArchived ? (
            <Button as={Link} to="/notes" variant="secondary">
              Back to notes
            </Button>
          ) : (
            <div className="grid justify-items-center gap-4">
              <Button type="button" onClick={() => navigate('/notes/new')}>
                <span>Write your first note</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
              <div className="flex flex-wrap justify-center gap-2">
                {starterTemplates.map((template) => (
                  <button
                    key={template.label}
                    type="button"
                    onClick={() => navigate('/notes/new', {
                      state: { initialTitle: template.title, initialContent: template.content },
                    })}
                    className="min-h-[40px] rounded-full border border-border bg-surface px-3.5 py-1.5 text-[13px] font-semibold text-brand-soft-text hover:bg-brand-soft"
                  >
                    + {template.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  )
}

export default NotesPage
