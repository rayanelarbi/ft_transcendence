import { describe, expect, it } from 'vitest'
import en from './en'
import es from './es'
import fr from './fr'

type Tree = { [key: string]: string | Tree }

function paths(node: Tree, prefix = ''): string[] {
  return Object.entries(node).flatMap(([key, value]) => typeof value === 'string'
    ? [`${prefix}${key}`]
    : paths(value, `${prefix}${key}.`))
}

const languages = { en, fr, es } as unknown as Record<string, { translation: Tree }>
const keys = (language: string) => paths(languages[language].translation.twoFactor as Tree, 'twoFactor.').sort()

const sources = import.meta.glob<string>(['../../**/*.{ts,tsx}', '!../../**/*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const code = Object.values(sources).join('\n')

describe('two-factor translations', () => {
  it('has the same keys in every language', () => {
    expect(keys('fr')).toEqual(keys('en'))
    expect(keys('es')).toEqual(keys('en'))
  })

  it('has every key the code asks for', () => {
    const all = new Set(keys('en').map((key) => key.replace(/_(one|other)$/, '')))
    const used = [...code.matchAll(/\bt\(\s*['"](twoFactor\.[\w.]+)['"]/g)].map((match) => match[1])
    expect(used.length).toBeGreaterThan(20)
    for (const key of used)
      expect(all, key).toContain(key)
  })

  it('has every error and confirmation the code builds from a variable', () => {
    for (const error of ['invalidCode', 'expired', 'emailWait', 'emailLimit', 'generic'])
      expect(keys('en')).toContain(`twoFactor.signIn.errors.${error}`)
    for (const error of ['wrongPassword', 'invalidCode', 'tooManyAttempts', 'generic'])
      expect(keys('en')).toContain(`twoFactor.settings.errors.${error}`)
    for (const action of ['setupTotp', 'enableEmail', 'disableTotp', 'disableEmail'])
      expect(keys('en')).toContain(`twoFactor.settings.confirm.${action}`)
  })
})
