export interface Item {
  id: number
  mandate_id: string
  leads: string[]
  focus_area: string
  project: string
  action: string
  status: string
  date: string | null
  notes: string
  next_steps: string
  position: number
  flagged: boolean
  updated_by_email: string | null
  updated_by_name: string | null
  updated_at: string
}

export interface ActivityLog {
  id: number
  item_id: number
  user_email: string
  user_name: string | null
  field: string
  old_value: string | null
  new_value: string | null
  created_at: string
}

export interface Mandate {
  id: string
  title: string
}
