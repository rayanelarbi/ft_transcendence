import { Lightbulb } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AnalyticsReport } from '../../services/analyticsApi'
import { insightSentences } from './summary'

function InsightsCard({ report }: { report: AnalyticsReport }) {
  const { t, i18n } = useTranslation()
  const sentences = insightSentences(report, t, i18n.language)

  return (
    <section className="rounded-box bg-[#123A26] p-5" aria-labelledby="analytics-insights-title">
      <h2
        id="analytics-insights-title"
        className="mb-2 flex items-center gap-2 text-lg text-accent"
      >
        <Lightbulb aria-hidden="true" className="size-5" />
        {t('analytics.insights.title')}
      </h2>
      {sentences.length === 0 ? (
        <p className="text-sm text-base-content/70">{t('analytics.insights.empty')}</p>
      ) : (
        <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {sentences.map((sentence) => (
            <li key={sentence} className="before:mr-2 before:text-accent before:content-['•']">
              {sentence}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default InsightsCard
