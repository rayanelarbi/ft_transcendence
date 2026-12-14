import { type FastifyPluginAsync } from 'fastify'
import { getSessionUser } from '../../service/auth.ts'
import { today } from '../../service/analytics.ts'
import { getReport, parseRange, toCsv } from '../../service/analyticsReport.ts'
import {
  ExportCsvSchema,
  type ExportCsvRoute,
  GetAnalyticsSchema,
  type GetAnalyticsRoute,
} from '../../schema/analytics.ts'
// autoload only picks index.ts in this folder, so the socket route is added from here
import analyticsSocketRoutes from './ws.ts'

const analyticsRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(analyticsSocketRoutes)

  // GET /analytics/me?from=2026-11-01&to=2026-11-30&sources=app,intra
  fastify.get<GetAnalyticsRoute>(
    '/me',
    {
      onRequest: [fastify.authenticate],
      schema: GetAnalyticsSchema,
    },
    async (request, reply) => {
      const user = await getSessionUser(fastify, request.user.id, request.user.sessionToken)
      if (!user) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const range = parseRange(request.query, today())
      if ('error' in range) {
        return reply.code(400).send({ error: range.error })
      }

      return getReport(fastify, user.id, range)
    },
  )

  // same thing as a csv file, lang is for the column names
  fastify.get<ExportCsvRoute>(
    '/me/export.csv',
    {
      onRequest: [fastify.authenticate],
      schema: ExportCsvSchema,
    },
    async (request, reply) => {
      const user = await getSessionUser(fastify, request.user.id, request.user.sessionToken)
      if (!user) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const range = parseRange(request.query, today())
      if ('error' in range) {
        return reply.code(400).send({ error: range.error })
      }

      const report = await getReport(fastify, user.id, range)
      return reply
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header(
          'Content-Disposition',
          `attachment; filename="peerly-activity-${range.from}-${range.to}.csv"`,
        )
        .send(toCsv(report, request.query.lang))
    },
  )
}

export default analyticsRoutes
