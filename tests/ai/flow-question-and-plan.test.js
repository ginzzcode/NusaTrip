import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildConversationalAssistantTurn,
  evaluateFormCriteria,
  extractConversationalReply,
  extractPreferences,
  getActiveQuestions,
} from '../../src/services/adaptiveExtractor.js'
import { adaptivePreferences, buildAlignedPromptContext, planningExtraContext, planningPreferences, generatedItinerary } from '../../src/services/aiPlanningAdapter.js'
import { buildPlanningPromptPayload, buildPromptAlignedQuestions } from '../../src/lib/aiPromptTemplates.js'
import { createAIServices } from '../../supabase/functions/_shared/ai/services.js'

const unknownPreferences = () => Object.fromEntries(
  ['destination', 'origin', 'dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'transport', 'travelStyle', 'accommodation']
    .map((key) => [key, { value: null, status: 'unknown' }])
)

const mockServices = (outputs) => createAIServices({
  complete: async () => typeof outputs[0] === 'string' ? outputs.shift() : JSON.stringify(outputs.shift())
})

test('AI question generation flow: full prompt skips known questions', async () => {
  // 1. User provides prompt: "Mau liburan 3 hari ke Ubud Bali berdua dari Jakarta dengan budget 6 juta suka budaya dan pantai"
  const rawPrompt = 'Mau liburan 3 hari ke Ubud Bali berdua dari Jakarta dengan budget 6 juta suka budaya dan pantai'

  // Local optimistic extraction
  const localExtracted = extractPreferences(rawPrompt)
  assert.equal(localExtracted.destination.status, 'known')
  assert.equal(localExtracted.destination.value, 'ubud-sawah')
  assert.equal(localExtracted.origin.status, 'known')
  assert.equal(localExtracted.origin.value, 'Jakarta')
  assert.equal(localExtracted.duration.status, 'known')
  assert.equal(localExtracted.duration.value, 3)
  assert.equal(localExtracted.budget.status, 'known')
  assert.equal(localExtracted.budget.value, 6000000)
  assert.equal(localExtracted.travelGroup.status, 'known')
  assert.equal(localExtracted.travelGroup.value, 'pasangan')
  assert.equal(localExtracted.travellers.status, 'known')
  assert.equal(localExtracted.travellers.value, 2)
  assert.ok(localExtracted.interests.value.includes('budaya'))
  assert.ok(localExtracted.interests.value.includes('pantai'))

  // AI Remote extraction response simulation
  const aiPreferencesOutput = unknownPreferences()
  aiPreferencesOutput.destination = { value: 'Ubud, Bali', status: 'known' }
  aiPreferencesOutput.origin = { value: 'Jakarta', status: 'known' }
  aiPreferencesOutput.duration = { value: 3, status: 'known' }
  aiPreferencesOutput.budget = { value: 6000000, status: 'known' }
  aiPreferencesOutput.budgetType = { value: 'total', status: 'known' }
  aiPreferencesOutput.travellers = { value: 2, status: 'known' }
  aiPreferencesOutput.companions = { value: 'pasangan', status: 'known' }
  aiPreferencesOutput.interests = { value: ['budaya', 'pantai'], status: 'known' }

  // Embed AI preferences into Onboarding system via adaptivePreferences
  const emptyBase = { ...extractPreferences(''), rawPrompt }
  const mergedPrefs = adaptivePreferences(aiPreferencesOutput, emptyBase)

  assert.equal(mergedPrefs.destination.value, 'ubud-sawah')
  assert.equal(mergedPrefs.destination.status, 'known')
  assert.equal(mergedPrefs.origin.value, 'Jakarta')
  assert.equal(mergedPrefs.duration.value, 3)
  assert.equal(mergedPrefs.budget.value, 6000000)
  assert.equal(mergedPrefs.budget.basis, 'total')
  assert.equal(mergedPrefs.travellers.value, 2)
  assert.equal(mergedPrefs.travelGroup.value, 'pasangan')
  assert.deepEqual(mergedPrefs.interests.value, ['budaya', 'pantai'])

  // Check active question generation
  const activeQuestions = getActiveQuestions(mergedPrefs)
  const activeIds = activeQuestions.map((q) => q.id)

  // Questions for known fields (destination, origin, duration, budget, companions, interests) must be SKIPPED!
  assert.ok(!activeIds.includes('destination'), 'Destination question should be skipped')
  assert.ok(!activeIds.includes('origin'), 'Origin question should be skipped')
  assert.ok(!activeIds.includes('duration'), 'Duration question should be skipped')
  assert.ok(!activeIds.includes('budget'), 'Budget question should be skipped')
  assert.ok(!activeIds.includes('companions'), 'Companions question should be skipped')
  assert.ok(!activeIds.includes('interests'), 'Interests question should be skipped')

  // Only optional questions remain (style, transport, accommodation)
  assert.ok(activeIds.includes('style'))
  assert.ok(activeIds.includes('transport'))
  assert.ok(activeIds.includes('accommodation'))
})

test('AI question generation flow: partial prompt generates only missing required questions', async () => {
  // User only says: "Mau jalan-jalan 2 hari tapi belum tahu mau ke mana"
  const rawPrompt = 'Mau jalan-jalan 2 hari tapi belum tahu mau ke mana'
  const localExtracted = extractPreferences(rawPrompt)

  assert.equal(localExtracted.duration.status, 'known')
  assert.equal(localExtracted.duration.value, 2)
  assert.equal(localExtracted.destination.status, 'unknown')
  assert.equal(localExtracted.origin.status, 'unknown')
  assert.equal(localExtracted.budget.status, 'unknown')

  const activeQuestions = getActiveQuestions(localExtracted)
  const activeIds = activeQuestions.map((q) => q.id)

  // Missing questions must be generated
  assert.ok(activeIds.includes('destination'), 'Destination question must be asked')
  assert.ok(activeIds.includes('origin'), 'Origin question must be asked')
  assert.ok(activeIds.includes('budget'), 'Budget question must be asked')
  assert.ok(activeIds.includes('companions'), 'Companions question must be asked')
  assert.ok(activeIds.includes('interests'), 'Interests question must be asked')

  // Duration was known, so duration question must NOT be asked
  assert.ok(!activeIds.includes('duration'), 'Duration question must be skipped')
})

test('AI question generation flow: 1-day trip automatically omits accommodation question', async () => {
  const prefs = {
    ...extractPreferences(''),
    duration: { value: 1, status: 'known' },
    destination: { value: 'prambanan', status: 'known' },
    origin: { value: 'Yogyakarta', status: 'known' },
    budget: { value: 500000, basis: 'total', status: 'known' },
    travelGroup: { value: 'sendiri', status: 'known' },
    travellers: { value: 1, status: 'known' },
    interests: { value: ['budaya'], status: 'known' },
    travelStyle: { value: 'santai', status: 'known' },
    transport: { value: 'motor', status: 'known' },
  }

  const activeQuestions = getActiveQuestions(prefs)
  const activeIds = activeQuestions.map((q) => q.id)

  // Accommodation must be suppressed for 1-day trips
  assert.ok(!activeIds.includes('accommodation'), 'Accommodation must not be asked for 1-day trip')
  assert.equal(activeQuestions.length, 0, 'All questions are resolved; ready for review screen')
})

test('AI travel plan generation flow: end-to-end recommendation and itinerary building', async () => {
  const prefs = {
    origin: 'Jakarta',
    days: 2,
    budget: 5000000,
    travellers: 2,
    interests: ['budaya', 'alam'],
    transport: 'sewa',
  }

  // 1. Generate planning preferences contract for AI
  const aiFormattedPrefs = planningPreferences(prefs)
  assert.equal(aiFormattedPrefs.origin.value, 'Jakarta')
  assert.equal(aiFormattedPrefs.duration.value, 2)
  assert.equal(aiFormattedPrefs.travellers.value, 2)
  assert.deepEqual(aiFormattedPrefs.interests.value, ['budaya', 'alam'])

  // 2. AI recommendation service
  const aiRecommendationResponse = {
    recommendations: [
      { destinationId: 'ubud-sawah', rank: 1, explanation: 'Pusat budaya dan panorama sawah bertingkat di Bali.' },
      { destinationId: 'prambanan', rank: 2, explanation: 'Kompleks candi megah sarat nilai sejarah dan budaya.' }
    ]
  }

  const services = mockServices([aiRecommendationResponse])
  const recommendationsResult = await services.recommendDestinations({ preferences: aiFormattedPrefs })

  assert.equal(recommendationsResult.recommendations.length, 2)
  assert.equal(recommendationsResult.recommendations[0].destinationId, 'ubud-sawah')
  assert.equal(recommendationsResult.recommendations[0].rank, 1)

  // User selects 'ubud-sawah'
  const selectedDestinations = ['ubud-sawah']

  // 3. AI Itinerary Generation service
  const aiItineraryResponse = {
    totalDays: 2,
    activities: [
      { id: 'act-1', day: 1, order: 1, destinationId: 'ubud-sawah', description: 'Kunjungan Pura Tirta Empul dan desa adat', suggestedVisitMinutes: 90 },
      { id: 'act-2', day: 1, order: 2, destinationId: 'ubud-sawah', description: 'Menikmati kuliner tradisional bebek betutu', suggestedVisitMinutes: 60 },
      { id: 'act-3', day: 2, order: 1, destinationId: 'ubud-sawah', description: 'Trekking di Terasering Tegallalang saat pagi', suggestedVisitMinutes: 120 },
      { id: 'act-4', day: 2, order: 2, destinationId: 'ubud-sawah', description: 'Belanja kerajinan di Pasar Seni Ubud', suggestedVisitMinutes: 60 },
    ]
  }

  const services2 = mockServices([aiItineraryResponse])
  const generatedPlan = await services2.generateItinerary({
    totalDays: prefs.days,
    destinationIds: selectedDestinations,
    preferences: aiFormattedPrefs
  })

  // Validate AI output against strict domain rules
  assert.equal(generatedPlan.totalDays, 2)
  assert.equal(generatedPlan.activities.length, 4)
  assert.equal(generatedPlan.visitDurationStatus, 'suggested')

  // 4. Adapt AI plan into full client itinerary with stops, travel times, and costs
  const fullItinerary = generatedItinerary(generatedPlan, prefs, selectedDestinations)

  assert.ok(fullItinerary.id, 'Itinerary has a valid UUID')
  assert.equal(fullItinerary.source, 'ai')
  assert.equal(fullItinerary.totalDays, 2)
  assert.equal(fullItinerary.stops.length, 1)
  assert.equal(fullItinerary.stops[0].destinationId, 'ubud-sawah')
  assert.equal(fullItinerary.stops[0].activities.length, 4)
  assert.ok(fullItinerary.costs.total > 0, 'Costs calculated')
  assert.ok(fullItinerary.costs.perPerson > 0, 'Per person cost calculated')
})

test('prompt-aligned question builder customizes titles, options and context to user prompt', () => {
  const honeymoonPrompt = 'Honeymoon romantis 4 hari ke Ubud Bali dari Jakarta'
  const honeymoonPrefs = extractPreferences(honeymoonPrompt)
  const honeymoonBundle = buildPromptAlignedQuestions({ promptText: honeymoonPrompt, prefs: honeymoonPrefs })

  assert.equal(honeymoonBundle.source, 'local')
  assert.match(honeymoonBundle.promptSummary, /Ubud|Bali/i)
  assert.ok(honeymoonBundle.detectedHighlights.some((item) => /Jakarta/i.test(item)))
  assert.ok(!honeymoonBundle.questions.some((q) => q.targetField === 'destination'))
  assert.ok(!honeymoonBundle.questions.some((q) => q.targetField === 'origin'))
  assert.ok(!honeymoonBundle.questions.some((q) => q.targetField === 'duration'))
  const styleQ = honeymoonBundle.questions.find((q) => q.targetField === 'travelStyle')
  assert.ok(styleQ && /bulan madu/i.test(styleQ.title))
  const transportQ = honeymoonBundle.questions.find((q) => q.targetField === 'transport')
  assert.ok(transportQ && !transportQ.options.some((opt) => opt.value === 'kereta'))

  const payload = buildPlanningPromptPayload({ promptText: 'Liburan santai 3 hari', destinationId: 'labuan-bajo' })
  assert.match(payload.text, /Labuan Bajo/)

  const extra = planningExtraContext({
    promptText: honeymoonPrompt,
    customAnswers: [{ question: 'Fokus honeymoon', answer: 'Vila tenang' }],
  })
  assert.equal(extra.promptContext, honeymoonPrompt)
  assert.equal(extra.questionAnswers.length, 1)

  const originOnlyPrompt = extractPreferences('Trip bahari dan menyelam 5 hari berdua dari Denpasar budget 12 juta')
  assert.equal(originOnlyPrompt.origin.status, 'known')
  assert.equal(originOnlyPrompt.origin.value, 'Denpasar')
  assert.equal(originOnlyPrompt.destination.status, 'unknown')
})

test('user-alignment: missing origin/destination must always be asked, plain budget parsed without guessing basis', () => {
  // 1. Mentioning destination Bandung without origin must NOT turn Bandung into origin
  const bandungTrip = extractPreferences('Liburan santai ke Bandung 2 hari dengan teman budget 1500000')
  assert.equal(bandungTrip.destination.status, 'known')
  assert.equal(bandungTrip.destination.destinationText, 'Bandung')
  assert.equal(bandungTrip.origin.status, 'unknown')
  assert.equal(bandungTrip.budget.status, 'known')
  assert.equal(bandungTrip.budget.value, 1500000)
  assert.equal(bandungTrip.budget.basis, 'unknown')

  const adapted = adaptivePreferences(
    {
      ...unknownPreferences(),
      destination: { value: 'Bandung', status: 'known' },
      origin: { value: null, status: 'unknown' },
      duration: { value: 2, status: 'known' },
      budget: { value: 1500000, status: 'known' },
      budgetType: { value: null, status: 'unknown' },
    },
    extractPreferences(''),
  )
  assert.equal(adapted.destination.status, 'known')
  assert.equal(adapted.destination.destinationText, 'Bandung')
  assert.equal(adapted.origin.status, 'unknown')

  // 2. When remote AI omits destination or origin, buildPromptAlignedQuestions still appends them!
  const missingBothBundle = buildPromptAlignedQuestions({
    promptText: 'Liburan santai 2 hari',
    prefs: extractPreferences('Liburan santai 2 hari'),
    aiResult: {
      promptSummary: 'Liburan 2 hari.',
      detectedHighlights: ['Durasi: 2 hari'],
      questions: [
        {
          id: 'q-ai-style',
          targetField: 'travelStyle',
          title: 'Pilih ritme liburan 2 hari?',
          subtitle: 'Sesuai permintaan santai.',
          inputType: 'single',
          required: false,
          options: [{ value: 'santai', label: 'Santai' }],
        },
      ],
    },
  })
  const fields = missingBothBundle.questions.map((q) => q.targetField)
  assert.ok(fields.includes('destination'), 'Destination question MUST be present')
  assert.ok(fields.includes('origin'), 'Origin question MUST be present')
  assert.ok(fields.includes('budget'), 'Budget question MUST be present')
  assert.ok(fields.includes('transport'), 'Transport question MUST be present when unknown')

  // 3. Transport explicitly mentioned in prompt ("naik kereta") skips transport question
  const withTransportBundle = buildPromptAlignedQuestions({
    promptText: 'Liburan budaya 3 hari ke Yogyakarta dari Jakarta naik kereta berdua budget 4 juta',
    prefs: extractPreferences('Liburan budaya 3 hari ke Yogyakarta dari Jakarta naik kereta berdua budget 4 juta'),
  })
  assert.ok(!withTransportBundle.questions.some((q) => q.targetField === 'transport'))
})

test('conversational planning loop: handles vague/out-of-range replies casually until all form criteria are satisfied', () => {
  // Turn 1: Initial partial prompt
  let prefs = extractPreferences('Mau liburan ke Bandung')
  let eval1 = evaluateFormCriteria(prefs)
  assert.equal(eval1.isComplete, false)
  assert.ok(eval1.missingFields.includes('origin'))
  assert.ok(eval1.missingFields.includes('duration'))

  // Turn 2: User gives invalid budget ("murah aja") and group without pax ("sama temen")
  const r2 = extractConversationalReply('sama temen, budget murah aja, durasi 45 hari', prefs, ['origin', 'duration'])
  prefs = { ...prefs, ...r2.patch }
  assert.equal(prefs.duration.status, 'unknown')
  assert.equal(prefs.budget.status, 'unknown')
  assert.equal(prefs.travelGroup.value, 'teman')
  assert.ok(r2.validationIssues.length >= 1)
  const turn2 = buildConversationalAssistantTurn({
    prefs,
    updatedFields: r2.updatedFields,
    validationIssues: r2.validationIssues,
  })
  assert.equal(turn2.criteriaStatus.isComplete, false)
  assert.match(turn2.text, /45 hari|maksimal 30/i)

  // Turn 3: User replies naturally in casual Indonesian with remaining details
  const r3 = extractConversationalReply(
    'berempat dari Jakarta, 3 hari aja, budget 6jt total, naik kereta, suka kuliner sama alam',
    prefs,
    turn2.askedFields,
  )
  prefs = { ...prefs, ...r3.patch }
  const eval3 = evaluateFormCriteria(prefs)
  assert.equal(eval3.isComplete, true)
  assert.equal(prefs.origin.value, 'Jakarta')
  assert.equal(prefs.duration.value, 3)
  assert.equal(prefs.travellers.value, 4)
  assert.equal(prefs.budget.value, 6000000)
  assert.equal(prefs.budget.basis, 'total')
  assert.equal(prefs.transport.value, 'kereta')
  const turn3 = buildConversationalAssistantTurn({
    prefs,
    updatedFields: r3.updatedFields,
    validationIssues: r3.validationIssues,
  })
  assert.equal(turn3.criteriaStatus.isComplete, true)
  assert.match(turn3.text, /lengkap/i)
})

test('flexible intent: "jalan jalan sekitar bandung" & "kendaraan pribadi" extract accurately, allocate fuel instead of rental, and keep AI title', () => {
  // 1. Phrase with origin + "jalan jalan sekitar bandung" + "kendaraan pribadi"
  const bandungPrompt =
    'Dari Jakarta ingin jalan jalan sekitar bandung 2 hari bertiga pakai kendaraan pribadi suka kuliner dan alam budget 3 juta total'
  const prefs = extractPreferences(bandungPrompt)
  assert.equal(prefs.origin.status, 'known')
  assert.equal(prefs.origin.value, 'Jakarta')
  assert.equal(prefs.destination.status, 'known')
  assert.equal(prefs.destination.destinationText, 'Bandung')
  assert.equal(prefs.destination.destinationId, '')
  assert.equal(prefs.transport.status, 'known')
  assert.equal(prefs.transport.value, 'pribadi')
  assert.equal(prefs.duration.value, 2)
  assert.equal(prefs.travellers.value, 3)
  assert.equal(prefs.budget.value, 3000000)
  assert.equal(prefs.budget.basis, 'total')

  // 2. Arbitrary city with "jalan jalan sekitar <kota>" and "mobil pribadi"
  const garutPrefs = extractPreferences('Mau jalan jalan sekitar garut 2 hari naik mobil pribadi')
  assert.equal(garutPrefs.destination.destinationText, 'Garut')
  assert.equal(garutPrefs.transport.value, 'pribadi')

  const tasikPrefs = extractPreferences('ingin jalan jalan sekitar tasikmalaya')
  assert.equal(tasikPrefs.destination.destinationText, 'Tasikmalaya')

  // 3. Aligned promptContext encodes custom city, personal vehicle BBM directive, and title directive
  const alignedCtx = buildAlignedPromptContext({
    origin: 'Jakarta',
    destinationText: 'Bandung',
    destinationId: '',
    days: 2,
    budget: 3000000,
    travellers: 3,
    transport: 'pribadi',
    promptText: bandungPrompt,
  })
  assert.match(alignedCtx.promptContext, /TUJUAN KUSTOM WAJIB/)
  assert.match(alignedCtx.promptContext, /Bandung/)
  assert.match(alignedCtx.promptContext, /KENDARAAN PRIBADI/)
  assert.match(alignedCtx.promptContext, /JUDUL JELAS/)

  // 4. Generated AI itinerary preserves AI title, Bandung city, and avoids rental vehicle wording
  const aiBuilt = generatedItinerary(
    {
      totalDays: 2,
      title: 'Wisata Kuliner & Alam Sekitar Bandung',
      activities: [
        {
          id: 'b1',
          day: 1,
          order: 1,
          destinationId: 'borobudur',
          title: 'Sarapan Jalan Braga',
          startTime: '08:00',
          endTime: '10:30',
          timeSlot: 'pagi',
          placeQuery: 'Jalan Braga, Bandung',
          transportNote: 'Mobil sewa',
          description: 'Berburu kuliner pagi di kawasan Braga Bandung.',
          suggestedVisitMinutes: 150,
        },
        {
          id: 'b2',
          day: 2,
          order: 1,
          destinationId: 'borobudur',
          title: 'Udara Sejuk Lembang',
          startTime: '09:00',
          endTime: '12:00',
          timeSlot: 'pagi',
          placeQuery: 'Lembang, Bandung',
          transportNote: 'Kendaraan pribadi via jalan utama',
          description: 'Menyusuri alam dan kafe Lembang.',
          suggestedVisitMinutes: 180,
        },
      ],
    },
    {
      origin: 'Jakarta',
      destinationText: 'Bandung',
      destinationId: '',
      days: 2,
      budget: 3000000,
      travellers: 3,
      transport: 'pribadi',
      travelStyle: 'seimbang',
      interests: ['kuliner', 'alam'],
    },
    ['borobudur'],
  )
  assert.equal(aiBuilt.title, 'Wisata Kuliner & Alam Sekitar Bandung')
  assert.equal(aiBuilt.stops[0].name, 'Bandung')
  assert.equal(aiBuilt.stops[0].isCustomDestination, true)
  assert.match(aiBuilt.stops[0].travelIn.mode, /kendaraan pribadi \(bensin & tol\)/i)
  assert.ok(aiBuilt.stops[0].activities.every((act) => !/\bsewa\b/i.test(act.transportNote || '')))
  assert.equal(aiBuilt.costs.total, 3000000)

  // 5. Autonomous AI-First plan using custom-bandung ID directly (no catalog anchor needed)
  const fullAiPlan = generatedItinerary(
    {
      totalDays: 2,
      title: 'Jelajah Kuliner & Alam Bandung Raya',
      planningSummary: 'Disusun penuh oleh AI dengan fokus area Dago & Lembang memakai kendaraan pribadi.',
      transportAllocationNote: 'Kendaraan pribadi — est. BBM & tol',
      stops: [
        {
          destinationId: 'custom-bandung',
          name: 'Bandung Raya',
          area: 'Bandung',
          province: 'Jawa Barat',
          startDay: 1,
          endDay: 2,
          lodging: 'Guesthouse tenang di Dago Pakar, Bandung',
          travelInMode: 'Dari Jakarta via Tol Cipularang — mobil pribadi',
          travelInHours: 2.5,
          stayAndActivitiesBudgetShare: 2700000,
          transportBudgetShare: 300000,
        },
      ],
      activities: [
        {
          id: 'cb1',
          day: 1,
          order: 1,
          destinationId: 'custom-bandung',
          title: 'Kuliner Pagi Jalan Braga',
          startTime: '08:00',
          endTime: '10:30',
          timeSlot: 'pagi',
          placeQuery: 'Jalan Braga, Bandung',
          transportNote: 'Kendaraan pribadi',
          description: 'Sarapan dan jalan kaki di Braga.',
          suggestedVisitMinutes: 150,
        },
        {
          id: 'cb2',
          day: 2,
          order: 1,
          destinationId: 'custom-bandung',
          title: 'Pagi Sejuk Dago & Lembang',
          startTime: '09:00',
          endTime: '12:00',
          timeSlot: 'pagi',
          placeQuery: 'Lembang, Bandung',
          transportNote: 'Kendaraan pribadi',
          description: 'Ngopi pagi dengan pemandangan Lembang.',
          suggestedVisitMinutes: 180,
        },
      ],
    },
    {
      origin: 'Jakarta',
      destinationText: 'Bandung Raya',
      destinationId: '',
      days: 2,
      budget: 3000000,
      travellers: 3,
      transport: 'pribadi',
      travelStyle: 'seimbang',
      interests: ['kuliner', 'alam'],
    },
    ['custom-bandung'],
  )
  assert.equal(fullAiPlan.title, 'Jelajah Kuliner & Alam Bandung Raya')
  assert.equal(fullAiPlan.stops[0].destinationId, 'custom-bandung')
  assert.equal(fullAiPlan.stops[0].lodging, 'Guesthouse tenang di Dago Pakar, Bandung')
  assert.equal(fullAiPlan.planningSummary, 'Disusun penuh oleh AI dengan fokus area Dago & Lembang memakai kendaraan pribadi.')
  assert.equal(fullAiPlan.transportAllocationNote, 'Kendaraan pribadi — est. BBM & tol')
  assert.equal(fullAiPlan.costs.transport, 300000)
  assert.equal(fullAiPlan.costs.stayAndActivities, 2700000)
  assert.equal(fullAiPlan.costs.total, 3000000)
})

test('buildConversationalAssistantTurn suppresses re-asked AI questions and clears quickReplies when core criteria complete', () => {
  const fullPrefs = extractPreferences(
    'Dari Jakarta 3 hari bertiga budget 6 juta total naik kendaraan pribadi suka kuliner dan alam',
  )
  fullPrefs.destination = { status: 'known', destinationId: '', destinationText: 'pilihan AI' }
  assert.equal(evaluateFormCriteria(fullPrefs).isComplete, true)

  const completeTurn = buildConversationalAssistantTurn({
    prefs: fullPrefs,
    updatedFields: ['transport'],
    aiResult: {
      assistantMessage: 'Mantap! Kalau boleh tau, rencananya mau pergi sama siapa nih?',
      quickReplies: [
        { value: 'solo', label: 'Solo' },
        { value: 'keluarga', label: 'Keluarga' },
      ],
    },
  })
  assert.equal(completeTurn.criteriaStatus.isComplete, true)
  assert.doesNotMatch(completeTurn.text, /siapa/i)
  assert.match(completeTurn.text, /lengkap/i)
  assert.deepEqual(completeTurn.askedFields, [])
  assert.deepEqual(completeTurn.quickReplies, [])

  const incompletePrefs = unknownPreferences()
  incompletePrefs.origin = { value: 'Jakarta', status: 'known' }
  incompletePrefs.destination = { status: 'known', destinationId: 'ubud-sawah', destinationText: 'Ubud' }
  incompletePrefs.duration = { value: 2, status: 'known' }
  incompletePrefs.travellers = { value: 2, status: 'known' }
  incompletePrefs.budget = { value: 4000000, status: 'known', basis: 'total' }
  incompletePrefs.interests = { value: ['kuliner'], status: 'known' }

  const reaskTurn = buildConversationalAssistantTurn({
    prefs: incompletePrefs,
    updatedFields: ['interests'],
    aiResult: {
      assistantMessage: 'Berangkat dari kota mana nih kak?',
      quickReplies: [{ value: 'pribadi', label: 'Kendaraan pribadi' }],
    },
  })
  assert.equal(reaskTurn.criteriaStatus.isComplete, false)
  assert.doesNotMatch(reaskTurn.text, /dari kota mana/i)
  assert.deepEqual(reaskTurn.askedFields, ['transport'])
})

test('anti-hallucination: budget/question phrases like "5 juta cukup ga" never become origin or destination', () => {
  const promptAttempt = extractPreferences('Mau liburan 3 hari dari juta cukup ga ke Bandung?')
  assert.equal(promptAttempt.origin.status, 'unknown')
  assert.equal(promptAttempt.origin.value, null)

  const basePrefs = extractPreferences('Mau jalan-jalan 2 hari ke Bandung')
  basePrefs.origin = { status: 'unknown', value: null }

  const replyBudgetQuestion = extractConversationalReply('5 juta cukup ga?', basePrefs, ['origin'])
  assert.equal(replyBudgetQuestion.patch.origin, undefined)
  assert.equal(replyBudgetQuestion.patch.budget?.value, 5000000)

  const replyBudgetWithOrigin = extractConversationalReply('Jakarta, budget 5 juta cukup ga?', basePrefs, ['origin'])
  assert.equal(replyBudgetWithOrigin.patch.origin?.value, 'Jakarta')
  assert.equal(replyBudgetWithOrigin.patch.budget?.value, 5000000)

  const adapted = adaptivePreferences(
    {
      origin: { value: 'Juta Cukup Ga', status: 'known' },
      destination: { value: 'Budget 3 Jt', status: 'known' },
      duration: { value: 2, status: 'known' },
    },
    unknownPreferences(),
  )
  assert.equal(adapted.origin.status, 'unknown')
  assert.equal(adapted.destination.status, 'unknown')
})
