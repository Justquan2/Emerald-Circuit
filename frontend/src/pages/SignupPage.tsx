import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../lib/api'
import { useAuthStore } from '../store/authStore'

export default function SignupPage() {
  const [form, setForm] = useState({ email: '', displayName: '', password: '', discordHandle: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const setAuth = useAuthStore(s => s.setAuth)
  const navigate = useNavigate()

  const setField = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/signup', form)
      setAuth(data.user, data.token)
      navigate('/')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setError(e.response?.data?.error || 'Signup failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold" style={{ color: 'var(--accent)' }}>🎲 Emerald Circuit</h1>
          <p className="text-gray-400 mt-2">Create your account</p>
        </div>
        <form onSubmit={handleSubmit} className="bg-[var(--surface)] rounded-xl p-6 space-y-4 shadow-xl">
          {[
            { key: 'email', label: 'Email', type: 'email', required: true },
            { key: 'displayName', label: 'Display Name (permanent)', type: 'text', required: true },
            { key: 'password', label: 'Password', type: 'password', required: true },
            { key: 'discordHandle', label: 'Discord Handle (optional)', type: 'text', required: false },
          ].map(f => (
            <div key={f.key}>
              <label className="text-sm text-gray-300 block mb-1">{f.label}</label>
              <input type={f.type} value={(form as Record<string, string>)[f.key]} onChange={e => setField(f.key, e.target.value)}
                required={f.required}
                className="w-full bg-gray-800 rounded-lg px-3 py-2 text-white border border-gray-600 focus:border-emerald-500 focus:outline-none" />
            </div>
          ))}
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full py-2 rounded-lg font-bold text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}>
            {loading ? 'Creating account...' : 'Sign Up'}
          </button>
          <p className="text-center text-sm text-gray-400">
            Have an account? <Link to="/login" className="text-emerald-400">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  )
}
