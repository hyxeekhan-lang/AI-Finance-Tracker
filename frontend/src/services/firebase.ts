import { initializeApp, getApps } from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  browserSessionPersistence,
  setPersistence,
} from 'firebase/auth'

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
}

const hasFirebaseConfig = !!firebaseConfig.apiKey

let auth: ReturnType<typeof getAuth> | null = null
let googleProvider: GoogleAuthProvider | null = null

if (hasFirebaseConfig) {
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig)
  auth = getAuth(app)
  googleProvider = new GoogleAuthProvider()
  googleProvider.setCustomParameters({ prompt: 'select_account' })
}

export { auth, googleProvider, hasFirebaseConfig }

/**
 * Map Firebase error codes to user-friendly messages.
 */
function _friendlyFirebaseError(err: any): string {
  const code = err?.code || ''

  switch (code) {
    case 'auth/network-request-failed':
      return 'Network error — unable to reach Google. Please check your internet connection and try again. If the problem persists, try a different browser or disable any VPN/ad-blocker.'
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google sign-in. Please try the direct login instead.'
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed. Please try again.'
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled. Please try again.'
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled. Please use email/password login.'
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a moment and try again.'
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.'
    case 'auth/invalid-api-key':
      return 'Authentication service misconfiguration. Please contact support.'
    case 'auth/web-storage-unsupported':
      return 'Your browser does not support web storage. Please try a different browser.'
    default:
      if (err?.message?.includes('requested action is invalid')) {
        return 'Sign-in encountered an issue. Please try again, or use email/password login.'
      }
      return err?.message || 'Google sign-in failed. Please try again or use email/password login.'
  }
}

/**
 * Handle the redirect result when the page loads after a Google redirect sign-in.
 * Call this once on app/page mount. Returns user data if redirect was successful, null otherwise.
 */
export async function handleGoogleRedirect(): Promise<{
  idToken: string
  email: string
  displayName: string
  photoURL: string
} | null> {
  if (!auth) return null
  try {
    const redirectResult = await getRedirectResult(auth)
    if (redirectResult) {
      const idToken = await redirectResult.user.getIdToken()
      return {
        idToken,
        email:        redirectResult.user.email ?? '',
        displayName:  redirectResult.user.displayName ?? '',
        photoURL:     redirectResult.user.photoURL ?? '',
      }
    }
  } catch { /* ignore — will be handled by caller */ }
  return null
}

/**
 * Google Sign-In popup only. If the domain is unauthorized, throws with code
 * 'auth/unauthorized-domain' so the caller can initiate redirect separately.
 *
 * On network-request-failed, throws with code so caller can retry via redirect.
 */
export async function googleSignInPopup(): Promise<{
  idToken: string
  email: string
  displayName: string
  photoURL: string
}> {
  if (!auth || !googleProvider) {
    throw new Error('Google Sign-In is not configured. Please set VITE_FIREBASE_* env variables.')
  }

  // Use session persistence so redirect works on all devices
  await setPersistence(auth, browserSessionPersistence)

  try {
    const result  = await signInWithPopup(auth, googleProvider)
    const idToken = await result.user.getIdToken()
    return {
      idToken,
      email:        result.user.email ?? '',
      displayName:  result.user.displayName ?? '',
      photoURL:     result.user.photoURL ?? '',
    }
  } catch (popupErr: any) {
    const code = popupErr?.code || ''

    // Network failure — let caller fall back to redirect
    if (code === 'auth/network-request-failed') {
      const err = new Error(_friendlyFirebaseError(popupErr)) as any
      err.code = code
      throw err
    }

    // Domain not authorized → caller should fall back to redirect
    if (code === 'auth/unauthorized-domain') {
      const err = new Error('unauthorized-domain') as any
      err.code = code
      throw err
    }

    // User closed the popup — just throw, don't redirect
    if (code === 'auth/popup-closed-by-user') {
      throw new Error('Sign-in popup was closed. Please try again.')
    }

    // Other Firebase errors — include friendly message
    const friendlyMsg = _friendlyFirebaseError(popupErr)
    throw new Error(friendlyMsg)
  }
}

/**
 * Initiate Google redirect sign-in (for unauthorized domains or popup failures).
 * This navigates the page away — caller should reset loading state before calling.
 */
export async function googleSignInRedirect(): Promise<never> {
  if (!auth || !googleProvider) {
    throw new Error('Google Sign-In is not configured. Please set VITE_FIREBASE_* env variables.')
  }
  await setPersistence(auth, browserSessionPersistence)
  await signInWithRedirect(auth, googleProvider)
  // Never resolves — page navigates away
  return new Promise(() => {})
}

export async function firebaseSignOut() {
  if (auth) await signOut(auth)
}
