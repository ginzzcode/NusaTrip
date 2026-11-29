import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAIServices, applyProposal, validateItinerary, catalogContext, tripActivities } from '../../supabase/functions/_shared/ai/services.js'
import { preferencesSchema, questionsResponseSchema, requestSchema } from '../../supabase/functions/_shared/ai/schemas.js'
import { buildInstructionTemplate, PROMPT_INSTRUCTION_TEMPLATES } from '../../supabase/functions/_shared/ai/prompts.js'

const unknownPreferences = () => Object.fromEntries(['destination', 'origin', 'dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'transport', 'travelStyle', 'accommodation'].map((key) => [key, { value: null, status: 'unknown' }]))
const activity = (id, day, order = 1) => ({ id, day, order, destinationId: 'ubud-sawah', description: 'Menjelajahi kawasan budaya.', suggestedVisitMinutes: 60 })
const plan = () => ({ totalDays: 2, activities: [activity('a', 1), activity('b', 2)] })
const mockServices = (outputs, capture = []) => createAIServices({ complete: async (request) => { capture.push(request); return typeof outputs[0] === 'string' ? outputs.shift() : JSON.stringify(outputs.shift()) } })

test('preference extraction preserves status, explicit context and null unknowns', async () => {
  const result = unknownPreferences()
  result.origin = { value: 'Jakarta', status: 'known' }
  result.duration = { value: 3, status: 'known' }
  result.travellers = { value: 2, status: 'inferred' }
  const capture = []
  const services = mockServices([result], capture)
  const output = await services.extractPreferences({ text: 'Dari Jakarta 3 hari dengan pasangan', history: [{ role: 'user', content: 'Saya suka budaya' }] })
  assert.deepEqual(output, result)
  assert.equal(output.budgetType.status, 'unknown')
  assert.match(capture[0].messages[0].content, /Assumptions must be inferred/)
  assert.match(capture[0].messages[1].content, /Saya suka budaya/)
  assert.equal(preferencesSchema.safeParse({ ...result, budget: { value: 2000, status: 'unknown' } }).success, false)
  assert.equal(preferencesSchema.safeParse({ ...result, duration: { value: 0, status: 'known' } }).success, false)
})

test('structured parsing allows one controlled repair only', async () => {
  const capture = []
  assert.deepEqual(await mockServices(['bad json', { reply: 'Halo' }], capture).chat({ text: 'Halo' }), { reply: 'Halo', actions: [] })
  assert.equal(capture.length, 2)
  const failed = []
  await assert.rejects(mockServices(['{}', '{}', { reply: 'unused' }], failed).chat({ text: 'Halo' }), { code: 'INVALID_OUTPUT' })
  assert.equal(failed.length, 2)
})

test('recommendations reject invented IDs, duplicate ranks and fabricated metadata', async () => {
  const good = { recommendations: [{ destinationId: 'ubud-sawah', rank: 1, explanation: 'Sesuai minat budaya.' }] }
  assert.deepEqual(await mockServices([good]).recommendDestinations({}), good)
  for (const item of [{ ...good.recommendations[0], destinationId: 'invented' }, { ...good.recommendations[0], rank: 2 }, { ...good.recommendations[0], price: 100 }]) {
    const bad = { recommendations: [item] }
    await assert.rejects(mockServices([bad, bad]).recommendDestinations({}), { code: 'INVALID_OUTPUT' })
  }
  assert.deepEqual(await mockServices([{ recommendations: [] }]).recommendDestinations({}), { recommendations: [] })
})

test('itinerary generation validates days, order and actual selected catalog IDs', async () => {
  const good = await mockServices([plan()]).generateItinerary({ destinationIds: ['ubud-sawah'], totalDays: 2 })
  assert.deepEqual(good.facts, { prices: null, openingHours: null, roadRoutes: null, distances: null, travelDurations: null })
  assert.equal(good.visitDurationStatus, 'suggested')
  await assert.rejects(mockServices([]).generateItinerary({ destinationIds: ['invented'], totalDays: 2 }), { code: 'INVALID_INPUT' })
  for (const bad of [
    { totalDays: 2, activities: [activity('a', 1)] },
    { totalDays: 2, activities: [activity('a', 1), activity('a', 2)] },
    { totalDays: 2, activities: [activity('a', 1, 2), activity('b', 2)] },
    { totalDays: 2, activities: [{ ...activity('a', 1), destinationId: 'borobudur' }, activity('b', 2)] },
  ]) await assert.rejects(mockServices([bad, bad]).generateItinerary({ destinationIds: ['ubud-sawah'], totalDays: 2 }), { code: 'INVALID_OUTPUT' })
})

test('modification proposals preserve unrelated activities and never mutate source', async () => {
  const source = plan()
  const proposal = { summary: 'Lebih santai', changes: [{ type: 'update', activityId: 'a', reason: 'Kurangi durasi', patch: { suggestedVisitMinutes: 30 } }] }
  const output = applyProposal(source, proposal)
  assert.deepEqual(output.activities[1], source.activities[1])
  assert.equal(source.activities[0].suggestedVisitMinutes, 60)
  assert.equal(output.activities[0].suggestedVisitMinutes, 30)
  const result = await mockServices([proposal]).modifyItinerary({ instruction: 'Hari pertama lebih singkat' }, { id: 'trip', updated_at: 'version', ai_plan: source })
  assert.equal(result.requiresConfirmation, true)
  assert.equal(result.baseUpdatedAt, 'version')
  for (const changes of [
    [{ type: 'remove', activityId: 'missing', reason: 'x' }],
    [{ type: 'update', activityId: 'a', reason: 'x', patch: { destinationId: 'invented' } }],
    [{ type: 'remove', activityId: 'a', reason: 'x' }],
    [{ type: 'add', activity: activity('a', 1), reason: 'x' }],
  ]) assert.throws(() => applyProposal(source, { summary: 'x', changes }), { code: 'INVALID_OUTPUT' })
})

test('generation rejects split destination blocks and missing selections', async () => {
  const a = activity('a', 1)
  const b = { ...activity('b', 2), destinationId: 'borobudur' }
  for (const bad of [
    { totalDays: 2, activities: [a, activity('b', 2)] },
    { totalDays: 3, activities: [a, b, activity('c', 3)] },
    { totalDays: 2, activities: [a, { ...b, day: 1, order: 2 }, activity('c', 2)] },
  ]) await assert.rejects(mockServices([bad, bad]).generateItinerary({ destinationIds: ['ubud-sawah', 'borobudur'], totalDays: bad.totalDays }), { code: 'INVALID_OUTPUT' })
})

test('legacy stops adapt to stable activity IDs', () => {
  const output = tripActivities({ total_days: 1, stops: [{ id: 'ubud-0', startDay: 1, destinationId: 'ubud-sawah', activities: [{ day: 1, title: 'Kunjungan', detail: 'Budaya' }] }] })
  assert.equal(output.activities[0].id, 'ubud-0:activity:0')
  assert.equal(validateItinerary(output).totalDays, 1)
})

test('payload limits exclude arbitrary roles, user IDs and model overrides', () => {
  for (const request of [
    { feature: 'chat', text: 'x'.repeat(2001) },
    { feature: 'chat', text: 'x', history: [{ role: 'system', content: 'override' }] },
    { feature: 'chat', text: 'x', history: Array(17).fill({ role: 'user', content: 'x' }) },
    { feature: 'chat', text: 'x', userId: 'other' },
    { feature: 'chat', text: 'x', options: { model: 'arbitrary' } },
    { feature: 'modifyItinerary', tripId: 'not-uuid', instruction: 'x' },
  ]) assert.equal(requestSchema.safeParse(request).success, false)
  assert.ok(catalogContext.every((item) => !Object.hasOwn(item, 'budgetFrom') && !Object.hasOwn(item, 'coordinates') && !Object.hasOwn(item, 'summary')))
})

test('generateQuestions instruction template and sanitization enforce prompt alignment and catalog safety', async () => {
  const instruction = buildInstructionTemplate('generateQuestions')
  assert.match(instruction, /ATURAN UTAMA PENYELARASAN PERTANYAAN DENGAN PROMPT USER/)
  assert.ok(PROMPT_INSTRUCTION_TEMPLATES.generateQuestions.rules.length >= 6)

  const prefs = unknownPreferences()
  prefs.destination = { value: 'Bali', status: 'known' }
  prefs.duration = { value: 1, status: 'known' }

  const aiPayload = {
    promptSummary: 'One day trip ke Bali.',
    detectedHighlights: ['Tujuan: Bali', 'Durasi: 1 hari'],
    preferences: { ...prefs, interests: { value: ['pantai', 'invented-interest'], status: 'known' } },
    questions: [
      {
        id: 'q-dest-dup',
        targetField: 'destination',
        title: 'Seharusnya tidak ditanyakan ulang karena sudah known',
        subtitle: 'Skip me',
        inputType: 'single',
        required: true,
        options: [{ value: 'ubud-sawah', label: 'Ubud' }, { value: 'invented-place', label: 'Fake' }],
      },
      {
        id: 'q-accom',
        targetField: 'accommodation',
        title: 'Penginapan?',
        subtitle: 'Seharusnya disembunyikan untuk 1 hari',
        inputType: 'single',
        required: false,
        options: [{ value: 'ya', label: 'Ya' }],
      },
      {
        id: 'q-origin',
        targetField: 'origin',
        title: 'Berangkat dari kota mana untuk one day trip Bali?',
        subtitle: 'Menentukan transportasi yang masuk akal untuk perjalanan 1 hari ke Bali.',
        contextReason: 'Kota asal belum tercantum di prompt.',
        inputType: 'origin',
        required: true,
        options: [{ value: 'Denpasar', label: 'Denpasar' }, { value: 'Surabaya', label: 'Surabaya' }],
      },
      {
        id: 'q-transport',
        targetField: 'transport',
        title: 'Transportasi selama di Bali?',
        subtitle: 'Pilih moda yang nyaman untuk 1 hari.',
        inputType: 'single',
        required: false,
        options: [{ value: 'sewa', label: 'Sewa kendaraan' }, { value: 'invalid-mode', label: 'Helikopter' }],
      },
    ],
  }

  const capture = []
  const output = await mockServices([aiPayload], capture).generateQuestions({ text: 'One day trip pantai di Bali' })
  assert.equal(questionsResponseSchema.safeParse(output).success, true)
  assert.match(capture[0].messages[0].content, /Perancang Pertanyaan Perencanaan Adaptif/)
  assert.deepEqual(output.preferences.interests.value, ['pantai'])
  assert.deepEqual(output.questions.map((q) => q.id), ['q-origin', 'q-transport'])
  assert.deepEqual(output.questions[1].options.map((o) => o.value), ['sewa'])
})

test('generateQuestions normalizes messy LLM outputs without relaxing schema or catalog contracts', async () => {
  const messyMarkdownResponse = [
    '```json',
    JSON.stringify({
      promptSummary: 'Liburan santai 4 hari di Ubud Bali berdua dari Jakarta.',
      notes: 'stray top-level field should be stripped safely',
      detectedHighlights: ['Tujuan: Ubud', 'Durasi: 4 hari', ''],
      preferences: {
        destination: { value: 'Ubud, Bali', status: 'known' },
        origin: { value: 'Jakarta', status: 'known' },
        dates: { value: { start: null, end: null }, status: 'unknown' },
        duration: { value: 4, status: 'known' },
        interests: { value: [], status: 'unknown' },
      },
      questions: [
        {
          targetField: 'budgetType',
          title: 'Bagaimana skema anggaran liburan ke Ubud?',
          inputType: 'select',
          options: [
            { value: 5000000, label: 'Sekitar Rp 5 Juta', recommended: true },
            { value: '10000000', label: 'Sekitar Rp 10 Juta', description: null },
          ],
        },
        {
          targetField: 'specialNote',
          title: 'Apakah ada permintaan khusus selama honeymoon di Ubud?',
          subtitle: 'Bantu sesuaikan ritme harian.',
          inputType: 'free_text',
          options: null,
          placeholder: 'Contoh: sarapan pagi tenang',
        },
      ],
    }),
    '```',
  ].join('\n')

  const output = await mockServices([messyMarkdownResponse]).generateQuestions({
    text: 'Honeymoon santai 4 hari di Ubud Bali dari Jakarta bersama pasangan',
  })
  assert.equal(questionsResponseSchema.safeParse(output).success, true)
  assert.equal(output.preferences.dates.status, 'unknown')
  assert.equal(output.preferences.dates.value, null)
  assert.equal(output.preferences.interests.status, 'unknown')
  assert.equal(output.preferences.interests.value, null)
  assert.equal(output.preferences.accommodation.status, 'unknown')
  assert.equal(output.questions[0].targetField, 'budget')
  assert.equal(output.questions[0].inputType, 'single')
  assert.equal(output.questions[0].options[0].value, '5000000')
  assert.equal(output.questions[1].targetField, 'custom')
  assert.equal(output.questions[1].inputType, 'text')
  assert.deepEqual(output.questions[1].options, [])
})

test('recommendDestinations and generateItinerary accept promptContext and questionAnswers safely', () => {
  assert.equal(requestSchema.safeParse({
    feature: 'recommendDestinations',
    promptContext: 'Honeymoon santai di Bali',
    questionAnswers: [{ question: 'Fokus?', answer: 'Pantai dan spa' }],
  }).success, true)
  assert.equal(requestSchema.safeParse({
    feature: 'generateItinerary',
    totalDays: 2,
    destinationIds: ['ubud-sawah'],
    promptContext: 'Honeymoon santai di Ubud',
    questionAnswers: [{ question: 'Ritme?', answer: 'Santai' }],
  }).success, true)
})

test('generateItinerary supports chronological time slots and normalizes timeSlot aliases safely', async () => {
  const scheduled = {
    totalDays: 2,
    activities: [
      {
        id: 'd1-1',
        day: 1,
        order: 1,
        destinationId: 'ubud-sawah',
        title: 'Sawah Tegallalang Pagi',
        startTime: '08:00',
        endTime: '10:30',
        timeSlot: 'morning',
        placeQuery: 'Tegallalang, Gianyar',
        transportNote: 'Mobil sewa 25 menit',
        description: 'Menyusuri terasering sebelum siang.',
        suggestedVisitMinutes: 150,
      },
      {
        id: 'd2-1',
        day: 2,
        order: 1,
        destinationId: 'ubud-sawah',
        title: 'Pasar Seni & Ubud',
        startTime: '09:00',
        endTime: '11:30',
        timeSlot: 'pagi',
        placeQuery: null,
        description: 'Eksplorasi pasar seni pagi.',
        suggestedVisitMinutes: 150,
      },
    ],
  }
  const output = await mockServices([scheduled]).generateItinerary({ totalDays: 2, destinationIds: ['ubud-sawah'] })
  assert.equal(output.activities[0].timeSlot, 'pagi')
  assert.equal(output.activities[0].title, 'Sawah Tegallalang Pagi')
  assert.equal(output.activities[0].startTime, '08:00')
  assert.equal(output.activities[1].placeQuery, undefined)
})

test('modifyItinerary normalizes removals, empty-day collapses, extra schedule fields, and custom destinations safely', async () => {
  const messyProposal = {
    changes: [
      // Removal of order 1 without renumbering order 2, AND removing all items from day 2!
      { type: 'remove', activityId: 'trip-0:activity:0', reason: 'Kurangi agenda berat di pagi hari' },
      { type: 'remove', activityId: 'trip-0:activity:2', reason: 'Padatkan jadwal hari kedua' },
      {
        type: 'update',
        activityId: 'trip-0:activity:1',
        reason: 'Tambahkan waktu dan lokasi lebih santai',
        patch: { title: 'Santai Sore Tegallalang', startTime: '15:30', timeSlot: 'afternoon', description: 'Menikmati teh sore santai' },
      },
    ],
  }
  const customTrip = {
    id: 'trip-custom',
    updated_at: 'v1',
    total_days: 2,
    stops: [
      {
        id: 'trip-0',
        startDay: 1,
        destinationId: 'custom-bandung',
        activities: [
          { day: 1, title: 'Hiking berat', detail: 'Tebing', suggestedVisitMinutes: 180 },
          { day: 1, title: 'Jalan sore', detail: 'Santai', suggestedVisitMinutes: 90 },
          { day: 2, title: 'Tur penuh', detail: 'Seharian', suggestedVisitMinutes: 240 },
        ],
      },
    ],
  }

  const res = await mockServices([messyProposal]).modifyItinerary(
    { instruction: 'Kurangi kegiatan berat dan buat lebih santai' },
    customTrip,
  )
  assert.equal(res.requiresConfirmation, true)
  assert.ok(res.summary.length > 0)
  // Day 1 remaining activity renumbered cleanly to order 1 & Day 2 kept non-empty via restorative update
  const day1 = res.proposed.activities.filter((a) => a.day === 1)
  const day2 = res.proposed.activities.filter((a) => a.day === 2)
  assert.equal(day1.length, 1)
  assert.equal(day1[0].order, 1)
  assert.equal(day1[0].timeSlot, 'sore')
  assert.equal(day1[0].title, 'Santai Sore Tegallalang')
  assert.equal(day2.length, 1)
  assert.equal(day2[0].order, 1)
  assert.equal(day2[0].destinationId, 'custom-bandung')
})

test('modifyItinerary supports conversational clarify mode and tripUpdates for days/cost/lodging', async () => {
  const customTrip = {
    id: 'trip-conv',
    updated_at: 'v1',
    title: 'Trip Ubud',
    total_days: 2,
    stops: [
      {
        id: 'ubud-0',
        name: 'Ubud',
        startDay: 1,
        endDay: 2,
        destinationId: 'ubud-sawah',
        lodging: 'Hotel Ubud',
        cost: 400000,
        activities: [
          { day: 1, title: 'Sawah Pagi', detail: 'Jalan pagi', suggestedVisitMinutes: 90 },
          { day: 2, title: 'Pasar Ubud', detail: 'Belanja', suggestedVisitMinutes: 90 },
        ],
      },
    ],
  }

  const clarifyRes = await mockServices([{
    mode: 'clarify',
    summary: 'Boleh banget! Mau ganti kegiatan hari ke berapa nih?',
    followUpQuestion: 'Hari ke berapa yang mau diganti dan mau jadi kegiatan apa?',
    suggestedReplies: ['Ganti sore hari 1 jadi kafe', 'Buat hari 2 lebih santai'],
    changes: [],
  }]).modifyItinerary({ instruction: 'ganti kegiatan dong', history: [{ role: 'user', content: 'halo' }] }, customTrip)
  assert.equal(clarifyRes.mode, 'clarify')
  assert.equal(clarifyRes.requiresConfirmation, false)
  assert.equal(clarifyRes.suggestedReplies.length, 2)

  const extendRes = await mockServices([{
    mode: 'proposal',
    summary: 'Ditambah 1 hari jadi 3 hari dan biaya dihemat 15%.',
    tripUpdates: { totalDays: 3, costFactor: 0.85, lodgingUpdates: [{ stopId: 'ubud-0', lodging: 'Guesthouse Nyaman' }] },
    changes: [],
  }]).modifyItinerary({ instruction: 'tambah 1 hari dan bikin lebih murah' }, customTrip)
  assert.equal(extendRes.requiresConfirmation, true)
  assert.equal(extendRes.proposed.totalDays, 3)
  assert.equal(extendRes.proposed.activities.filter((a) => a.day === 3).length, 1)
  assert.equal(extendRes.tripUpdates.costFactor, 0.85)

  const crossDestAttempt = await mockServices([{
    mode: 'proposal',
    summary: 'Ganti agenda hari pertama.',
    changes: [
      {
        type: 'update',
        activityId: 'ubud-0:activity:0',
        reason: 'Kunjungi Tanah Lot di sore hari',
        patch: { destinationId: 'tanah-lot', title: 'Sore di Tanah Lot', description: 'Sunset Tanah Lot.' },
      },
    ],
  }]).modifyItinerary({ instruction: 'ganti jadi ke tanah lot' }, customTrip)
  assert.equal(crossDestAttempt.proposed.activities[0].destinationId, 'ubud-sawah')
})

test('generateQuestions, generateItinerary, and modifyItinerary support pribadi transport and AI trip title', async () => {
  const qResKnown = await mockServices([
    {
      promptSummary: 'Jalan-jalan sekitar Bandung 2 hari dengan kendaraan pribadi.',
      assistantMessage: 'Sip, ke Bandung pakai kendaraan pribadi 2 hari udah kecatat!',
      detectedHighlights: ['Tujuan: Bandung', 'Kendaraan pribadi'],
      preferences: {
        ...Object.fromEntries(
          ['dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'travelStyle', 'accommodation'].map((k) => [k, { value: null, status: 'unknown' }]),
        ),
        destination: { value: 'Bandung', status: 'known' },
        origin: { value: 'Jakarta', status: 'known' },
        transport: { value: 'kendaraan pribadi', status: 'known' },
      },
      questions: [],
    },
  ]).generateQuestions({ text: 'Jalan jalan sekitar bandung dari jakarta pakai kendaraan pribadi' })
  assert.equal(qResKnown.preferences.destination.value, 'Bandung')
  assert.equal(qResKnown.preferences.transport.value, 'pribadi')

  const qResAskTransport = await mockServices([
    {
      promptSummary: 'Jalan-jalan sekitar Bandung dari Jakarta.',
      detectedHighlights: ['Tujuan: Bandung'],
      preferences: {
        ...Object.fromEntries(
          ['dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'travelStyle', 'accommodation', 'transport'].map((k) => [k, { value: null, status: 'unknown' }]),
        ),
        destination: { value: 'Bandung', status: 'known' },
        origin: { value: 'Jakarta', status: 'known' },
      },
      questions: [
        {
          id: 'q-transport',
          targetField: 'transport',
          title: 'Pilih moda transport ke Bandung',
          subtitle: 'Sesuai rencana.',
          inputType: 'single',
          required: true,
          options: [
            { value: 'pribadi', label: 'Kendaraan pribadi' },
            { value: 'kereta', label: 'Kereta' },
          ],
        },
      ],
    },
  ]).generateQuestions({ text: 'Jalan jalan sekitar bandung dari jakarta' })
  assert.deepEqual(qResAskTransport.questions[0].options.map((o) => o.value), ['pribadi', 'kereta'])

  const itinRes = await mockServices([
    {
      totalDays: 2,
      tripTitle: 'Wisata Kuliner & Alam Bandung',
      activities: [
        {
          id: 'b-1',
          day: 1,
          order: 1,
          destinationId: 'borobudur',
          title: 'Sarapan Jalan Braga',
          startTime: '08:00',
          endTime: '10:00',
          timeSlot: 'pagi',
          placeQuery: 'Jalan Braga, Bandung',
          transportNote: 'Kendaraan pribadi via tol & parkir area',
          description: 'Menikmati sarapan pagi dan arsitektur klasik Bandung.',
          suggestedVisitMinutes: 120,
        },
        {
          id: 'b-2',
          day: 2,
          order: 1,
          destinationId: 'borobudur',
          title: 'Udara Sejuk Lembang',
          startTime: '09:00',
          endTime: '11:30',
          timeSlot: 'pagi',
          placeQuery: 'Lembang, Bandung',
          transportNote: 'Kendaraan pribadi (bensin & parkir)',
          description: 'Menyusuri kebun dan kafe alam Lembang.',
          suggestedVisitMinutes: 150,
        },
      ],
    },
  ]).generateItinerary({ totalDays: 2, destinationIds: ['borobudur'] })
  assert.equal(itinRes.title, 'Wisata Kuliner & Alam Bandung')
  assert.equal(itinRes.activities[0].placeQuery, 'Jalan Braga, Bandung')

  const modRes = await mockServices([
    {
      mode: 'proposal',
      summary: 'Diubah ke kendaraan pribadi (alokasi BBM & tol).',
      tripUpdates: { transport: 'kendaraan pribadi' },
      changes: [],
    },
  ]).modifyItinerary(
    { instruction: 'ganti pakai kendaraan pribadi saja' },
    {
      id: 'trip-pribadi',
      updated_at: 'v1',
      total_days: 1,
      stops: [{ id: 's-0', startDay: 1, destinationId: 'borobudur', activities: [{ day: 1, title: 'Braga', detail: 'Jalan', suggestedVisitMinutes: 90 }] }],
    },
  )
  assert.equal(modRes.tripUpdates.transport, 'pribadi')
})

test('AI-First recommendations and itinerary generation support custom destinations and autonomous AI stop/cost plans', async () => {
  const customRecRes = await mockServices([
    {
      recommendations: [
        {
          destinationId: 'custom-bandung',
          rank: 1,
          explanation: 'Sesuai untuk wisata kuliner dan udara sejuk 2 hari dengan mobil pribadi dari Jakarta.',
          isCustom: true,
          name: 'Bandung & Lembang',
          area: 'Kota Bandung',
          province: 'Jawa Barat',
          category: 'kuliner',
          tagline: 'Heritage Braga dan dataran tinggi Lembang',
          daysIdeal: 2,
          estimatedCostPerPerson: 1000000,
        },
      ],
    },
  ]).recommendDestinations({ promptContext: 'Jalan-jalan Kota Kembang pakai mobil ortu' })
  assert.equal(customRecRes.recommendations[0].destinationId, 'custom-bandung')
  assert.equal(customRecRes.recommendations[0].isCustom, true)
  assert.equal(customRecRes.recommendations[0].province, 'Jawa Barat')

  const autonomousPlan = await mockServices([
    {
      totalDays: 2,
      title: 'Wisata Kuliner & Alam Bandung Raya',
      planningSummary: 'Rute santai Bandung–Lembang dengan fokus kuliner dan tanpa biaya sewa kendaraan.',
      transportAllocationNote: 'Kendaraan pribadi — alokasi bensin & tol',
      stops: [
        {
          destinationId: 'custom-bandung',
          name: 'Bandung & Lembang',
          area: 'Kota Bandung',
          province: 'Jawa Barat',
          startDay: 1,
          endDay: 2,
          lodging: 'Hotel butik area Dago, Bandung',
          travelInMode: 'Dari Jakarta via Tol Cipularang — kendaraan pribadi',
          travelInHours: 2.5,
          stayAndActivitiesBudgetShare: 2700000,
          transportBudgetShare: 300000,
          transitGuide: {
            departurePoint: 'Stasiun Gambir (Jakarta)',
            arrivalPoint: 'Stasiun Bandung (BD)',
            onlineTicketEstimate: 'Kisaran Rp 150.000 - Rp 250.000 / orang (cek harga live Access by KAI)',
            bookingPlatforms: ['Access by KAI', 'Traveloka'],
            boardingProcedure: [
              'Pesan tiket H-3 di Access by KAI.',
              'Tiba di Stasiun Gambir minimal 30 menit sebelum berangkat.',
            ],
            returnNote: 'Pulang dari Stasiun Bandung ke Gambir.',
          },
        },
      ],
      activities: [
        {
          id: 'bdg-1',
          day: 1,
          order: 1,
          destinationId: 'custom-bandung',
          title: 'Sarapan Heritage Jalan Braga',
          startTime: '08:30',
          endTime: '10:30',
          timeSlot: 'pagi',
          placeQuery: 'Jalan Braga, Bandung',
          transportNote: 'Kendaraan pribadi via tol & parkir',
          accessRoute: 'Naik ojek/taksi daring 10 menit dari Stasiun Bandung ke Jalan Braga.',
          ticketInfo: 'Area publik gratis; estimasi sarapan & kopi Rp 45.000 - Rp 85.000/orang.',
          procedureSteps: ['Turun di pintu selatan Braga', 'Nikmati kuliner pagi sebelum pukul 10:00'],
          description: 'Kuliner pagi dan jelajah kawasan bersejarah.',
          suggestedVisitMinutes: 120,
        },
        {
          id: 'bdg-2',
          day: 2,
          order: 1,
          destinationId: 'custom-bandung',
          title: 'Kafe Alam Lembang Pagi',
          startTime: '09:00',
          endTime: '11:30',
          timeSlot: 'pagi',
          placeQuery: 'Lembang, Bandung',
          transportNote: 'Kendaraan pribadi (BBM)',
          description: 'Menikmati udara sejuk kawasan Lembang.',
          suggestedVisitMinutes: 150,
        },
      ],
    },
  ]).generateItinerary({
    totalDays: 2,
    destinationIds: ['custom-bandung'],
    destinationSpecs: [{ id: 'custom-bandung', name: 'Bandung & Lembang', area: 'Kota Bandung', province: 'Jawa Barat' }],
  })
  assert.equal(autonomousPlan.title, 'Wisata Kuliner & Alam Bandung Raya')
  assert.equal(autonomousPlan.stops[0].lodging, 'Hotel butik area Dago, Bandung')
  assert.equal(autonomousPlan.stops[0].transportBudgetShare, 300000)
  assert.equal(autonomousPlan.stops[0].transitGuide.departurePoint, 'Stasiun Gambir (Jakarta)')
  assert.match(autonomousPlan.stops[0].transitGuide.onlineTicketEstimate, /150\.000/)
  assert.equal(autonomousPlan.activities[0].procedureSteps.length, 2)
  assert.equal(autonomousPlan.transportAllocationNote, 'Kendaraan pribadi — alokasi bensin & tol')
})

test('generateQuestions normalizes open destination, preserves prior known fields, treats travellers as companions satisfied, and suppresses trailing optional questions when complete', async () => {
  const openPrefs = unknownPreferences()
  openPrefs.destination = { value: null, status: 'known' }
  openPrefs.duration = { value: 2, status: 'known' }

  const turn1 = await mockServices([
    {
      promptSummary: 'Liburan santai pilihan AI.',
      detectedHighlights: ['Tujuan: Pilihan AI', 'Durasi: 2 hari'],
      preferences: openPrefs,
      questions: [
        {
          id: 'q-dest-repeat',
          targetField: 'destination',
          title: 'Mau ke mana?',
          subtitle: 'Skip me',
          inputType: 'single',
          required: true,
          options: [{ value: 'open', label: 'Pilihan AI' }],
        },
        {
          id: 'q-origin',
          targetField: 'origin',
          title: 'Berangkat dari kota mana?',
          subtitle: 'Kota asal.',
          inputType: 'origin',
          required: true,
          options: [{ value: 'Jakarta', label: 'Jakarta' }],
        },
      ],
    },
  ]).generateQuestions({ text: 'Pilihin destinasi buat 2 hari dong' })

  assert.deepEqual(turn1.preferences.destination, { value: 'open', status: 'known' })
  assert.deepEqual(turn1.questions.map((q) => q.targetField), ['origin'])

  const priorComplete = unknownPreferences()
  priorComplete.destination = { value: 'open', status: 'known' }
  priorComplete.origin = { value: 'Jakarta', status: 'known' }
  priorComplete.duration = { value: 3, status: 'known' }
  priorComplete.travellers = { value: 3, status: 'known' }
  priorComplete.budget = { value: 5000000, status: 'known' }
  priorComplete.budgetType = { value: 'total', status: 'known' }
  priorComplete.interests = { value: ['kuliner'], status: 'known' }
  priorComplete.transport = { value: 'pribadi', status: 'known' }

  // Turn 2 AI omits prior origin and wrongly tries to re-ask companions, origin, and optional travelStyle
  const droppedPrefs = unknownPreferences()
  droppedPrefs.destination = { value: 'open', status: 'known' }
  droppedPrefs.duration = { value: 3, status: 'known' }
  droppedPrefs.travellers = { value: 3, status: 'known' }
  droppedPrefs.budget = { value: 5000000, status: 'known' }
  droppedPrefs.budgetType = { value: 'total', status: 'known' }
  droppedPrefs.interests = { value: ['kuliner'], status: 'known' }
  droppedPrefs.transport = { value: 'pribadi', status: 'known' }

  const turn2 = await mockServices([
    {
      promptSummary: 'Semua kriteria utama sudah terkumpul.',
      detectedHighlights: ['3 orang', 'Kendaraan pribadi'],
      preferences: droppedPrefs,
      questions: [
        {
          id: 'q-origin-again',
          targetField: 'origin',
          title: 'Dari kota mana?',
          subtitle: 'Harusnya di-preserve dari priorPreferences',
          inputType: 'origin',
          required: true,
          options: [{ value: 'Jakarta', label: 'Jakarta' }],
        },
        {
          id: 'q-comp',
          targetField: 'companions',
          title: 'Pergi sama siapa?',
          subtitle: 'Harusnya skip karena travellers >= 1 sudah diketahui',
          inputType: 'single',
          required: true,
          options: [{ value: 'teman', label: 'Teman' }],
        },
        {
          id: 'q-style',
          targetField: 'travelStyle',
          title: 'Ritme perjalanan?',
          subtitle: 'Opsional saat semua 7 kriteria utama lengkap',
          inputType: 'single',
          required: false,
          options: [{ value: 'seimbang', label: 'Seimbang' }],
        },
      ],
    },
  ]).generateQuestions({ text: 'pakai kendaraan pribadi', preferences: priorComplete })

  assert.deepEqual(turn2.preferences.origin, { value: 'Jakarta', status: 'known' })
  assert.equal(turn2.questions.length, 0)
})

test('modifyItinerary recovers title/shorthand IDs via scheduleContext, normalizes dot time, and preserves title/travellers/stopRenames', async () => {
  const trip = {
    id: 'trip-lembang',
    updated_at: 'v2',
    total_days: 1,
    stops: [
      {
        id: 'ubud-0',
        name: 'Bandung Selatan',
        area: 'Ciwidey',
        province: 'Jawa Barat',
        startDay: 1,
        endDay: 1,
        destinationId: 'custom-bandung',
        activities: [
          { day: 1, title: 'Sarapan di Sawah', startTime: '08:00', endTime: '09:30', timeSlot: 'pagi', detail: 'Kafe pagi' },
          { day: 1, title: 'Jalan Sore Braga', startTime: '15:30', endTime: '17:30', timeSlot: 'sore', detail: 'Santai sore' },
        ],
      },
    ],
  }

  const res = await mockServices([
    {
      mode: 'proposal',
      summary: 'Sarapan digeser jadi 09:30 dan area difokuskan ke Lembang.',
      tripUpdates: {
        title: 'Liburan Keluarga Lembang',
        travellers: 4,
        transport: 'pribadi',
        stopRenames: [{ stopId: 'ubud-0', name: 'Lembang' }],
      },
      changes: [
        {
          type: 'update',
          // Title string instead of exact "ubud-0:activity:0" recovered via scheduleContext
          activityId: 'Sarapan di Sawah',
          reason: 'Geser waktu sarapan ke 09:30',
          patch: { startTime: '09.30' },
        },
      ],
    },
  ]).modifyItinerary({ instruction: 'Geser sarapan ke jam 09.30 dan fokus ke Lembang berempat pakai mobil pribadi' }, trip)

  assert.equal(res.mode, 'proposal')
  assert.equal(res.requiresConfirmation, true)
  assert.equal(res.changes.length, 1)
  assert.equal(res.changes[0].activityId, 'ubud-0:activity:0')
  assert.equal(res.changes[0].patch.startTime, '09:30')
  assert.equal(res.changes[0].patch.timeSlot, 'pagi')
  assert.equal(res.tripUpdates.title, 'Liburan Keluarga Lembang')
  assert.equal(res.tripUpdates.travellers, 4)
  assert.equal(res.tripUpdates.transport, 'pribadi')
  assert.equal(res.tripUpdates.stopRenames[0].name, 'Lembang')
})

test('generateQuestions strips hallucinated budget/question strings from origin and destination back to unknown', async () => {
  const hallucinated = unknownPreferences()
  hallucinated.origin = { value: 'Juta Cukup Ga', status: 'known' }
  hallucinated.destination = { value: 'Belum Tau Nih', status: 'known' }
  hallucinated.budget = { value: 5000000, status: 'known' }

  const out = await mockServices([
    {
      promptSummary: 'User menanyakan kecukupan anggaran 5 juta.',
      detectedHighlights: ['Budget: Rp 5.000.000'],
      preferences: hallucinated,
      questions: [
        {
          id: 'q-origin',
          targetField: 'origin',
          title: 'Berangkat dari kota mana?',
          subtitle: 'Menentukan rute dan transportasi.',
          inputType: 'origin',
          required: true,
          options: [{ value: 'Jakarta', label: 'Jakarta' }],
        },
      ],
    },
  ]).generateQuestions({ text: '5 juta cukup ga buat liburan ke bandung?' })

  assert.deepEqual(out.preferences.origin, { value: null, status: 'unknown' })
  assert.deepEqual(out.preferences.destination, { value: null, status: 'unknown' })
  assert.equal(out.preferences.budget.value, 5000000)
  assert.deepEqual(out.questions.map((q) => q.targetField), ['origin'])
})

test('recommendDestinations normalizes prose-wrapped fences, Indonesian categories, string numbers, and custom destination defaults', async () => {
  const wrapped = `Berikut rekomendasi pilihan AI:
\`\`\`json
{
  "summary": "Cocok buat liburan akhir pekan",
  "recommendations": [
    {
      "destinationId": "custom-dieng",
      "rank": "1",
      "name": "Dieng Plateau",
      "category": "dataran tinggi & budaya",
      "daysIdeal": "2 hari",
      "estimatedCostPerPerson": "Rp 1.200.000",
      "explanation": "Dataran tinggi sejuk dengan wisata candi dan telaga."
    }
  ]
}
\`\`\``
  const res = await mockServices([wrapped]).recommendDestinations({ promptContext: 'Pilihin dataran tinggi sejuk 2 hari' })
  assert.equal(res.recommendations.length, 1)
  assert.equal(res.recommendations[0].destinationId, 'custom-dieng')
  assert.equal(res.recommendations[0].rank, 1)
  assert.equal(res.recommendations[0].isCustom, true)
  assert.equal(res.recommendations[0].province, 'Indonesia')
  assert.equal(res.recommendations[0].category, 'budaya')
  assert.equal(res.recommendations[0].daysIdeal, 2)
  assert.equal(res.recommendations[0].estimatedCostPerPerson, 1200000)
})

test('generateItinerary normalizes wrapped JSON, custom destination aliases, string types, 0-based order, and strict extra keys', async () => {
  const messyItinerary = `Rencana perjalanan kamu sudah siap:
{
  "totalDays": "2",
  "title": "Wisata Santai Bandung",
  "notes": "Bawa jaket hangat",
  "stops": [
    {
      "destinationId": "Bandung",
      "name": "Bandung",
      "lodging": "Hotel Dago",
      "travelInHours": "0",
      "stayAndActivitiesBudgetShare": "2500000",
      "transportBudgetShare": "300000",
      "extraStopNote": "ignored"
    }
  ],
  "activities": [
    {
      "day": "1",
      "order": 0,
      "destinationId": "Lembang",
      "title": "Sarapan Lembang",
      "startTime": "08.30",
      "timeSlot": "sarapan",
      "detail": "Ngopi dan sarapan udara sejuk.",
      "suggestedVisitMinutes": "90",
      "tips": "Datang pagi"
    },
    {
      "day": 2,
      "order": 0,
      "destinationId": "custom-bandung",
      "title": "Kuliner Braga",
      "description": "Menjelajah kuliner legendaris Jalan Braga.",
      "suggestedVisitMinutes": 900,
      "category": "kuliner"
    }
  ]
}`
  const res = await mockServices([messyItinerary]).generateItinerary({
    totalDays: 2,
    destinationIds: ['custom-bandung'],
    destinationSpecs: [{ id: 'custom-bandung', name: 'Bandung', province: 'Jawa Barat' }],
  })
  assert.equal(res.totalDays, 2)
  assert.equal(res.stops[0].destinationId, 'custom-bandung')
  assert.equal(res.stops[0].travelInHours, 0.2)
  assert.equal(res.stops[0].stayAndActivitiesBudgetShare, 2500000)
  assert.equal(res.stops[0].transportBudgetShare, 300000)
  assert.equal(res.activities[0].destinationId, 'custom-bandung')
  assert.equal(res.activities[0].order, 1)
  assert.equal(res.activities[0].startTime, '08:30')
  assert.equal(res.activities[0].timeSlot, 'pagi')
  assert.equal(res.activities[1].order, 1)
  assert.equal(res.activities[1].suggestedVisitMinutes, 720)
})
