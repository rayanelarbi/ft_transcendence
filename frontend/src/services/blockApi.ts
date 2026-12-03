import type { ChatUser } from './chatApi'
import { apiRequest } from './http'

// Mirrors backend/src/schema/blocks.ts
export type BlockedUser = {
  blockedAt: string
  user: ChatUser
}

export async function listBlocks(signal?: AbortSignal) {
  const data = await apiRequest<{ blocks: BlockedUser[] }>('/blocks', { signal })
  return data.blocks
}

export async function blockUser(userId: number) {
  await apiRequest<{ message: string }>('/blocks', { method: 'POST', body: { userId } })
}

export async function unblockUser(userId: number) {
  await apiRequest<{ message: string }>(`/blocks/${userId}`, { method: 'DELETE' })
}
