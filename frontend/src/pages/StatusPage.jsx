/**
 * StatusPage — public diagnostic page at /status.
 *
 * Preserves the Phase 1 WelcomePage (live backend health-check badge)
 * at a stable URL. No authentication required.
 */
import WelcomePage from './WelcomePage'

export default function StatusPage() {
  return <WelcomePage />
}
