import { ArrowRight } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import FormError from '../components/FormError.jsx'
import Button from '../components/Button.jsx'
import GoogleSignInButton from '../components/GoogleSignInButton.jsx'
import PasswordChecklist from '../components/PasswordChecklist.jsx'
import { registerSchema } from '../schemas/registerSchema.js'

function RegisterPage() {
  const navigate = useNavigate()
  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { name: '', email: '', password: '' },
  })
  const passwordValue = useWatch({ control, name: 'password', defaultValue: '' })

  async function onSubmit({ name, email, password }) {
    clearErrors('root.server')
    try {
      const result = await api.post('/api/auth/register', {
        name,
        email,
        password,
      })
      navigate(`/verify-email?email=${encodeURIComponent(result.email)}`, {
        state: { codeSent: true },
      })
    } catch (requestError) {
      setError('root.server', { type: 'server', message: requestError.message })
    }
  }

  return (
    <AuthLayout
      showHero
      pageTitle="Create account"
      eyebrow="Start fresh"
      title="Create your account"
      description="A few details and you’re ready to begin."
      footer={<>Already have an account? <Link className="ms-1 font-bold text-brand no-underline hover:underline" to="/login">Sign in</Link></>}
    >
      <form className="grid gap-[18px]" onSubmit={handleSubmit(onSubmit)}>
        <Field
          id="name"
          label="Name"
          registration={register('name')}
          error={errors.name?.message}
          placeholder="Your name"
          autoComplete="name"
        />
        <Field
          id="email"
          label="Email address"
          type="email"
          registration={register('email')}
          error={errors.email?.message}
          placeholder="you@example.com"
          autoComplete="email"
        />
        <div className="grid gap-2.5">
          <Field
            id="password"
            label="Password"
            type="password"
            registration={register('password')}
            error={errors.password?.message}
            placeholder="At least 10 characters"
            autoComplete="new-password"
          />
          <PasswordChecklist password={passwordValue} />
        </div>
        <FormError>{errors.root?.server?.message}</FormError>
        <Button variant="wide" type="submit" loading={isSubmitting} disabled={isSubmitting}>
          <span>{isSubmitting ? 'Please wait…' : 'Create account'}</span>
          {!isSubmitting && <ArrowRight size={16} aria-hidden="true" />}
        </Button>
      </form>
      <div className="my-[17px] flex items-center gap-3 text-[13px] text-muted">
        <span className="h-px flex-1 bg-border" />
        <span>or</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <GoogleSignInButton />
    </AuthLayout>
  )
}

export default RegisterPage
