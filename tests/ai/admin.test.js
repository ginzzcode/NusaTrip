import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  aggregateAdminDashboard,
  isAuthorizedAdmin,
  sanitizeAboutPayload,
} from '../../supabase/functions/_shared/admin/service.js'

test('isAuthorizedAdmin trusts server metadata, profile role, or ADMIN_EMAILS and rejects spoofed user_metadata', () => {
  assert.equal(isAuthorizedAdmin({ id: 'u1', app_metadata: { role: 'admin' } }), true)
  assert.equal(isAuthorizedAdmin({ id: 'u2', email: 'owner@nusatrip.ai' }, 'user', 'Owner@NusaTrip.ai, ops@nusatrip.ai'), true)
  assert.equal(isAuthorizedAdmin({ id: 'u3' }, 'admin', ''), true)
  assert.equal(isAuthorizedAdmin({ id: 'u4', user_metadata: { role: 'admin' } }, 'user', ''), false)
  assert.equal(isAuthorizedAdmin(null, 'admin', ''), false)
})

test('sanitizeAboutPayload filters unsafe URLs and invalid email cleanly', () => {
  const clean = sanitizeAboutPayload({
    name: '  Tim NusaTrip  ',
    introduction: 'Membangun perencanaan wisata Indonesia.',
    story: 'Dimulai dari kesulitan merencanakan rute antar pulau.',
    email: 'invalid-email',
    members: [
      {
        id: 'founder',
        name: 'Adit',
        role: 'Fullstack Engineer',
        bio: 'Membuat AI & Peta',
        photo: 'javascript:alert(1)',
        links: {
          github: 'https://github.com/adit',
          linkedin: 'ftp://bad.link',
          portfolio: 'https://adit.dev',
        },
      },
    ],
  })

  assert.equal(clean.team_name, 'Tim NusaTrip')
  assert.equal(clean.email, '')
  assert.equal(clean.members[0].photo, '')
  assert.equal(clean.members[0].links.github, 'https://github.com/adit')
  assert.equal(clean.members[0].links.linkedin, '')
  assert.equal(clean.members[0].links.portfolio, 'https://adit.dev/')
})

test('aggregateAdminDashboard computes cumulative user growth and AI metrics accurately', () => {
  const now = new Date('2026-11-26T12:00:00Z')
  const dashboard = aggregateAdminDashboard({
    now,
    profiles: [
      { id: 'u1', email: 'a@example.com', full_name: 'Ayu', created_at: '2026-11-01T08:00:00Z' },
      { id: 'u2', email: 'b@example.com', full_name: 'Bima', created_at: '2026-11-24T09:00:00Z' },
      { id: 'u3', email: 'c@example.com', full_name: 'Citra', created_at: '2026-11-26T04:00:00Z' },
    ],
    trips: [
      { id: 't1', status: 'saved', created_at: '2026-11-24T10:00:00Z' },
      { id: 't2', status: 'draft', created_at: '2026-11-26T05:00:00Z' },
    ],
    usageLogs: [
      { id: 'l1', user_id: 'u2', feature: 'generateQuestions', status: 'success', duration_ms: 820, total_tokens: 450, created_at: '2026-11-26T10:00:00Z' },
      { id: 'l2', user_id: 'u3', feature: 'modifyItinerary', status: 'error', error_code: 'TIMEOUT', duration_ms: 15000, total_tokens: 0, created_at: '2026-11-25T10:00:00Z' },
    ],
  })

  assert.equal(dashboard.summary.totalUsers, 3)
  assert.equal(dashboard.summary.newUsers7d, 2)
  assert.equal(dashboard.summary.savedTrips, 1)
  assert.equal(dashboard.summary.draftTrips, 1)
  assert.equal(dashboard.summary.totalAiCalls, 2)
  assert.equal(dashboard.summary.aiCalls24h, 1)
  assert.equal(dashboard.summary.aiSuccessRate, 50)
  assert.equal(dashboard.summary.totalTokens, 450)
  assert.equal(dashboard.userGrowthSeries.length, 14)
  assert.equal(dashboard.userGrowthSeries[13].totalUsers, 3)
  assert.equal(dashboard.userGrowthSeries[13].newUsers, 1)
  assert.equal(dashboard.recentLogs[0].userLabel, 'Bima')
})
