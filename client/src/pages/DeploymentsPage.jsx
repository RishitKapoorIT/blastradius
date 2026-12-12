import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deploymentsApi } from '../api/client.js';
import { RiskBadge } from '../components/RiskBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  exportDeploymentsCsv,
  exportDeploymentsPdf,
} from '../utils/exportDeployments.js';

function formatTime(value) {
  if (!value) return null;
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DeploymentsPage() {
  const { user } = useAuth();
  const isApprover = user?.role === 'approver';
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
            {isApprover
              ? 'Approve or reject pending releases, and deploy or roll back approved changes.'
              : 'Complete peer developer reviews, track approvals, deploy releases, or roll back.'}
          </p>
        </div>
        <div className="row">
          <button
            type="button"
            className="btn"
            disabled={deployments.length === 0}
            onClick={() => exportDeploymentsCsv(deployments, user)}
          >
            {isApprover ? 'Export All CSV' : 'Export My CSV'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={deployments.length === 0}
            onClick={() => exportDeploymentsPdf(deployments, user)}
          >
            {isApprover ? 'Save All PDF' : 'Save My PDF'}
          </button>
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
          <option value="peer_review">peer_review</option>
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
                <th>Review Trail</th>
                <th>Timestamps</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {deployments.map((dep) => {
                const isSelf = dep.requestedBy?._id === user?.id;
                const canPeerReview =
                  dep.status === 'peer_review' && !isApprover && !isSelf;
                const canApprove = dep.status === 'pending' && isApprover && !isSelf;
                const requestedTime = formatTime(dep.createdAt);
                const deployedTime = formatTime(dep.deployedAt);
                const rolledBackTime = formatTime(dep.rolledBackAt);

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
                      {dep.peerReviewedBy && (
                        <div className="muted" style={{ fontSize: '0.82rem' }}>
                          Peer: {dep.peerReviewedBy.name}
                        </div>
                      )}
                      {dep.approvedBy && (
                        <div className="muted" style={{ fontSize: '0.82rem' }}>
                          Approver: {dep.approvedBy.name}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="timestamp">Req: {requestedTime || '—'}</div>
                      {deployedTime && (
                        <div className="timestamp">Deployed: {deployedTime}</div>
                      )}
                      {rolledBackTime && (
                        <div className="timestamp">Rolled back: {rolledBackTime}</div>
                      )}
                    </td>
                    <td>
                      <div className="row">
                        {canPeerReview && (
                          <>
                            <button
                              type="button"
                              className="btn btn-success"
                              disabled={busyId === dep._id}
                              onClick={() => handleTransition(dep._id, 'pending')}
                            >
                              Peer Approve → Approver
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

                        {dep.status === 'peer_review' && !isApprover && isSelf && (
                          <span className="muted" style={{ fontSize: '0.8rem' }}>
                            Awaiting peer developer
                          </span>
                        )}

                        {dep.status === 'peer_review' && isApprover && (
                          <span className="muted" style={{ fontSize: '0.8rem' }}>
                            In peer review
                          </span>
                        )}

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

                        {dep.status === 'pending' && isApprover && isSelf && (
                          <span className="muted" style={{ fontSize: '0.8rem' }}>
                            Self-approval blocked
                          </span>
                        )}

                        {dep.status === 'pending' && !isApprover && (
                          <span className="muted" style={{ fontSize: '0.8rem' }}>
                            Awaiting approver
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
