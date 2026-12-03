import type { FriendSearchUser } from './friendApi'
import { apiRequest } from './http'

// Mirrors backend/src/schema/users.ts (GET /users/:userId)
export type PublicUserProfile = FriendSearchUser & {
  firstName: string | null
  lastName: string | null
}

export type UserRelationshipStatus =
  | 'SELF'
  | 'NONE'
  | 'OUTGOING_PENDING'
  | 'INCOMING_PENDING'
  | 'FRIENDS'

export type PublicProfileResponse = {
  user: PublicUserProfile
  relationship: {
    status: UserRelationshipStatus
    friendshipId: number | null
  }
}

export async function getPublicProfile(userId: number, signal?: AbortSignal) {
  return apiRequest<PublicProfileResponse>(`/users/${userId}`, { signal })
}
