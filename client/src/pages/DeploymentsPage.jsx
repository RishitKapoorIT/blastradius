import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deploymentsApi } from '../api/client.js';
import { RiskBadge } from '../components/RiskBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function DeploymentsPage() {
  const { user } = useAuth();
  const [deployments, setDeployments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  async function loadDeployments(status = statusFilter) {
    setLoading(true);
    setError('');
    try {
      const data = await deploymentsApi.list({ status });
      setDeployments(data.deployments);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDeployments('');
  }, []);

  async function handleTransition(id, nextStatus) {
    setBusyId(id);
    setError('');
    try {
      await deploymentsApi.updateStatus(id, nextStatus);
      await loadDeployments();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Deployments</h1>
          <p className="muted" style={{ margin: '0.25rem 0 0' }}>
            Review blast-radius snapshots, approve gated changes, and track rollouts.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="filters-bar">
        <select
          className="select"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            loadDeployments(e.target.value);
          }}
          aria-label="Filter deployments by status"
        >
          <option value="">All statuses</option>
          <option value="pending">pending</option>
          <option value="approved">approved</option>
          <option value="rejected">rejected</option>
          <option value="deployed">deployed</option>
          <option value="rolled_back">rolled_back</option>
        </select>
      </div>

      {loading ? (
        <div className="card muted">Loading deployments...</div>
      ) : deployments.length === 0 ? (
        <div className="empty-state">
          No deployments yet. Open a service in <Link to="/services">Services</Link> to
          request one.
        </div>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Service & Version</th>
                <th>Risk Snapshot</th>
                <th>Status</th>
                <th>Requested / Approved By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {deployments.map((dep) => {
                const isSelf = dep.requestedBy?._id === user?.id;
                const canApprove =
                  dep.status === 'pending' && user?.role === 'approver' && !isSelf;

                return (
                  <tr key={dep._id}>
                    <td>
                      <div>
                        <Link to={`/services/${dep.service?._id}`}>
                          <strong>{dep.service?.name || 'Unknown'}</strong>
                        </Link>{' '}
                        <code>{dep.version}</code>
                      </div>
                      {dep.summary && (
                        <div className="muted" style={{ fontSize: '0.82rem' }}>
                          {dep.summary}
                        </div>
                      )}
                    </td>
                    <td>
                      <RiskBadge
                        value={dep.impact?.level}
                        score={dep.impact?.score}
                      />
                      <div className="muted" style={{ fontSize: '0.8rem', marginTop: 4 }}>
                        Direct: {dep.impact?.direct?.length || 0} · Indirect:{' '}
                        {dep.impact?.indirect?.length || 0}
                      </div>
                    </td>
                    <td>
                      <RiskBadge value={dep.status} />
                    </td>
                    <td>
                      <div>Req: {dep.requestedBy?.name || '—'}</div>
                      {dep.approvedBy && (
                        <div className="muted" style={{ fontSize: '0.82rem' }}>
                          By: {dep.approvedBy.name}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="row">
                        {canApprove && (
                          <>
                            <button
                              type="button"
                              className="btn btn-success"
                              disabled={busyId === dep._id}
                              onClick={() => handleTransition(dep._id, 'approved')}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger"
                              disabled={busyId === dep._id}
                              onClick={() => handleTransition(dep._id, 'rejected')}
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {dep.status === 'pending' && user?.role === 'approver' && isSelf && (
                          <span className="muted" style={{ fontSize: '0.8rem' }}>
                            Self-approval blocked
                          </span>
                        )}

                        {dep.status === 'approved' && (
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={busyId === dep._id}
                            onClick={() => handleTransition(dep._id, 'deployed')}
                          >
                            Mark Deployed
                          </button>
                        )}

                        {dep.status === 'deployed' && (
                          <button
                            type="button"
                            className="btn btn-danger"
                            disabled={busyId === dep._id}
                            onClick={() => handleTransition(dep._id, 'rolled_back')}
                          >
                            Roll Back
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
