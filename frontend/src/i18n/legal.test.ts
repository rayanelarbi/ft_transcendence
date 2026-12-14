import { describe, expect, it } from 'vitest'
import { legalText } from './legal'

describe('legalText', () => {
  it('has both documents in every language', () => {
    for (const language of ['en', 'fr', 'es']) {
      for (const kind of ['privacy', 'terms'] as const) {
        expect(legalText(kind, language).sections.length).toBeGreaterThan(0)
      }
    }
  })

  it('reads a regional language as its base language', () => {
    expect(legalText('privacy', 'fr-FR')).toBe(legalText('privacy', 'fr'))
    expect(legalText('terms', 'es-419')).toBe(legalText('terms', 'es'))
  })

  it('falls back to English', () => {
    expect(legalText('privacy', 'de')).toBe(legalText('privacy', 'en'))
    expect(legalText('terms')).toBe(legalText('terms', 'en'))
  })

  it('has the same sections in every language', () => {
    for (const kind of ['privacy', 'terms'] as const) {
      const count = legalText(kind, 'en').sections.length
      expect(legalText(kind, 'fr').sections).toHaveLength(count)
      expect(legalText(kind, 'es').sections).toHaveLength(count)
    }
  })
})
