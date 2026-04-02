import { redirect } from 'next/navigation'

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; error?: string }>
}) {
  const { code, error } = await searchParams

  // If Supabase redirected here with a code instead of to /auth/callback,
  // forward it to the callback handler
  if (code) {
    redirect(`/auth/callback?code=${encodeURIComponent(code)}`)
  }

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error)}`)
  }

  redirect('/login')
}
