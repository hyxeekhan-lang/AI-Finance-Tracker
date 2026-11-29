import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { trackPageView } from '../services/analytics'

/**
 * Centralised page-view tracker. Rendered once inside <BrowserRouter>; every
 * route change is reported automatically, so individual pages don't each need
 * their own tracking call.
 */
export default function ViewTracker() {
  const { pathname } = useLocation()

  useEffect(() => {
    trackPageView(pathname)
  }, [pathname])

  return null
}