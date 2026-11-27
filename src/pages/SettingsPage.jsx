import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { AlertTriangle, Palette, Shield, User as UserIcon } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../context/useAuth.js'
import { useToast } from '../context/useToast.js'
import Button from '../components/Button.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import Field from '../components/Field.jsx'
import FormError from '../components/FormError.jsx'
import PasswordChecklist from '../components/PasswordChecklist.jsx'
import ThemeControl from '../components/ThemeControl.jsx'
import {
  changePasswordSchema,
  profileSchema,
  setPasswordSchema,
} from '../schemas/changePasswordSchema.js'
import { deleteAccountSchema } from '../schemas/deleteAccountSchema.js'
import formatDate from '../utils/formatDate.js'

function sessionDate(value) {
  return value ? formatDate(value) : 'Unknown'
}

const tabs = [
  { id: 'profile', label: 'Profile', Icon: UserIcon },
  { id: 'appearance', label: 'Appearance', Icon: Palette },
  { id: 'security', label: 'Security', Icon: Shield },
  { id: 'danger', label: 'Danger zone', Icon: AlertTriangle },
]

function SettingsPage() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState('profile')
  const [profileMessage, setProfileMessage] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [sessions, setSessions] = useState([])
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const [sessionsError, setSessionsError] = useState('')
  const [sessionsMessage, setSessionsMessage] = useState('')
  const [busySessionId, setBusySessionId] = useState('')
  const [revokingOthers, setRevokingOthers] = useState(false)
  const [confirmRevokeOthers, setConfirmRevokeOthers] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    setError: setProfileError,
    clearErrors: clearProfileErrors,
    formState: { errors: profileErrors, isSubmitting: isSavingProfile, isDirty: isProfileDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { name: user.name || '' },
  })

  const {
    register: registerPassword,
    control: passwordControl,
    handleSubmit: handlePasswordSubmit,
    setError: setPasswordError,
    clearErrors: clearPasswordErrors,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors, isSubmitting: isChangingPassword },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })
  const newPasswordValue = useWatch({ control: passwordControl, name: 'newPassword', defaultValue: '' })

  const {
    register: registerSetPassword,
    control: setPasswordControl,
    handleSubmit: handleSetPasswordSubmit,
    setError: setSetPasswordError,
    clearErrors: clearSetPasswordErrors,
    reset: resetSetPasswordForm,
    formState: { errors: setPasswordErrors, isSubmitting: isSettingPassword },
  } = useForm({
    resolver: zodResolver(setPasswordSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { newPassword: '', confirmPassword: '' },
  })
  const setPasswordValue = useWatch({ control: setPasswordControl, name: 'newPassword', defaultValue: '' })

  const {
    register: registerDelete,
    handleSubmit: handleDeleteSubmit,
    setError: setDeleteError,
    clearErrors: clearDeleteErrors,
    reset: resetDeleteForm,
    formState: { errors: deleteErrors, isSubmitting: isDeletingAccount },
  } = useForm({
    resolver: zodResolver(deleteAccountSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
  })

  useEffect(() => {
    let active = true
    api.get('/api/auth/sessions')
      .then(({ sessions: activeSessions }) => {
        if (active) setSessions(activeSessions)
      })
      .catch((requestError) => {
        if (active) setSessionsError(requestError.message)
      })
      .finally(() => {
        if (active) setSessionsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function saveProfile({ name }) {
    clearProfileErrors('root.server')
    setProfileMessage('')
    try {
      const result = await api.patch('/api/auth/profile', { name })
      setUser((current) => ({ ...current, ...result.user }))
      setProfileMessage(result.message)
      showToast({ message: result.message })
    } catch (requestError) {
      setProfileError('root.server', { type: 'server', message: requestError.message })
    }
  }

  async function changePassword({ currentPassword, newPassword }) {
    clearPasswordErrors('root.server')
    setPasswordMessage('')
    try {
      const result = await api.post('/api/auth/change-password', { currentPassword, newPassword })
      resetPasswordForm()
      setPasswordMessage(result.message)
      showToast({ message: result.message })
    } catch (requestError) {
      setPasswordError('root.server', { type: 'server', message: requestError.message })
    }
  }

  async function setInitialPassword({ newPassword }) {
    clearSetPasswordErrors('root.server')
    setPasswordMessage('')
    try {
      const result = await api.post('/api/auth/set-password', { newPassword })
      resetSetPasswordForm()
      setUser((current) => ({ ...current, ...result.user }))
      setPasswordMessage(result.message)
      showToast({ message: result.message })
    } catch (requestError) {
      setSetPasswordError('root.server', { type: 'server', message: requestError.message })
    }
  }

  async function deleteAccount(credentials) {
    clearDeleteErrors('root.server')
    try {
      await api.delete('/api/auth/account', { data: credentials })
      setDeleteModalOpen(false)
      setUser(null)
      navigate('/register')
      showToast({ message: 'Account deleted.' })
    } catch (requestError) {
      setDeleteError('root.server', { type: 'server', message: requestError.message })
    }
  }

  async function revokeSession(sessionId) {
    setBusySessionId(sessionId)
    setSessionsError('')
    setSessionsMessage('')
    try {
      const result = await api.delete(`/api/auth/sessions/${encodeURIComponent(sessionId)}`)
      if (result.current) {
        setUser(null)
        navigate('/login', { replace: true })
        return
      }
      setSessions((currentSessions) => currentSessions.filter((session) => session.id !== sessionId))
      setSessionsMessage(result.message)
      showToast({ message: result.message })
    } catch (requestError) {
      setSessionsError(requestError.message)
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setBusySessionId('')
    }
  }

  async function confirmRevokeOtherSessions() {
    setRevokingOthers(true)
    setSessionsError('')
    setSessionsMessage('')
    try {
      const { revoked } = await api.post('/api/auth/sessions/revoke-others', {})
      setSessions((currentSessions) => currentSessions.filter((session) => session.current))
      const msg = revoked
        ? `Logged out from ${revoked} other ${revoked === 1 ? 'device' : 'devices'}.`
        : 'There were no other active devices.'
      setSessionsMessage(msg)
      setConfirmRevokeOthers(false)
      showToast({ message: msg })
    } catch (requestError) {
      setSessionsError(requestError.message)
      showToast({ message: requestError.message, variant: 'error' })
    } finally {
      setRevokingOthers(false)
    }
  }

  return (
    <main
      id="main-content"
      className="mx-auto w-[min(100%-48px,1020px)] flex-1 pt-8 pb-16 max-[640.01px]:w-[calc(100%-36px)] max-[640.01px]:pt-5 max-[640.01px]:pb-24"
    >
      <div className="mb-7">
        <span className="text-[12px] font-bold tracking-[1.5px] text-brand-soft-text">PREFERENCES</span>
        <h1 className="mb-1.5 mt-2 text-[clamp(30px,3.6vw,40px)] font-semibold leading-[1.15] tracking-[-1.6px] text-text outline-none">
          Settings
        </h1>
        <p className="m-0 text-[14px] text-muted">Manage your profile, theme, security, and account.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-[220px_1fr] md:items-start">
        <nav
          role="tablist"
          aria-label="Settings sections"
          className="flex gap-1.5 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0"
        >
          {tabs.map(({ id, label, Icon }) => {
            const selected = activeTab === id
            return (
              <button
                key={id}
                id={`settings-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`settings-panel-${id}`}
                onClick={() => setActiveTab(id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2.5 rounded-[10px] px-3.5 py-2 text-start text-[14px] font-semibold transition-colors ${
                  selected
                    ? 'bg-brand-soft text-brand'
                    : id === 'danger'
                      ? 'text-error hover:bg-error/10'
                      : 'text-muted hover:bg-surface hover:text-text'
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{label}</span>
              </button>
            )
          })}
        </nav>

        <div>
          {activeTab === 'profile' && (
            <section
              id="settings-panel-profile"
              role="tabpanel"
              aria-labelledby="settings-tab-profile"
              className="rounded-[13px] border border-border bg-surface px-6 py-7 max-[640.01px]:px-5"
            >
              <h2 className="mb-2 mt-0 text-[20px] font-semibold tracking-[-0.4px] text-text">Profile</h2>
              <p className="mb-6 mt-0 text-[14px] leading-[1.6] text-muted">
                Update how your name appears in Noted.
              </p>
              <form className="grid max-w-[440px] gap-4" onSubmit={handleProfileSubmit(saveProfile)}>
                <Field
                  id="profileName"
                  label="Name"
                  dir="auto"
                  registration={registerProfile('name')}
                  error={profileErrors.name?.message}
                  placeholder="Your name"
                  autoComplete="name"
                />
                <div>
                  <p className="mb-1 mt-0 text-[13px] font-semibold text-muted">Email address</p>
                  <p className="m-0 break-all text-[14px] font-medium text-text">{user.email}</p>
                  {user.hasPassword === false && (
                    <span className="mt-2 inline-flex rounded-full bg-brand-soft px-3 py-1 text-[13px] font-semibold text-brand-soft-text">
                      Signed in with Google
                    </span>
                  )}
                </div>
                <FormError>{profileErrors.root?.server?.message}</FormError>
                <FormError success>{profileMessage}</FormError>
                <div>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={isSavingProfile}
                    disabled={isSavingProfile || !isProfileDirty}
                  >
                    {isSavingProfile ? 'Saving…' : 'Save name'}
                  </Button>
                </div>
              </form>
            </section>
          )}

          {activeTab === 'appearance' && (
            <section
              id="settings-panel-appearance"
              role="tabpanel"
              aria-labelledby="settings-tab-appearance"
              className="rounded-[13px] border border-border bg-surface px-6 py-7 max-[640.01px]:px-5"
            >
              <h2 className="mb-2 mt-0 text-[20px] font-semibold tracking-[-0.4px] text-text">Appearance</h2>
              <p className="mb-5 mt-0 text-[14px] leading-[1.6] text-muted">
                Choose light or dark colors, or follow your device setting.
              </p>
              <ThemeControl />
            </section>
          )}

          {activeTab === 'security' && (
            <div
              id="settings-panel-security"
              role="tabpanel"
              aria-labelledby="settings-tab-security"
              className="grid gap-5"
            >
              <section className="rounded-[13px] border border-border bg-surface px-6 py-7 max-[640.01px]:px-5">
                {user.hasPassword === false ? (
                  <>
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="mb-1.5 mt-0 text-[20px] font-semibold tracking-[-0.4px] text-text">
                          Password
                        </h2>
                        <p className="m-0 text-[14px] leading-[1.6] text-muted">
                          Signed in with Google. Set a password if you’d also like to sign in with email.
                        </p>
                      </div>
                      <span className="rounded-full bg-brand-soft px-3 py-1 text-[13px] font-semibold text-brand-soft-text">
                        Signed in with Google
                      </span>
                    </div>
                    <FormError success>{passwordMessage}</FormError>
                    <form className="grid max-w-[440px] gap-4" onSubmit={handleSetPasswordSubmit(setInitialPassword)}>
                      <div className="grid gap-2.5">
                        <Field
                          id="setNewPassword"
                          label="New password"
                          type="password"
                          registration={registerSetPassword('newPassword')}
                          error={setPasswordErrors.newPassword?.message}
                          placeholder="At least 10 characters"
                          autoComplete="new-password"
                        />
                        <PasswordChecklist password={setPasswordValue} />
                      </div>
                      <Field
                        id="setConfirmPassword"
                        label="Confirm password"
                        type="password"
                        registration={registerSetPassword('confirmPassword')}
                        error={setPasswordErrors.confirmPassword?.message}
                        autoComplete="new-password"
                      />
                      <FormError>{setPasswordErrors.root?.server?.message}</FormError>
                      <div>
                        <Button variant="primary" type="submit" loading={isSettingPassword} disabled={isSettingPassword}>
                          {isSettingPassword ? 'Saving…' : 'Set password'}
                        </Button>
                      </div>
                    </form>
                  </>
                ) : (
                  <>
                    <h2 className="mb-5 mt-0 text-[20px] font-semibold tracking-[-0.4px] text-text">
                      Change password
                    </h2>
                    <FormError success>{passwordMessage}</FormError>
                    <form className="grid max-w-[440px] gap-4" onSubmit={handlePasswordSubmit(changePassword)}>
                      <Field
                        id="currentPassword"
                        label="Current password"
                        type="password"
                        registration={registerPassword('currentPassword')}
                        error={passwordErrors.currentPassword?.message}
                        autoComplete="current-password"
                      />
                      <div className="grid gap-2.5">
                        <Field
                          id="newPassword"
                          label="New password"
                          type="password"
                          registration={registerPassword('newPassword')}
                          error={passwordErrors.newPassword?.message}
                          placeholder="At least 10 characters"
                          autoComplete="new-password"
                        />
                        <PasswordChecklist password={newPasswordValue} />
                      </div>
                      <Field
                        id="confirmPassword"
                        label="Confirm new password"
                        type="password"
                        registration={registerPassword('confirmPassword')}
                        error={passwordErrors.confirmPassword?.message}
                        autoComplete="new-password"
                      />
                      <FormError>{passwordErrors.root?.server?.message}</FormError>
                      <div>
                        <Button variant="primary" type="submit" loading={isChangingPassword} disabled={isChangingPassword}>
                          {isChangingPassword ? 'Please wait…' : 'Update password'}
                        </Button>
                      </div>
                    </form>
                  </>
                )}
              </section>

              <section className="rounded-[13px] border border-border bg-surface px-6 py-7 max-[640.01px]:px-5">
                <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="mb-1.5 mt-0 text-[20px] font-semibold tracking-[-0.4px] text-text">
                      Devices and sessions
                    </h2>
                    <p className="m-0 text-[14px] leading-[1.6] text-muted">
                      Review devices signed in to your account.
                    </p>
                  </div>
                  <Button
                    variant="delete"
                    type="button"
                    onClick={() => setConfirmRevokeOthers(true)}
                    loading={revokingOthers}
                    disabled={revokingOthers || Boolean(busySessionId) || sessionsLoading || !sessions.some((session) => !session.current)}
                  >
                    Log out from all other devices
                  </Button>
                </div>
                <FormError>{sessionsError}</FormError>
                <FormError success>{sessionsMessage}</FormError>
                {sessionsLoading ? (
                  <div className="grid gap-3 pt-2" aria-busy="true">
                    <div className="h-20 animate-pulse rounded-[10px] bg-skeleton" />
                    <div className="h-20 animate-pulse rounded-[10px] bg-skeleton" />
                  </div>
                ) : sessions.length ? (
                  <div className="grid gap-3 pt-2">
                    {sessions.map((session) => (
                      <article
                        key={session.id}
                        className="flex items-center justify-between gap-4 rounded-[10px] border border-border bg-page px-4 py-4 max-[640.01px]:flex-col max-[640.01px]:items-stretch"
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="m-0 break-words text-[15px] font-semibold text-text">
                            {session.device || 'Unknown device'}
                          </h3>
                          <p className="mb-1 mt-1.5 text-[13px] text-muted">
                            {session.location || session.ip || 'Unknown location'}
                          </p>
                          <p className="m-0 text-[13px] text-muted">
                            Created {sessionDate(session.createdAt)} · Last active {sessionDate(session.lastUsedAt)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center justify-end">
                          {session.current ? (
                            <span className="inline-flex min-h-[40px] items-center rounded-full bg-brand-soft px-3.5 text-[13px] font-bold text-brand-soft-text">
                              This device
                            </span>
                          ) : (
                            <Button
                              variant="delete"
                              type="button"
                              onClick={() => revokeSession(session.id)}
                              loading={busySessionId === session.id}
                              disabled={Boolean(busySessionId) || revokingOthers}
                            >
                              {busySessionId === session.id ? 'Revoking…' : 'Revoke'}
                            </Button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="m-0 py-4 text-[14px] text-muted">No active sessions found.</p>
                )}
              </section>
            </div>
          )}

          {activeTab === 'danger' && (
            <section
              id="settings-panel-danger"
              role="tabpanel"
              aria-labelledby="settings-tab-danger"
              className="rounded-[13px] border border-error/35 bg-surface px-6 py-7 max-[640.01px]:px-5"
            >
              <h2 className="mb-2 mt-0 text-[20px] font-semibold tracking-[-0.4px] text-text">Danger zone</h2>
              <p className="mb-5 mt-0 max-w-[520px] text-[14px] leading-[1.6] text-muted">
                Deleting your account permanently removes all of your notes, archived notes, trashed items, and active sessions. This action cannot be undone.
              </p>
              <Button
                variant="danger"
                type="button"
                onClick={() => {
                  resetDeleteForm()
                  clearDeleteErrors()
                  setDeleteModalOpen(true)
                }}
              >
                Delete account
              </Button>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmRevokeOthers}
        title="Log out from all other devices?"
        description="This will sign out every other active session. This device will remain signed in."
        confirmLabel="Log out others"
        destructive
        loading={revokingOthers}
        onConfirm={confirmRevokeOtherSessions}
        onCancel={() => setConfirmRevokeOthers(false)}
      />

      <ConfirmDialog
        open={deleteModalOpen}
        title="Delete your account?"
        description="This permanently deletes your account and all notes. This cannot be undone."
        onCancel={() => {
          if (!isDeletingAccount) setDeleteModalOpen(false)
        }}
      >
        <form className="grid gap-4" onSubmit={handleDeleteSubmit(deleteAccount)}>
          {user.hasPassword === false ? (
            <Field
              id="deleteConfirmation"
              label="Type DELETE to confirm"
              registration={registerDelete('confirmation')}
              error={deleteErrors.confirmation?.message}
              placeholder="DELETE"
            />
          ) : (
            <Field
              id="deletePassword"
              label="Enter your password to confirm"
              type="password"
              registration={registerDelete('password')}
              error={deleteErrors.password?.message}
              autoComplete="current-password"
            />
          )}
          <FormError>{deleteErrors.root?.server?.message}</FormError>
          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={isDeletingAccount}
              onClick={() => setDeleteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={isDeletingAccount}
              disabled={isDeletingAccount}
            >
              Delete account permanently
            </Button>
          </div>
        </form>
      </ConfirmDialog>
    </main>
  )
}

export default SettingsPage
