import { Mastra } from '@mastra/core'
import { registerApiRoute } from '@mastra/core/server'
import { PostgresStore } from '@mastra/pg'
import { shopAgent } from './agents/shop-agent'
import { secret, verify, type ShopClaims } from './lib/token'

// The assistant service. Only the shop calls it (from inside the server's Docker network): every request carries a
// short-lived token the shop signed with AGENT_SECRET, which says who the visitor is. Memory is per visitor.
export const mastra = new Mastra({
  agents: { shopAgent },
  storage: new PostgresStore({
    id: 'assistant-storage',
    connectionString: process.env.DATABASE_URL!,
    // Own schema, so the shop's tables and migrations are untouched.
    schemaName: process.env.ASSISTANT_DB_SCHEMA || 'assistant',
  }),
  server: {
    port: Number(process.env.PORT) || 4111,
    host: process.env.MASTRA_HOST || '0.0.0.0',
    auth: {
      authenticateToken: async (token: string) => verify(token, secret(), 'agent'),
      mapUserToResourceId: (user: ShopClaims) => user.sub,
    },
    apiRoutes: [
      registerApiRoute('/shop/chat', {
        method: 'POST',
        handler: async (c) => {
          const rc = c.get('requestContext')
          const user = rc.get('user') as ShopClaims | undefined
          if (!user?.sub) return c.json({ error: 'unauthorized' }, 401)
          const body = (await c.req.json().catch(() => ({}))) as {
            message?: string; threadId?: string; cart?: unknown; page?: string; customerName?: string | null
          }
          const message = String(body.message ?? '').slice(0, 2000)
          const threadId = String(body.threadId ?? '')
          if (!message || !threadId.startsWith(`${user.sub}:`)) return c.json({ error: 'bad request' }, 400)
          rc.set('proposal', undefined)
          rc.set('cart', Array.isArray(body.cart) ? body.cart.slice(0, 50) : [])
          rc.set('page', String(body.page ?? '').slice(0, 300))
          rc.set('customerName', user.cid ? String(body.customerName ?? '').slice(0, 100) || null : null)

          const agent = c.get('mastra').getAgent('shopAgent')
          const result = await agent.generate(message, {
            memory: { resource: user.sub, thread: threadId },
            requestContext: rc,
            maxSteps: 12,
          })
          // Set by a successful prepare_order in this turn: becomes the confirmation card in the chat.
          const proposal = (rc.get('proposal') as { token: string; summary: unknown } | undefined) ?? null
          return c.json({ text: result.text, proposal })
        },
      }),
      registerApiRoute('/shop/health', {
        method: 'GET',
        requiresAuth: false,
        handler: async (c) => c.json({ ok: true }),
      }),
    ],
  },
})
