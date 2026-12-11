import { computeRisk } from './risk.js';

function buildReverseGraph(allServices) {
  const byId = new Map();
  const dependentsMap = new Map();

  for (const svc of allServices) {
    const id = svc._id.toString();
    byId.set(id, svc);
    if (!dependentsMap.has(id)) {
      dependentsMap.set(id, []);
    }
  }

  for (const svc of allServices) {
    const svcId = svc._id.toString();
    for (const dep of svc.dependsOn || []) {
      const depId = (dep._id ?? dep).toString();
      if (!dependentsMap.has(depId)) {
        dependentsMap.set(depId, []);
      }
      dependentsMap.get(depId).push(svcId);
    }
  }

  return { byId, dependentsMap };
}

function summarizeService(svc) {
  return {
    _id: svc._id,
    name: svc.name,
    tier: svc.tier,
    owner: svc.owner,
  };
}

export function calculateImpact(serviceId, allServices) {
  const rootId = serviceId.toString();
  const { byId, dependentsMap } = buildReverseGraph(allServices);
  const rootService = byId.get(rootId);

  if (!rootService) {
    return null;
  }

  const visited = new Set([rootId]);
  const queue = [{ id: rootId, depth: 0 }];
  const direct = [];
  const indirect = [];

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    const neighbors = dependentsMap.get(id) || [];

    for (const nextId of neighbors) {
      if (visited.has(nextId)) continue;
      visited.add(nextId);

      const nextSvc = byId.get(nextId);
      if (!nextSvc) continue;

      const summary = summarizeService(nextSvc);
      if (depth + 1 === 1) {
        direct.push(summary);
      } else {
        indirect.push(summary);
      }
      queue.push({ id: nextId, depth: depth + 1 });
    }
  }

  const { score, level } = computeRisk(rootService, [...direct, ...indirect]);

  return {
    service: summarizeService(rootService),
    direct,
    indirect,
    score,
    level,
  };
}

export function wouldCreateCycle(serviceId, newDependsOnIds, allServices) {
  const targetId = serviceId.toString();
  const requestedIds = newDependsOnIds.map((id) => id.toString());

  if (requestedIds.includes(targetId)) {
    return true;
  }

  // Any service that already depends on targetId (directly or indirectly)
  // cannot be added to targetId.dependsOn without creating a cycle.
  const impact = calculateImpact(targetId, allServices);
  if (!impact) {
    return false;
  }

  const exposedIds = new Set([
    ...impact.direct.map((s) => s._id.toString()),
    ...impact.indirect.map((s) => s._id.toString()),
  ]);

  return requestedIds.some((depId) => exposedIds.has(depId));
}
