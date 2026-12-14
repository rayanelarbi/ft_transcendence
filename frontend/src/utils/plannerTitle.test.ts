import { describe, expect, it } from 'vitest'
import { isValidTitle, isValidTitleEdit } from './plannerTitle'

describe('isValidTitle', () => {
  it('needs 3 to 150 characters once trimmed', () => {
    expect(isValidTitle('abc')).toBe(true)
    expect(isValidTitle(' ab ')).toBe(false)
    expect(isValidTitle('   ')).toBe(false)
    expect(isValidTitle('a'.repeat(151))).toBe(false)
  })
})

describe('isValidTitleEdit', () => {
  it('keeps a short imported title left unchanged', () => {
    expect(isValidTitleEdit('A', 'A')).toBe(true)
    expect(isValidTitleEdit('A ', 'A')).toBe(true)
  })

  it('refuses a changed title that is too short', () => {
    expect(isValidTitleEdit('ab', 'Write the README')).toBe(false)
    expect(isValidTitleEdit('', 'Write the README')).toBe(false)
  })
})
