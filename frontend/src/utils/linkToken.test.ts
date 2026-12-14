import { describe, expect, it } from 'vitest'
import { linkToken } from './linkToken'

describe('linkToken', () => {
  it('reads the token from the URL hash', () => {
    expect(linkToken('#token=abc123')).toBe('abc123')
  })

  it('accepts a hash without the leading #', () => {
    expect(linkToken('token=abc123')).toBe('abc123')
  })

  it('decodes URL-encoded values', () => {
    expect(linkToken('#token=a%2Bb')).toBe('a+b')
  })

  it('returns an empty string when there is no token', () => {
    expect(linkToken('')).toBe('')
    expect(linkToken('#other=1')).toBe('')
  })
})
