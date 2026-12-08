import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import type { IntraUserResponse } from '../schema/auth.ts'

type IntraCursus = NonNullable<IntraUserResponse['cursus_users']>[number]

export type IntraStatsSnapshot = {
  profile: {
    campus: string | null
    cursus: string | null
    level: number | null
    wallet: number | null
    correctionPoints: number | null
    poolMonth: string | null
    poolYear: string | null
  }
  skills: Array<{ name: string; level: number }>
  projects: Array<{
    projectId: number
    name: string
    slug: string
    status: string
    finalMark: number | null
    validated: boolean | null
    markedAt: Temporal.Instant | null
  }>
}

// 42 can return the piscine and several cursus. Prefer the active 42 cursus,
// then another active cursus, then the cursus with the highest level.
export function selectMainCursus(cursusUsers: IntraCursus[] = []) {
  return [...cursusUsers].sort((first, second) => {
    const score = (cursus: IntraCursus) => {
      const active = cursus.end_at == null ? 100 : 0
      const main42 = /42|common core/i.test(cursus.cursus.name) ? 1000 : 0
      return main42 + active + cursus.level
    }

    return score(second) - score(first)
  })[0] ?? null
}

export function createIntraStatsSnapshot(intraUser: IntraUserResponse): IntraStatsSnapshot {
  const cursus = selectMainCursus(intraUser.cursus_users)
  const skills = (cursus?.skills ?? [])
    .filter((skill) => Number.isFinite(skill.level))
    .map((skill) => ({ name: skill.name, level: skill.level }))

  const projects = (intraUser.projects_users ?? [])
    .filter((project) => {
      if (!cursus || !project.cursus_ids?.length)
        return true

      return project.cursus_ids.includes(cursus.cursus.id)
    })
    .map((project) => {
      const timestamp = project.marked_at ?? project.updated_at ?? project.created_at

      return {
        projectId: project.project.id,
        name: project.project.name,
        slug: project.project.slug,
        status: project.status,
        finalMark: project.final_mark,
        validated: project['validated?'] ?? null,
        markedAt: timestamp ? Temporal.Instant.from(timestamp) : null,
      }
    })

  return {
    profile: {
      campus: intraUser.campus?.[0]?.name ?? null,
      cursus: cursus?.cursus.name ?? null,
      level: cursus?.level ?? null,
      wallet: intraUser.wallet ?? null,
      correctionPoints: intraUser.correction_point ?? null,
      poolMonth: intraUser.pool_month ?? null,
      poolYear: intraUser.pool_year ?? null,
    },
    skills,
    projects,
  }
}

export async function syncIntraStats(
  app: FastifyInstance,
  userId: number,
  intraUser: IntraUserResponse,
) {
  const snapshot = createIntraStatsSnapshot(intraUser)

  await app.prisma.transaction(async (tx) => {
    await tx.orm.public.IntraProfile.where({ userId }).upsert({
      create: { userId, ...snapshot.profile },
      update: snapshot.profile,
    })

    await tx.orm.public.IntraSkill.where({ userId }).deleteAndCount()
    await tx.orm.public.IntraProject.where({ userId }).deleteAndCount()

    for (const skill of snapshot.skills) {
      await tx.orm.public.IntraSkill.create({ userId, ...skill })
    }

    for (const project of snapshot.projects) {
      await tx.orm.public.IntraProject.create({ userId, ...project })
    }
  })
}

export type IntraStats = Awaited<ReturnType<typeof getIntraStats>>

export async function getIntraStats(app: FastifyInstance, userId: number) {
  const [profile, skills, projects] = await Promise.all([
    app.prisma.orm.public.IntraProfile.where({ userId }).first(),
    app.prisma.orm.public.IntraSkill
      .where({ userId })
      .select('name', 'level')
      .orderBy((skill) => skill.level.desc())
      .all(),
    app.prisma.orm.public.IntraProject
      .where({ userId })
      .select(
        'projectId',
        'name',
        'slug',
        'status',
        'finalMark',
        'validated',
        'markedAt',
      )
      .orderBy([
        (project) => project.markedAt.desc(),
        (project) => project.id.desc(),
      ])
      .all(),
  ])

  if (!profile)
    return null

  const passed = projects.filter((project) => project.validated === true).length
  const failed = projects.filter(
    (project) => project.validated === false && project.finalMark !== null,
  ).length
  const inProgress = projects.length - passed - failed
  const markedProjects = projects.filter(
    (project): project is typeof project & { finalMark: number } => project.finalMark !== null,
  )
  const averageMark = markedProjects.length === 0
    ? null
    : Math.round(
      (markedProjects.reduce((total, project) => total + project.finalMark, 0)
        / markedProjects.length) * 10,
    ) / 10

  return {
    campus: profile.campus,
    cursus: profile.cursus,
    level: profile.level,
    wallet: profile.wallet,
    correctionPoints: profile.correctionPoints,
    poolMonth: profile.poolMonth,
    poolYear: profile.poolYear,
    updatedAt: profile.updatedAt.toString(),
    skills,
    projects: projects.map((project) => ({
      ...project,
      markedAt: project.markedAt?.toString() ?? null,
    })),
    summary: {
      passed,
      failed,
      inProgress,
      averageMark,
    },
  }
}
