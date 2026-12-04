import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

export const UPLOAD_DIRECTORY = path.resolve(process.cwd(), 'uploads')
export const DEFAULT_AVATAR_URL = '/assets/images/default_avatar.png'
const AVATAR_DIRECTORY = path.join(UPLOAD_DIRECTORY, 'avatars')
const AVATAR_URL_PREFIX = '/uploads/avatars/'
const INTRA_AVATAR_DIRECTORY = path.join(UPLOAD_DIRECTORY, 'intra-avatars')
const INTRA_AVATAR_URL_PREFIX = '/uploads/intra-avatars/'

export type AvatarExtension = 'jpg' | 'png' | 'webp'

export function isCustomAvatar(avatarUrl: string) {
  return avatarUrl.startsWith(AVATAR_URL_PREFIX)
}

export function detectAvatarExtension(buffer: Buffer): AvatarExtension | null {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  ) {
    return 'png'
  }

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpg'
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp'
  }

  return null
}

export async function saveAvatar(
  userId: number,
  buffer: Buffer,
  extension: AvatarExtension,
) {
  await mkdir(AVATAR_DIRECTORY, { recursive: true })

  const filename = `${userId}-${randomUUID()}.${extension}`
  await writeFile(path.join(AVATAR_DIRECTORY, filename), buffer, { flag: 'wx' })

  return `${AVATAR_URL_PREFIX}${filename}`
}

export async function saveIntraAvatar(
  userId: number,
  buffer: Buffer,
  extension: AvatarExtension,
) {
  await mkdir(INTRA_AVATAR_DIRECTORY, { recursive: true })

  const filename = `${userId}-${randomUUID()}.${extension}`
  await writeFile(path.join(INTRA_AVATAR_DIRECTORY, filename), buffer, { flag: 'wx' })

  return `${INTRA_AVATAR_URL_PREFIX}${filename}`
}

export async function deleteCustomAvatar(avatarUrl: string) {
  if (!avatarUrl.startsWith(AVATAR_URL_PREFIX)) return

  const filename = path.basename(avatarUrl)

  try {
    await unlink(path.join(AVATAR_DIRECTORY, filename))
  } catch (error: unknown) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
      throw error
    }
  }
}

export async function deleteIntraAvatar(avatarUrl: string) {
  if (!avatarUrl.startsWith(INTRA_AVATAR_URL_PREFIX)) return

  const filename = path.basename(avatarUrl)

  try {
    await unlink(path.join(INTRA_AVATAR_DIRECTORY, filename))
  } catch (error: unknown) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
      throw error
    }
  }
}
