import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { api } from '../api.js'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import FormError from '../components/FormError.jsx'
import Button from '../components/Button.jsx'
import { verifyEmailSchema } from '../schemas/verifyEmailSchema.js'

function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { setUser } = useAuth()
  const initialEmail = searchParams.get('email') || ''
  const [editingEmail, setEditingEmail] = useState(!initialEmail)
  const [message, setMessage] = useState('')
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
    resolver: zodResolver(verifyEmailSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { email: initialEmail, code: '' },
  })
  const code = useWatch({ control, name: 'code', defaultValue: '' })
  const email = useWatch({ control, name: 'email', defaultValue: initialEmail })

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setInterval(() => {
      setCooldown((seconds) => (seconds <= 1 ? 0 : seconds - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  async function onSubmit(values) {
    clearErrors('root.server')
    setMessage('')
    try {
      const result = await api.post('/api/auth/verify-email', values)
      setUser(result.user)
      navigate('/notes')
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
      const result = await api.post('/api/auth/resend-code', { email: getValues('email') })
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
      pageTitle="Verify email"
      eyebrow="One quick check"
      title="Check your inbox"
      description="We sent a six-digit code to your email. Enter it below to verify your account."
      footer={<>Already verified? <Link className="ms-1 font-bold text-brand no-underline hover:underline" to="/login">Sign in</Link></>}
    >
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
              <p className="m-0 text-[13px] font-semibold text-muted">Sending to</p>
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
          label="Verification code"
          registration={register('code')}
          error={errors.code?.message}
          onChange={(event) => {
            const value = event.target.value.replace(/\D/g, '').slice(0, 6)
            event.target.value = value
            setValue('code', value, { shouldValidate: true, shouldDirty: true })
            if (value.length === 6 && !isSubmitting && getValues('email')) {
              void handleSubmit(onSubmit)()
            }
          }}
          placeholder="000000"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          className="text-center text-[20px] font-bold tracking-[8px]"
        />
        <FormError>{errors.root?.server?.message}</FormError>
        <FormError success>{message}</FormError>
        <Button variant="wide" type="submit" loading={isSubmitting} disabled={isSubmitting || code.length !== 6}>
          <span>{isSubmitting ? 'Please wait…' : 'Verify email'}</span>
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
          {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Didn’t get a code? Resend it'}
        </Button>
      </div>
    </AuthLayout>
  )
}

export default VerifyEmailPage
