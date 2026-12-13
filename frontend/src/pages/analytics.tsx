import { Download, FileText, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import ActivityLineChart from '../components/analytics/ActivityLineChart'
import AnalyticsKpis from '../components/analytics/AnalyticsKpis'
import ChartCard from '../components/analytics/ChartCard'
import { ACTIVITY_SERIES, chartColors, seriesColors } from '../components/analytics/chartTheme'
import CorrectionPointsChart from '../components/analytics/CorrectionPointsChart'
import DateRangeFilter from '../components/analytics/DateRangeFilter'
import DonutChart from '../components/analytics/DonutChart'
import {
  addDays,
  daysBetween,
  formatDay,
  formatDuration,
  parisToday,
} from '../components/analytics/format'
import InsightsCard from '../components/analytics/InsightsCard'
import SourceFilter from '../components/analytics/SourceFilter'
import TimeBarChart from '../components/analytics/TimeBarChart'
import { useAnalyticsLive } from '../hooks/useAnalyticsLive'
import {
  downloadCsv,
  getAnalytics,
  type AnalyticsReport,
  type Filters,
} from '../services/analyticsApi'
import { ApiError, isAbortError } from '../services/http'
import PrivacyPolicy from '../components/PrivacyPolicy'
import TermsOfUse from '../components/TermsOfUse'
import { getCurrentUser, getCurrentUser42Stats, type IntraStats } from '../services/userApi'

function Analytics() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  // Paris date, like the backend. Checked again every minute: a page left open
  // over midnight moves to the new day
  const [today, setToday] = useState(() => parisToday())
  useEffect(() => {
    const timer = window.setInterval(() => setToday(parisToday()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const [filters, setFilters] = useState<Filters>(() => ({
    from: addDays(today, -29),
    to: today,
    sources: ['app', 'intra'],
  }))
  // a range that ended on the old day follows the new one, with the same length
  const [rangeToday, setRangeToday] = useState(today)
  if (rangeToday !== today) {
    setRangeToday(today)
    if (filters.to === rangeToday) {
      const shift = daysBetween(rangeToday, today)
      setFilters({ ...filters, from: addDays(filters.from, shift), to: today })
    }
  }
  const [hasIntraAccount, setHasIntraAccount] = useState(false)
  const [intraStats, setIntraStats] = useState<IntraStats | null>(null)
  const [report, setReport] = useState<AnalyticsReport | null>(null)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [loading, setLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({})
  const [legalPage, setLegalPage] = useState<'privacy' | 'terms' | null>(null)

  // 42 source only if the account is linked to 42 (+ we get the projects for the pie)
  useEffect(() => {
    const controller = new AbortController()
    void getCurrentUser(controller.signal)
      .then(async (user) => {
        const linked = user.id42 !== null
        setHasIntraAccount(linked)
        if (!linked) setFilters((current) => ({ ...current, sources: ['app'] }))
        else setIntraStats(await getCurrentUser42Stats(controller.signal))
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [])

  // bump this to reload (refresh button, polling, websocket)
  const [reloadTick, setReloadTick] = useState(0)
  const refresh = useCallback(() => {
    setLoading(true)
    setReloadTick((tick) => tick + 1)
  }, [])
  const changeFilters = (next: Filters) => {
    setLoading(true)
    setFilters(next)
  }

  useEffect(() => {
    // abort the old request so an old answer can't come after a newer one
    const controller = new AbortController()

    getAnalytics(filters, controller.signal)
      .then((data) => {
        setReport(data)
        setUpdatedAt(new Date())
        setHasError(false)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return
        if (error instanceof ApiError && error.status === 401) {
          navigate('/401', { replace: true })
          return
        }
        setHasError(true)
        setLoading(false)
      })

    return () => controller.abort()
  }, [filters, navigate, reloadTick])

  useAnalyticsLive(refresh)

  const exportCsv = async () => {
    setIsExporting(true)
    try {
      await downloadCsv(filters, i18n.language)
    } catch {
      setHasError(true)
    } finally {
      setIsExporting(false)
    }
  }

  // the PDF is made in the browser from the charts on screen.
  // import() so jspdf + fonts are only downloaded when someone clicks
  const exportPdf = async () => {
    if (!report) return
    setIsExporting(true)
    try {
      const { analyticsPdf } = await import('../export/analyticsPdf')
      const blob = await analyticsPdf({
        report,
        charts: pdfCharts(report),
        t,
        language: i18n.language,
      })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `peerly-activity-${report.from}-${report.to}.pdf`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch (error: unknown) {
      console.error('pdf export failed', error)
      setHasError(true)
    } finally {
      setIsExporting(false)
    }
  }

  // charts copied in the PDF + their legend
  const pdfCharts = (shown: AnalyticsReport) => {
    const seriesEntry = (key: string, color: string) => ({
      label: t(`analytics.series.${key}`),
      color,
    })
    return [
      {
        id: 'activity',
        title: t('analytics.charts.activity'),
        legend: ACTIVITY_SERIES.map((key, index) => ({
          key,
          ...seriesEntry(key, seriesColors[index]),
        })).filter(({ key }) => !hiddenSeries[key]),
      },
      {
        id: 'time',
        title: t('analytics.charts.time'),
        legend: [
          ...(shown.sources.includes('app') ? [seriesEntry('minutesOnline', seriesColors[0])] : []),
          ...(shown.sources.includes('intra')
            ? [seriesEntry('logtimeMinutes', seriesColors[1])]
            : []),
        ],
      },
      {
        id: 'actions',
        title: t('analytics.charts.actions'),
        round: true,
        legend: shown.breakdown.map(({ key, value }, index) => ({
          ...seriesEntry(key, seriesColors[index]),
          value,
        })),
      },
      { id: 'correction-points', title: t('analytics.charts.correctionPoints'), legend: [] },
      {
        id: 'projects',
        title: t('analytics.charts.projects'),
        round: true,
        legend: projectSlices.map(({ label, color, value }) => ({ label, color, value })),
      },
    ]
  }

  const projectSlices = intraStats
    ? [
        { key: 'passed', value: intraStats.summary.passed, color: chartColors.success },
        { key: 'failed', value: intraStats.summary.failed, color: chartColors.error },
        { key: 'inProgress', value: intraStats.summary.inProgress, color: chartColors.warning },
      ].map((slice) => ({ ...slice, label: t(`home.analytics.summary.${slice.key}`) }))
    : []
  const app = report?.sources.includes('app') ?? false
  const intra = report?.sources.includes('intra') ?? false

  return (
    <div>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl">{t('analytics.title')}</h1>
            <p className="mt-1 text-sm text-base-content/55" aria-live="polite">
              {t(hasIntraAccount ? 'analytics.subtitle' : 'analytics.subtitleApp')}
              {updatedAt &&
                ` · ${t('analytics.updatedAt', { time: updatedAt.toLocaleTimeString(i18n.language) })}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm border-base-content/15"
              onClick={refresh}
              aria-label={t('analytics.refresh')}
              title={t('analytics.refresh')}
            >
              <RefreshCw aria-hidden="true" className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm gap-2"
              onClick={() => void exportCsv()}
              disabled={!report || isExporting}
            >
              <Download aria-hidden="true" className="size-4" />
              {t('analytics.export.csv')}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm gap-2"
              onClick={() => void exportPdf()}
              disabled={!report || isExporting}
            >
              {isExporting ? (
                <span className="loading loading-spinner loading-xs" aria-hidden="true" />
              ) : (
                <FileText aria-hidden="true" className="size-4" />
              )}
              {t('analytics.export.pdf')}
            </button>
          </div>
        </header>

        <section
          className="flex flex-wrap items-center justify-between gap-3"
          aria-label={t('analytics.filters.label')}
        >
          <DateRangeFilter
            range={filters}
            today={today}
            onChange={(range) => changeFilters({ ...filters, ...range })}
          />
          {hasIntraAccount && (
            <SourceFilter
              sources={filters.sources}
              onChange={(sources) => changeFilters({ ...filters, sources })}
            />
          )}
        </section>

        {hasError && (
          <div role="alert" className="alert alert-error">
            <span>{t('analytics.error')}</span>
            <button type="button" className="btn btn-sm" onClick={refresh}>
              {t('analytics.retry')}
            </button>
          </div>
        )}

        {!report ? (
          loading && (
            <div role="status" className="flex justify-center py-24">
              <span className="loading loading-spinner loading-lg text-primary" />
              <span className="sr-only">{t('analytics.loading')}</span>
            </div>
          )
        ) : (
          <>
            <AnalyticsKpis report={report} />
            <InsightsCard report={report} />

            {app && (
              <ChartCard
                title={t('analytics.charts.activity')}
                description={t('analytics.charts.activityHint')}
              >
                <ActivityLineChart
                  days={report.days}
                  hidden={hiddenSeries}
                  onToggle={(key) =>
                    setHiddenSeries({ ...hiddenSeries, [key]: !hiddenSeries[key] })
                  }
                />
              </ChartCard>
            )}

            <div
              className={`grid gap-4 ${app ? 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]' : ''}`}
            >
              <ChartCard title={t('analytics.charts.time')}>
                <TimeBarChart days={report.days} />
              </ChartCard>
              {app && (
                <ChartCard title={t('analytics.charts.actions')}>
                  <DonutChart
                    chartId="actions"
                    slices={report.breakdown.map(({ key, value }, index) => ({
                      key,
                      value,
                      label: t(`analytics.series.${key}`),
                      color: seriesColors[index],
                    }))}
                  />
                </ChartCard>
              )}
            </div>

            {intra && (
              <div
                className={`grid gap-4 ${intraStats ? 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]' : ''}`}
              >
                <ChartCard title={t('analytics.charts.correctionPoints')}>
                  {report.correctionPoints.length > 0 ? (
                    <CorrectionPointsChart points={report.correctionPoints} />
                  ) : (
                    <p className="py-10 text-center text-sm text-base-content/55">
                      {t('analytics.charts.noCorrectionPoints')}
                    </p>
                  )}
                </ChartCard>
                {intraStats && (
                  <ChartCard
                    title={t('analytics.charts.projects')}
                    description={t('analytics.charts.projectsHint')}
                  >
                    <DonutChart chartId="projects" slices={projectSlices} />
                  </ChartCard>
                )}
              </div>
            )}

            <details className="collapse collapse-arrow border border-base-content/10 bg-base-200">
              <summary className="collapse-title text-sm font-semibold">
                {t('analytics.table.title')}
              </summary>
              <div className="collapse-content overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th>{t('analytics.table.day')}</th>
                      {app && <th>{t('analytics.series.minutesOnline')}</th>}
                      {app && <th>{t('analytics.series.logins')}</th>}
                      {app && <th>{t('analytics.series.tasksCompleted')}</th>}
                      {app && <th>{t('analytics.series.friendsAdded')}</th>}
                      {app && <th>{t('analytics.series.messagesSent')}</th>}
                      {intra && <th>{t('analytics.series.logtimeMinutes')}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {[...report.days].reverse().map((day) => (
                      <tr key={day.day}>
                        <td>
                          {formatDay(day.day, i18n.language, {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })}
                        </td>
                        {app && <td>{formatDuration(day.minutesOnline ?? 0)}</td>}
                        {app && <td>{day.logins}</td>}
                        {app && <td>{day.tasksCompleted}</td>}
                        {app && <td>{day.friendsAdded}</td>}
                        {app && <td>{day.messagesSent}</td>}
                        {intra && <td>{formatDuration(day.logtimeMinutes ?? 0)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </main>

      <footer className="w-full mt-auto py-6 px-8 border-t border-gray-700">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-sm text-gray-400">© 2026 Peerly - {t('planner.allRightsReserved')}</p>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <button
              type="button"
              onClick={() => setLegalPage('privacy')}
              className="hover:text-primary"
            >
              {t('planner.privacyPolicy')}
            </button>

            <button
              type="button"
              onClick={() => setLegalPage('terms')}
              className="hover:text-primary"
            >
              {t('planner.termsOfUse')}
            </button>
          </div>
        </div>
      </footer>

      {legalPage && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-base-100 text-base-content rounded-xl shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col">
            <div className="flex justify-between items-center p-5 border-b">
              <h2 className="text-xl font-bold">
                {legalPage === 'privacy' ? t('planner.privacyPolicy') : t('planner.termsOfUse')}
              </h2>

              <button
                type="button"
                onClick={() => setLegalPage(null)}
                className="btn btn-ghost btn-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              {legalPage === 'privacy' ? <PrivacyPolicy /> : <TermsOfUse />}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Analytics
