import { createClient } from '@supabase/supabase-js'

const authClient = process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
  : null

export async function optionalAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token || !authClient) {
    req.user = null
    return next()
  }
  const { data, error } = await authClient.auth.getUser(token)
  if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired session.' })
  req.user = data.user
  next()
}

export function requireAuth(req, res, next) {
  if (!req.user && process.env.NODE_ENV === 'production') return res.status(401).json({ error: 'Sign in is required.' })
  next()
}
