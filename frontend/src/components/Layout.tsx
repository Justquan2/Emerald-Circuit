import { Outlet, Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useAuthStore } from '../store/authStore'
import OnlinePlayersPanel from './OnlinePlayersPanel'

export default function Layout() {
  const user = useAuthStore(s => s.user)
  const logout = useAuthStore(s => s.logout)
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 bg-[var(--surface)] shadow-md sticky top-0 z-40">
        <Link to="/" className="text-xl font-bold" style={{ color: 'var(--accent)' }}>
          🎲 Emerald Circuit
        </Link>
        <nav className="hidden md:flex gap-6 text-sm font-medium">
          <Link to="/" className="hover:text-emerald-400">Home</Link>
          <Link to="/leaderboard" className="hover:text-emerald-400">Leaderboard</Link>
          <Link to="/seasons" className="hover:text-emerald-400">Seasons</Link>
          <Link to="/events" className="hover:text-emerald-400">Events</Link>
          {user?.role === 'MASTER_ADMIN' && <Link to="/admin" className="text-yellow-400 hover:text-yellow-300">Admin</Link>}
          {user?.role === 'MODERATOR' && <Link to="/moderator" className="text-blue-400">Mod</Link>}
        </nav>
        <div className="flex items-center gap-3">
          <button onClick={() => setDrawerOpen(true)} className="md:hidden text-emerald-400">👥</button>
          <Link to={`/profile/${user?.playerNumber}`} className="text-sm text-emerald-300 font-mono">
            P#{user?.playerNumber}
          </Link>
          <button onClick={handleLogout} className="text-xs text-gray-400 hover:text-red-400">Logout</button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-y-auto pb-16 md:pb-0">
          <Outlet />
        </main>
        {/* Desktop sidebar */}
        <aside className="hidden md:block w-64 bg-[var(--surface)] border-l border-gray-700 overflow-y-auto">
          <OnlinePlayersPanel />
        </aside>
      </div>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 bg-[var(--surface)] h-full overflow-y-auto shadow-xl">
            <button onClick={() => setDrawerOpen(false)} className="absolute top-3 right-3 text-gray-400 text-xl">✕</button>
            <OnlinePlayersPanel />
          </div>
        </div>
      )}

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--surface)] border-t border-gray-700 flex z-40">
        {[
          { to: '/', icon: '🏠', label: 'Home' },
          { to: '/leaderboard', icon: '🏆', label: 'Rank' },
          { to: '/seasons', icon: '📅', label: 'Season' },
          { to: '/events', icon: '🎯', label: 'Events' },
        ].map(item => (
          <Link key={item.to} to={item.to} className="flex-1 flex flex-col items-center py-2 text-xs text-gray-400 hover:text-emerald-400">
            <span className="text-lg">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  )
}
