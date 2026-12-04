import { describe, expect, it } from 'vitest'
import { createBlockKey } from '../src/service/blocks.ts'

describe('createBlockKey', () => {
  it('puts the blocker first', () => {
    expect(createBlockKey(3, 1)).toBe('3:1')
  })

  it('gives a different key for each direction', () => {
    expect(createBlockKey(1, 3)).not.toBe(createBlockKey(3, 1))
  })
})
