import {defineConfig} from '@playwright/test'

export default defineConfig({
  testDir:'./e2e',
  testMatch:['demo.spec.ts','cashflow.spec.ts','privacy.spec.ts'],
  grep:/demo at width|F10 demo cash flow|F14 private import/,
  use:{baseURL:'https://arthatrace.pages.dev',serviceWorkers:'block'},
  projects:[{name:'chromium',use:{browserName:'chromium'}},{name:'firefox',use:{browserName:'firefox'}}],
  workers:2,
})
