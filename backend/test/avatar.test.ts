import { describe, expect, it } from 'vitest'
import { detectAvatarExtension, isCustomAvatar } from '../src/service/avatar.ts'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0])
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0, 0, 0, 0]),
  Buffer.from('WEBPVP8 '),
])

describe('detectAvatarExtension', () => {
  it('recognises PNG, JPEG and WEBP from their first bytes', () => {
    expect(detectAvatarExtension(PNG)).toBe('png')
    expect(detectAvatarExtension(JPG)).toBe('jpg')
    expect(detectAvatarExtension(WEBP)).toBe('webp')
  })

  it('rejects truncated files', () => {
    expect(detectAvatarExtension(PNG.subarray(0, 7))).toBeNull()
    expect(detectAvatarExtension(JPG.subarray(0, 2))).toBeNull()
    expect(detectAvatarExtension(WEBP.subarray(0, 11))).toBeNull()
  })

  it('rejects other formats', () => {
    expect(detectAvatarExtension(Buffer.from('GIF89a'))).toBeNull()
    expect(
      detectAvatarExtension(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">')),
    ).toBeNull()
    expect(detectAvatarExtension(Buffer.alloc(0))).toBeNull()
  })
})

describe('isCustomAvatar', () => {
  it('is true only for pictures uploaded in Peerly', () => {
    expect(isCustomAvatar('/uploads/avatars/1-abc.png')).toBe(true)
    expect(isCustomAvatar('/uploads/intra-avatars/1-abc.png')).toBe(false)
    expect(isCustomAvatar('/assets/images/default_avatar.png')).toBe(false)
  })
})
