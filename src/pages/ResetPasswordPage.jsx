import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import AuthLayout from '../components/AuthLayout.jsx'
import Button from '../components/Button.jsx'
import Field from '../components/Field.jsx'
import FormError from '../components/FormError.jsx'
import PasswordChecklist from '../components/PasswordChecklist.jsx'
import { resetPasswordSchema } from '../schemas/resetPasswordSchema.js'

function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const initialEmail = searchParams.get('email') || ''
  const [editingEmail, setEditingEmail] = useState(!initialEmail)
  const [message, setMessage] = useState(location.state?.message || '')
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(() => (location.state?.codeSent ? 60 : 0))
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: {
      email: initialEmail,
      code: '',
      password: '',
      confirmPassword: '',
    },
  })
  const code = useWatch({ control, name: 'code', defaultValue: '' })
  const email = useWatch({ control, name: 'email', defaultValue: initialEmail })
  const passwordValue = useWatch({ control, name: 'password', defaultValue: '' })

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setInterval(() => {
      setCooldown((seconds) => (seconds <= 1 ? 0 : seconds - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  async function onSubmit({ email: submitEmail, code: resetCode, password }) {
    clearErrors('root.server')
    setMessage('')
    try {
      const result = await api.post('/api/auth/reset-password', {
        email: submitEmail,
        code: resetCode,
        password,
      })
      navigate('/login', { state: { message: result.message } })
    } catch (requestError) {
      setError('root.server', { type: 'server', message: requestError.message })
    }
  }

  async function handleResend() {
    if (cooldown > 0) return
    setResending(true)
    clearErrors('root.server')
    setMessage('')
    try {
      const result = await api.post('/api/auth/forgot-password', { email: getValues('email') })
      setMessage(result.message)
      setCooldown(60)
    } catch (requestError) {
      setError('root.server', { type: 'server', message: requestError.message })
      if (requestError.status === 429) setCooldown(60)
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthLayout
      pageTitle="Reset password"
      eyebrow="Account recovery"
      title="Choose a new password"
      description="Enter the six-digit reset code and create a new password."
      footer={
        <Link className="inline-flex min-h-[40px] items-center gap-1.5 font-bold text-brand no-underline hover:underline" to="/login">
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to sign in</span>
        </Link>
      }
    >
      <div className="mb-3">
        <FormError success>{message}</FormError>
      </div>
      <form className="grid gap-[18px]" onSubmit={handleSubmit(onSubmit)}>
        {editingEmail ? (
          <Field
            id="email"
            label="Email address"
            type="email"
            registration={register('email')}
            error={errors.email?.message}
            placeholder="you@example.com"
            autoComplete="email"
          />
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-[10px] border border-border bg-page px-4 py-3">
            <div className="min-w-0">
              <p className="m-0 text-[13px] font-semibold text-muted">Resetting password for</p>
              <p className="m-0 truncate text-[14px] font-semibold text-text">{email}</p>
            </div>
            <Button
              type="button"
              variant="text"
              onClick={() => setEditingEmail(true)}
            >
              Change email
            </Button>
          </div>
        )}
        <Field
          id="code"
          label="Reset code"
          registration={register('code')}
          error={errors.code?.message}
          onChange={(event) => {
            const value = event.target.value.replace(/\D/g, '').slice(0, 6)
            event.target.value = value
            setValue('code', value, { shouldValidate: true, shouldDirty: true })
          }}
          placeholder="000000"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          className="text-center text-[20px] font-bold tracking-[8px]"
        />
        <div className="grid gap-2.5">
          <Field
            id="password"
            label="New password"
            type="password"
            registration={register('password')}
            error={errors.password?.message}
            placeholder="At least 10 characters"
            autoComplete="new-password"
          />
          <PasswordChecklist password={passwordValue} />
        </div>
        <Field
          id="confirmPassword"
          label="Confirm new password"
          type="password"
          registration={register('confirmPassword')}
          error={errors.confirmPassword?.message}
          placeholder="Enter your new password again"
          autoComplete="new-password"
        />
        <FormError>{errors.root?.server?.message}</FormError>
        <Button variant="wide" type="submit" loading={isSubmitting} disabled={isSubmitting || code.length !== 6}>
          <span>{isSubmitting ? 'Please wait…' : 'Reset password'}</span>
          {!isSubmitting && <ArrowRight size={16} aria-hidden="true" />}
        </Button>
      </form>
      <div className="mt-4 flex justify-center">
        <Button
          variant="text"
          type="button"
          onClick={handleResend}
          loading={resending}
          disabled={isSubmitting || resending || !email || cooldown > 0}
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        </Button>
      </div>
    </AuthLayout>
  )
}

export default ResetPasswordPage
