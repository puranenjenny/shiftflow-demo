import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }

// Project site is served from https://<domain>/shiftflow-demo/
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/shiftflow-demo/' : '/',
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
}))
