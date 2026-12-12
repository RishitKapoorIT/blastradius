import { useEffect, useState } from 'react';
import { deploymentsApi, servicesApi } from '../api/client.js';

export function ServiceForm({ onSave, onClose, editingService, services }) {
  const [name, setName] = useState('');
  const [owner, setOwner] = useState('');
  const [tier, setTier] = useState('standard');
  const [description, setDescription] = useState('');
  const [dependsOn, setDependsOn] = useState([]);
  const [requestDeploy, setRequestDeploy] = useState(false);
  const [deployVersion, setDeployVersion] = useState('v1.0.0');
  const [deploySummary, setDeploySummary] = useState('');
  const [reviewMode, setReviewMode] = useState('approver');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingService) {
      setName(editingService.name);
      setOwner(editingService.owner);
      setTier(editingService.tier);
      setDescription(editingService.description || '');
      setDependsOn(editingService.dependsOn?.map((d) => d._id) || []);
    } else {
      setName('');
      setOwner('');
      setTier('standard');
      setDescription('');
      setDependsOn([]);
      setRequestDeploy(false);
      setDeployVersion('v1.0.0');
      setDeploySummary('');
      setReviewMode('approver');
    }
    setError('');
  }, [editingService]);

  function toggleDependency(id) {
    setDependsOn((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (editingService) {
        await servicesApi.update(editingService._id, {
          name,
          owner,
          tier,
          description,
          dependsOn,
        });
      } else {
        const created = await servicesApi.create({
          name,
          owner,
          tier,
          description,
          dependsOn,
        });
        if (requestDeploy && created?.service?._id) {
          await deploymentsApi.create({
            serviceId: created.service._id,
            version: deployVersion,
            summary: deploySummary,
            reviewMode,
          });
        }
      }
      onSave();
    } catch (err) {
      const details = err.details?.map((d) => d.message).join(', ');
      setError(details ? `${err.message}: ${details}` : err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card stack" onSubmit={handleSave}>
      {error && (
        <div className="alert alert-error" role="alert">{error}</div>
      )}
      <h2>{editingService ? 'Edit Service' : 'Create Service'}</h2>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="svc-name">Service Name</label>
          <input
            id="svc-name"
            className="input"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Auth"
          />
        </div>
        <div className="field">
          <label htmlFor="svc-owner">Owner / Team</label>
          <input
            id="svc-owner"
            className="input"
            required
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            placeholder="Platform Team"
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="svc-tier">Tier</label>
          <select
            id="svc-tier"
            className="select"
            value={tier}
            onChange={(e) => setTier(e.target.value)}
          >
            <option value="critical">critical (weight 5)</option>
            <option value="standard">standard (weight 2)</option>
            <option value="low">low (weight 1)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="svc-desc">Description</label>
          <input
            id="svc-desc"
            className="input"
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Handles JWT issuance and session checks"
          />
        </div>
      </div>

      {services && services.length > 0 && (
        <div className="field">
          <label>Depends On</label>
          <div className="checkbox-list">
            {services.map((svc) => {
              // Exclude the service being edited from the Depends On list
              const isExcluded =
                editingService && svc._id === editingService._id;
              return (
                <label key={svc._id} className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={dependsOn.includes(svc._id) && !isExcluded}
                    disabled={isExcluded}
                    onChange={() => toggleDependency(svc._id)}
                  />
                  <span>{svc.name}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {!editingService && (
        <div
          className="stack"
          style={{
            padding: '0.85rem',
            background: 'var(--surface-muted)',
            borderRadius: '8px',
            border: '1px solid var(--border)',
          }}
        >
          <label className="checkbox-item" style={{ fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={requestDeploy}
              onChange={(e) => setRequestDeploy(e.target.checked)}
            />
            <span>Also request initial deployment now</span>
          </label>

          {requestDeploy && (
            <div className="grid-3">
              <div className="field">
                <label htmlFor="init-dep-version">Version</label>
                <input
                  id="init-dep-version"
                  className="input"
                  required={requestDeploy}
                  value={deployVersion}
                  onChange={(e) => setDeployVersion(e.target.value)}
                  placeholder="v1.0.0"
                />
              </div>
              <div className="field">
                <label htmlFor="init-dep-mode">Approval Routing</label>
                <select
                  id="init-dep-mode"
                  className="select"
                  value={reviewMode}
                  onChange={(e) => setReviewMode(e.target.value)}
                >
                  <option value="approver">Direct to Approver</option>
                  <option value="peer_first">Peer Developer Check First</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="init-dep-summary">Summary</label>
                <input
                  id="init-dep-summary"
                  className="input"
                  maxLength={500}
                  value={deploySummary}
                  onChange={(e) => setDeploySummary(e.target.value)}
                  placeholder="Initial release"
                />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : editingService ? 'Update' : 'Create Service'}
        </button>
        <button
          type="button"
          className="btn"
          onClick={onClose}
          style={{ marginLeft: '0.5rem', background: 'none', border: 'none', cursor: 'pointer' }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
