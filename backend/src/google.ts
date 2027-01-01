import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library'

export const callbackPath = '/api/auth/google/callback'

export function googleProvider(origin: string, clientId?: string, clientSecret?: string) {
  if (!clientId || !clientSecret) return undefined

  const client = new OAuth2Client({
    clientId, clientSecret, redirectUri: origin + callbackPath,
  })

  return {
    authorizationUrl(state: string, challenge: string) {
      return client.generateAuthUrl({
        scope: ['openid'],
        state,
        code_challenge: challenge,
        code_challenge_method: CodeChallengeMethod.S256,
      })
    },

    async getSubject(code: string, verifier: string) {
      const { tokens } = await client.getToken({ code, codeVerifier: verifier })
      if (!tokens.id_token) throw new Error('Missing Google ID token')
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId })
      const sub = ticket.getPayload()?.sub
      if (!sub) throw new Error('Missing Google subject')
      return sub
    },
  }
}

export type GoogleProvider = ReturnType<typeof googleProvider>
