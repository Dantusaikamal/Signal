// Sign-in for UiPath API calls (OAuth PKCE), based on the official coded-app template.
// The SDK reads clientId, scope, org and tenant from <meta name="uipath:*"> tags:
// the Vite plugin injects them from uipath.json locally, the platform injects them when deployed.
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { UiPath, UiPathError } from '@uipath/uipath-typescript/core'

interface AuthContextValue {
  sdk: UiPath | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  login: () => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function createSdk(): UiPath | null {
  try {
    return new UiPath()
  } catch {
    // No clientId yet: run `npm run uipath:setup` first.
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sdk] = useState<UiPath | null>(createSdk)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(sdk ? null : 'UiPath is not configured. Run npm run uipath:setup.')
  const didInit = useRef(false)

  useEffect(() => {
    // OAuth codes are single-use; guard against React Strict Mode running this twice.
    if (didInit.current || !sdk) {
      setIsLoading(false)
      return
    }
    didInit.current = true
    const init = async () => {
      try {
        if (sdk.isInOAuthCallback()) {
          await sdk.completeOAuth()
          window.history.replaceState({}, document.title, window.location.pathname)
        }
        setIsAuthenticated(sdk.isAuthenticated())
      } catch (err) {
        setError(err instanceof UiPathError ? err.message : 'Sign-in failed')
      } finally {
        setIsLoading(false)
      }
    }
    void init()
  }, [sdk])

  const login = async () => {
    if (!sdk) return
    setIsLoading(true)
    setError(null)
    try {
      await sdk.initialize()
      setIsAuthenticated(sdk.isAuthenticated())
    } catch (err) {
      setError(err instanceof UiPathError ? err.message : 'Sign-in failed')
    } finally {
      setIsLoading(false)
    }
  }

  const logout = () => {
    sdk?.logout()
    setIsAuthenticated(false)
  }

  return (
    <AuthContext.Provider value={{ sdk, isAuthenticated, isLoading, error, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
