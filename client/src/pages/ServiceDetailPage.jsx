import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deploymentsApi, servicesApi } from '../api/client.js';
import { RiskBadge } from '../components/RiskBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isDeveloper = user?.role === 'developer';

  const [service, setService] = useState(null);
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [version, setVersion] = useState('');
  const [summary, setSummary] = useState('');
  const [reviewMode, setReviewMode] = useState('approver');
  const [deploying, setDeploying] = useState(false);
  const [deployMsg, setDeployMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([servicesApi.get(id), servicesApi.impact(id)])
      .then(([svcData, impactData]) => {
        if (!active) return;
        setService(svcData.service);
        setImpact(impactData.impact);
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
  }, [id]);

  async function handleRequestDeployment(e) {
    e.preventDefault();
    setDeploying(true);
    setError('');
    setDeployMsg('');
    try {
      const data = await deploymentsApi.create({
        serviceId: id,
        version,
        summary,
        reviewMode,
      });
      setVersion('');
      setSummary('');
      setDeployMsg(
        `Deployment ${data.deployment.version} created with status "${data.deployment.status}".`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setDeploying(false);
    }
  }

  if (loading) {
    return <div className="card muted">Loading service impact...</div>;
  }

  if (error && !service) {
    return (
      <div className="stack">
        <div className="alert alert-error">{error}</div>
        <Link to="/services" className="btn">
          Back to Services
        </Link>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div className="row">
          <Link to="/services" className="btn">
            ← Services
          </Link>
          <h1 className="page-title">{service?.name}</h1>
          <RiskBadge value={service?.tier} />
        </div>
        {impact && <RiskBadge value={impact.level} score={impact.score} />}
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {deployMsg && (
        <div className="alert alert-success row" role="status">
          <span>{deployMsg}</span>
          <button
            type="button"
            className="btn"
            onClick={() => navigate('/deployments')}
          >
            View Deployments
          </button>
        </div>
      )}

      <div className="grid-2">
        <div className="card stack">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Service Details</h2>
          <div>
            <strong>Owner:</strong> {service?.owner}
          </div>
          <div>
            <strong>Description:</strong>{' '}
            {service?.description || <span className="muted">None</span>}
          </div>
          <div>
            <strong>Depends On ({service?.dependsOn?.length || 0}):</strong>
            {service?.dependsOn?.length ? (
              <ul>
                {service.dependsOn.map((dep) => (
                  <li key={dep._id}>
                    <Link to={`/services/${dep._id}`}>{dep.name}</Link>{' '}
                    <span className="muted">({dep.tier})</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No upstream dependencies.</p>
            )}
          </div>
        </div>

        <div className="card stack">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
            Blast Radius Impact (Score {impact?.score})
          </h2>
          <div>
            <strong>Direct Dependents ({impact?.direct?.length || 0}):</strong>
            {impact?.direct?.length ? (
              <ul>
                {impact.direct.map((svc) => (
                  <li key={svc._id}>
                    <Link to={`/services/${svc._id}`}>{svc.name}</Link>{' '}
                    <RiskBadge value={svc.tier} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No direct dependents.</p>
            )}
          </div>
          <div>
            <strong>Indirect Dependents ({impact?.indirect?.length || 0}):</strong>
            {impact?.indirect?.length ? (
              <ul>
                {impact.indirect.map((svc) => (
                  <li key={svc._id}>
                    <Link to={`/services/${svc._id}`}>{svc.name}</Link>{' '}
                    <RiskBadge value={svc.tier} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No indirect dependents.</p>
            )}
          </div>
        </div>
      </div>

      {isDeveloper ? (
        <form className="card stack" onSubmit={handleRequestDeployment}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Request Deployment</h2>
          <div className="grid-3">
            <div className="field">
              <label htmlFor="dep-version">Version</label>
              <input
                id="dep-version"
                className="input"
                required
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="v1.4.0"
              />
            </div>
            <div className="field">
              <label htmlFor="dep-mode">Approval Routing</label>
              <select
                id="dep-mode"
                className="select"
                value={reviewMode}
                onChange={(e) => setReviewMode(e.target.value)}
              >
                <option value="approver">Direct to Approver</option>
                <option value="peer_first">Peer Developer Check First</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="dep-summary">Change Summary</label>
              <input
                id="dep-summary"
                className="input"
                maxLength={500}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Update token TTL validation"
              />
            </div>
          </div>
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={deploying}>
              {deploying ? 'Submitting...' : 'Submit Deployment Request'}
            </button>
            <span className="muted" style={{ fontSize: '0.85rem' }}>
              {reviewMode === 'peer_first'
                ? 'Starts in Peer Review so another developer checks it before going to an Approver.'
                : impact?.level === 'low'
                  ? 'Low risk: will be auto-approved.'
                  : 'Medium/High risk: requires an approver before deployment.'}
            </span>
          </div>
        </form>
      ) : (
        <div className="alert alert-info">
          Signed in as <strong>Approver</strong>. Review pending deployment requests for this service on the{' '}
          <Link to="/deployments">Deployments</Link> page.
        </div>
      )}
    </div>
  );
}
