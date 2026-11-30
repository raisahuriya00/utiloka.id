'use client'
// src/components/admin/AdminUserActions.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'

interface Props { userId: string; role: string; isSuspended: boolean }

export default function AdminUserActions({ userId, role, isSuspended }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const toggleSuspend = async () => {
    setLoading(true)
    await supabase.from('profiles').update({ is_suspended: !isSuspended }).eq('user_id', userId)
    router.refresh()
    setLoading(false)
  }

  const toggleRole = async () => {
    setLoading(true)
    await supabase.from('profiles').update({ role: role === 'admin' ? 'user' : 'admin' }).eq('user_id', userId)
    router.refresh()
    setLoading(false)
  }

  return (
    <div className="flex gap-1 shrink-0">
      <Button size="sm" variant="ghost" onClick={toggleSuspend} disabled={loading}>
        {isSuspended ? 'Unsuspend' : 'Suspend'}
      </Button>
      <Button size="sm" variant="ghost" onClick={toggleRole} disabled={loading}>
        {role === 'admin' ? 'Remove Admin' : 'Make Admin'}
      </Button>
    </div>
  )
}
