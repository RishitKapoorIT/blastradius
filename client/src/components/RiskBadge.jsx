export function RiskBadge({ value, score }) {
  const normalized = String(value || '').toLowerCase();
  const label = score !== undefined ? `${value} (${score})` : value;
  return <span className={`badge badge-${normalized}`}>{label}</span>;
}
