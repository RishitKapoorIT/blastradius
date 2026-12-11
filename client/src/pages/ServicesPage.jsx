import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { servicesApi } from '../api/client.js';
import { RiskBadge } from '../components/RiskBadge.jsx';
import { ServiceForm } from '../components/ServiceForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function ServicesPage() {
  const { user } = useAuth();
  const isDeveloper = user?.role === 'developer';
  const [services, setServices] = useState([]);
  const [search, setSearch] = useState('');
  const [tier, setTier] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingService, setEditingService] = useState(null);

  async function loadServices(currentSearch = search, currentTier = tier) {
    setLoading(true);
    setError('');
    try {
      const data = await servicesApi.list({
        search: currentSearch.trim(),
        tier: currentTier,
      });
      setServices(data.services);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadServices('', '');
  }, []);

  function handleCloseForm() {
    setShowForm(false);
    setEditingService(null);
  }

  function handleSave() {
    handleCloseForm();
    loadServices();
  }

  function handleEdit(svc) {
    setEditingService(svc);
    setShowForm(true);
  }

  async function handleDelete(id, serviceName) {
    setError('');
    try {
      await servicesApi.remove(id);
      await loadServices();
    } catch (err) {
      setError(`Could not delete ${serviceName}: ${err.message}`);
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Services</h1>
          <p className="muted" style={{ margin: '0.25rem 0 0' }}>
            {isDeveloper
              ? 'Register services, map dependencies, and inspect blast radius.'
              : 'Read-only service catalog. Inspect any service to review its blast radius.'}
          </p>
        </div>
        {isDeveloper && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingService(null);
              setShowForm(true);
            }}
          >
            + New Service
          </button>
        )}
      </div>

      {!isDeveloper && (
        <div className="alert alert-info">
          Viewing as <strong>Approver</strong> (read-only). Service creation, editing, and deletion are restricted to developers.
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {showForm && (
        <ServiceForm
          onSave={handleSave}
          onClose={handleCloseForm}
          editingService={editingService}
          services={services}
        />
      )}

      <form
        className="filters-bar"
        onSubmit={(e) => {
          e.preventDefault();
          loadServices(search, tier);
        }}
      >
        <input
          className="input"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, owner, or description..."
          aria-label="Search services"
        />
        <select
          className="select"
          value={tier}
          onChange={(e) => {
            setTier(e.target.value);
            loadServices(search, e.target.value);
          }}
          aria-label="Filter by tier"
        >
          <option value="">All tiers</option>
          <option value="critical">critical</option>
          <option value="standard">standard</option>
          <option value="low">low</option>
        </select>
        <button type="submit" className="btn">
          Search
        </button>
      </form>

      {loading ? (
        <div className="card muted">Loading services...</div>
      ) : services.length === 0 ? (
        <div className="empty-state">
          No services found. Create one above or adjust your filters.
        </div>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Service</th>
                <th>Tier</th>
                <th>Owner</th>
                <th>Depends On</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {services.map((svc) => (
                <tr key={svc._id}>
                  <td>
                    <Link to={`/services/${svc._id}`}>
                      <strong>{svc.name}</strong>
                    </Link>
                    {svc.description && (
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        {svc.description}
                      </div>
                    )}
                  </td>
                  <td>
                    <RiskBadge value={svc.tier} />
                  </td>
                  <td>{svc.owner}</td>
                  <td>
                    {svc.dependsOn?.length
                      ? svc.dependsOn.map((d) => d.name).join(', ')
                      : '—'}
                  </td>
                  <td>
                    <div className="row">
                      <Link to={`/services/${svc._id}`} className="btn">
                        Inspect Impact
                      </Link>
                      {isDeveloper && (
                        <>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => handleEdit(svc)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => handleDelete(svc._id, svc.name)}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}