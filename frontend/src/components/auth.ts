import { createContext, useContext } from 'react'

export type Session = 'checking' | 'member' | 'guest' | 'unavailable'
export const intentKey = 'decision.oauth.destination'
export const Auth = createContext({ session: 'checking' as Session, pictureUrl: undefined as string | undefined, open: (_path: string) => {}, signedOut: () => {} })
export const useAuth = () => useContext(Auth)

