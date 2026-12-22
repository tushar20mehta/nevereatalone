import { createContext, useContext, useState, useEffect } from 'react'
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  browserLocalPersistence,
  setPersistence
} from 'firebase/auth'
import { auth, googleProvider } from '../firebase'
import { ensureAccount } from '../utils/account'

const AuthContext = createContext()

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profilePhoto, setProfilePhoto] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Development only: /…?demo&as=guest shows signed-in states with a stand-in
    // user. Stripped from production builds.
    if (import.meta.env.DEV) {
      const q = new URLSearchParams(window.location.search)
      if (q.has('demo') && q.get('as')) {
        import('../dev/demoDinners').then((m) => { setUser(m.DEMO_ME); setLoading(false) })
        return undefined
      }
    }
    setPersistence(auth, browserLocalPersistence).catch(() => {})

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser)
      if (currentUser) {
        try {
          const account = await ensureAccount(currentUser)
          setProfilePhoto(account.photoURL || null)
        } catch {
          setProfilePhoto(null)
        }
      } else {
        setProfilePhoto(null)
      }
      setLoading(false)
    })
    return unsubscribe
  }, [])

  const updateProfilePhoto = (url) => {
    setProfilePhoto(url || null)
  }

  const loginWithGoogle = async () => {
    try {
      await setPersistence(auth, browserLocalPersistence)
      await signInWithPopup(auth, googleProvider)
      return { success: true }
    } catch (error) {
      console.error('Login fehlgeschlagen:', error)
      if (
        error.code === 'auth/popup-blocked' ||
        error.code === 'auth/popup-closed-by-user' ||
        error.code === 'auth/cancelled-popup-request'
      ) {
        return { success: false, reason: 'popup-blocked' }
      }
      return { success: false, reason: 'unknown' }
    }
  }

  const logout = async () => {
    try {
      await signOut(auth)
    } catch (error) {
      console.error('Logout fehlgeschlagen:', error)
    }
  }

  const value = { user, profilePhoto, updateProfilePhoto, loading, loginWithGoogle, logout }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
