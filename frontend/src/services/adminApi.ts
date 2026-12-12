import { apiRequest } from './http'
import type { UserRole } from './userApi'

export type AdminUser = {
  id: number
  username: string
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

export function listAdminUsers(query: string, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: String(page), limit: String(ADMIN_PAGE_SIZE) })
  if (query.trim())
    params.set('q', query.trim())
  return apiRequest<AdminUserPage>(`/admin/users?${params.toString()}`, { signal })
}

export function setAdminUserRole(userId: number, role: UserRole) {
  return apiRequest<{ id: number; role: UserRole }>(`/admin/users/${userId}/role`, { method: 'PATCH', body: { role } })
}

export function revokeAdminUserSession(userId: number) {
  return apiRequest<{ id: number }>(`/admin/users/${userId}/revoke`, { method: 'POST' })
}

export function deleteAdminUser(userId: number) {
  return apiRequest<{ id: number }>(`/admin/users/${userId}`, { method: 'DELETE' })
}
