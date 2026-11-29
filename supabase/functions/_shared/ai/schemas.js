import { z } from 'zod'

const text = z.string().trim().min(1).max(2000)
const short = z.string().trim().min(1).max(200)
const optionalText = z.union([text, z.literal(''), z.null()]).optional().transform((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined))
const optionalShort = z.union([short, z.literal(''), z.null()]).optional().transform((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined))
const day = z.number().int().min(1).max(30)
const field = (schema) => z.object({ value: schema.nullable().default(null), status: z.enum(['known', 'inferred', 'unknown']) }).strict()
  .superRefine((item, ctx) => {
    if ((item.status === 'unknown') !== (item.value === null)) ctx.addIssue({ code: 'custom', message: 'Unknown requires null; known/inferred require a value' })
  })
const date = z.iso.date()
export const preferencesSchema = z.object({
  destination: field(short), origin: field(short),
  dates: field(z.object({ start: date.nullable(), end: date.nullable() }).strict().refine((v) => (v.start || v.end) && (!v.start || !v.end || v.start <= v.end))),
  duration: field(day), budget: field(z.number().min(0).max(1e12)),
  budgetType: field(z.enum(['total', 'per_person', 'per_day', 'per_person_per_day'])),
  travellers: field(z.number().int().min(1).max(100)), companions: field(short),
  interests: field(z.array(short).min(1).max(20)), transport: field(short),
  travelStyle: field(short), accommodation: field(short),
}).strict()

export const questionOptionSchema = z.object({
  value: short,
  label: short,
  description: optionalText,
}).strict()

export const dynamicQuestionSchema = z.object({
  id: short,
  targetField: z.enum([
    'destination',
    'origin',
    'duration',
    'budget',
    'companions',
    'interests',
    'travelStyle',
    'transport',
    'accommodation',
    'custom',
  ]),
  title: short,
  subtitle: text,
  contextReason: optionalText,
  inputType: z.enum(['single', 'multi', 'origin', 'budget', 'companions', 'duration', 'text']),
  required: z.boolean().default(true),
  options: z.array(questionOptionSchema).max(10).default([]),
  placeholder: optionalShort,
}).strict()

export const questionsResponseSchema = z.object({
  promptSummary: text,
  assistantMessage: optionalText,
  validationNotes: z.array(short).max(6).optional(),
  detectedHighlights: z.array(short).max(8).default([]),
  preferences: preferencesSchema,
  questions: z.array(dynamicQuestionSchema).max(9),
  quickReplies: z.array(questionOptionSchema).max(8).optional(),
}).strict()

export const activitySchema = z.object({
  id: short, day, order: z.number().int().min(1).max(20), destinationId: short,
  title: optionalShort,
  startTime: optionalShort,
  endTime: optionalShort,
  timeSlot: z.enum(['pagi', 'siang', 'sore', 'malam']).optional(),
  placeQuery: optionalShort,
  transportNote: optionalShort,
  accessRoute: optionalText,
  ticketInfo: optionalText,
  procedureSteps: z.array(text).max(6).optional(),
  description: text, suggestedVisitMinutes: z.number().int().min(5).max(720),
}).strict()
const transitGuideSchema = z.object({
  departurePoint: optionalText,
  arrivalPoint: optionalText,
  onlineTicketEstimate: optionalText,
  bookingPlatforms: z.array(short).max(5).optional(),
  boardingProcedure: z.array(text).max(6).optional(),
  returnNote: optionalText,
}).strict()
const stopPlanSchema = z.object({
  destinationId: short,
  name: optionalShort,
  area: optionalShort,
  province: optionalShort,
  startDay: day.optional(),
  endDay: day.optional(),
  lodging: optionalShort,
  travelInMode: optionalShort,
  travelInHours: z.number().min(0.2).max(48).optional(),
  stayAndActivitiesBudgetShare: z.number().min(0).max(1e12).optional(),
  transportBudgetShare: z.number().min(0).max(1e12).optional(),
  transitGuide: transitGuideSchema.optional(),
}).strict()

export const itinerarySchema = z.object({
  totalDays: day,
  title: optionalShort,
  planningSummary: optionalText,
  transportAllocationNote: optionalShort,
  stops: z.array(stopPlanSchema).min(1).max(20).optional(),
  activities: z.array(activitySchema).min(1).max(120),
}).strict()

export const recommendationsSchema = z.object({
  recommendations: z.array(z.object({
    destinationId: short,
    rank: z.number().int().min(1).max(30),
    explanation: text,
    isCustom: z.boolean().optional(),
    name: optionalShort,
    area: optionalShort,
    province: optionalShort,
    category: z.enum(['alam', 'budaya', 'pantai', 'gunung', 'bahari', 'kuliner']).optional(),
    tagline: optionalShort,
    daysIdeal: day.optional(),
    estimatedCostPerPerson: z.number().min(0).max(1e12).optional(),
  }).strict()).max(30),
}).strict()
export const chatSchema = z.object({
  reply: text,
  actions: z.array(z.object({ type: z.enum(['extract_preferences', 'recommend_destinations', 'generate_itinerary']), label: short }).strict()).max(3).default([]),
}).strict()
const tripUpdatesSchema = z.object({
  title: optionalShort,
  totalDays: day.optional(),
  budget: z.number().min(0).max(1e12).optional(),
  travellers: z.number().int().min(1).max(100).optional(),
  transport: z.enum(['pesawat', 'kereta', 'kapal', 'sewa', 'pribadi']).optional(),
  costFactor: z.number().min(0.4).max(2.5).optional(),
  lodgingUpdates: z.array(z.object({
    stopId: optionalShort,
    stopName: optionalShort,
    lodging: short,
  }).strict().refine((v) => Boolean(v.stopId || v.stopName))).max(10).optional(),
  stopRenames: z.array(z.object({
    stopId: optionalShort,
    stopName: optionalShort,
    name: short,
    area: optionalShort,
    province: optionalShort,
  }).strict()).max(10).optional(),
}).strict().refine((v) => Object.keys(v).length > 0)

export const modificationsSchema = z.object({
  mode: z.enum(['proposal', 'clarify']).optional(),
  summary: text,
  followUpQuestion: optionalText,
  suggestedReplies: z.array(short).max(6).optional(),
  changes: z.array(z.discriminatedUnion('type', [
    z.object({ type: z.literal('update'), activityId: short, reason: text, patch: z.object({
      day: day.optional(), order: z.number().int().min(1).max(20).optional(), destinationId: short.optional(),
      title: optionalShort, startTime: optionalShort, endTime: optionalShort,
      timeSlot: z.enum(['pagi', 'siang', 'sore', 'malam']).optional(),
      placeQuery: optionalShort, transportNote: optionalShort,
      accessRoute: optionalText, ticketInfo: optionalText, procedureSteps: z.array(text).max(6).optional(),
      description: text.optional(), suggestedVisitMinutes: z.number().int().min(5).max(720).optional(),
    }).strict().refine((v) => Object.keys(v).length > 0) }).strict(),
    z.object({ type: z.literal('remove'), activityId: short, reason: text }).strict(),
    z.object({ type: z.literal('add'), activity: activitySchema, reason: text }).strict(),
  ])).max(40),
  tripUpdates: tripUpdatesSchema.optional(),
}).strict()

const history = z.array(z.object({ role: z.enum(['user', 'assistant']), content: text }).strict()).max(16).default([])
const questionAnswers = z.array(z.object({ question: short, answer: short }).strict()).max(12).optional()
const destinationSpec = z.object({ id: short, name: short, area: optionalShort, province: optionalShort }).strict()
const options = z.object({ temperature: z.number().min(0).max(2).optional(), maxTokens: z.number().int().min(1).max(4000).optional() }).strict().optional()
const common = { preferences: preferencesSchema.optional(), options }
export const requestSchema = z.discriminatedUnion('feature', [
  z.object({ feature: z.literal('chat'), text, history, ...common }).strict(),
  z.object({ feature: z.literal('extractPreferences'), text, history, ...common }).strict(),
  z.object({ feature: z.literal('generateQuestions'), text, history, ...common }).strict(),
  z.object({ feature: z.literal('recommendDestinations'), promptContext: text.optional(), questionAnswers, ...common }).strict(),
  z.object({ feature: z.literal('generateItinerary'), totalDays: day, destinationIds: z.array(short).min(1).max(20), destinationSpecs: z.array(destinationSpec).min(1).max(20).optional(), promptContext: text.optional(), questionAnswers, ...common }).strict(),
  z.object({ feature: z.literal('modifyItinerary'), tripId: z.uuid(), instruction: text, history, options }).strict(),
  z.object({ feature: z.literal('health') }).strict(),
])
