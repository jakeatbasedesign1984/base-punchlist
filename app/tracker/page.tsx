import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PunchList from '@/components/PunchList'

export default async function TrackerPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: items } = await supabase
    .from('items')
    .select('*')
    .order('mandate_id')
    .order('position')

  const { data: activity } = await supabase
    .from('activity_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <PunchList
      initialItems={items ?? []}
      initialActivity={activity ?? []}
      user={user}
    />
  )
}
