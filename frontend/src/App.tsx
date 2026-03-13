import { Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useAuthStore } from './store/authStore'
import { useThemeStore } from './store/themeStore'

import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import HomePage from './pages/HomePage'
import GamePage from './pages/GamePage'
import LobbyPage from './pages/LobbyPage'
import ProfilePage from './pages/ProfilePage'
import LeaderboardPage from './pages/LeaderboardPage'
import SeasonPage from './pages/SeasonPage'
import EventsPage from './pages/EventsPage'
import AdminPage from './pages/AdminPage'
import ModeratorPage from './pages/ModeratorPage'

function RequireAuth({ children }: { children: React.ReactElement }) {
  const token = useAuthStore((s) => s.token)
  return token ? children : <Navigate to="/login" replace />
}

function RequireAdmin({ children }: { children: React.ReactElement }) {
  const user = useAuthStore((s) => s.user)
  return user?.role === 'MASTER_ADMIN' ? children : <Navigate to="/" replace />
}

function RequireMod({ children }: { children: React.ReactElement }) {
  const user = useAuthStore((s) => s.user)
  return user?.role === 'MODERATOR' || user?.role === 'MASTER_ADMIN' ? children : <Navigate to="/" replace />
}

export default function App() {
  const applyTheme = useThemeStore((s) => s.applyTheme)
  useEffect(() => { applyTheme() }, [applyTheme])

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<HomePage />} />
        <Route path="lobby/:matchId" element={<LobbyPage />} />
        <Route path="game/:matchId" element={<GamePage />} />
        <Route path="profile/:identifier" element={<ProfilePage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="seasons" element={<SeasonPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="admin" element={<RequireAdmin><AdminPage /></RequireAdmin>} />
        <Route path="moderator" element={<RequireMod><ModeratorPage /></RequireMod>} />
      </Route>
    </Routes>
  )
}
