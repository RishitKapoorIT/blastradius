import mongoose from 'mongoose';
import { Deployment } from '../models/Deployment.js';
import { Service } from '../models/Service.js';
import { calculateImpact } from '../services/impact.js';

const ALLOWED_TRANSITIONS = {
  peer_review: ['pending', 'rejected'],
  pending: ['approved', 'rejected'],
  approved: ['deployed'],
  deployed: ['rolled_back'],
  rejected: [],
  rolled_back: [],
};

const VALID_STATUSES = [
  'peer_review',
  'pending',
  'approved',
  'rejected',
  'deployed',
  'rolled_back',
];

function httpError(status, message, details = []) {
  const err = new Error(message);
  err.status = status;
  err.details = details;
  return err;
}

function populateDeployment(query) {
  return query
    .populate('service', 'name tier owner')
    .populate('requestedBy', 'name role')
    .populate('peerReviewedBy', 'name role')
    .populate('approvedBy', 'name role');
}

function toImpactSnapshot(impact) {
  return {
    direct: impact.direct.map((s) => ({ _id: s._id, name: s.name, tier: s.tier })),
    indirect: impact.indirect.map((s) => ({ _id: s._id, name: s.name, tier: s.tier })),
    score: impact.score,
    level: impact.level,
  };
}

export async function listDeployments(req, res, next) {
  try {
    const filter = {};
    const { status, service } = req.query;

    if (status && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }

    if (service) {
      if (!mongoose.Types.ObjectId.isValid(service)) {
        return next(httpError(400, 'Invalid service ID'));
      }
      filter.service = service;
    }

    const deployments = await populateDeployment(
      Deployment.find(filter).sort({ createdAt: -1 })
    );

    return res.status(200).json({ deployments });
  } catch (error) {
    return next(error);
  }
}

export async function createDeployment(req, res, next) {
  try {
    const { serviceId, version, summary, reviewMode } = req.body;

    const allServices = await Service.find()
      .select('_id name tier owner dependsOn')
      .lean();

    const impact = calculateImpact(serviceId, allServices);
    if (!impact) {
      return next(httpError(404, 'Service not found'));
    }

    const initialStatus =
      reviewMode === 'peer_first'
        ? 'peer_review'
        : impact.level === 'low'
          ? 'approved'
          : 'pending';

    const created = await Deployment.create({
      service: serviceId,
      version,
      summary,
      requestedBy: req.user._id,
      approvedAt: initialStatus === 'approved' ? new Date() : null,
      status: initialStatus,
      impact: toImpactSnapshot(impact),
    });

    const deployment = await populateDeployment(Deployment.findById(created._id));
    return res.status(201).json({ deployment });
  } catch (error) {
    return next(error);
  }
}

export async function updateDeploymentStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status: nextStatus } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(httpError(400, 'Invalid deployment ID'));
    }

    const deployment = await Deployment.findById(id);
    if (!deployment) {
      return next(httpError(404, 'Deployment not found'));
    }

    const allowedNext = ALLOWED_TRANSITIONS[deployment.status] || [];
    if (!allowedNext.includes(nextStatus)) {
      return next(
        httpError(
          409,
          `Cannot transition deployment from '${deployment.status}' to '${nextStatus}'`
        )
      );
    }

    const updateFields = { status: nextStatus };

    if (deployment.status === 'peer_review') {
      if (req.user.role !== 'developer') {
        return next(httpError(403, 'Only peer developers can review this deployment'));
      }
      if (deployment.requestedBy.toString() === req.user._id.toString()) {
        return next(
          httpError(403, 'Requesters cannot peer-review their own deployment')
        );
      }
      updateFields.peerReviewedBy = req.user._id;
      updateFields.peerReviewedAt = new Date();
    } else if (nextStatus === 'approved' || nextStatus === 'rejected') {
      if (req.user.role !== 'approver') {
        return next(httpError(403, 'Only approvers can approve or reject deployments'));
      }
      if (deployment.requestedBy.toString() === req.user._id.toString()) {
        return next(
          httpError(403, 'Requesters cannot approve or reject their own deployment')
        );
      }
      updateFields.approvedBy = req.user._id;
      if (nextStatus === 'approved') {
        updateFields.approvedAt = new Date();
      }
    }

    if (nextStatus === 'deployed' || nextStatus === 'rolled_back') {
      const isRequester = deployment.requestedBy.toString() === req.user._id.toString();
      if (req.user.role !== 'approver' && !isRequester) {
        return next(
          httpError(403, 'Only the requester or an approver can deploy or roll back')
        );
      }
    }

    if (nextStatus === 'deployed') {
      updateFields.deployedAt = new Date();
    } else if (nextStatus === 'rolled_back') {
      updateFields.rolledBackAt = new Date();
    }

    const updated = await Deployment.findOneAndUpdate(
      { _id: id, status: deployment.status },
      { $set: updateFields },
      { new: true }
    );

    if (!updated) {
      return next(
        httpError(409, 'Deployment status was already updated by another request')
      );
    }

    const populated = await populateDeployment(Deployment.findById(updated._id));
    return res.status(200).json({ deployment: populated });
  } catch (error) {
    return next(error);
  }
}
