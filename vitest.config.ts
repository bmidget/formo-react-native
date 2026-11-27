import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

export default defineConfig({
  test: {
    projects: [
      {
        // Core logic: react-native mocked with plain host-component names
        resolve: {
          alias: {
            'react-native': resolve(__dirname, 'tests/__mocks__/react-native.ts'),
          },
        },
        test: { name: 'unit', include: ['tests/*.test.ts'] },
      },
      {
        // Components & hooks: rendered for real with react-native-web in jsdom
        resolve: {
          alias: {
            'react-native': 'react-native-web',
          },
        },
        test: { name: 'dom', include: ['tests/dom/**/*.test.tsx'], environment: 'jsdom', testTimeout: 30_000 },
      },
      {
        // The same component tests inside <StrictMode> (double render / effects in development)
        resolve: {
          alias: {
            'react-native': 'react-native-web',
          },
        },
        test: { name: 'dom-strict', include: ['tests/dom/**/*.test.tsx'], environment: 'jsdom', env: { FORMO_STRICT: '1' }, testTimeout: 30_000 },
      },
    ],
  },
})
