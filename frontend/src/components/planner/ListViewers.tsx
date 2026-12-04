import { useTranslation } from 'react-i18next'
import UserAvatar from '../UserAvatar'
import type { PlannerViewer } from '../../services/plannerSocket'

const SHOWN = 5

// Who has the open list on screen now, from the planner socket. Hidden while
// the user is alone on it.
function ListViewers({ viewers }: { viewers: PlannerViewer[] }) {
  const { t } = useTranslation()
  if (viewers.length < 2) return null

  const hidden = viewers.length - SHOWN

  return (
    <div className="flex items-center justify-center gap-2 mt-2" aria-label={t('plannerPage.viewers.label')}>
      <div className="flex -space-x-2">
        {viewers.slice(0, SHOWN).map((viewer) => (
          <span key={viewer.id} title={viewer.username}>
            <UserAvatar
              src={viewer.avatar}
              alt={viewer.username}
              className="w-8 h-8 rounded-full border-2 border-base-100 object-cover"
            />
          </span>
        ))}
      </div>
      {hidden > 0 && (
        <span className="text-sm opacity-70">{t('plannerPage.viewers.more', { count: hidden })}</span>
      )}
    </div>
  )
}

export default ListViewers
