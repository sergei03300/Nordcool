// Shop tools. The visitor (customer id, language) comes from the request context that the server fills from the
// shop-signed token; the model only chooses business inputs such as a part number or a delivery method.
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { callShop } from '../lib/shop-api'
import type { ShopClaims } from '../lib/token'

type Ctx = { requestContext?: { get: (k: string) => unknown; set: (k: string, v: unknown) => void } }
const visitor = (ctx: Ctx) => {
  const user = ctx.requestContext?.get('user') as ShopClaims | undefined
  if (!user?.sub) throw new Error('No verified visitor in the request')
  return user
}

export const searchProducts = createTool({
  id: 'search_products',
  description:
    'Search the catalog by part number (OEM, interchange, competitor number or our SKU; spaces and dashes are ignored) or by words in the part name. Returns exact number matches first, with price (gross PLN), stock and product link.',
  inputSchema: z.object({
    query: z.string().min(2).max(80).describe('A part number or a few words of the part name, in Polish or Russian'),
    limit: z.number().int().min(1).max(20).optional(),
  }),
  execute: async (input, ctx) => callShop('search_products', input, visitor(ctx)),
})

export const getProduct = createTool({
  id: 'get_product',
  description:
    'Full card of one product by our SKU: description, OEM and interchange numbers, compatible unit models, analogs, accessories, kit parts and parts it replaces.',
  inputSchema: z.object({ sku: z.string().min(1).max(64).describe('Our SKU from search results, e.g. NC-0123') }),
  execute: async (input, ctx) => callShop('get_product', input, visitor(ctx)),
})

export const listModels = createTool({
  id: 'list_models',
  description:
    'The catalog tree: makes (Thermo King, Carrier Transicold), their series and unit models with modelId, number of parts and page links. Use it to find the modelId of the customer\'s unit.',
  inputSchema: z.object({}),
  execute: async (_input, ctx) => callShop('list_models', {}, visitor(ctx)),
})

export const partsForModel = createTool({
  id: 'parts_for_model',
  description: 'Parts that fit one unit model (24 per page, in-stock first). Get modelId from list_models.',
  inputSchema: z.object({ modelId: z.number().int().positive(), page: z.number().int().min(1).optional() }),
  execute: async (input, ctx) => callShop('parts_for_model', input, visitor(ctx)),
})

export const shopInfo = createTool({
  id: 'shop_info',
  description:
    'How the shop works: delivery methods and prices, free delivery threshold, payment methods and terms, pickup hours, shipping time, the delivery/FAQ/about pages and links to cart, checkout, account, contact, terms and returns.',
  inputSchema: z.object({}),
  execute: async (_input, ctx) => callShop('shop_info', {}, visitor(ctx)),
})

export const cartContents = createTool({
  id: 'cart_contents',
  description: "What is in the visitor's shopping cart in the browser right now (SKU, name, price, quantity).",
  inputSchema: z.object({}),
  execute: async (_input, ctx) => callShop('cart_contents', { cart: ctx.requestContext?.get('cart') ?? [] }, visitor(ctx)),
})

export const myProfile = createTool({
  id: 'my_profile',
  description: 'Signed-in customer only: name, phone, company, NIP and saved delivery address (street, postcode, city, paczkomat).',
  inputSchema: z.object({}),
  execute: async (_input, ctx) => callShop('my_profile', {}, visitor(ctx)),
})

export const myOrders = createTool({
  id: 'my_orders',
  description: "Signed-in customer only: the customer's last 10 orders with status, total, payment, tracking number and link.",
  inputSchema: z.object({}),
  execute: async (_input, ctx) => callShop('my_orders', {}, visitor(ctx)),
})

export const orderDetails = createTool({
  id: 'order_details',
  description: "Signed-in customer only: items and status of one of the customer's own orders.",
  inputSchema: z.object({ number: z.string().min(6).max(32).describe('Order number like NC-261210-7K3QX9') }),
  execute: async (input, ctx) => callShop('order_details', input, visitor(ctx)),
})

export const prepareOrder = createTool({
  id: 'prepare_order',
  description:
    'Signed-in customer only. Prepares an order for the customer to confirm: checks items, prices them, applies delivery and payment and fills missing contact and address fields from the profile. It does NOT place the order: the customer sees a card with the summary and a "Confirm order" button in the chat. If fields are missing or invalid, it returns their names: ask the customer for them and call again.',
  inputSchema: z.object({
    items: z.array(z.object({ sku: z.string().min(1).max(64), quantity: z.number().int().min(1).max(999) })).min(1).max(50),
    deliveryMethod: z.enum(['inpost_locker', 'inpost_courier', 'pickup']),
    paymentMethod: z.enum(['bank_transfer', 'pay_on_pickup']).optional().describe('pay_on_pickup only with pickup; default bank_transfer'),
    lockerId: z.string().max(12).optional().describe('InPost paczkomat id, e.g. KRA01M (for inpost_locker)'),
    street: z.string().max(200).optional(),
    postcode: z.string().max(6).optional().describe('Polish postcode NN-NNN'),
    city: z.string().max(100).optional(),
    fullName: z.string().max(200).optional(),
    phone: z.string().max(32).optional(),
    companyName: z.string().max(200).optional(),
    nip: z.string().max(20).optional().describe('10-digit Polish VAT id, for an invoice to a company'),
  }),
  // The signed proposal goes to the chat card through the request context; the model never sees it.
  execute: async (input, ctx) => {
    const out = (await callShop('prepare_order', input, visitor(ctx))) as { ok?: boolean; proposalToken?: string; summary?: unknown }
    if (!out?.ok || !out.proposalToken) return out
    ctx.requestContext?.set('proposal', { token: out.proposalToken, summary: out.summary })
    return { ok: true, summary: out.summary, shownToCustomer: 'A confirmation card with a "Confirm order" button is now shown in the chat.' }
  },
})

export const shopTools = {
  searchProducts, getProduct, listModels, partsForModel, shopInfo, cartContents, myProfile, myOrders, orderDetails, prepareOrder,
}
