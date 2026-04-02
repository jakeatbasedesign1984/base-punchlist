'use client'

import { useState, useEffect, useRef, useCallback, Fragment } from 'react'
import type { User } from '@supabase/supabase-js'
import type { Item, ActivityLog } from '@/lib/types'
import { MANDATES, STATUS_LABEL, STATUS_CLASS, LEADS_CONFIG } from '@/lib/constants'
import { createClient } from '@/lib/supabase/client'
import ActivityDrawer from './ActivityDrawer'

export default function PunchList() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<Item[]>([])
  const [activity, setActivity] = useState<ActivityLog[]>([])
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [statusFilter, setStatusFilter] = useState('all')
  const [flaggedFilter, setFlaggedFilter] = useState(false)
  const [focusFilter, setFocusFilter] = useState('all')
  const [leadFilter, setLeadFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [showActivity, setShowActivity] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [editingField, setEditingField] = useState<{ id: number; field: 'notes' | 'next_steps' } | null>(null)
  const [editValue, setEditValue] = useState('')
  const [savingId, setSavingId] = useState<number | null>(null)
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [addModal, setAddModal] = useState<{ mandateId: string; editItem?: Item } | null>(null)
  const [showComplete, setShowComplete] = useState(true)
  const [collapsedMandates, setCollapsedMandates] = useState<Set<string>>(new Set())
  const [addForm, setAddForm] = useState({ mandateId: '01', action: '', project: '', focus_area: '', leads: [] as string[], status: 'Not started', date: '', flagged: false })
  const [addSaving, setAddSaving] = useState(false)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const supabase = createClient()

  // Auth check + initial data load
  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        window.location.href = '/login'
        return
      }
      const currentUser = session.user
      setUser(currentUser)

      const [{ data: itemsData }, { data: activityData }] = await Promise.all([
        supabase.from('items').select('*').order('mandate_id').order('position'),
        supabase.from('activity_log').select('*').order('created_at', { ascending: false }).limit(50),
      ])
      setItems(itemsData ?? [])
      setActivity(activityData ?? [])
      setLoading(false)
    }
    init()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Realtime subscriptions
  useEffect(() => {
    if (!user) return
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
  }, [user]) // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2500)
  }, [])

  async function changeStatus(item: Item, newStatus: string) {
    if (!user || newStatus === item.status) return
    const oldStatus = item.status

    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? {
              ...i,
              status: newStatus,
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
        status: newStatus,
        updated_by_email: user.email ?? null,
        updated_by_name: user.user_metadata?.full_name ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id)

    if (error) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)))
      showToast('Failed to update status')
      return
    }

    await supabase.from('activity_log').insert({
      item_id: item.id,
      user_email: user.email,
      user_name: user.user_metadata?.full_name ?? null,
      field: 'status',
      old_value: oldStatus,
      new_value: newStatus,
    })
  }

  function startEdit(item: Item, field: 'notes' | 'next_steps') {
    setEditingField({ id: item.id, field })
    setEditValue(item[field])
  }

  async function persistEdit(item: Item, field: 'notes' | 'next_steps', value: string) {
    if (!user) return
    const oldValue = item[field]
    if (oldValue === value) return

    setSavingId(item.id)

    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? {
              ...i,
              [field]: value,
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
        [field]: value,
        updated_by_email: user.email ?? null,
        updated_by_name: user.user_metadata?.full_name ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id)

    setSavingId(null)

    if (error) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)))
      showToast('Failed to save')
      return
    }

    await supabase.from('activity_log').insert({
      item_id: item.id,
      user_email: user.email,
      user_name: user.user_metadata?.full_name ?? null,
      field,
      old_value: oldValue || null,
      new_value: value || null,
    })

    showToast('Saved')
  }

  function scheduleAutoSave(item: Item, field: 'notes' | 'next_steps', value: string) {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current)
    autoSaveTimer.current = setTimeout(() => {
      persistEdit(item, field, value)
    }, 1500)
  }

  function handleEditBlur(item: Item) {
    if (!editingField) return
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current)
    persistEdit(item, editingField.field, editValue)
    setEditingField(null)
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

  function openAddModal(mandateId: string) {
    setAddForm({ mandateId, action: '', project: '', focus_area: '', leads: [], status: 'Not started', date: '', flagged: false })
    setAddModal({ mandateId })
  }

  function openEditModal(item: Item) {
    setAddForm({
      mandateId: item.mandate_id,
      action: item.action,
      project: item.project,
      focus_area: item.focus_area,
      leads: item.leads,
      status: item.status,
      date: item.date ?? '',
      flagged: item.flagged ?? false,
    })
    setAddModal({ mandateId: item.mandate_id, editItem: item })
  }

  async function submitAddItem() {
    if (!user || !addModal || !addForm.action.trim()) return
    setAddSaving(true)

    const fields = {
      mandate_id: addForm.mandateId,
      action: addForm.action.trim(),
      project: addForm.project.trim(),
      focus_area: addForm.focus_area.trim(),
      leads: addForm.leads,
      status: addForm.status,
      date: addForm.date || null,
      flagged: addForm.flagged,
      updated_by_email: user.email ?? null,
      updated_by_name: user.user_metadata?.full_name ?? null,
      updated_at: new Date().toISOString(),
    }

    if (addModal.editItem) {
      // Update existing item
      const { error } = await supabase
        .from('items')
        .update(fields)
        .eq('id', addModal.editItem.id)

      setAddSaving(false)
      if (error) { showToast(`Failed to save: ${error.message}`); return }

      setItems((prev) => prev.map((i) => i.id === addModal.editItem!.id ? { ...i, ...fields } : i))
      setAddModal(null)
      showToast('Item updated')
    } else {
      // Insert new item
      const mandateItems = items.filter((i) => i.mandate_id === addForm.mandateId)
      const nextPosition = mandateItems.length > 0
        ? Math.max(...mandateItems.map((i) => i.position)) + 1
        : 1

      const { data: newItem, error } = await supabase
        .from('items')
        .insert({ ...fields, notes: '', next_steps: '', position: nextPosition })
        .select()
        .single()

      setAddSaving(false)
      if (error) { showToast(`Failed to add item: ${error.message}`); return }

      if (newItem) {
        setItems((prev) => [...prev, newItem])
        await supabase.from('activity_log').insert({
          item_id: newItem.id,
          user_email: user.email,
          user_name: user.user_metadata?.full_name ?? null,
          field: 'created',
          old_value: null,
          new_value: addForm.action.trim(),
        })
      }

      setAddModal(null)
      showToast('Item added')
    }
  }

  async function signOut() {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  function itemMatches(item: Item): boolean {
    if (flaggedFilter && !item.flagged) return false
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

  function renderItem(item: Item) {
    const isExpanded = expanded.has(item.id)
    const isEditing = editingField?.id === item.id
    return (
      <Fragment key={item.id}>
        <tr
          className={`item-row${isExpanded ? ' expanded' : ''}${item.flagged ? ' row-flagged' : ''}`}
          onClick={() => toggleExpand(item.id)}
        >
          <td className="col-flag">{item.flagged ? '🚩' : ''}</td>
          <td className="col-leads">
            <div className="leads-wrap">
              {item.leads.map((lead) => {
                const cfg = LEADS_CONFIG[lead]
                if (!cfg) return null
                return <span key={lead} className={`lead-badge ${cfg.cls}`} title={lead}>{cfg.initials}</span>
              })}
            </div>
          </td>
          <td className="col-focus"><span className="focus-tag">{item.focus_area}</span></td>
          <td className="col-project"><span className="project-name">{item.project}</span></td>
          <td className="col-action"><span className="action-text">{item.action}</span></td>
          <td className="col-status">
            <select
              className={`status-select ${STATUS_CLASS[item.status] ?? 's-none'}`}
              value={item.status}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => changeStatus(item, e.target.value)}
            >
              <option value="Not started">Not Started</option>
              <option value="In progress">In Progress</option>
              <option value="Complete">Complete</option>
              <option value="Stalled">Stalled</option>
              <option value="">—</option>
            </select>
          </td>
          <td className="col-date"><span className="date-text">{formatDate(item.date)}</span></td>
          <td className="col-toggle"><span className="toggle-icon">▾</span></td>
        </tr>
        <tr className={`detail-row${isExpanded ? ' visible' : ''}`}>
          <td className="detail-cell" colSpan={7}>
            <div className="detail-inner">
              <div className="detail-block">
                <h4>Notes</h4>
                {isEditing && editingField?.field === 'notes' ? (
                  <>
                    <textarea
                      className="edit-textarea"
                      value={editValue}
                      onChange={(e) => { setEditValue(e.target.value); scheduleAutoSave(item, 'notes', e.target.value) }}
                      onBlur={() => handleEditBlur(item)}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                    {savingId === item.id && <span className="save-indicator" onClick={(e) => e.stopPropagation()}>Saving...</span>}
                  </>
                ) : (
                  <div className={`editable${isEditing ? ' editable-active' : ''}`} onClick={(e) => { e.stopPropagation(); startEdit(item, 'notes') }}>
                    {item.notes ? <p>{item.notes}</p> : <p className="empty">Add notes...</p>}
                  </div>
                )}
                <div className="detail-edit-row" onClick={(e) => e.stopPropagation()}>
                  <button className="btn-edit-item" onClick={() => openEditModal(item)}>Edit item</button>
                </div>
              </div>
              <div className="detail-block">
                <h4>Next Steps</h4>
                {isEditing && editingField?.field === 'next_steps' ? (
                  <>
                    <textarea
                      className="edit-textarea"
                      value={editValue}
                      onChange={(e) => { setEditValue(e.target.value); scheduleAutoSave(item, 'next_steps', e.target.value) }}
                      onBlur={() => handleEditBlur(item)}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                    {savingId === item.id && <span className="save-indicator" onClick={(e) => e.stopPropagation()}>Saving...</span>}
                  </>
                ) : (
                  <div className={`editable${isEditing ? ' editable-active' : ''}`} onClick={(e) => { e.stopPropagation(); startEdit(item, 'next_steps') }}>
                    {item.next_steps ? <p>{item.next_steps}</p> : <p className="empty">Add next steps...</p>}
                  </div>
                )}
                {(item.updated_by_name || item.updated_by_email) && (
                  <div className="attribution">
                    <div className="attribution-avatar">{(item.updated_by_name || item.updated_by_email || '?')[0].toUpperCase()}</div>
                    <span className="attribution-text">
                      Last updated by {item.updated_by_name || item.updated_by_email} &middot; {timeAgo(item.updated_at)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </td>
        </tr>
      </Fragment>
    )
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

  if (loading || !user) {
    return (
      <div className="login-page">
        <div className="login-card">
          <p className="login-studio">Base</p>
          <p className="login-subtitle">Loading...</p>
        </div>
      </div>
    )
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
  const isFiltered = flaggedFilter || statusFilter !== 'all' || focusFilter !== 'all' || leadFilter !== 'all' || search !== ''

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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Base_Logo_Black.png" alt="Base" className="header-logo" />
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

        <button
          className={`filter-pill flag-pill${flaggedFilter ? ' active' : ''}`}
          onClick={() => setFlaggedFilter((v) => !v)}
        >
          🚩 Flagged
        </button>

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
            (item) => item.mandate_id === mandate.id && item.status !== 'Complete' && itemMatches(item)
          )
          if (mandateItems.length === 0) return null

          const mandateAllItems = items.filter((i) => i.mandate_id === mandate.id)
          const mandateComplete = mandateAllItems.filter((i) => i.status === 'Complete').length
          const mandateTotal = mandateAllItems.length
          const mandatePct =
            mandateTotal > 0 ? Math.round((mandateComplete / mandateTotal) * 100) : 0

          const isCollapsed = collapsedMandates.has(mandate.id)
          const toggleCollapse = () => setCollapsedMandates((prev) => {
            const next = new Set(prev)
            next.has(mandate.id) ? next.delete(mandate.id) : next.add(mandate.id)
            return next
          })

          return (
            <section key={mandate.id} className="mandate-section">
              <div className="mandate-header collapsible" onClick={toggleCollapse}>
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
                <span className={`complete-toggle ${isCollapsed ? '' : 'open'}`}>▾</span>
              </div>

              {!isCollapsed && <><table>
                <thead>
                  <tr>
                    <th className="col-flag">Flag</th>
                    <th className="col-leads">Leads</th>
                    <th className="col-focus">Focus Area</th>
                    <th className="col-project">Project</th>
                    <th className="col-action">Action</th>
                    <th className="col-status">Status</th>
                    <th className="col-date">Due Date</th>
                    <th className="col-toggle"></th>
                  </tr>
                </thead>
                <tbody>
                  {mandateItems.map(renderItem)}
                </tbody>
              </table>
              <button
                className="add-item-btn"
                onClick={() => openAddModal(mandate.id)}
              >
                + Add item
              </button></>}
            </section>
          )
        })}

        {/* Global empty state */}
        {isFiltered && visibleCount === 0 && (
          <div className="empty-state">No items match your filters.</div>
        )}

        {/* Complete section */}
        {(() => {
          const completeItems = items.filter((item) => {
            if (item.status !== 'Complete') return false
            if (focusFilter !== 'all' && item.focus_area !== focusFilter) return false
            if (leadFilter !== 'all' && !item.leads.includes(leadFilter)) return false
            if (search) {
              const q = search.toLowerCase()
              const searchable = [item.project, item.action, item.focus_area, item.notes, item.next_steps, ...(item.leads || [])].join(' ').toLowerCase()
              if (!searchable.includes(q)) return false
            }
            return true
          })
          if (completeItems.length === 0) return null
          return (
            <section className="mandate-section complete-section">
              <div className="mandate-header complete-header" onClick={() => setShowComplete((v) => !v)}>
                <span className="mandate-num">✓</span>
                <span className="mandate-title">Complete</span>
                <div className="mandate-stats">
                  <span className="mandate-stat"><span>{completeItems.length}</span> items</span>
                </div>
                <span className={`complete-toggle ${showComplete ? 'open' : ''}`}>▾</span>
              </div>
              {showComplete && (
                <table>
                  <thead>
                    <tr>
                      <th className="col-leads">Leads</th>
                      <th className="col-focus">Focus Area</th>
                      <th className="col-project">Project</th>
                      <th className="col-action">Action</th>
                      <th className="col-status">Status</th>
                      <th className="col-date">Due Date</th>
                      <th className="col-toggle"></th>
                    </tr>
                  </thead>
                  <tbody>{completeItems.map(renderItem)}</tbody>
                </table>
              )}
            </section>
          )
        })()}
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

      {/* Add Item Modal */}
      {addModal && (
        <div className="modal-backdrop" onClick={() => setAddModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{addModal.editItem ? 'Edit Item' : 'Add Item'}</h2>
              <button className="modal-close" onClick={() => setAddModal(null)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="modal-field">
                <label>Section</label>
                <select
                  className="modal-select"
                  value={addForm.mandateId}
                  onChange={(e) => setAddForm((f) => ({ ...f, mandateId: e.target.value }))}
                >
                  {MANDATES.map((m) => (
                    <option key={m.id} value={m.id}>{m.id} — {m.title}</option>
                  ))}
                </select>
              </div>

              <div className="modal-field">
                <label>Action <span className="modal-required">*</span></label>
                <input
                  type="text"
                  className="modal-input"
                  placeholder="What needs to be done?"
                  value={addForm.action}
                  onChange={(e) => setAddForm((f) => ({ ...f, action: e.target.value }))}
                  autoFocus
                />
              </div>

              <div className="modal-field">
                <label>Project</label>
                <input
                  type="text"
                  className="modal-input"
                  placeholder="Project name"
                  value={addForm.project}
                  onChange={(e) => setAddForm((f) => ({ ...f, project: e.target.value }))}
                />
              </div>

              <div className="modal-field">
                <label>Focus Area</label>
                <input
                  type="text"
                  className="modal-input"
                  placeholder="e.g. Resourcing, Business Development"
                  value={addForm.focus_area}
                  onChange={(e) => setAddForm((f) => ({ ...f, focus_area: e.target.value }))}
                />
              </div>

              <div className="modal-row">
                <div className="modal-field">
                  <label>Status</label>
                  <select
                    className="modal-select"
                    value={addForm.status}
                    onChange={(e) => setAddForm((f) => ({ ...f, status: e.target.value }))}
                  >
                    <option value="Not started">Not Started</option>
                    <option value="In progress">In Progress</option>
                    <option value="Complete">Complete</option>
                    <option value="Stalled">Stalled</option>
                  </select>
                </div>

                <div className="modal-field">
                  <label>Date</label>
                  <input
                    type="date"
                    className="modal-input"
                    value={addForm.date}
                    onChange={(e) => setAddForm((f) => ({ ...f, date: e.target.value }))}
                  />
                </div>
              </div>

              <label className="modal-flag-option">
                <input
                  type="checkbox"
                  checked={addForm.flagged}
                  onChange={(e) => setAddForm((f) => ({ ...f, flagged: e.target.checked }))}
                />
                <span>🚩</span>
                <span className="modal-lead-name">Flag this item</span>
              </label>

              <div className="modal-field">
                <label>Leads</label>
                <div className="modal-leads">
                  {Object.entries(LEADS_CONFIG).map(([name, cfg]) => (
                    <label key={name} className="modal-lead-option">
                      <input
                        type="checkbox"
                        checked={addForm.leads.includes(name)}
                        onChange={(e) => {
                          setAddForm((f) => ({
                            ...f,
                            leads: e.target.checked
                              ? [...f.leads, name]
                              : f.leads.filter((l) => l !== name),
                          }))
                        }}
                      />
                      <span className={`lead-badge ${cfg.cls}`}>{cfg.initials}</span>
                      <span className="modal-lead-name">{name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setAddModal(null)}>
                Cancel
              </button>
              <button
                className="btn-save"
                onClick={submitAddItem}
                disabled={!addForm.action.trim() || addSaving}
              >
                {addSaving ? 'Saving...' : addModal.editItem ? 'Save Changes' : 'Add Item'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
