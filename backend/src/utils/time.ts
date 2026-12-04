export function formatIstTimestamp(date: Date = new Date()): string {
  // IST is UTC + 5:30
  const istMs = date.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  return `${ist.toISOString().slice(0, 10)} ${ist.toISOString().slice(11, 16)} IST`;
}

export function formatRelativeTime(createdAtMs: number): string {
  const diffMs = Math.max(0, Date.now() - createdAtMs);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function deriveInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 2);
  return parts || 'ST';
}
