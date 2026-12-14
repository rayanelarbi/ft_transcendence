import { describe, expect, it } from 'vitest'
import { escapeLikePattern } from '../src/service/users.ts'

describe('escapeLikePattern', () => {
  it('escapes the LIKE wildcards and the escape character', () => {
    expect(escapeLikePattern('100%')).toBe('100\\%')
    expect(escapeLikePattern('a_b')).toBe('a\\_b')
    expect(escapeLikePattern('back\\slash')).toBe('back\\\\slash')
  })

  it('leaves ordinary text alone', () => {
    expect(escapeLikePattern('pear42')).toBe('pear42')
  })
})
