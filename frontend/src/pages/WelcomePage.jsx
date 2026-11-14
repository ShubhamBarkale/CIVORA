import { useEffect, useState } from 'react'
import { Building2 } from 'lucide-react'
import api from '../services/api'
import StatusBadge from '../components/StatusBadge'

/**
 * WelcomePage — the entry screen for Part 1.
 * Calls GET /api/health/ and displays the actual response.
 * Never shows a hardcoded "connected" message.
 */
export default function WelcomePage() {
  const [apiStatus, setApiStatus] = useState('checking')
  const [apiMessage, setApiMessage] = useState('')

  useEffect(() => {
    api.get('/api/health/')
      .then(({ data }) => {
        setApiStatus('connected')
        setApiMessage(data.message)
      })
      .catch(() => {
        setApiStatus('error')
        setApiMessage('Could not reach the backend. Is it running on port 8000?')
      })
  }, [])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4"
         style={{ backgroundColor: 'var(--color-bg)' }}>

      {/* Card */}
      <div className="card w-full max-w-md text-center">

        {/* Logo mark */}
        <div className="flex justify-center mb-5">
          <div className="w-14 h-14 rounded-xl flex items-center justify-center"
               style={{ backgroundColor: 'var(--color-primary)' }}>
            <Building2 size={28} color="#ffffff" strokeWidth={1.75} />
          </div>
        </div>

        {/* Title */}
        <h1 className="text-3xl font-bold tracking-tight mb-1"
            style={{ color: 'var(--color-primary)' }}>
          CIVORA
        </h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-text-muted)' }}>
          Municipal Management Platform
        </p>

        {/* Divider */}
        <hr style={{ borderColor: 'var(--color-border)' }} className="mb-5" />

        {/* Backend connection */}
        <div className="text-left">
          <p className="text-xs font-semibold uppercase tracking-wider mb-2"
             style={{ color: 'var(--color-text-muted)' }}>
            Backend API
          </p>
          <StatusBadge status={apiStatus} message={apiMessage} />
        </div>

        {/* Footer */}
        <p className="mt-8 text-xs" style={{ color: 'var(--color-text-muted)' }}>
          Part 1 — Project Foundation
        </p>
      </div>
    </div>
  )
}
