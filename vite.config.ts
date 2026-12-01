import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Project site is served from https://<domain>/shiftflow-demo/
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/shiftflow-demo/' : '/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
}))
