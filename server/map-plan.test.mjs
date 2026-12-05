import assert from 'node:assert/strict'
import { createHmac, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import { createApi } from './api.mjs'

const userId = '12345678-1234-4123-8123-123456789012'
const recipientId = '87654321-4321-4321-8321-210987654321'
const secret = randomUUID() + randomUUID()
const sid = randomUUID()
const signature = createHmac('sha256', secret).update(sid).digest('base64').replace(/=+$/, '')
const cookie = `supremacy.sid=${encodeURIComponent(`s:${sid}.${signature}`)}`
const units = {
  Infantry: 12, Armored: 0, Mechanized: 0, Artillery: 0,
  'Special Forces': 0, 'Air Wing': 0, 'Naval Task Force': 0,
}
const plan = {
  version: 1,
  markers: [{
    name: 'Canada', type: 'attack', x: 100, y: 200, manualPosition: true,
    strategy: 'Assault', troops: 'Infantry', units, notes: 'Hold the port',
  }],
}

function fakeClient() {
  const strategies = []
  const messages = []
  const users = [
    { id: userId, username: 'Sender', created_at: '2026-01-01', is_demo: false },
    { id: recipientId, username: 'Receiver', created_at: '2026-01-01', is_demo: false },
  ]
  return {
    from(table) {
      let action = 'select'
      let inserted
      const filters = []
      const builder = {
        select() { return this },
        insert(value) { action = 'insert'; inserted = value; return this },
        update() { action = 'update'; return this },
        eq(field, value) { filters.push([field, value]); return this },
        is() { return this },
        or() { return this },
        order() { return this },
        limit() { return this },
        maybeSingle() {
          if (table === 'sessions') return Promise.resolve({ data: { sess: { userId, cookie: { maxAge: 86400000 } }, expire: Date.now() + 86400000 }, error: null })
          const rows = table === 'users' ? users : strategies.map((row) => ({ ...row, author: 'Sender', comment_count: 0 }))
          return Promise.resolve({ data: rows.find((row) => filters.every(([key, value]) => row[key] === value)) ?? null, error: null })
        },
        single() {
          if (action === 'insert' && table === 'messages') {
            const row = { ...inserted, created_at: '2026-01-01' }
            messages.push(row)
            return Promise.resolve({ data: row, error: null })
          }
          throw new Error(`Unexpected single query on ${table}`)
        },
        then(resolve, reject) {
          if (action === 'insert' && table === 'strategies') {
            strategies.push({ ...inserted, rating: 88, shares: 0, created_at: '2026-01-01' })
            return Promise.resolve({ error: null }).then(resolve, reject)
          }
          if (table === 'messages' && action === 'select') return Promise.resolve({ data: messages, error: null }).then(resolve, reject)
          if (action === 'update') return Promise.resolve({ error: null }).then(resolve, reject)
          throw new Error(`Unexpected ${action} query on ${table}`)
        },
      }
      return builder
    },
    rpc(name) {
      if (name !== 'search_strategy_feed') throw new Error(`Unexpected RPC ${name}`)
      return Promise.resolve({
        data: { strategies: strategies.map((row) => ({ ...row, author: 'Sender', comment_count: 0 })), total: strategies.length },
        error: null,
      })
    },
  }
}

test('map plans round-trip through strategies and private messages', async (t) => {
  const previousSecret = process.env.SESSION_SECRET
  process.env.SESSION_SECRET = secret
  const api = createApi({ client: fakeClient() })
  const server = api.app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    api.close()
    if (previousSecret === undefined) delete process.env.SESSION_SECRET
    else process.env.SESSION_SECRET = previousSecret
  })
  const base = `http://127.0.0.1:${server.address().port}/api`
  const request = (path, body) => fetch(`${base}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Cookie: cookie, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const strategy = {
    title: 'Operation', faction: 'Alliance', theatre: 'global', category: 'Warfare',
    phase: 'Early', summary: 'Test plan', steps: [], tags: [], mapPlan: plan,
  }

  const published = await request('/strategies', strategy)
  assert.equal(published.status, 201)
  assert.deepEqual((await published.json()).strategy.mapPlan, plan)
  assert.deepEqual((await (await request('/strategies')).json()).strategies[0].mapPlan, plan)

  const sent = await request(`/messages/${recipientId}`, { body: 'Here is my plan', mapPlan: plan })
  assert.equal(sent.status, 201)
  assert.deepEqual((await sent.json()).message.mapPlan, plan)
  assert.deepEqual((await (await request(`/messages/${recipientId}`)).json()).messages[0].mapPlan, plan)

  const invalid = { ...plan, markers: [{ ...plan.markers[0], units: { ...units, Infantry: -1 } }] }
  assert.equal((await request('/strategies', { ...strategy, mapPlan: invalid })).status, 400)
  assert.equal((await request(`/messages/${recipientId}`, { body: 'Bad plan', mapPlan: invalid })).status, 400)
  assert.equal((await request('/strategies', { ...strategy, mapPlan: { version: 1, markers: [] } })).status, 400)
  assert.equal((await request('/strategies', { ...strategy, mapPlan: { version: 1, markers: [plan.markers[0], plan.markers[0]] } })).status, 400)
  assert.equal((await request('/strategies', { ...strategy, mapPlan: { version: 1, markers: Array(51).fill(plan.markers[0]) } })).status, 400)
  assert.equal((await request(`/messages/${recipientId}`, { body: 'Text only' })).status, 201)
  const unauthenticated = await fetch(`${base}/messages/${recipientId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'No session', mapPlan: plan }),
  })
  assert.equal(unauthenticated.status, 401)
})
