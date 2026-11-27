import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import LoadingScreen from './LoadingScreen.jsx'

function PublicOnly() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  return user ? <Navigate to="/notes" replace /> : <Outlet />
}

export default PublicOnly
