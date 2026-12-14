import { describe, expect, it } from 'vitest'
import en from './en'
import es from './es'
import fr from './fr'

type Tree = { [key: string]: string | Tree }

// 'planner.taskDetails.heading' style paths of every text under a node
function paths(node: Tree, prefix = ''): string[] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : paths(value, `${prefix}${key}.`),
  )
}

const languages = { en, fr, es } as unknown as Record<string, { translation: Tree }>
const namespaces = ['planner', 'permissions']
const keysOf = (language: string) =>
  namespaces
    .flatMap((namespace) =>
      paths(languages[language].translation[namespace] as Tree, `${namespace}.`),
    )
    .sort()

// Keys written as a plain string in the code, like t("permissions.close")
const sources = import.meta.glob<string>(['../../**/*.{ts,tsx}', '!../../**/*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const keysUsedInCode = () =>
  Object.values(sources).flatMap((code) =>
    [...code.matchAll(/\bt\(\s*['"`]((?:planner|permissions)\.[\w.]+)['"`]/g)].map(
      (match) => match[1],
    ),
  )

describe('planner translations', () => {
  it('has the same keys in every language', () => {
    expect(keysOf('fr')).toEqual(keysOf('en'))
    expect(keysOf('es')).toEqual(keysOf('en'))
  })

  it('has every key the code asks for', () => {
    const known = new Set(keysOf('en').map((key) => key.replace(/_(one|other)$/, '')))
    const used = [...new Set(keysUsedInCode())]
    expect(used.length).toBeGreaterThan(50)
    expect(used.filter((key) => !known.has(key))).toEqual([])
  })

  it('has no empty text', () => {
    for (const language of Object.keys(languages)) {
      const tree = languages[language].translation
      const empty = keysOf(language).filter((key) => {
        const text = key
          .split('.')
          .reduce<string | Tree>((node, part) => (node as Tree)[part], tree)
        return typeof text !== 'string' || text.trim() === ''
      })
      expect(empty, language).toEqual([])
    }
  })
})
