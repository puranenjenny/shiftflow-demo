import { describe, expect, it } from 'vitest'

const sources = import.meta.glob(['./**/*.{ts,tsx,css}', '!./encoding.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

describe('source encoding', () => {
  it('contains no mojibake or replacement characters', () => {
    const bad = /Ã[\u0080-\u00BF¤¥¶]|â€|âœ|Â[\u00A0-\u00BF]|\uFFFD/
    const offenders = Object.entries(sources)
      .filter(([, text]) => bad.test(text))
      .map(([file]) => file)
    expect(Object.keys(sources).length).toBeGreaterThan(10)
    expect(offenders).toEqual([])
  })
})
