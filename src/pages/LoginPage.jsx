import { useEffect } from 'react'
import { ArrowRight } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { api } from '../api.js'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import FormError from '../components/FormError.jsx'
import Button from '../components/Button.jsx'
import GoogleSignInButton from '../components/GoogleSignInButton.jsx'
import { loginSchema } from '../schemas/loginSchema.js'

function LoginPage() {
  const { setUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const queryError = new URLSearchParams(location.search).get('error') || ''
  const googleError = queryError || location.state?.googleError || ''
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
  })

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const errorParam = params.get('error')
    if (errorParam) {
      params.delete('error')
      const nextSearch = params.toString()
      navigate(
        `${location.pathname}${nextSearch ? `?${nextSearch}` : ''}`,
        { replace: true, state: { ...location.state, googleError: errorParam } },
      )
    }
  }, [location.pathname, location.search, location.state, navigate])

  async function onSubmit({ email, password }) {
    clearErrors('root.server')
    try {
      const result = await api.post('/api/auth/login', { email, password })
      setUser(result.user)
      navigate('/notes')
    } catch (requestError) {
      if (requestError.data?.verificationRequired && requestError.data.email) {
        navigate(`/verify-email?email=${encodeURIComponent(requestError.data.email)}`)
      } else {
        setError('root.server', { type: 'server', message: requestError.message })
      }
    }
  }

  return (
    <AuthLayout
      showHero
      pageTitle="Sign in"
      eyebrow="Welcome back"
      title="Sign in to your space"
      description="Your notes are right where you left them."
      footer={<>New to noted? <Link className="ms-1 font-bold text-brand no-underline hover:underline" to="/register">Create an account</Link></>}
    >
      <div className="mb-3 grid gap-2">
        <FormError success>{location.state?.message}</FormError>
        {googleError === 'google_not_configured' && (
          <FormError>Google sign-in is unavailable right now. Please use email.</FormError>
        )}
        {googleError === 'google_failed' && (
          <FormError>Google sign-in didn’t work. Please try again or sign in with email.</FormError>
        )}
      </div>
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
        <Field
          id="password"
          label="Password"
          type="password"
          registration={register('password')}
          error={errors.password?.message}
          placeholder="Enter your password"
          autoComplete="current-password"
        />
        <div className="flex justify-end">
          <Button as={Link} to="/forgot-password" variant="text">Forgot password?</Button>
        </div>
        <FormError>{errors.root?.server?.message}</FormError>
        <Button variant="wide" type="submit" loading={isSubmitting} disabled={isSubmitting}>
          <span>{isSubmitting ? 'Please wait…' : 'Sign in'}</span>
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

export default LoginPage
