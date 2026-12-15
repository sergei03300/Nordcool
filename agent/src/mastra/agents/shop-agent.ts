import { Agent } from '@mastra/core/agent'
import { Memory } from '@mastra/memory'
import { shopTools } from '../tools/shop'
import { RULES, SHOP_GUIDE } from './knowledge'
import type { ShopClaims } from '../lib/token'

export const DEFAULT_MODEL = 'anthropic/claude-sonnet-5-5'

// AGENT_MODEL is a Mastra model id ("provider/model"); the provider key comes from its usual env var
// (ANTHROPIC_API_KEY, OPENAI_API_KEY, GOOGLE_API_KEY...). With AGENT_MODEL_URL set, any OpenAI-compatible
// endpoint is used instead (OpenRouter, a local model, the test stub).
const modelId = process.env.AGENT_MODEL || DEFAULT_MODEL
const model = process.env.AGENT_MODEL_URL
  ? { providerId: 'custom', modelId: modelId.split('/').pop()!, url: process.env.AGENT_MODEL_URL, apiKey: process.env.AGENT_MODEL_API_KEY || 'none' }
  : modelId

export const shopAgent = new Agent({
  id: 'shop-assistant',
  name: 'Shop assistant',
  description: 'Online consultant of the reefer parts shop: finds parts, explains delivery and payment, prepares orders.',
  instructions: ({ requestContext }) => {
    const user = requestContext.get('user') as ShopClaims | undefined
    const signedIn = !!user?.cid
    const name = requestContext.get('customerName') as string | null | undefined
    const page = requestContext.get('page') as string | undefined
    return [
      `You are the online consultant of ${process.env.SHOP_NAME || 'Briholm'}, a shop of reefer spare parts.`,
      SHOP_GUIDE,
      RULES,
      '## This conversation',
      `- Page language: ${user?.loc === 'ru' ? 'Russian' : 'Polish'}.`,
      signedIn ? `- The customer is signed in${name ? ` as ${name}` : ''}: ordering and order tools are available.` : '- The visitor is NOT signed in (guest).',
      page ? `- The visitor is on this page now: ${page}` : '',
      `- Today is ${new Date().toISOString().slice(0, 10)}.`,
    ].join('\n')
  },
  model,
  tools: shopTools,
  memory: new Memory({
    options: {
      lastMessages: 30,
    },
  }),
})
