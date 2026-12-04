import { describe, expect, it } from 'vitest'
import { isUniqueViolation, syncedAvatar } from '../src/service/auth.ts'

const INTRA = 'https://cdn.intra.42.fr/users/new.jpg'

describe('syncedAvatar', () => {
  it('replaces the default avatar with the 42 photo', () => {
    expect(syncedAvatar('/assets/images/default_avatar.png', INTRA)).toBe(INTRA)
  })

  it('replaces an older 42 photo', () => {
    expect(syncedAvatar('https://cdn.intra.42.fr/users/old.jpg', INTRA)).toBe(INTRA)
  })

  it('keeps a picture chosen in Peerly', () => {
    expect(syncedAvatar('/uploads/avatars/1-abc.png', INTRA)).toBe('/uploads/avatars/1-abc.png')
  })
})

describe('isUniqueViolation', () => {
  const pgError = (sqlState: string) => Object.assign(new Error('pg'), { sqlState })

  it('detects a unique violation', () => {
    expect(isUniqueViolation(pgError('23505'))).toBe(true)
  })

  it('follows the cause chain of wrapped errors', () => {
    const wrapped = new Error('orm', { cause: new Error('driver', { cause: pgError('23505') }) })
    expect(isUniqueViolation(wrapped)).toBe(true)
  })

  it('ignores other errors', () => {
    expect(isUniqueViolation(pgError('40001'))).toBe(false)
    expect(isUniqueViolation(new Error('plain'))).toBe(false)
    expect(isUniqueViolation({ sqlState: '23505' })).toBe(false) // not an Error
  })
})
