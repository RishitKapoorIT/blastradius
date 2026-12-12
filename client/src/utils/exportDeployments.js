function csvSafeCell(value) {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleString();
}

export function filterDeploymentsForExport(deployments, user) {
  if (!user) return [];
  if (user.role === 'approver') return deployments;
  return deployments.filter((dep) => dep.requestedBy?._id === user.id);
}

export function exportDeploymentsCsv(deployments, user) {
  const rows = filterDeploymentsForExport(deployments, user);
  const headers = [
    'Service',
    'Version',
    'Risk Level',
    'Risk Score',
    'Status',
    'Requested By',
    'Peer Reviewed By',
    'Approved/Rejected By',
    'Requested At',
    'Peer Reviewed At',
    'Approved At',
    'Deployed At',
    'Rolled Back At',
    'Summary',
  ];

  const lines = [
    headers.map(csvSafeCell).join(','),
    ...rows.map((dep) =>
      [
        dep.service?.name || 'Unknown',
        dep.version,
        dep.impact?.level || '',
        dep.impact?.score ?? '',
        dep.status,
        dep.requestedBy?.name || '',
        dep.peerReviewedBy?.name || '',
        dep.approvedBy?.name || '',
        formatDate(dep.createdAt),
        formatDate(dep.peerReviewedAt),
        formatDate(dep.approvedAt),
        formatDate(dep.deployedAt),
        formatDate(dep.rolledBackAt),
        dep.summary || '',
      ]
        .map(csvSafeCell)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `blastradius-${user?.role === 'approver' ? 'all' : 'my'}-deployments.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportDeploymentsPdf(deployments, user) {
  const rows = filterDeploymentsForExport(deployments, user);
  const scopeTitle =
    user?.role === 'approver'
      ? `All Deployments Audit (${rows.length})`
      : `My Deployments Report (${rows.length})`;

  const tableRows = rows
    .map(
      (dep) => `
      <tr>
        <td><strong>${escapeHtml(dep.service?.name || 'Unknown')}</strong> <code>${escapeHtml(dep.version)}</code></td>
        <td>${escapeHtml(dep.impact?.level || '')} (${escapeHtml(dep.impact?.score ?? '')})</td>
        <td>${escapeHtml(dep.status)}</td>
        <td>${escapeHtml(dep.requestedBy?.name || '—')}</td>
        <td>${escapeHtml(dep.peerReviewedBy?.name || '—')}</td>
        <td>${escapeHtml(dep.approvedBy?.name || '—')}</td>
        <td>
          Req: ${escapeHtml(formatDate(dep.createdAt) || '—')}<br/>
          ${dep.deployedAt ? `Deployed: ${escapeHtml(formatDate(dep.deployedAt))}<br/>` : ''}
          ${dep.rolledBackAt ? `Rolled back: ${escapeHtml(formatDate(dep.rolledBackAt))}` : ''}
        </td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>BlastRadius — ${escapeHtml(scopeTitle)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #18181b; padding: 24px; }
    h1 { margin: 0 0 4px; font-size: 20px; }
    p { margin: 0 0 16px; color: #52525b; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #d4d4d8; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #f4f4f5; text-transform: uppercase; font-size: 11px; }
    code { font-family: monospace; background: #f4f4f5; padding: 1px 4px; border-radius: 3px; }
  </style>
</head>
<body>
  <h1>BlastRadius — ${escapeHtml(scopeTitle)}</h1>
  <p>Generated for ${escapeHtml(user?.name)} (${escapeHtml(user?.role)}) on ${escapeHtml(new Date().toLocaleString())}</p>
  <table>
    <thead>
      <tr>
        <th>Service & Version</th>
        <th>Risk</th>
        <th>Status</th>
        <th>Requested By</th>
        <th>Peer Reviewer</th>
        <th>Approver</th>
        <th>Timestamps</th>
      </tr>
    </thead>
    <tbody>
      ${tableRows || '<tr><td colspan="7">No deployments found.</td></tr>'}
    </tbody>
  </table>
</body>
</html>`;

  const printWin = window.open('', '_blank', 'width=1000,height=700');
  if (!printWin) return;
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  printWin.focus();
  printWin.print();
}
