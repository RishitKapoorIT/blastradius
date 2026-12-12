import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deploymentsApi, servicesApi } from '../api/client.js';
import { RiskBadge } from '../components/RiskBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function formatTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OverviewPage() {
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([servicesApi.list(), deploymentsApi.list()])
      .then(([svcData, depData]) => {
        if (!active) return;
        setServices(svcData.services);
        setDeployments(depData.deployments);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const isApprover = user?.role === 'approver';
  const criticalCount = services.filter((s) => s.tier === 'critical').length;
  const pendingList = deployments.filter((d) => d.status === 'pending');
  const actionableReviews = pendingList.filter((d) => d.requestedBy?._id !== user?.id);
  const deployedCount = deployments.filter((d) => d.status === 'deployed').length;
  const recentDeployments = deployments.slice(0, 5);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="muted" style={{ margin: '0.25rem 0 0' }}>
            Track service dependencies, estimate release blast radius, and gate risky deployments.
          </p>
        </div>
      </div>

      <div className="role-banner">
        <div>
          <strong>
            Signed in as {user?.name} ({isApprover ? 'Approver' : 'Developer'})
          </strong>
          <div className="muted" style={{ fontSize: '0.9rem', marginTop: '0.2rem' }}>
            {isApprover
              ? 'Your role: inspect service blast radius (read-only), approve or reject pending releases, and execute or roll back deployments.'
              : 'Your role: register or edit services and dependencies, inspect blast radius, request deployments, and deploy or roll back approved releases.'}
          </div>
        </div>
        <div className="row">
          <Link to="/services" className="btn">
            {isApprover ? 'Inspect Services' : 'Manage Services'}
          </Link>
          <Link to="/deployments" className="btn btn-primary">
            {isApprover
              ? `Review Queue (${actionableReviews.length})`
              : 'View Deployments'}
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card muted">Loading workspace overview...</div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Registered Services</div>
              <div className="stat-value">{services.length}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Critical Tier</div>
              <div className="stat-value">{criticalCount}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Pending Approval</div>
              <div className="stat-value">{pendingList.length}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Live Deployed</div>
              <div className="stat-value">{deployedCount}</div>
            </div>
          </div>

          <div className="grid-3">
            <div className="card stack">
              <div>
                <span className="step-num">1</span>
                <strong>Map Dependencies</strong>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                Register microservices with their tier and upstream dependencies without cycles.
              </p>
              <div>
                <Link to="/services">Open Services →</Link>
              </div>
            </div>

            <div className="card stack">
              <div>
                <span className="step-num">2</span>
                <strong>Check Blast Radius</strong>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                Reverse-BFS calculates every direct and indirect dependent and computes risk.
              </p>
              <div>
                <Link to="/services">Pick a Service →</Link>
              </div>
            </div>

            <div className="card stack">
              <div>
                <span className="step-num">3</span>
                <strong>Gate & Deploy</strong>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                Low-risk changes auto-approve; medium/high changes require peer approver sign-off.
              </p>
              <div>
                <Link to="/deployments">Open Deployments →</Link>
              </div>
            </div>
          </div>

          <div className="card stack">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Recent Deployments</h2>
              <Link to="/deployments">See all →</Link>
            </div>

            {recentDeployments.length === 0 ? (
              <div className="muted">No deployments recorded yet.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Risk</th>
                      <th>Status</th>
                      <th>Requested</th>
                      <th>Deployed At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentDeployments.map((dep) => (
                      <tr key={dep._id}>
                        <td>
                          <Link to={`/services/${dep.service?._id}`}>
                            <strong>{dep.service?.name || 'Unknown'}</strong>
                          </Link>{' '}
                          <code>{dep.version}</code>
                        </td>
                        <td>
                          <RiskBadge value={dep.impact?.level} score={dep.impact?.score} />
                        </td>
                        <td>
                          <RiskBadge value={dep.status} />
                        </td>
                        <td className="timestamp">{formatTime(dep.createdAt)}</td>
                        <td className="timestamp">{formatTime(dep.deployedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
