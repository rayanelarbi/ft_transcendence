import { useTranslation } from 'react-i18next'
import UserAvatar from '../UserAvatar'
import type { PlannerViewer } from '../../services/plannerSocket'

const SHOWN = 5
const MAX_USERNAME_LENGTH = 8

// Who has the open list on screen now, from the planner socket. Hidden while
// the user is alone on it.
function ListViewers({ viewers, currentUserId }: { viewers: PlannerViewer[], currentUserId: number }) {
  const { t } = useTranslation()
  const otherViewers = viewers.filter((viewer) => viewer.id !== currentUserId)
  
  if (otherViewers.length === 0) return null

  const hidden = otherViewers.length - SHOWN

  // return (
  //   <div className="flex items-center justify-center gap-2 mt-2" aria-label={t('plannerPage.viewers.label')}>
  //     <div className="flex -space-x-2">
  //       {viewers.slice(0, SHOWN).map((viewer) => (
  //         <span key={viewer.id} title={viewer.username}>
  //           <UserAvatar
  //             src={viewer.avatar}
  //             alt={viewer.username}
  //             className="w-8 h-8 rounded-full border-2 border-base-100 object-cover"
  //           />
  //         </span>
  //       ))}
  //     </div>
  //     {hidden > 0 && (
  //       <span className="text-sm opacity-70">{t('plannerPage.viewers.more', { count: hidden })}</span>
  //     )}
  //   </div>
  // )
  return (
    <div
      className="flex items-start justify-center gap-3 mt-2"
      aria-label={t('plannerPage.viewers.label')}
    >
      <div className="flex items-start gap-2">
        {otherViewers.slice(0, SHOWN).map((viewer) => {
          const username =
            viewer.username.length > MAX_USERNAME_LENGTH
              ? `${viewer.username.slice(0, MAX_USERNAME_LENGTH)}...`
              : viewer.username

          return (
            <div
              key={viewer.id}
              className="flex flex-col items-center gap-1"
              title={viewer.username}
            >
              <UserAvatar
                src={viewer.avatar}
                alt={viewer.username}
                className="w-8 h-8 rounded-full border-2 border-base-100 object-cover"
              />
              <span className="text-[10px] leading-tight opacity-70">
                {username}
              </span>
            </div>
          )
        })}
      </div>

      {hidden > 0 && (
        <span className="text-sm opacity-70 mt-2">
          {t('plannerPage.viewers.more', { count: hidden })}
        </span>
      )}
    </div>
  )
}

export default ListViewers
