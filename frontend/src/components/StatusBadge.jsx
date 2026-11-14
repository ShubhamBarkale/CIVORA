/**
 * StatusBadge — displays a coloured dot + label for connection state.
 * status: 'checking' | 'connected' | 'error'
 */
export default function StatusBadge({ status, message }) {
  const styles = {
    checking: {
      dot: 'bg-amber-400 animate-pulse',
      text: 'text-amber-700',
      label: 'Checking…',
    },
    connected: {
      dot: 'bg-green-500',
      text: 'text-green-700',
      label: 'Connected',
    },
    error: {
      dot: 'bg-red-500',
      text: 'text-red-700',
      label: 'Unreachable',
    },
  }

  const s = styles[status] ?? styles.checking

  return (
    <div className="flex items-center gap-2 text-sm font-medium">
      <span className={`w-2.5 h-2.5 rounded-full ${s.dot}`} />
      <span className={s.text}>{s.label}</span>
      {message && (
        <span className="text-slate-500 font-normal">— {message}</span>
      )}
    </div>
  )
}
