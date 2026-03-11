'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import type { User } from '@supabase/supabase-js'
import type { Item, ActivityLog } from '@/lib/types'
import { MANDATES, STATUS_CYCLE, STATUS_LABEL, STATUS_CLASS, LEADS_CONFIG } from '@/lib/constants'
import { createClient } from '@/lib/supabase/client'
import ActivityDrawer from './ActivityDrawer'

interface Props {
  initialItems: Item[]
  initialActivity: ActivityLog[]
  user: User
}

export default function PunchList({ initialItems, initialActivity, user }: Props) {
  const [items, setItems] = useState<Item[]>(initialItems)
  const [activity, setActivity] = useState<ActivityLog[]>(initialActivity)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [statusFilter, setStatusFilter] = useState('all')
  const [focusFilter, setFocusFilter] = useState('all')
  const [leadFilter, setLeadFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [showActivity, setShowActivity] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [editingField, setEditingField] = useState<{ id: number; field: 'notes' | 'next_steps' } | null>(null)
  const [editValue, setEditValue] = useState('')
  const [savingId, setSavingId] = useState<number | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const supabase = createClient()

  // Realtime subscriptions
  useEffect(() => {
    const channel = supabase.channel('punchlist-realtime')

    channel
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'items' },
        (payload) => {
          const updated = payload.new as Item
          setItems((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
          )
          if (updated.updated_by_email && updated.updated_by_email !== user.email) {
            const name = updated.updated_by_name || updated.updated_by_email
            showToast(`${name} updated "${updated.project || updated.action}"`)
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'activity_log' },
        (payload) => {
          const entry = payload.new as ActivityLog
          setActivity((prev) => [entry, ...prev].slice(0, 100))
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user.email]) // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2500)
  }, [])

  async function cycleStatus(item: Item) {
    const currentIndex = STATUS_CYCLE.indexOf(item.status)
    const nextStatus = STATUS_CYCLE[(currentIndex + 1) % STATUS_CYCLE.length]
    const oldStatus = item.status

    // Optimistic update
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? {
              ...i,
              status: nextStatus,
              updated_by_email: user.email ?? null,
              updated_by_name: user.user_metadata?.full_name ?? null,
              updated_at: new Date().toISOString(),
            }
          : i
      )
    )

    const { error } = await supabase
      .from('items')
      .update({
        status: nextStatus,
        updated_by_email: user.email,
        updated_by_name: user.user_metadata?.full_name ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id)

    if (error) {
      // Revert on error
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? item : i))
      )
      showToast('Failed to update status')
      return
    }

    await supabase.from('activity_log').insert({
      item_id: item.id,
      user_email: user.email,
      user_name: user.user_metadata?.full_name ?? null,
      field: 'status',
      old_value: oldStatus,
      new_value: nextStatus,
    })
  }

  function startEdit(item: Item, field: 'notes' | 'next_steps') {
    setEditingField({ id: item.id, field })
    setEditValue(item[field])
  }

  async function saveEdit(item: Item) {
    if (!editingField) return
    const field = editingField.field
    const oldValue = item[field]
    const newValue = editValue

    if (oldValue === newValue) {
      setEditingField(null)
      return
    }

    setSavingId(item.id)

    // Optimistic update
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? {
              ...i,
              [field]: newValue,
              updated_by_email: user.email ?? null,
              updated_by_name: user.user_metadata?.full_name ?? null,
              updated_at: new Date().toISOString(),
            }
          : i
      )
    )
    setEditingField(null)

    const { error } = await supabase
      .from('items')
      .update({
        [field]: newValue,
        updated_by_email: user.email,
        updated_by_name: user.user_metadata?.full_name ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id)

    setSavingId(null)

    if (error) {
      // Revert
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? item : i))
      )
      showToast('Failed to save')
      return
    }

    await supabase.from('activity_log').insert({
      item_id: item.id,
      user_email: user.email,
      user_name: user.user_metadata?.full_name ?? null,
      field,
      old_value: oldValue || null,
      new_value: newValue || null,
    })

    showToast('Saved')
  }

  function cancelEdit() {
    setEditingField(null)
    setEditValue('')
  }

  function toggleExpand(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  async function signOut() {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  function itemMatches(item: Item): boolean {
    if (statusFilter !== 'all' && item.status !== statusFilter) return false
    if (focusFilter !== 'all' && item.focus_area !== focusFilter) return false
    if (leadFilter !== 'all' && !item.leads.includes(leadFilter)) return false
    if (search) {
      const q = search.toLowerCase()
      const searchable = [
        item.project,
        item.action,
        item.focus_area,
        item.notes,
        item.next_steps,
        ...(item.leads || []),
      ]
        .join(' ')
        .toLowerCase()
      if (!searchable.includes(q)) return false
    }
    return true
  }

  function formatDate(d: string | null): string {
    if (!d) return ''
    const date = new Date(d + 'T00:00:00')
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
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

  function exportCSV() {
    const headers = ['Mandate', 'Leads', 'Focus Area', 'Project', 'Action', 'Status', 'Date', 'Notes', 'Next Steps']
    const rows = items.filter(itemMatches).map((item) => [
      item.mandate_id,
      item.leads.join('; '),
      item.focus_area,
      item.project,
      item.action,
      item.status,
      item.date ?? '',
      item.notes,
      item.next_steps,
    ])

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'punch-list.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  // Computed values
  const complete = items.filter((i) => i.status === 'Complete').length
  const inProgress = items.filter((i) => i.status === 'In progress').length
  const notStarted = items.filter((i) => i.status === 'Not started').length
  const stalled = items.filter((i) => i.status === 'Stalled').length
  const total = items.length

  const focusAreas = Array.from(new Set(items.map((i) => i.focus_area).filter(Boolean))).sort()
  const allLeads = Array.from(new Set(items.flatMap((i) => i.leads))).sort()
  const visibleCount = items.filter(itemMatches).length
  const isFiltered = statusFilter !== 'all' || focusFilter !== 'all' || leadFilter !== 'all' || search !== ''

  const userInitials = (() => {
    const name: string = user.user_metadata?.full_name || user.email || ''
    const parts = name.split(' ')
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    return name[0]?.toUpperCase() ?? '?'
  })()

  const userName: string = user.user_metadata?.full_name || user.email || ''

  return (
    <>
      {/* Header */}
      <header className="site-header">
        <div className="header-left">
          <span className="header-wordmark">Base</span>
          <span className="header-tag">Q4 Studio Optimization</span>
        </div>
        <div className="header-right">
          <div className="header-actions">
            <button
              className="btn-icon"
              onClick={() => setShowActivity(true)}
              title="Activity log"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2"/>
                <path d="M8 5v3.5l2 1.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
              {activity.length > 0 && (
                <span className="activity-badge">
                  {activity.length > 99 ? '99' : activity.length}
                </span>
              )}
            </button>
            <button className="btn-export" onClick={exportCSV}>
              Export CSV
            </button>
          </div>
          <div className="user-info">
            <div className="user-avatar">
              {user.user_metadata?.avatar_url ? (
                <img src={user.user_metadata.avatar_url} alt={userName} />
              ) : (
                userInitials
              )}
            </div>
            <span className="user-name">{userName}</span>
            <button className="signout-btn" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Stats Bar */}
      <div className="stats-bar">
        <div className="stat-item">
          <span className="stat-number">{total}</span>
          <span className="stat-label">Total Items</span>
        </div>
        <div className="stat-item">
          <span className="stat-number">{complete}</span>
          <span className="stat-label">Complete</span>
        </div>
        <div className="stat-item">
          <span className="stat-number">{inProgress}</span>
          <span className="stat-label">In Progress</span>
        </div>
        <div className="stat-item">
          <span className="stat-number muted">{notStarted}</span>
          <span className="stat-label">Not Started</span>
        </div>
        <div className="stat-item">
          <span className="stat-number red">{stalled}</span>
          <span className="stat-label">Stalled</span>
        </div>
      </div>

      {/* Filters */}
      <div className="filters">
        <span className="filter-label">Filter</span>
        {(['all', 'Complete', 'In progress', 'Not started', 'Stalled'] as const).map((s) => (
          <button
            key={s}
            className={[
              'filter-pill',
              statusFilter === s ? 'active' : '',
              s === 'Stalled' ? 'stalled-pill' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => setStatusFilter(s)}
          >
            {s === 'all' ? 'All' : STATUS_LABEL[s]}
          </button>
        ))}

        <div className="filter-divider" />

        <select
          className="focus-select"
          value={focusFilter}
          onChange={(e) => setFocusFilter(e.target.value)}
        >
          <option value="all">All Focus Areas</option>
          {focusAreas.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        <select
          className="lead-select"
          value={leadFilter}
          onChange={(e) => setLeadFilter(e.target.value)}
        >
          <option value="all">All Leads</option>
          {allLeads.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <input
          type="text"
          className="search-input"
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {isFiltered && (
          <span className="filter-count">
            {visibleCount} of {total}
          </span>
        )}
      </div>

      {/* Main */}
      <main className="main">
        {MANDATES.map((mandate) => {
          const mandateItems = items.filter(
            (item) => item.mandate_id === mandate.id && itemMatches(item)
          )
          if (mandateItems.length === 0) return null

          const mandateAllItems = items.filter((i) => i.mandate_id === mandate.id)
          const mandateComplete = mandateAllItems.filter((i) => i.status === 'Complete').length
          const mandateTotal = mandateAllItems.length
          const mandatePct =
            mandateTotal > 0 ? Math.round((mandateComplete / mandateTotal) * 100) : 0

          return (
            <section key={mandate.id} className="mandate-section">
              <div className="mandate-header">
                <span className="mandate-num">{mandate.id}</span>
                <span className="mandate-title">{mandate.title}</span>
                <div className="mandate-stats">
                  <span className="mandate-stat">
                    <span>{mandateComplete}</span>/{mandateTotal} complete
                  </span>
                  <span className="mandate-stat">
                    <span>{mandatePct}%</span>
                  </span>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th className="col-leads">Leads</th>
                    <th className="col-focus">Focus Area</th>
                    <th className="col-project">Project</th>
                    <th className="col-action">Action</th>
                    <th className="col-status">Status</th>
                    <th className="col-date">As At</th>
                    <th className="col-toggle"></th>
                  </tr>
                </thead>
                <tbody>
                  {mandateItems.map((item) => {
                    const isExpanded = expanded.has(item.id)
                    const isEditing = editingField?.id === item.id

                    return (
                      <>
                        <tr
                          key={`row-${item.id}`}
                          className={`item-row${isExpanded ? ' expanded' : ''}`}
                          onClick={() => toggleExpand(item.id)}
                        >
                          <td className="col-leads">
                            <div className="leads-wrap">
                              {item.leads.map((lead) => {
                                const cfg = LEADS_CONFIG[lead]
                                if (!cfg) return null
                                return (
                                  <span
                                    key={lead}
                                    className={`lead-badge ${cfg.cls}`}
                                    title={lead}
                                  >
                                    {cfg.initials}
                                  </span>
                                )
                              })}
                            </div>
                          </td>
                          <td className="col-focus">
                            <span className="focus-tag">{item.focus_area}</span>
                          </td>
                          <td className="col-project">
                            <span className="project-name">{item.project}</span>
                          </td>
                          <td className="col-action">
                            <span className="action-text">{item.action}</span>
                          </td>
                          <td className="col-status">
                            <span
                              className={`status-badge ${STATUS_CLASS[item.status] ?? 's-none'}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                cycleStatus(item)
                              }}
                            >
                              {STATUS_LABEL[item.status] ?? '—'}
                            </span>
                          </td>
                          <td className="col-date">
                            <span className="date-text">{formatDate(item.date)}</span>
                          </td>
                          <td className="col-toggle">
                            <span className="toggle-icon">▾</span>
                          </td>
                        </tr>

                        <tr
                          key={`detail-${item.id}`}
                          className={`detail-row${isExpanded ? ' visible' : ''}`}
                        >
                          <td className="detail-cell" colSpan={7}>
                            <div className="detail-inner">
                              {/* Notes */}
                              <div className="detail-block">
                                <h4>Notes</h4>
                                {isEditing && editingField?.field === 'notes' ? (
                                  <>
                                    <textarea
                                      className="edit-textarea"
                                      value={editValue}
                                      onChange={(e) => setEditValue(e.target.value)}
                                      autoFocus
                                      onClick={(e) => e.stopPropagation()}
                                    />
                                    <div className="edit-actions" onClick={(e) => e.stopPropagation()}>
                                      <button
                                        className="btn-save"
                                        onClick={() => saveEdit(item)}
                                      >
                                        Save
                                      </button>
                                      <button className="btn-cancel" onClick={cancelEdit}>
                                        Cancel
                                      </button>
                                      {savingId === item.id && (
                                        <span className="save-indicator">Saving...</span>
                                      )}
                                    </div>
                                  </>
                                ) : (
                                  <div
                                    className={`editable${isEditing ? ' editable-active' : ''}`}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      startEdit(item, 'notes')
                                    }}
                                  >
                                    {item.notes ? (
                                      <p>{item.notes}</p>
                                    ) : (
                                      <p className="empty">Add notes...</p>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Next Steps */}
                              <div className="detail-block">
                                <h4>Next Steps</h4>
                                {isEditing && editingField?.field === 'next_steps' ? (
                                  <>
                                    <textarea
                                      className="edit-textarea"
                                      value={editValue}
                                      onChange={(e) => setEditValue(e.target.value)}
                                      autoFocus
                                      onClick={(e) => e.stopPropagation()}
                                    />
                                    <div className="edit-actions" onClick={(e) => e.stopPropagation()}>
                                      <button
                                        className="btn-save"
                                        onClick={() => saveEdit(item)}
                                      >
                                        Save
                                      </button>
                                      <button className="btn-cancel" onClick={cancelEdit}>
                                        Cancel
                                      </button>
                                      {savingId === item.id && (
                                        <span className="save-indicator">Saving...</span>
                                      )}
                                    </div>
                                  </>
                                ) : (
                                  <div
                                    className={`editable${isEditing ? ' editable-active' : ''}`}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      startEdit(item, 'next_steps')
                                    }}
                                  >
                                    {item.next_steps ? (
                                      <p>{item.next_steps}</p>
                                    ) : (
                                      <p className="empty">Add next steps...</p>
                                    )}
                                  </div>
                                )}

                                {/* Attribution */}
                                {(item.updated_by_name || item.updated_by_email) && (
                                  <div className="attribution">
                                    <div className="attribution-avatar">
                                      {(item.updated_by_name || item.updated_by_email || '?')[0].toUpperCase()}
                                    </div>
                                    <span className="attribution-text">
                                      Last updated by {item.updated_by_name || item.updated_by_email} &middot;{' '}
                                      {timeAgo(item.updated_at)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      </>
                    )
                  })}
                </tbody>
              </table>
            </section>
          )
        })}

        {/* Global empty state */}
        {isFiltered && visibleCount === 0 && (
          <div className="empty-state">No items match your filters.</div>
        )}
      </main>

      {/* Activity Drawer */}
      {showActivity && (
        <ActivityDrawer
          activity={activity}
          items={items}
          onClose={() => setShowActivity(false)}
        />
      )}

      {/* Toast */}
      <div className={`toast${toast ? ' show' : ''}`}>{toast}</div>
    </>
  )
}
