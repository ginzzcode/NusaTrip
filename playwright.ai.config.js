import { defineConfig } from '@playwright/test'
import config from './playwright.config.js'

export default defineConfig({
  ...config,
  testMatch: ['ai-ui.spec.js', 'ai-planning-ui.spec.js'],
  testIgnore: [],
  workers: 1,
  use: { ...config.use, baseURL: 'http://localhost:5181' },
  webServer: {
    ...config.webServer,
    command: 'npm run dev -- --port 5181',
    url: 'http://localhost:5181',
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: 'https://ai-ui-test.supabase.co', VITE_SUPABASE_ANON_KEY: 'sb_publishable_mock_ui_test_key' },
  },
})
