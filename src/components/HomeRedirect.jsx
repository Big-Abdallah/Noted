import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import LoadingScreen from './LoadingScreen.jsx'

function HomeRedirect() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  return <Navigate to={user ? '/notes' : '/login'} replace />
}

export default HomeRedirect
