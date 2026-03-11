import type { Mandate } from './types'

export const MANDATES: Mandate[] = [
  { id: '01', title: 'Broaden BD efforts' },
  { id: '02', title: 'Optimize resources' },
  { id: '03', title: 'Proactive BD across the team' },
]

export const STATUS_CYCLE = ['Not started', 'In progress', 'Complete', 'Stalled', '']

export const STATUS_LABEL: Record<string, string> = {
  'Complete': 'Complete',
  'In progress': 'In Progress',
  'Not started': 'Not Started',
  'Stalled': 'Stalled',
  '': '—',
}

export const STATUS_CLASS: Record<string, string> = {
  'Complete': 's-complete',
  'In progress': 's-in-progress',
  'Not started': 's-not-started',
  'Stalled': 's-stalled',
  '': 's-none',
}

export const LEADS_CONFIG: Record<string, { initials: string; cls: string }> = {
  'Mirek Nisenbaum':   { initials: 'MN', cls: 'lead-MN' },
  'Adriana Ciravegna': { initials: 'AC', cls: 'lead-AC' },
  'Jake Post':         { initials: 'JP', cls: 'lead-JP' },
  'Geoff Cook':        { initials: 'GC', cls: 'lead-GC' },
  'Min Lew':           { initials: 'ML', cls: 'lead-ML' },
  'Ross Gendels':      { initials: 'RG', cls: 'lead-RG' },
  'Carlos Bocai':      { initials: 'CB', cls: 'lead-CB' },
  'Jeffrey Waldman':   { initials: 'JW', cls: 'lead-JW' },
  'Harry Laverty':     { initials: 'HL', cls: 'lead-HL' },
}
