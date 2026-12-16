import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session } from '@supabase/supabase-js'
import { isRole, type Role } from '@storeops/shared'
import { supabase } from '@/lib/supabase'
import { t } from '@/lib/i18n'

export interface Profile {
  id: string
  full_name: string | null
  email: string | null
  role: Role
  is_active: boolean
}

interface AuthContextValue {
  session: Session | null
  profile: Profile | null
  role: Role | null
  isLoading: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, is_active')
      .eq('id', userId)
      .maybeSingle()

    if (error || !data) {
      setProfile(null)
      return
    }

    if (!data.is_active) {
      setProfile(null)
      await supabase.auth.signOut()
      return
    }

    if (!isRole(data.role)) {
      setProfile(null)
      return
    }

    setProfile({
      id: data.id as string,
      full_name: (data.full_name as string | null) ?? null,
      email: (data.email as string | null) ?? null,
      role: data.role,
      is_active: true,
    })
  }, [])

  useEffect(() => {
    let active = true

    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session?.user) await loadProfile(data.session.user.id)
      if (active) setIsLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (nextSession?.user) {
        void loadProfile(nextSession.user.id)
      } else {
        setProfile(null)
      }
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [loadProfile])

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ error: string | null }> => {
      setIsLoading(true)
      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) {
          return { error: t('login.error') }
        }
        setSession(data.session)
        if (data.session?.user) await loadProfile(data.session.user.id)
        return { error: null }
      } finally {
        setIsLoading(false)
      }
    },
    [loadProfile],
  )

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      profile,
      role: profile?.role ?? null,
      isLoading,
      signIn,
      signOut,
    }),
    [session, profile, isLoading, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider')
  }
  return context
}
