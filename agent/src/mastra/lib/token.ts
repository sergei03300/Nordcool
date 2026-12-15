// HS256 tokens shared with the shop (same format as src/lib/agent/token.ts in the shop).
import { createHmac, timingSafeEqual } from 'node:crypto'

export interface ShopClaims {
  sub: string
  cid: number | null
  loc: 'pl' | 'ru'
  aud: 'agent' | 'shop'
  exp: number
}

const b64 = (v: string) => Buffer.from(v).toString('base64url')

export function sign(payload: object, secret: string): string {
  const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64(JSON.stringify(payload))
  const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url')
  return `${head}.${body}.${sig}`
}

export function verify(token: string, secret: string, aud: ShopClaims['aud']): ShopClaims | null {
  const parts = token.split('.')
  if (parts.length !== 3 || token.length > 8000) return null
  const expected = createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest()
  const got = Buffer.from(parts[2], 'base64url')
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null
  try {
    const head = JSON.parse(Buffer.from(parts[0], 'base64url').toString())
    const c = JSON.parse(Buffer.from(parts[1], 'base64url').toString()) as ShopClaims
    if (head.alg !== 'HS256' || c.aud !== aud || typeof c.sub !== 'string' || typeof c.exp !== 'number') return null
    if (c.exp < Date.now() / 1000) return null
    if (c.loc !== 'pl' && c.loc !== 'ru') return null
    return c
  } catch {
    return null
  }
}

export function secret(): string {
  const s = process.env.AGENT_SECRET ?? ''
  if (s.length < 32) throw new Error('AGENT_SECRET must be set (32+ characters, same value as in the shop)')
  return s
}
