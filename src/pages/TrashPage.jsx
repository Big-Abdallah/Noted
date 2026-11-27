import { useEffect, useState } from 'react'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useToast } from '../context/useToast.js'
import Button from '../components/Button.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import FormError from '../components/FormError.jsx'
import TagList from '../components/TagList.jsx'
import formatDate from '../utils/formatDate.js'

const retentionMs = 30 * 24 * 60 * 60 * 1000
const dayMs = 24 * 60 * 60 * 1000

function daysUntilPurge(deletedAt) {
  const remainingMs = new Date(deletedAt).getTime() + retentionMs - Date.now()
  return Math.max(0, Math.ceil(remainingMs / dayMs))
}

function TrashSkeleton() {
  return (
    <div className="grid gap-3" aria-busy="true" aria-label="Loading Trash">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="flex animate-pulse items-center justify-between gap-5 rounded-[11px] border border-border bg-skeleton px-5 py-4"
          aria-hidden="true"
        >
          <div className="grid flex-1 gap-2.5">
            <div className="h-5 w-1/3 rounded bg-skeleton-highlight" />
            <div className="h-3.5 w-2/3 rounded bg-skeleton-highlight" />
            <div className="h-3 w-1/4 rounded bg-skeleton-highlight" />
          </div>
          <div className="flex gap-3">
            <div className="h-10 w-24 rounded-[9px] bg-skeleton-highlight" />
            <div className="h-10 w-28 rounded-[9px] bg-skeleton-highlight" />
          </div>
        </div>
      ))}
    </div>
  )
}

function TrashPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyNoteId, setBusyNoteId] = useState('')
  const [emptying, setEmptying] = useState(false)
  const [error, setError] = useState('')
  const [confirmDeleteNote, setConfirmDeleteNote] = useState(null)
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false)
  const [previewNote, setPreviewNote] = useState(null)

  useEffect(() => {
    let active = true
    api.get('/api/notes/trash')
      .then(({ notes: trashedNotes }) => {
        if (active) setNotes(trashedNotes)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function restoreNote(noteId) {
    setBusyNoteId(noteId)
    setError('')
    try {
      await api.post(`/api/notes/${encodeURIComponent(noteId)}/restore`, {})
      setNotes((currentNotes) => currentNotes.filter((note) => note.id !== noteId))
      if (previewNote?.id === noteId) setPreviewNote(null)
      showToast({
        message: 'Note restored.',
        action: {
          label: 'Open note',
          onClick: () => navigate(`/notes/${encodeURIComponent(noteId)}`),
        },
      })
    } catch (requestError) {
      setError(requestError.message)
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setBusyNoteId('')
    }
  }

  async function confirmDeleteForever() {
    if (!confirmDeleteNote) return
    const noteId = confirmDeleteNote.id
    setBusyNoteId(noteId)
    setError('')
    try {
      await api.delete(`/api/notes/${encodeURIComponent(noteId)}/permanent`)
      setNotes((currentNotes) => currentNotes.filter((note) => note.id !== noteId))
      setConfirmDeleteNote(null)
      if (previewNote?.id === noteId) setPreviewNote(null)
      showToast({ message: 'Note deleted permanently.' })
    } catch (requestError) {
      setError(requestError.message)
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setBusyNoteId('')
    }
  }

  async function confirmEmpty() {
    setEmptying(true)
    setError('')
    try {
      await api.delete('/api/notes/trash')
      setNotes([])
      setConfirmEmptyTrash(false)
      showToast({ message: 'Trash emptied.' })
    } catch (requestError) {
      setError(requestError.message)
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setEmptying(false)
    }
  }

  return (
    <main
      id="main-content"
      className="mx-auto w-[min(100%-48px,1020px)] flex-1 pt-8 pb-16 max-[640.01px]:w-[calc(100%-36px)] max-[640.01px]:pt-5 max-[640.01px]:pb-24"
    >
      <section className="flex items-end justify-between gap-6 pb-7 max-[640.01px]:flex-col max-[640.01px]:items-start">
        <div>
          <span className="text-[12px] font-bold tracking-[1.5px] text-brand-soft-text">RECENTLY DELETED</span>
          <h1 className="mb-1.5 mt-2 text-[clamp(30px,3.6vw,40px)] font-semibold leading-[1.15] tracking-[-1.6px] text-text outline-none">
            Trash
          </h1>
          <p className="m-0 text-[14px] text-muted">
            Notes are permanently deleted 30 days after they are moved here.
          </p>
        </div>
        <Button
          variant="delete"
          type="button"
          onClick={() => setConfirmEmptyTrash(true)}
          disabled={emptying || notes.length === 0 || Boolean(busyNoteId)}
        >
          {emptying ? 'Emptying…' : 'Empty trash'}
        </Button>
      </section>

      <FormError>{error}</FormError>
      {loading ? (
        <TrashSkeleton />
      ) : notes.length ? (
        <section className="grid gap-3">
          {notes.map((note) => {
            const daysLeft = daysUntilPurge(note.deletedAt)
            const busy = busyNoteId === note.id
            return (
              <article
                key={note.id}
                className="flex items-center justify-between gap-5 rounded-[11px] border border-border bg-surface px-5 py-4 max-[640.01px]:flex-col max-[640.01px]:items-stretch"
              >
                <div className="min-w-0 flex-1">
                  <h2 dir="auto" className="m-0 text-start text-[16px] font-semibold text-text">
                    <button
                      type="button"
                      dir="auto"
                      onClick={() => setPreviewNote(note)}
                      className="min-h-[40px] w-full cursor-pointer border-0 bg-transparent p-0 text-start font-semibold text-text hover:text-brand hover:underline"
                    >
                      {note.title}
                    </button>
                  </h2>
                  {note.contentExcerpt && (
                    <p
                      dir="auto"
                      className="mt-1 mb-0 line-clamp-2 break-words text-start text-[14px] leading-[1.5] text-muted"
                    >
                      {note.contentExcerpt}
                    </p>
                  )}
                  <p className="mb-0 mt-2 text-[13px] text-muted">
                    Deleted {formatDate(note.deletedAt)} ·{' '}
                    {daysLeft === 0
                      ? 'Scheduled for permanent deletion'
                      : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3 max-[640.01px]:justify-end">
                  <Button
                    variant="smallPrimary"
                    type="button"
                    onClick={() => restoreNote(note.id)}
                    loading={busy}
                    disabled={busy || emptying}
                  >
                    {busy ? 'Restoring…' : 'Restore'}
                  </Button>
                  <Button
                    variant="delete"
                    type="button"
                    onClick={() => setConfirmDeleteNote(note)}
                    disabled={busy || emptying}
                  >
                    Delete forever
                  </Button>
                </div>
              </article>
            )
          })}
        </section>
      ) : (
        <div className="flex min-h-[320px] flex-col items-center justify-center px-[18px] py-10 text-center">
          <span className="mb-4 grid size-12 place-items-center rounded-[16px] bg-brand-soft text-brand-soft-text" aria-hidden="true">
            <Trash2 size={22} />
          </span>
          <h2 className="mb-2 mt-0 text-[20px] font-semibold tracking-[-0.4px] text-text">Trash is empty.</h2>
          <p className="mb-5 mt-0 max-w-[360px] text-[14px] leading-[1.6] text-muted">
            Notes you move here will stay for 30 days before they are deleted forever.
          </p>
          <Button as={Link} to="/notes" variant="secondary">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to notes</span>
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteNote)}
        title="Delete note forever?"
        description={`“${confirmDeleteNote?.title || 'This note'}” will be permanently deleted and cannot be recovered.`}
        confirmLabel="Delete forever"
        destructive
        loading={Boolean(busyNoteId)}
        onConfirm={confirmDeleteForever}
        onCancel={() => setConfirmDeleteNote(null)}
      />

      <ConfirmDialog
        open={confirmEmptyTrash}
        title="Empty Trash?"
        description={`All ${notes.length} ${notes.length === 1 ? 'note' : 'notes'} in Trash will be permanently deleted. This cannot be undone.`}
        confirmLabel="Empty trash"
        destructive
        loading={emptying}
        onConfirm={confirmEmpty}
        onCancel={() => setConfirmEmptyTrash(false)}
      />

      <ConfirmDialog
        open={Boolean(previewNote)}
        title={previewNote?.title || 'Trashed note'}
        description={previewNote ? `Deleted ${formatDate(previewNote.deletedAt)}` : undefined}
        onCancel={() => setPreviewNote(null)}
      >
        {previewNote && (
          <div className="grid gap-4">
            <p
              dir="auto"
              className="m-0 max-h-[40vh] overflow-y-auto whitespace-pre-wrap break-words rounded-[10px] border border-border bg-page p-3.5 text-start text-[14px] leading-[1.65] text-text"
            >
              {previewNote.contentExcerpt || 'No content in this note.'}
            </p>
            <TagList tags={previewNote.tags ?? []} />
            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
              <Button
                type="button"
                variant="delete"
                onClick={() => {
                  const target = previewNote
                  setPreviewNote(null)
                  setConfirmDeleteNote(target)
                }}
              >
                Delete forever
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => restoreNote(previewNote.id)}
                loading={busyNoteId === previewNote.id}
              >
                Restore note
              </Button>
            </div>
          </div>
        )}
      </ConfirmDialog>
    </main>
  )
}

export default TrashPage
