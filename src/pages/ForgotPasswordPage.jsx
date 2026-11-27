import { ArrowRight } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import AuthLayout from '../components/AuthLayout.jsx'
import Button from '../components/Button.jsx'
import Field from '../components/Field.jsx'
import FormError from '../components/FormError.jsx'
import { forgotPasswordSchema } from '../schemas/forgotPasswordSchema.js'

function ForgotPasswordPage() {
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
  })

  async function onSubmit({ email }) {
    clearErrors('root.server')
    try {
      const result = await api.post('/api/auth/forgot-password', { email })
      navigate(`/reset-password?email=${encodeURIComponent(email)}`, {
        state: { message: result.message, codeSent: true },
      })
    } catch (requestError) {
      setError('root.server', { type: 'server', message: requestError.message })
    }
  }

  return (
    <AuthLayout
      pageTitle="Forgot password"
      eyebrow="Account recovery"
      title="Reset your password"
      description="Enter your email address and we’ll send a reset code if an account exists."
      footer={<>Remembered your password? <Link className="ms-1 font-bold text-brand no-underline hover:underline" to="/login">Sign in</Link></>}
    >
      <form className="grid gap-[18px]" onSubmit={handleSubmit(onSubmit)}>
        <Field
          id="email"
          label="Email address"
          type="email"
          registration={register('email')}
          error={errors.email?.message}
          placeholder="you@example.com"
          autoComplete="email"
        />
        <FormError>{errors.root?.server?.message}</FormError>
        <Button variant="wide" type="submit" loading={isSubmitting} disabled={isSubmitting}>
          <span>{isSubmitting ? 'Please wait…' : 'Send reset code'}</span>
          {!isSubmitting && <ArrowRight size={16} aria-hidden="true" />}
        </Button>
      </form>
    </AuthLayout>
  )
}

export default ForgotPasswordPage
