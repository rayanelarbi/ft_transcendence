import { describe, expect, it } from 'vitest'
import { createPairKey, isUniqueConstraintViolation } from '../src/service/friends.ts'

describe('createPairKey', () => {
  it('gives the same key whatever the order of the two users', () => {
    expect(createPairKey(3, 1)).toBe('1:3')
    expect(createPairKey(1, 3)).toBe('1:3')
  })

  it('sorts numerically, not as text', () => {
    expect(createPairKey(10, 9)).toBe('9:10')
  })
})

describe('isUniqueConstraintViolation', () => {
  it('detects SQLSTATE 23505 at the top level', () => {
    expect(isUniqueConstraintViolation({ sqlState: '23505' })).toBe(true)
  })

  it('detects it under cause', () => {
    expect(
      isUniqueConstraintViolation(new Error('wrapped', { cause: { sqlState: '23505' } })),
    ).toBe(true)
  })

  it('detects it under details', () => {
    expect(isUniqueConstraintViolation({ details: { cause: { sqlState: '23505' } } })).toBe(true)
  })

  it('ignores other SQL errors', () => {
    expect(isUniqueConstraintViolation({ sqlState: '23503' })).toBe(false)
  })

  it.each([null, undefined, 'error', 42])('is false for %s', (value) => {
    expect(isUniqueConstraintViolation(value)).toBe(false)
  })
})
