import assert from 'node:assert/strict'
import test from 'node:test'
import { generateDestinationDrafts } from '../../supabase/functions/_shared/admin/destinationAssist.js'

const env = {
  AI_BASE_URL: 'https://api.example.test/v1',
  AI_API_KEY: 'test-key',
  AI_MODEL: 'test-model',
  AI_MAX_TOKENS: '4000',
  AI_MAX_RETRIES: '0',
  AI_TIMEOUT_MS: '3000',
}

const draft = {
  name: 'Pantai Uji',
  province: 'Bali',
  area: 'Badung',
  category: 'pantai',
  tagline: 'Pasir putih dan air jernih.',
  summary: 'Destinasi singkat untuk diuji.',
  budgetFrom: 500000,
  daysIdeal: 3,
  bestMonths: ['Juni'],
  tags: ['pantai'],
  interests: ['pantai'],
  alt: 'Suasana Pantai Uji',
  photoQuery: 'Pantai Uji Bali',
  needsReview: false,
}

function aiReply(content, finishReason = 'stop') {
  return new Response(JSON.stringify({
    choices: [{ message: { content }, finish_reason: finishReason }],
  }), { status: 200, headers: { 'content-type': 'application/json' } })
}

const noPhotoFetch = async () => new Response(
  JSON.stringify({ query: { pages: {} } }),
  { status: 200, headers: { 'content-type': 'application/json' } },
)

test('generateDestinationDrafts menerima objek JSON dengan kunci destinations', async () => {
  let calls = 0
  const drafts = await generateDestinationDrafts({
    env,
    names: ['Pantai Uji'],
    aiFetchImpl: async () => {
      calls += 1
      return aiReply(JSON.stringify({ destinations: [draft] }))
    },
    fetchImpl: noPhotoFetch,
  })

  assert.equal(calls, 1)
  assert.equal(drafts.length, 1)
  assert.equal(drafts[0].name, 'Pantai Uji')
  assert.equal(drafts[0].province, 'Bali')
})

test('generateDestinationDrafts masih menerima array JSON lama', async () => {
  const drafts = await generateDestinationDrafts({
    env,
    names: ['Pantai Uji'],
    aiFetchImpl: async () => aiReply(`\`\`\`json\n${JSON.stringify([draft])}\n\`\`\``),
    fetchImpl: noPhotoFetch,
  })

  assert.equal(drafts.length, 1)
  assert.equal(drafts[0].category, 'pantai')
})

test('generateDestinationDrafts memperbaiki jawaban yang terpotong sekali', async () => {
  let calls = 0
  const drafts = await generateDestinationDrafts({
    env,
    names: ['Pantai Uji'],
    aiFetchImpl: async () => {
      calls += 1
      return calls === 1
        ? aiReply('{"destinations":[', 'length')
        : aiReply(JSON.stringify({ destinations: [draft] }))
    },
    fetchImpl: noPhotoFetch,
  })

  assert.equal(calls, 2)
  assert.equal(drafts.length, 1)
})

test('generateDestinationDrafts mengembalikan INVALID_OUTPUT setelah dua kali gagal', async () => {
  await assert.rejects(
    generateDestinationDrafts({
      env,
      names: ['Pantai Uji'],
      aiFetchImpl: async () => aiReply('bukan json'),
      fetchImpl: noPhotoFetch,
    }),
    { code: 'INVALID_OUTPUT' },
  )
})
