import { describe, expect, it } from 'vitest'
import type { IntraUserResponse } from '../src/schema/auth.ts'
import {
  createIntraStatsSnapshot,
  selectMainCursus,
} from '../src/service/intraStats.ts'

const cursusUsers: NonNullable<IntraUserResponse['cursus_users']> = [
  {
    level: 12.4,
    end_at: '2024-01-01T00:00:00.000Z',
    cursus: { id: 4, name: 'Piscine C' },
    skills: [],
  },
  {
    level: 8.75,
    end_at: null,
    cursus: { id: 21, name: '42cursus' },
    skills: [
      { id: 1, name: 'Unix', level: 9.2 },
      { id: 2, name: 'Algorithms & AI', level: 7.5 },
    ],
  },
]

describe('selectMainCursus', () => {
  it('prefers the active 42 cursus over an older piscine cursus', () => {
    expect(selectMainCursus(cursusUsers)?.cursus.name).toBe('42cursus')
  })

  it('returns null when the user has no cursus', () => {
    expect(selectMainCursus()).toBeNull()
  })
})

describe('createIntraStatsSnapshot', () => {
  it('normalises the 42 profile, skills and projects', () => {
    const snapshot = createIntraStatsSnapshot({
      id: 202276,
      login: 'rlarbi',
      email: 'rlarbi@student.42nice.fr',
      image: { link: 'https://cdn.intra.42.fr/avatar.jpg' },
      first_name: 'Rayane',
      last_name: 'Larbi',
      wallet: 42,
      correction_point: 7,
      pool_month: 'july',
      pool_year: '2022',
      campus: [{ id: 41, name: 'Nice' }],
      cursus_users: cursusUsers,
      projects_users: [
        {
          id: 1,
          status: 'finished',
          final_mark: 115,
          'validated?': true,
          marked_at: '2026-11-30T12:00:00.000Z',
          cursus_ids: [21],
          project: { id: 1314, name: 'ft_transcendence', slug: 'ft_transcendence' },
        },
        {
          id: 2,
          status: 'finished',
          final_mark: 100,
          'validated?': true,
          marked_at: '2022-07-01T12:00:00.000Z',
          cursus_ids: [4],
          project: { id: 1, name: 'C Piscine Exam 00', slug: 'c-piscine-exam-00' },
        },
      ],
    })

    expect(snapshot.profile).toEqual({
      campus: 'Nice',
      cursus: '42cursus',
      level: 8.75,
      wallet: 42,
      correctionPoints: 7,
      poolMonth: 'july',
      poolYear: '2022',
    })
    expect(snapshot.skills).toEqual([
      { name: 'Unix', level: 9.2 },
      { name: 'Algorithms & AI', level: 7.5 },
    ])
    expect(snapshot.projects).toHaveLength(1)
    expect(snapshot.projects[0]).toMatchObject({
      projectId: 1314,
      name: 'ft_transcendence',
      slug: 'ft_transcendence',
      status: 'finished',
      finalMark: 115,
      validated: true,
    })
    expect(snapshot.projects[0]?.markedAt?.toString()).toBe('2026-11-30T12:00:00Z')
  })

  it('uses null values when optional 42 data is missing', () => {
    const snapshot = createIntraStatsSnapshot({
      id: 1,
      login: 'peer',
      email: 'peer@student.42.fr',
      image: { link: '' },
      first_name: 'Peer',
      last_name: 'Student',
    })

    expect(snapshot.profile).toEqual({
      campus: null,
      cursus: null,
      level: null,
      wallet: null,
      correctionPoints: null,
      poolMonth: null,
      poolYear: null,
    })
    expect(snapshot.skills).toEqual([])
    expect(snapshot.projects).toEqual([])
  })
})
