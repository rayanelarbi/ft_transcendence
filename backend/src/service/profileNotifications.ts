import type { FastifyInstance } from 'fastify'
import { listAcceptedFriends } from './friends.ts'
import { createNotifications } from './notifications.ts'

export async function notifyFriendsOfProfileUpdate(
  app: FastifyInstance,
  userId: number,
) {
  try {
    const friends = await listAcceptedFriends(app, userId)

    await createNotifications(
      app,
      friends.map((friendship) => friendship.user.id),
      {
        actorId: userId,
        type: 'PROFILE_UPDATED',
        resourceType: 'user',
        resourceId: userId,
      },
    )
  } catch (error: unknown) {
    console.error('Unable to notify friends about a profile update', error)
  }
}
