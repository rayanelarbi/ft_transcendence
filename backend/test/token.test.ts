import { describe, expect, it } from 'vitest'
import { hashToken } from '../src/service/token.ts'

describe('hashToken', () => {
  it('returns the SHA-256 hex digest', () => {
    expect(hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  it('is deterministic and changes with the input', () => {
    expect(hashToken('token')).toBe(hashToken('token'))
    expect(hashToken('token')).not.toBe(hashToken('token2'))
    expect(hashToken('token')).toMatch(/^[0-9a-f]{64}$/)
  })
})
