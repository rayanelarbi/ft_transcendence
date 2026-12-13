import {
  CalendarCheck,
  CheckCircle2,
  Clock3,
  LogIn,
  MessageCircle,
  Monitor,
  Scale,
  UserPlus,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AnalyticsReport } from '../../services/analyticsApi'
import { kpiItems } from './summary'

const ICONS = {
  online: { icon: Clock3, color: 'text-primary' },
  logins: { icon: LogIn, color: 'text-info' },
  tasks: { icon: CheckCircle2, color: 'text-success' },
  friends: { icon: UserPlus, color: 'text-secondary' },
  messages: { icon: MessageCircle, color: 'text-accent' },
  logtime: { icon: Monitor, color: 'text-info' },
  correctionPoints: { icon: Scale, color: 'text-warning' },
  activeDays: { icon: CalendarCheck, color: 'text-primary' },
}

function AnalyticsKpis({ report }: { report: AnalyticsReport }) {
  const { t } = useTranslation()
  const items = kpiItems(report, t)
  // 8 cards with 42 -> 2 rows of 4, 6 without -> 1 row. Avoids a card alone on the last row
  const columns = items.length > 6 ? 'sm:grid-cols-4' : 'sm:grid-cols-3 lg:grid-cols-6'

  return (
    <section className={`grid grid-cols-2 gap-3 ${columns}`} aria-label={t('analytics.kpis.label')}>
      {items.map(({ key, value, label }) => {
        const { icon: Icon, color } = ICONS[key as keyof typeof ICONS]
        return (
          <article key={key} className="rounded-2xl border border-base-content/10 bg-base-200 p-4">
            <Icon aria-hidden="true" className={`mb-2 size-5 ${color}`} />
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-base-content/55">{label}</p>
          </article>
        )
      })}
    </section>
  )
}

export default AnalyticsKpis
