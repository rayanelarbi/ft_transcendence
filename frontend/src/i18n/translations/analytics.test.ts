import { describe, expect, it } from 'vitest'
import en from './en'
import es from './es'
import fr from './fr'

type Tree = { [key: string]: string | Tree }

// 'analytics.kpis.logins_one' style paths of every text under a node
function paths(node: Tree, prefix = ''): string[] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : paths(value, `${prefix}${key}.`),
  )
}

const languages = { en, fr, es } as unknown as Record<string, { translation: Tree }>
const analyticsKeys = (language: string) =>
  paths(languages[language].translation.analytics as Tree, 'analytics.').sort()

// Keys written as a plain string in the code, like t('analytics.export.pdf')
const sources = import.meta.glob<string>(['../../**/*.{ts,tsx}', '!../../**/*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const keysUsedInCode = () =>
  Object.values(sources).flatMap((code) =>
    [...code.matchAll(/\bt\(\s*['"`](analytics\.[\w.]+)['"`]/g)].map((match) => match[1]),
  )

describe('analytics translations', () => {
  it('has the same keys in every language', () => {
    expect(analyticsKeys('fr')).toEqual(analyticsKeys('en'))
    expect(analyticsKeys('es')).toEqual(analyticsKeys('en'))
  })

  it('has the menu entry in every language', () => {
    for (const language of Object.keys(languages)) {
      const home = languages[language].translation.home as Tree
      expect((home.navigation as Tree).analytics, language).toBeTypeOf('string')
    }
  })

  it('has every key the code asks for', () => {
    const known = new Set(analyticsKeys('en').map((key) => key.replace(/_(one|other)$/, '')))
    const used = [...new Set(keysUsedInCode())]
    expect(used.length).toBeGreaterThan(20)
    expect(used.filter((key) => !known.has(key))).toEqual([])
  })
})
