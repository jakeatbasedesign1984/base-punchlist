'use client'

import type { ActivityLog, Item } from '@/lib/types'

interface Props {
  activity: ActivityLog[]
  items: Item[]
  onClose: () => void
}

function getInitials(nameOrEmail: string | null): string {
  if (!nameOrEmail) return '?'
  const parts = nameOrEmail.trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return nameOrEmail[0]?.toUpperCase() ?? '?'
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  const weeks = Math.floor(days / 7)
  return `${weeks}w ago`
}

function describe(entry: ActivityLog, items: Item[]): string {
  const item = items.find((i) => i.id === entry.item_id)
  const who = entry.user_name || entry.user_email
  const firstName = who.split(' ')[0]
  const subject = item ? (item.project || item.action || `item #${entry.item_id}`) : `item #${entry.item_id}`

  if (entry.field === 'status') {
    const newVal = entry.new_value || '(none)'
    return `${firstName} changed status of "${subject}" to ${newVal}`
  }

  if (entry.field === 'notes') {
    return `${firstName} updated notes on "${subject}"`
  }

  if (entry.field === 'next_steps') {
    return `${firstName} updated next steps on "${subject}"`
  }

  return `${firstName} updated ${entry.field} on "${subject}"`
}

// Avatar background colors cycling by first letter
const AVATAR_COLORS: Record<string, string> = {
  A: '#dce8ff', B: '#fde8e8', C: '#e0f0e0', D: '#e8e0f8',
  E: '#fff0d8', F: '#e8f4f8', G: '#f0f8e8', H: '#f8e8f4',
  I: '#fdf4e0', J: '#dce8ff', K: '#fde8e8', L: '#e0f0e0',
  M: '#e8e0f8', N: '#fff0d8', O: '#e8f4f8', P: '#f0f8e8',
  Q: '#f8e8f4', R: '#fdf4e0', S: '#dce8ff', T: '#fde8e8',
  U: '#e0f0e0', V: '#e8e0f8', W: '#fff0d8', X: '#e8f4f8',
  Y: '#f0f8e8', Z: '#f8e8f4',
}

const AVATAR_TEXT_COLORS: Record<string, string> = {
  A: '#2a4a8a', B: '#8a2a2a', C: '#2a5a2a', D: '#4a2a8a',
  E: '#7a4a10', F: '#2a5a6a', G: '#3a5a2a', H: '#6a2a5a',
  I: '#6a5020', J: '#2a4a8a', K: '#8a2a2a', L: '#2a5a2a',
  M: '#4a2a8a', N: '#7a4a10', O: '#2a5a6a', P: '#3a5a2a',
  Q: '#6a2a5a', R: '#6a5020', S: '#2a4a8a', T: '#8a2a2a',
  U: '#2a5a2a', V: '#4a2a8a', W: '#7a4a10', X: '#2a5a6a',
  Y: '#3a5a2a', Z: '#6a2a5a',
}

export default function ActivityDrawer({ activity, items, onClose }: Props) {
  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <aside className="activity-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2>Activity</h2>
          <button className="drawer-close" onClick={onClose}>✕</button>
        </div>
        <div className="drawer-body">
          {activity.length === 0 ? (
            <p className="drawer-empty">No changes recorded yet</p>
          ) : (
            activity.map((entry) => {
              const initials = getInitials(entry.user_name || entry.user_email)
              const firstLetter = initials[0]?.toUpperCase() ?? 'A'
              const bgColor = AVATAR_COLORS[firstLetter] ?? '#e8e8e8'
              const textColor = AVATAR_TEXT_COLORS[firstLetter] ?? '#444'

              return (
                <div key={entry.id} className="activity-entry">
                  <div
                    className="activity-avatar"
                    style={{ background: bgColor, color: textColor }}
                  >
                    {initials}
                  </div>
                  <div className="activity-content">
                    <p className="activity-desc">{describe(entry, items)}</p>
                    <span className="activity-time">{timeAgo(entry.created_at)}</span>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </aside>
    </>
  )
}
