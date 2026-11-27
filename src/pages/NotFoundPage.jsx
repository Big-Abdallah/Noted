import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import AppLayout from '../components/AppLayout.jsx'
import Button from '../components/Button.jsx'
import LoadingScreen from '../components/LoadingScreen.jsx'

function NotFoundPage() {
  const { user, loading } = useAuth()

  useEffect(() => {
    document.title = 'Page not found · Noted'
  }, [])

  if (loading) return <LoadingScreen />

  const content = (
    <main
      id="main-content"
      className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center max-[640.01px]:pb-24"
    >
      <div className="flex w-full max-w-[410px] flex-col items-center">
        {!user && (
          <span
            className="mb-6 grid size-[35px] place-items-center rounded-[12px] bg-brand-chip text-[18px] font-extrabold tracking-[-1px] text-brand"
            style={{ fontFamily: 'var(--font-heading)' }}
            aria-hidden="true"
          >
            n.
          </span>
        )}
        <p className="m-0 text-[12px] font-bold uppercase tracking-[1.65px] text-brand-soft-text">404</p>
        <h1 className="mb-2 mt-3 text-[clamp(32px,4vw,45px)] font-semibold leading-[1.17] tracking-[-2px] text-text">
          Page not found
        </h1>
        <p className="mb-6 mt-0 max-w-full text-[14px] leading-[1.6] text-muted">
          The page you’re looking for doesn’t exist or may have moved.
        </p>
        <Button as={Link} to={user ? '/notes' : '/login'} variant="primary">
          {user ? 'Back to notes' : 'Back to sign in'}
        </Button>
      </div>
    </main>
  )

  return user ? <AppLayout>{content}</AppLayout> : (
    <div className="flex min-h-screen flex-col bg-page">
      {content}
    </div>
  )
}

export default NotFoundPage
