import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import { useAuthStore } from '../store/authStore'

export default function ModeratorPage() {
  const user = useAuthStore(s => s.user)
  const [msg, setMsg] = useState('')

  const { data: perms } = useQuery<Record<string, boolean>>({
    queryKey: ['mod-perms', user?.id],
    queryFn: () => api.get('/admin/moderators').then(r => {
      const found = r.data.find((m: { id: string; moderatorPermission?: Record<string, boolean> }) => m.id === user?.id)
      return found?.moderatorPermission || {}
    })
  })

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-4">
      <h1 className="text-xl font-bold text-blue-400">🛡 Moderator Panel</h1>
      {msg && <div className="bg-blue-900/40 text-blue-300 rounded-lg p-3 text-sm">{msg}</div>}

      <div className="bg-[var(--surface)] rounded-xl p-4">
        <h3 className="font-bold text-gray-300 mb-3">Your Permissions</h3>
        {perms ? (
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(perms).map(([k, v]) => (
              <div key={k} className={`flex items-center gap-2 text-sm p-2 rounded ${v ? 'bg-emerald-900/30 text-emerald-300' : 'bg-gray-800 text-gray-500'}`}>
                <span>{v ? '✓' : '✗'}</span>
                <span>{k.replace(/([A-Z])/g, ' $1').trim()}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 text-sm">Loading permissions...</p>
        )}
      </div>

      {perms?.canCreateEvents && (
        <div className="bg-[var(--surface)] rounded-xl p-4">
          <h3 className="font-bold text-gray-300">Quick Actions</h3>
          <p className="text-sm text-gray-400 mt-2">You can create and manage events.</p>
        </div>
      )}
    </div>
  )
}
