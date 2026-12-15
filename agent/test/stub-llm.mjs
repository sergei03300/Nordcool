// Scripted OpenAI-compatible chat endpoint for local end-to-end tests without a real model key.
//   node test/stub-llm.mjs   (port 9999), then run the assistant with AGENT_MODEL_URL=http://localhost:9999/v1
// User text "find X" -> search_products(X); "order SKU xN [locker ID|pickup]" -> prepare_order; "my orders" -> my_orders.
// After a tool result it answers with a short text that quotes the result.
import http from 'node:http'

function plan(messages) {
  const last = messages[messages.length - 1]
  if (last.role === 'tool') return { text: `TOOL RESULT: ${String(last.content).slice(0, 600)}` }
  const text = typeof last.content === 'string' ? last.content : (last.content ?? []).map((p) => p.text ?? '').join(' ')
  let m
  if ((m = text.match(/find (.+)/i))) return { tool: 'search_products', args: { query: m[1].trim() } }
  if ((m = text.match(/order (\S+) x(\d+)(?: locker (\S+))?/i))) {
    const args = { items: [{ sku: m[1], quantity: Number(m[2]) }], deliveryMethod: m[3] ? 'inpost_locker' : 'pickup' }
    if (m[3]) args.lockerId = m[3]
    else args.paymentMethod = 'pay_on_pickup'
    return { tool: 'prepare_order', args }
  }
  if (/my orders/i.test(text)) return { tool: 'my_orders', args: {} }
  return { text: `Hello! (stub) You said: ${text.slice(0, 100)}` }
}

http.createServer(async (req, res) => {
  let raw = ''
  for await (const c of req) raw += c
  const body = JSON.parse(raw || '{}')
  const p = plan(body.messages ?? [])
  const id = 'stub-' + Date.now()
  const toolCall = p.tool ? [{ index: 0, id: 'call_' + Date.now(), type: 'function', function: { name: p.tool, arguments: JSON.stringify(p.args) } }] : undefined
  const finish = p.tool ? 'tool_calls' : 'stop'
  if (body.stream) {
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    const send = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`)
    const base = { id, object: 'chat.completion.chunk', created: Math.floor(Date.now() / 1000), model: body.model }
    send({ ...base, choices: [{ index: 0, delta: { role: 'assistant', ...(p.text ? { content: p.text } : {}), ...(toolCall ? { tool_calls: toolCall } : {}) }, finish_reason: null }] })
    send({ ...base, choices: [{ index: 0, delta: {}, finish_reason: finish }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } })
    res.end('data: [DONE]\n\n')
  } else {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ id, object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: body.model,
      choices: [{ index: 0, message: { role: 'assistant', content: p.text ?? null, ...(toolCall ? { tool_calls: toolCall.map(({ index, ...t }) => t) } : {}) }, finish_reason: finish }],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }))
  }
}).listen(Number(process.env.STUB_PORT) || 9999, () => console.log('stub llm on', Number(process.env.STUB_PORT) || 9999))
