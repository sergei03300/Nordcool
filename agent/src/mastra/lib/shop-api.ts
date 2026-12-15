// Calls the shop's tool API (/api/agent/<tool>) on behalf of the visitor the shop signed in the chat token.
import { sign, secret, type ShopClaims } from './token'

const shopUrl = () => (process.env.SHOP_INTERNAL_URL ?? 'http://app:3000').replace(/\/$/, '')

export async function callShop(tool: string, args: unknown, user: ShopClaims): Promise<unknown> {
  const token = sign({ sub: user.sub, cid: user.cid, loc: user.loc, aud: 'shop', exp: Math.floor(Date.now() / 1000) + 60 }, secret())
  const res = await fetch(`${shopUrl()}/api/agent/${tool}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(args ?? {}),
    signal: AbortSignal.timeout(20_000),
  })
  const data = await res.json().catch(() => ({ error: `shop returned ${res.status}` }))
  // Errors go back to the model as data, so it can explain them or ask the customer for what is missing.
  return res.ok ? data : { error: (data as { error?: string }).error ?? `shop returned ${res.status}` }
}
