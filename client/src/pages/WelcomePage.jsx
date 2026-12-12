import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RiskBadge } from '../components/RiskBadge.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

const DEMO_STORAGE_KEY = 'blastradius_demo_v1';

const TIER_WEIGHTS = { critical: 5, standard: 2, low: 1 };

const INITIAL_DEMO_SERVICES = [
  { id: 'auth', name: 'Auth', tier: 'critical', owner: 'Platform', dependsOn: [] },
  { id: 'payments', name: 'Payments', tier: 'critical', owner: 'Billing', dependsOn: ['auth'] },
  { id: 'profile', name: 'Profile', tier: 'standard', owner: 'Identity', dependsOn: ['auth'] },
  { id: 'checkout', name: 'Checkout', tier: 'critical', owner: 'Commerce', dependsOn: ['payments'] },
];

function computeDemoImpact(targetId, services) {
  const byId = new Map(services.map((s) => [s.id, s]));
  const dependents = new Map(services.map((s) => [s.id, []]));
  for (const svc of services) {
    for (const depId of svc.dependsOn) {
      if (dependents.has(depId)) dependents.get(depId).push(svc.id);
    }
  }

  const root = byId.get(targetId);
  if (!root) return null;

  const visited = new Set([targetId]);
  const queue = [{ id: targetId, depth: 0 }];
  const direct = [];
  const indirect = [];

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    for (const nextId of dependents.get(id) || []) {
      if (visited.has(nextId)) continue;
      visited.add(nextId);
      const svc = byId.get(nextId);
      if (!svc) continue;
      if (depth + 1 === 1) direct.push(svc);
      else indirect.push(svc);
      queue.push({ id: nextId, depth: depth + 1 });
    }
  }

  const score =
    (TIER_WEIGHTS[root.tier] || 1) +
    [...direct, ...indirect].reduce((sum, s) => sum + (TIER_WEIGHTS[s.tier] || 1), 0);
  const level = score < 5 ? 'low' : score <= 9 ? 'medium' : 'high';
  return { root, direct, indirect, score, level };
}

function loadDemoState() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return { services: INITIAL_DEMO_SERVICES, deployments: [] };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.services) || parsed.services.length === 0) {
      return { services: INITIAL_DEMO_SERVICES, deployments: [] };
    }
    return {
      services: parsed.services,
      deployments: Array.isArray(parsed.deployments) ? parsed.deployments : [],
    };
  } catch {
    return { services: INITIAL_DEMO_SERVICES, deployments: [] };
  }
}

export function WelcomePage() {
  const { theme, toggleTheme } = useTheme();
  const [demoState, setDemoState] = useState(loadDemoState);
  const [selectedId, setSelectedId] = useState(() => loadDemoState().services[0]?.id || 'auth');
  const [newName, setNewName] = useState('');
  const [newTier, setNewTier] = useState('standard');
  const [newDeps, setNewDeps] = useState(['auth']);
  const [demoVersion, setDemoVersion] = useState('v1.1.0');
  const [reviewMode, setReviewMode] = useState('approver');

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoState));
    } catch {
      // ignore storage quota errors in private mode
    }
  }, [demoState]);

  const impact = computeDemoImpact(selectedId, demoState.services);

  function handleAddDemoService(e) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const id = `${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const nextSvc = {
      id,
      name: trimmed,
      tier: newTier,
      owner: 'Demo Team',
      dependsOn: newDeps,
    };
    setDemoState((prev) => ({ ...prev, services: [...prev.services, nextSvc] }));
    setNewName('');
    setSelectedId(id);
  }

  function handleDemoDeploy(e) {
    e.preventDefault();
    if (!impact) return;
    const status =
      reviewMode === 'peer_first'
        ? 'peer_review'
        : impact.level === 'low'
          ? 'approved'
          : 'pending';
    const entry = {
      id: Date.now().toString(36),
      serviceName: impact.root.name,
      version: demoVersion.trim() || 'v1.0.0',
      score: impact.score,
      level: impact.level,
      status,
      createdAt: new Date().toLocaleTimeString(),
    };
    setDemoState((prev) => ({
      ...prev,
      deployments: [entry, ...prev.deployments].slice(0, 6),
    }));
  }

  function handleResetDemo() {
    const fresh = { services: INITIAL_DEMO_SERVICES, deployments: [] };
    setDemoState(fresh);
    setSelectedId('auth');
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="topbar-brand">
          <img src="/logo.png" alt="BlastRadius" className="brand-logo" />
          <span>BlastRadius</span>
        </Link>
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <a href="#demo-sandbox" className="btn">
            Try Live Demo
          </a>
          <Link to="/login" className="btn btn-primary">
            Sign In / Register
          </Link>
        </div>
      </header>

      <main className="container stack">
        <section className="card stack" style={{ padding: '1.75rem' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="badge badge-role">Release Impact & Approval Gates</span>
            <span className="muted" style={{ fontSize: '0.85rem' }}>
              MERN Stack · Reverse-BFS Risk Engine
            </span>
          </div>
          <h1 className="page-title" style={{ fontSize: '2rem' }}>
            Know what breaks before you deploy.
          </h1>
          <p className="muted" style={{ margin: 0, maxWidth: '720px' }}>
            BlastRadius maps microservice dependencies, calculates the exact downstream
            blast radius before any release, auto-approves low-risk changes, and enforces
            peer-developer + approver gates on risky deployments.
          </p>
          <div className="row">
            <a href="#demo-sandbox" className="btn btn-primary">
              Try Interactive Demo (No Login)
            </a>
            <Link to="/login" className="btn">
              Sign In to Save to Server →
            </Link>
          </div>
        </section>

        <section className="stack">
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>
            Why BlastRadius instead of just GitHub PRs or ticket trackers?
          </h2>
          <div className="grid-3">
            <div className="card stack">
              <strong>1. Cross-Service Graph vs. Single-Repo Diffs</strong>
              <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                GitHub PRs only show code changes inside one repository. BlastRadius
                tracks runtime dependencies across services so you immediately see that
                touching <code>Auth</code> impacts <code>Payments</code>,{' '}
                <code>Profile</code>, and indirectly <code>Checkout</code>.
              </p>
            </div>
            <div className="card stack">
              <strong>2. Deterministic Risk Score vs. Guesswork</strong>
              <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                Instead of manual checklists, reverse-BFS traversal sums tier weights of
                every direct and indirect dependent, auto-approving <code>low</code> risk
                while gating <code>medium</code>/<code>high</code> releases.
              </p>
            </div>
            <div className="card stack">
              <strong>3. Peer + Approver Audit Trail</strong>
              <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                Supports optional peer-developer pre-checks before final approver
                sign-off, blocks self-approval, snapshots impact at request time, and
                exports role-scoped CSV/PDF audit reports.
              </p>
            </div>
          </div>
        </section>

        <section id="demo-sandbox" className="stack">
          <div className="alert alert-info row" style={{ justifyContent: 'space-between' }}>
            <span>
              <strong>Interactive Local Demo:</strong> Changes below are saved in your
              browser&apos;s local cache (<code>localStorage</code>).{' '}
              <Link to="/login">Sign in</Link> to save permanently to MongoDB.
            </span>
            <button type="button" className="btn" onClick={handleResetDemo}>
              Reset Demo
            </button>
          </div>

          <div className="grid-2">
            <div className="card stack">
              <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                1. Demo Services (Click to Inspect)
              </h3>
              <div className="row">
                {demoState.services.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    className={`btn ${selectedId === svc.id ? 'btn-primary' : ''}`}
                    onClick={() => setSelectedId(svc.id)}
                  >
                    {svc.name} ({svc.tier})
                  </button>
                ))}
              </div>

              <form className="stack" onSubmit={handleAddDemoService}>
                <strong style={{ fontSize: '0.92rem' }}>Add a Demo Service</strong>
                <div className="grid-2">
                  <input
                    className="input"
                    placeholder="Service name (e.g. Search)"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                  />
                  <select
                    className="select"
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value)}
                  >
                    <option value="critical">critical (5)</option>
                    <option value="standard">standard (2)</option>
                    <option value="low">low (1)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Depends On</label>
                  <div className="checkbox-list">
                    {demoState.services.map((svc) => (
                      <label key={svc.id} className="checkbox-item">
                        <input
                          type="checkbox"
                          checked={newDeps.includes(svc.id)}
                          onChange={() =>
                            setNewDeps((prev) =>
                              prev.includes(svc.id)
                                ? prev.filter((x) => x !== svc.id)
                                : [...prev, svc.id]
                            )
                          }
                        />
                        <span>{svc.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <button type="submit" className="btn">
                  + Add to Local Demo
                </button>
              </form>
            </div>

            <div className="card stack">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                  2. Live Blast Radius: {impact?.root.name}
                </h3>
                {impact && <RiskBadge value={impact.level} score={impact.score} />}
              </div>

              {impact && (
                <div className="stack" style={{ gap: '0.5rem', fontSize: '0.9rem' }}>
                  <div>
                    <strong>Direct dependents ({impact.direct.length}):</strong>{' '}
                    {impact.direct.length
                      ? impact.direct.map((s) => s.name).join(', ')
                      : 'None'}
                  </div>
                  <div>
                    <strong>Indirect dependents ({impact.indirect.length}):</strong>{' '}
                    {impact.indirect.length
                      ? impact.indirect.map((s) => s.name).join(', ')
                      : 'None'}
                  </div>
                </div>
              )}

              <form className="stack" onSubmit={handleDemoDeploy}>
                <strong style={{ fontSize: '0.92rem' }}>
                  Test Deployment Routing
                </strong>
                <div className="grid-2">
                  <input
                    className="input"
                    value={demoVersion}
                    onChange={(e) => setDemoVersion(e.target.value)}
                    placeholder="v1.1.0"
                  />
                  <select
                    className="select"
                    value={reviewMode}
                    onChange={(e) => setReviewMode(e.target.value)}
                  >
                    <option value="approver">Direct to Approver</option>
                    <option value="peer_first">Peer Developer Check First</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary">
                  Simulate Deployment Request
                </button>
              </form>

              {demoState.deployments.length > 0 && (
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <strong style={{ fontSize: '0.88rem' }}>
                    Local Demo Queue (Cached)
                  </strong>
                  {demoState.deployments.map((d) => (
                    <div
                      key={d.id}
                      className="row"
                      style={{
                        justifyContent: 'space-between',
                        padding: '0.45rem 0.65rem',
                        background: 'var(--surface-muted)',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                      }}
                    >
                      <span>
                        <strong>{d.serviceName}</strong> <code>{d.version}</code> ·{' '}
                        <span className="timestamp">{d.createdAt}</span>
                      </span>
                      <span className="row">
                        <RiskBadge value={d.level} score={d.score} />
                        <RiskBadge value={d.status} />
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
