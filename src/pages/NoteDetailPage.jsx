import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  MoreHorizontal,
  PenLine,
  Pin,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useBlocker, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { useToast } from '../context/useToast.js'
import ActionMenu from '../components/ActionMenu.jsx'
import Button from '../components/Button.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import FormError from '../components/FormError.jsx'
import TagEditor from '../components/TagEditor.jsx'
import { formatDateTime } from '../utils/formatDate.js'
import { createMarkdownNote, sanitizeNoteFilename } from '../utils/noteExport.js'
import { noteSchema } from '../schemas/noteSchema.js'

const noteColors = [
  { value: 'default', label: 'Default', swatch: 'var(--theme-note-default)', surfaceClass: 'bg-surface' },
  { value: 'sage', label: 'Sage', swatch: 'var(--theme-note-sage)', surfaceClass: 'bg-note-sage/45' },
  { value: 'sand', label: 'Sand', swatch: 'var(--theme-note-sand)', surfaceClass: 'bg-note-sand/45' },
  { value: 'mist', label: 'Mist', swatch: 'var(--theme-note-mist)', surfaceClass: 'bg-note-mist/45' },
  { value: 'lilac', label: 'Lilac', swatch: 'var(--theme-note-lilac)', surfaceClass: 'bg-note-lilac/45' },
]

function sameNote(left, right) {
  return left.title === right.title &&
    left.content === right.content &&
    left.pinned === right.pinned &&
    left.color === right.color &&
    left.tags.length === right.tags.length &&
    left.tags.every((tag, index) => tag === right.tags[index])
}

function renderInlineMarkdown(text) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={index} className="rounded bg-page px-1.5 py-0.5 font-mono text-[13px] text-text">
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={index}>{part.slice(1, -1)}</em>
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}

function MarkdownPreview({ content }) {
  if (!content.trim()) {
    return (
      <p className="m-0 text-[15px] italic text-muted">
        Nothing to preview yet. Switch back to Edit to start writing.
      </p>
    )
  }

  const lines = content.split('\n')
  const blocks = []
  let listItems = []

  function flushList() {
    if (!listItems.length) return
    blocks.push(
      <ul key={`list-${blocks.length}`} className="my-3 list-disc space-y-1.5 ps-6 text-[15px] leading-[1.75] text-text">
        {listItems.map((item, idx) => (
          <li key={idx} dir="auto" className="text-start">
            {renderInlineMarkdown(item)}
          </li>
        ))}
      </ul>,
    )
    listItems = []
  }

  lines.forEach((line, index) => {
    const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/)
    if (bulletMatch) {
      listItems.push(bulletMatch[1])
      return
    }
    flushList()
    if (line.startsWith('### ')) {
      blocks.push(
        <h3 key={index} dir="auto" className="mt-5 mb-2 text-start text-[18px] font-bold text-text">
          {renderInlineMarkdown(line.slice(4))}
        </h3>,
      )
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h2 key={index} dir="auto" className="mt-6 mb-2 text-start text-[22px] font-bold text-text">
          {renderInlineMarkdown(line.slice(3))}
        </h2>,
      )
    } else if (line.startsWith('# ')) {
      blocks.push(
        <h1 key={index} dir="auto" className="mt-6 mb-2 text-start text-[26px] font-bold text-text">
          {renderInlineMarkdown(line.slice(2))}
        </h1>,
      )
    } else if (!line.trim()) {
      blocks.push(<div key={index} className="h-3" aria-hidden="true" />)
    } else {
      blocks.push(
        <p key={index} dir="auto" className="my-1.5 text-start text-[15px] leading-[1.85] text-text">
          {renderInlineMarkdown(line)}
        </p>,
      )
    }
  })
  flushList()

  return <div className="min-h-[40vh] flex-1">{blocks}</div>
}

function NoteDetailPage({ isNew = false }) {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const templateTitle = location.state?.initialTitle
  const templateContent = location.state?.initialContent ?? ''

  const [note, setNote] = useState(() => (
    isNew
      ? {
          id: null,
          title: templateTitle || 'Untitled note',
          content: templateContent,
          pinned: false,
          color: 'default',
          tags: [],
          archived: false,
          updatedAt: new Date().toISOString(),
        }
      : null
  ))
  const [loading, setLoading] = useState(!isNew)
  const [deleting, setDeleting] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [loadStatus, setLoadStatus] = useState(null)
  const [reloadCounter, setReloadCounter] = useState(0)
  const [tagSuggestions, setTagSuggestions] = useState([])
  const [saveStatus, setSaveStatus] = useState('saved')
  const [editorMode, setEditorMode] = useState('edit')
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false)

  const activeNoteIdRef = useRef(isNew ? null : id)
  const saveInProgress = useRef(false)
  const activeSavePromise = useRef(null)
  const queuedValues = useRef(null)
  const autosaveTimerRef = useRef(null)
  const skipBlockerRef = useRef(false)
  const titleInputRef = useRef(null)

  const {
    register,
    control,
    reset,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(noteSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: {
      title: isNew ? (templateTitle || 'Untitled note') : '',
      content: isNew ? templateContent : '',
      pinned: false,
      color: 'default',
      tags: [],
    },
  })

  const title = useWatch({ control, name: 'title', defaultValue: '' })
  const content = useWatch({ control, name: 'content', defaultValue: '' })
  const pinned = useWatch({ control, name: 'pinned', defaultValue: false })
  const color = useWatch({ control, name: 'color', defaultValue: 'default' })
  const tags = useWatch({ control, name: 'tags', defaultValue: [] })

  const blocker = useBlocker(({ currentLocation, nextLocation }) => (
    !skipBlockerRef.current &&
    (isDirty || saveInProgress.current) &&
    currentLocation.pathname !== nextLocation.pathname
  ))

  useEffect(() => {
    document.title = `${(title || '').trim() || 'Untitled note'} · Noted`
  }, [title])

  useEffect(() => {
    if (!isNew) return
    activeNoteIdRef.current = null
    const initialTitle = templateTitle || 'Untitled note'
    reset({
      title: initialTitle,
      content: templateContent,
      pinned: false,
      color: 'default',
      tags: [],
    })
    if (templateTitle) {
      setValue('title', templateTitle, { shouldDirty: true })
    }
    api.get('/api/notes/tags')
      .then(({ tags: currentTags }) => setTagSuggestions(currentTags.map(({ tag }) => tag)))
      .catch(() => {})
    requestAnimationFrame(() => {
      titleInputRef.current?.focus()
      if (!templateTitle) titleInputRef.current?.select()
    })
  }, [isNew, reset, setValue, templateContent, templateTitle])

  useEffect(() => {
    if (isNew) return undefined
    if (activeNoteIdRef.current === id && note?.id === id) return undefined

    let active = true
    activeNoteIdRef.current = id
    setLoading(true)
    setLoadError('')
    setLoadStatus(null)

    Promise.all([
      api.get(`/api/notes/${encodeURIComponent(id)}`),
      api.get('/api/notes/tags'),
    ])
      .then(([{ note: currentNote }, { tags: currentTags }]) => {
        if (!active) return
        setNote(currentNote)
        setTagSuggestions(currentTags.map(({ tag }) => tag))
        reset({
          title: currentNote.title,
          content: currentNote.content,
          pinned: currentNote.pinned ?? false,
          color: currentNote.color ?? 'default',
          tags: currentNote.tags ?? [],
        })
        setSaveStatus('saved')
      })
      .catch((requestError) => {
        if (!active) return
        setLoadError(requestError.message)
        setLoadStatus(requestError.status === 404 || requestError.status === 400 ? 'not-found' : 'error')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, isNew, note?.id, reloadCounter, reset])

  const saveNote = useCallback(async (values) => {
    clearErrors('root.server')
    if (saveInProgress.current) {
      queuedValues.current = values
      return activeSavePromise.current
    }

    saveInProgress.current = true
    let allSucceeded = true

    const runSave = (async () => {
      let nextValues = values
      try {
        while (nextValues) {
          queuedValues.current = null
          const parsedValues = noteSchema.safeParse(nextValues)
          if (!parsedValues.success) {
            for (const issue of parsedValues.error.issues) {
              const field = issue.path[0]
              if (typeof field === 'string') {
                setError(field, { type: 'validation', message: issue.message })
              }
            }
            setSaveStatus('error')
            allSucceeded = false
            break
          }

          const valuesToSave = parsedValues.data
          setSaveStatus('saving')
          const currentId = activeNoteIdRef.current
          const result = currentId
            ? await api.put(`/api/notes/${encodeURIComponent(currentId)}`, valuesToSave)
            : await api.post('/api/notes', valuesToSave)

          const savedNote = result.note
          activeNoteIdRef.current = savedNote.id
          setNote((currentNote) => ({ ...currentNote, ...savedNote }))

          const latestValues = noteSchema.safeParse(getValues())
          if (latestValues.success && sameNote(latestValues.data, valuesToSave)) {
            reset(valuesToSave)
            setSaveStatus('saved')
          } else if (latestValues.success) {
            queuedValues.current = latestValues.data
          } else {
            for (const issue of latestValues.error.issues) {
              const field = issue.path[0]
              if (typeof field === 'string') {
                setError(field, { type: 'validation', message: issue.message })
              }
            }
            setSaveStatus('error')
            allSucceeded = false
          }

          if (!currentId && savedNote.id) {
            skipBlockerRef.current = true
            navigate(`/notes/${savedNote.id}`, { replace: true })
            setTimeout(() => {
              skipBlockerRef.current = false
            }, 0)
          }

          nextValues = queuedValues.current
        }
      } catch (requestError) {
        queuedValues.current = null
        setError('root.server', { type: 'server', message: requestError.message })
        setSaveStatus('error')
        allSucceeded = false
      } finally {
        saveInProgress.current = false
        activeSavePromise.current = null
      }
      return allSucceeded
    })()

    activeSavePromise.current = runSave
    return runSave
  }, [clearErrors, getValues, navigate, reset, setError])

  const flushSave = useCallback(async () => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current)
      autosaveTimerRef.current = null
    }
    if (activeSavePromise.current) {
      await activeSavePromise.current
    }
    if (!isDirty && activeNoteIdRef.current) {
      return true
    }
    if (!isDirty && !activeNoteIdRef.current) {
      return true
    }
    const parsed = noteSchema.safeParse(getValues())
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0]
        if (typeof field === 'string') {
          setError(field, { type: 'validation', message: issue.message })
        }
      }
      setSaveStatus('error')
      return false
    }
    return saveNote(parsed.data)
  }, [getValues, isDirty, saveNote, setError])

  useEffect(() => {
    if (!note || !isDirty) return undefined

    autosaveTimerRef.current = setTimeout(() => {
      autosaveTimerRef.current = null
      void saveNote(getValues())
    }, 800)
    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current)
        autosaveTimerRef.current = null
      }
    }
  }, [color, content, getValues, isDirty, note, pinned, saveNote, tags, title])

  useEffect(() => {
    if (blocker.state !== 'blocked') return undefined
    let active = true
    const timer = setTimeout(() => {
      void flushSave().then((ok) => {
        if (!active) return
        if (ok) {
          skipBlockerRef.current = true
          blocker.proceed()
        } else {
          setLeaveConfirmOpen(true)
        }
      })
    }, 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [blocker, flushSave])

  useEffect(() => {
    if (!isDirty && saveStatus !== 'error') return undefined
    const warnBeforeUnload = (event) => {
      if (saveStatus === 'error' || saveInProgress.current) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [isDirty, saveStatus])

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void flushSave().then((ok) => {
          if (ok) showToast({ message: 'Note saved.' })
        })
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [flushSave, showToast])

  async function moveToTrash() {
    if (!activeNoteIdRef.current && !isDirty) {
      skipBlockerRef.current = true
      navigate('/notes')
      return
    }
    setDeleting(true)
    clearErrors('root.server')
    try {
      const saved = await flushSave()
      if (!saved && activeNoteIdRef.current === null) {
        setDeleting(false)
        return
      }
      const targetId = activeNoteIdRef.current
      if (!targetId) {
        skipBlockerRef.current = true
        navigate('/notes')
        return
      }
      await api.delete(`/api/notes/${encodeURIComponent(targetId)}`)
      reset(getValues())
      skipBlockerRef.current = true
      navigate('/notes')
      showToast({
        message: 'Note moved to Trash.',
        action: {
          label: 'Undo',
          onClick: async () => {
            await api.post(`/api/notes/${encodeURIComponent(targetId)}/restore`, {})
            navigate(`/notes/${encodeURIComponent(targetId)}`)
          },
        },
      })
    } catch (requestError) {
      setError('root.server', { type: 'server', message: requestError.message })
      showToast({ message: requestError.message, variant: 'error' })
      setDeleting(false)
    }
  }

  async function toggleArchive() {
    setArchiving(true)
    clearErrors('root.server')
    try {
      const saved = await flushSave()
      if (!saved) {
        setArchiving(false)
        return
      }
      const targetId = activeNoteIdRef.current
      if (!targetId) {
        skipBlockerRef.current = true
        navigate('/notes')
        return
      }
      const willArchive = !note.archived
      const action = willArchive ? 'archive' : 'unarchive'
      const reverseAction = willArchive ? 'unarchive' : 'archive'
      const { note: updatedNote } = await api.post(
        `/api/notes/${encodeURIComponent(targetId)}/${action}`,
        {},
      )
      setNote((currentNote) => ({ ...currentNote, ...updatedNote }))
      reset({ ...getValues(), pinned: updatedNote.pinned })
      setSaveStatus('saved')
      showToast({
        message: willArchive ? 'Note archived.' : 'Note moved back to Notes.',
        action: {
          label: 'Undo',
          onClick: async () => {
            const { note: reverted } = await api.post(
              `/api/notes/${encodeURIComponent(targetId)}/${reverseAction}`,
              {},
            )
            setNote((currentNote) => (currentNote ? { ...currentNote, ...reverted } : currentNote))
          },
        },
      })
    } catch (requestError) {
      setError('root.server', { type: 'server', message: requestError.message })
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setArchiving(false)
    }
  }

  function downloadMarkdown() {
    const markdown = createMarkdownNote({ title, content, tags })
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${sanitizeNoteFilename(title)}.md`
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast({ message: 'Downloaded Markdown file.' })
  }

  async function copyNoteText() {
    const markdown = createMarkdownNote({ title, content, tags })
    try {
      await navigator.clipboard.writeText(markdown)
      showToast({ message: 'Copied note to clipboard.' })
    } catch {
      showToast({ message: 'Could not copy to clipboard.', variant: 'error' })
    }
  }

  function printNote() {
    window.print()
  }

  if (loading) {
    return (
      <main id="main-content" className="mx-auto w-[min(100%-48px,1020px)] flex-1 pt-8 pb-16 max-[640.01px]:w-[calc(100%-36px)]">
        <div className="mb-6 flex items-center justify-between">
          <div className="h-6 w-24 animate-pulse rounded bg-skeleton" />
          <div className="h-9 w-40 animate-pulse rounded bg-skeleton" />
        </div>
        <div className="min-h-[60vh] animate-pulse rounded-[13px] border border-border bg-skeleton p-8" />
      </main>
    )
  }

  if (!note) {
    const isMissing = loadStatus === 'not-found'
    return (
      <main
        id="main-content"
        className="mx-auto w-[min(100%-48px,1020px)] flex-1 pt-8 pb-16 max-[640.01px]:w-[calc(100%-36px)] max-[640.01px]:pb-24"
      >
        <Link
          className="inline-flex min-h-[40px] items-center gap-1.5 text-[14px] font-semibold text-muted no-underline hover:text-brand"
          to="/notes"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>All notes</span>
        </Link>
        <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-center">
          <h1 className="m-0 text-[22px] font-semibold tracking-[-0.4px] text-text">
            {isMissing ? 'We couldn’t find that note.' : 'Could not load this note.'}
          </h1>
          <p className="m-0 max-w-[380px] text-[14px] text-muted">
            {isMissing ? 'It may have been moved to Trash or deleted.' : loadError}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            {!isMissing && (
              <Button type="button" variant="secondary" onClick={() => setReloadCounter((c) => c + 1)}>
                <RotateCcw size={15} aria-hidden="true" />
                <span>Retry</span>
              </Button>
            )}
            <Button as={Link} to="/notes" variant="primary">
              Back to notes
            </Button>
          </div>
        </div>
      </main>
    )
  }

  const activeColorObj = noteColors.find((item) => item.value === color) || noteColors[0]
  const titleRegistration = register('title')
  const effectiveSaveStatus = saveStatus === 'saving' || saveStatus === 'error'
    ? saveStatus
    : isDirty
      ? 'unsaved'
      : 'saved'

  return (
    <>
      <main
        id="main-content"
        className="mx-auto w-[min(100%-48px,1020px)] flex-1 pt-7 pb-16 max-[640.01px]:w-[calc(100%-36px)] max-[640.01px]:pt-5 max-[640.01px]:pb-24"
      >
        <FormError>{errors.root?.server?.message}</FormError>
        <div className="mb-5 flex min-h-[44px] flex-wrap items-center justify-between gap-3">
          <Link
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] px-2 text-[14px] font-semibold text-muted no-underline hover:bg-surface hover:text-brand"
            to={note.archived ? '/archive' : '/notes'}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{note.archived ? 'Archived notes' : 'All notes'}</span>
          </Link>
          <div className="flex items-center gap-2.5 max-[640.01px]:w-full max-[640.01px]:justify-between">
            <span
              className={`text-[13px] font-medium ${effectiveSaveStatus === 'error' ? 'text-error' : 'text-brand-soft-text'}`}
              role="status"
              aria-live="polite"
            >
              {effectiveSaveStatus === 'saving'
                ? 'Saving…'
                : effectiveSaveStatus === 'unsaved'
                  ? 'Unsaved changes'
                  : effectiveSaveStatus === 'error'
                    ? 'Save failed'
                    : 'Saved'}
            </span>
            <div className="flex items-center gap-2">
              <div
                className="inline-flex rounded-[9px] border border-border bg-surface p-0.5"
                role="group"
                aria-label="Editor mode"
              >
                <button
                  type="button"
                  aria-pressed={editorMode === 'edit'}
                  onClick={() => setEditorMode('edit')}
                  className={`inline-flex min-h-[38px] max-[640.01px]:min-h-[40px] items-center gap-1.5 rounded-[7px] px-3 text-[13px] font-semibold transition-colors ${
                    editorMode === 'edit' ? 'bg-brand-soft text-brand' : 'text-muted hover:text-text'
                  }`}
                >
                  <PenLine size={14} aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  aria-pressed={editorMode === 'preview'}
                  onClick={() => setEditorMode('preview')}
                  className={`inline-flex min-h-[38px] max-[640.01px]:min-h-[40px] items-center gap-1.5 rounded-[7px] px-3 text-[13px] font-semibold transition-colors ${
                    editorMode === 'preview' ? 'bg-brand-soft text-brand' : 'text-muted hover:text-text'
                  }`}
                >
                  <Eye size={14} aria-hidden="true" />
                  <span>Preview</span>
                </button>
              </div>
              <ActionMenu
                label="Note options"
                triggerContent={<MoreHorizontal size={18} aria-hidden="true" />}
                triggerClassName="border-border bg-surface hover:bg-page"
                items={[
                  {
                    id: 'archive',
                    label: archiving ? 'Working…' : note.archived ? 'Unarchive' : 'Archive',
                    icon: note.archived ? ArchiveRestore : Archive,
                    disabled: archiving || deleting,
                    onSelect: () => void toggleArchive(),
                  },
                  {
                    id: 'copy',
                    label: 'Copy note text',
                    icon: Copy,
                    onSelect: () => void copyNoteText(),
                  },
                  {
                    id: 'export-md',
                    label: 'Download .md',
                    icon: Download,
                    onSelect: downloadMarkdown,
                  },
                  {
                    id: 'print',
                    label: 'Print / Save as PDF',
                    icon: Printer,
                    onSelect: printNote,
                  },
                  {
                    id: 'trash',
                    label: deleting ? 'Moving…' : 'Move to Trash',
                    icon: Trash2,
                    destructive: true,
                    disabled: deleting || archiving,
                    onSelect: () => void moveToTrash(),
                  },
                ]}
              />
            </div>
          </div>
        </div>

        <form
          id="note-form"
          className={`flex min-h-[66vh] flex-col rounded-[13px] border border-border px-[clamp(24px,8vw,95px)] pt-[42px] pb-[24px] shadow-sm transition-colors max-[640.01px]:min-h-[64vh] max-[640.01px]:px-[20px] max-[640.01px]:pt-6 max-[640.01px]:pb-5 ${activeColorObj.surfaceClass}`}
          onSubmit={(event) => {
            event.preventDefault()
            void flushSave()
          }}
        >
          <label className="sr-only" htmlFor="note-title">Note title</label>
          <input
            id="note-title"
            dir="auto"
            className="w-full border-0 bg-transparent p-0 text-start text-[clamp(28px,4vw,38px)] font-semibold tracking-[-1.2px] text-text outline-none placeholder:text-muted"
            style={{ fontFamily: 'var(--font-heading)' }}
            {...titleRegistration}
            ref={(element) => {
              titleRegistration.ref(element)
              titleInputRef.current = element
            }}
            onFocus={(event) => {
              if (event.target.value === 'Untitled note') {
                event.target.select()
              }
            }}
            maxLength={140}
            placeholder="Give your note a title"
          />
          {errors.title?.message && (
            <span className="mt-2 text-[13px] leading-[1.5] text-error" role="alert">
              {errors.title.message}
            </span>
          )}
          <p className="mb-4 mt-2.5 text-[13px] text-muted">
            {note.id ? `Last edited ${formatDateTime(note.updatedAt)}` : 'New draft'}
          </p>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-border py-3 text-[13px] text-muted">
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 font-semibold text-text">
              <input className="size-4 accent-brand" type="checkbox" {...register('pinned')} />
              <Pin size={15} className="text-brand-soft-text" aria-hidden="true" />
              <span>Pin note</span>
            </label>
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Note color">
              <span className="font-semibold text-text">Color</span>
              {noteColors.map((item) => {
                const selected = color === item.value
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={item.label}
                    title={item.label}
                    onClick={() => setValue('color', item.value, { shouldDirty: true, shouldValidate: true })}
                    className={`grid min-h-[40px] min-w-[40px] place-items-center rounded-full border bg-transparent p-1 transition-transform hover:scale-105 ${
                      selected ? 'border-brand ring-2 ring-brand/30' : 'border-border'
                    }`}
                  >
                    <span
                      className="grid size-6 place-items-center rounded-full border border-black/15"
                      style={{ backgroundColor: item.swatch }}
                    >
                      {selected && <Check size={13} className="text-text" aria-hidden="true" />}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="mb-5">
            <TagEditor
              tags={tags}
              suggestions={tagSuggestions}
              error={errors.tags?.message}
              onChange={(nextTags) => {
                clearErrors('tags')
                setValue('tags', nextTags, { shouldDirty: true, shouldValidate: true })
              }}
            />
          </div>
          {editorMode === 'edit' ? (
            <>
              <label className="sr-only" htmlFor="note-content">Note content</label>
              <textarea
                id="note-content"
                dir="auto"
                className="min-h-[40vh] w-full flex-1 resize-y border-0 bg-transparent p-0 text-start text-[15px] leading-[1.85] text-text outline-none placeholder:text-muted max-[640.01px]:min-h-[42vh]"
                {...register('content')}
                maxLength={20_000}
                placeholder="Start writing…"
                spellCheck="true"
              />
            </>
          ) : (
            <MarkdownPreview content={content} />
          )}
          {errors.content?.message && (
            <span className="mt-2 text-[13px] leading-[1.5] text-error" role="alert">
              {errors.content.message}
            </span>
          )}
          <div className="pt-5 text-end text-[13px] text-muted">
            {content.length.toLocaleString()} / 20,000 characters
          </div>
        </form>
      </main>

      <ConfirmDialog
        open={leaveConfirmOpen}
        title="Unsaved changes could not be saved"
        description="Your latest changes could not be saved. Leave anyway and discard them?"
        confirmLabel="Discard changes"
        cancelLabel="Stay on note"
        destructive
        onConfirm={() => {
          setLeaveConfirmOpen(false)
          skipBlockerRef.current = true
          blocker.proceed?.()
        }}
        onCancel={() => {
          setLeaveConfirmOpen(false)
          blocker.reset?.()
        }}
      />

      {createPortal(
        <article className="note-print-only" dir="auto">
          <h1 dir="auto">{title || 'Untitled note'}</h1>
          <time dateTime={note.updatedAt}>{formatDateTime(note.updatedAt)}</time>
          <div className="note-print-content" dir="auto">{content}</div>
        </article>,
        document.body,
      )}
    </>
  )
}

export default NoteDetailPage
