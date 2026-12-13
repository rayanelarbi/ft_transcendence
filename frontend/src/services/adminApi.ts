import { ApiError, apiRequest } from './http'
import { getSignedInUser, type UserRole } from './userApi'

export type AdminUser = {
  id: number
  username: string
  firstName: string | null
  lastName: string | null
  email: string
  login42: string | null
  avatar: string
  role: UserRole
  emailVerified: boolean
  lastSeenAt: string | null
}

export type AdminUserPage = {
  users: AdminUser[]
  total: number
}

export const ADMIN_PAGE_SIZE = 20

// An admin may have been demoted while this tab was open. Check the current
// session before a directory request. The API still authorizes each operation.
async function adminRequest<T>(path: string, request?: Parameters<typeof apiRequest>[1]) {
  const user = await getSignedInUser()
  if (!user) throw new ApiError(401)
  if (user.role !== 'ADMIN') throw new ApiError(403)
  return apiRequest<T>(path, request)
}

export function listAdminUsers(query: string, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: String(page), limit: String(ADMIN_PAGE_SIZE) })
  if (query.trim())
    params.set('q', query.trim())
  return adminRequest<AdminUserPage>(`/admin/users?${params.toString()}`, { signal })
}

// Only the fields given are changed. An empty first or last name clears it.
// The email cannot be changed from the admin panel for now.
export type AdminUserChanges = {
  username?: string
  firstName?: string
  lastName?: string
  resetAvatar?: boolean
}

// 409: the username is already used by another account
export function updateAdminUser(userId: number, changes: AdminUserChanges) {
  return adminRequest<AdminUser>(`/admin/users/${userId}`, { method: 'PATCH', body: changes })
}

export function setAdminUserRole(userId: number, role: UserRole) {
  return adminRequest<{ id: number; role: UserRole }>(`/admin/users/${userId}/role`, { method: 'PATCH', body: { role } })
}

export function revokeAdminUserSession(userId: number) {
  return adminRequest<{ id: number }>(`/admin/users/${userId}/revoke`, { method: 'POST' })
}

export function deleteAdminUser(userId: number) {
  return adminRequest<{ id: number }>(`/admin/users/${userId}`, { method: 'DELETE' })
}
