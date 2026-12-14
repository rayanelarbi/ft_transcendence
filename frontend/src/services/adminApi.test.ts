import { beforeEach, expect, it, vi } from 'vitest'
import { apiRequest } from './http'
import { getSignedInUser, type CurrentUser } from './userApi'
import { deleteAdminUser } from './adminApi'

vi.mock('./http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./http')>()),
  apiRequest: vi.fn(),
}))
vi.mock('./userApi', () => ({ getSignedInUser: vi.fn() }))
vi.mock('../i18n/config', () => ({ currentLanguage: () => 'en' }))

beforeEach(() => vi.resetAllMocks())

it('does not send a deletion request after the admin role was removed', async () => {
  vi.mocked(getSignedInUser).mockResolvedValue({ role: 'USER' } as CurrentUser)

  await expect(deleteAdminUser(4)).rejects.toMatchObject({ status: 403 })
  expect(apiRequest).not.toHaveBeenCalled()
})

it('sends the deletion request when the current account is still an admin', async () => {
  vi.mocked(getSignedInUser).mockResolvedValue({ role: 'ADMIN' } as CurrentUser)
  vi.mocked(apiRequest).mockResolvedValue({ id: 4 })

  await expect(deleteAdminUser(4)).resolves.toEqual({ id: 4 })
  expect(apiRequest).toHaveBeenCalledWith('/admin/users/4', { method: 'DELETE' })
})
