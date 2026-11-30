import '@testing-library/jest-dom/vitest'

process.env.TZ = 'Asia/Ho_Chi_Minh'

// mockApi installs a fake `fetch` with vi.stubGlobal; never let it leak into the next test.
afterEach(() => {
  vi.unstubAllGlobals()
})
