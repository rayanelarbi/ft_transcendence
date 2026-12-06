import type { FastifySchema, RouteGenericInterface } from 'fastify'

export type Source = 'app' | 'intra'

export type AnalyticsQuery = {
  from?: string
  to?: string
  sources?: string
}

// null = source not selected
export type AnalyticsDay = {
  day: string
  minutesOnline: number | null
  logins: number | null
  tasksCompleted: number | null
  friendsAdded: number | null
  messagesSent: number | null
  logtimeMinutes: number | null
}

export type AnalyticsReport = {
  from: string
  to: string
  sources: Source[]
  days: AnalyticsDay[]
  correctionPoints: { at: string; sum: number; total: number; reason: string }[]
  totals: {
    minutesOnline: number
    logins: number
    tasksCompleted: number
    friendsAdded: number
    messagesSent: number
    logtimeMinutes: number
    activeDays: number
    correctionPointsEarned: number
    correctionPointsSpent: number
  }
  breakdown: { key: string; value: number }[]
  insights: {
    longestStreak: number
    activeDaysRatio: number
    bestWeekday: number | null // 1 = monday ... 7 = sunday
    // % vs the previous period, null if there is nothing to compare with
    changes: {
      minutesOnline: number | null
      tasksCompleted: number | null
      logtimeMinutes: number | null
    }
  }
}

const DAY = '^\\d{4}-\\d{2}-\\d{2}$'

const querystring = {
  type: 'object',
  additionalProperties: false,
  properties: {
    from: { type: 'string', pattern: DAY },
    to: { type: 'string', pattern: DAY },
    sources: { type: 'string', pattern: '^(app|intra)(,(app|intra))?$' },
  },
} as const

export interface GetAnalyticsRoute extends RouteGenericInterface {
  Querystring: AnalyticsQuery
  Reply: {
    200: AnalyticsReport
    400: { error: string }
    401: { error: string }
  }
}

export const GetAnalyticsSchema: FastifySchema = { querystring }

export interface ExportCsvRoute extends RouteGenericInterface {
  Querystring: AnalyticsQuery & { lang?: 'en' | 'fr' | 'es' }
}

export const ExportCsvSchema: FastifySchema = {
  querystring: {
    ...querystring,
    properties: {
      ...querystring.properties,
      lang: { type: 'string', enum: ['en', 'fr', 'es'] },
    },
  },
}
