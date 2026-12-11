import mongoose from 'mongoose';
import { Service } from '../models/Service.js';
import { calculateImpact, wouldCreateCycle } from '../services/impact.js';

function httpError(status, message, details = []) {
  const err = new Error(message);
  err.status = status;
  err.details = details;
  return err;
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function validateDependencies(serviceId, dependsOnIds) {
  const uniqueIds = new Set(dependsOnIds);
  if (uniqueIds.size !== dependsOnIds.length) {
    throw httpError(400, 'Duplicate dependencies are not allowed');
  }

  if (dependsOnIds.length === 0) {
    return;
  }

  const existing = await Service.find({ _id: { $in: dependsOnIds } })
    .select('_id')
    .lean();

  if (existing.length !== dependsOnIds.length) {
    throw httpError(400, 'One or more referenced dependencies do not exist');
  }

  if (serviceId) {
    const allServices = await Service.find().select('_id name tier owner dependsOn').lean();
    if (wouldCreateCycle(serviceId, dependsOnIds, allServices)) {
      throw httpError(409, 'Dependency cycle detected');
    }
  }
}

export async function listServices(req, res, next) {
  try {
    const filter = {};
    const { search, tier } = req.query;

    if (tier && ['critical', 'standard', 'low'].includes(tier)) {
      filter.tier = tier;
    }

    if (search && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: pattern }, { owner: pattern }, { description: pattern }];
    }

    const services = await Service.find(filter)
      .populate('dependsOn', 'name tier owner')
      .sort({ name: 1 });

    return res.status(200).json({ services });
  } catch (error) {
    return next(error);
  }
}

export async function createService(req, res, next) {
  try {
    const { name, description, owner, tier, dependsOn } = req.body;

    const existing = await Service.findOne({ name });
    if (existing) {
      return next(httpError(409, 'A service with this name already exists'));
    }

    await validateDependencies(null, dependsOn);

    const created = await Service.create({
      name,
      description,
      owner,
      tier,
      dependsOn,
    });

    const populated = await Service.findById(created._id).populate(
      'dependsOn',
      'name tier owner'
    );
    return res.status(201).json({ service: populated });
  } catch (error) {
    if (error.code === 11000) {
      return next(httpError(409, 'A service with this name already exists'));
    }
    return next(error);
  }
}

export async function getService(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(httpError(400, 'Invalid service ID'));
    }

    const service = await Service.findById(id).populate('dependsOn', 'name tier owner');
    if (!service) {
      return next(httpError(404, 'Service not found'));
    }

    return res.status(200).json({ service });
  } catch (error) {
    return next(error);
  }
}

export async function updateService(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(httpError(400, 'Invalid service ID'));
    }

    const service = await Service.findById(id);
    if (!service) {
      return next(httpError(404, 'Service not found'));
    }

    if (req.body.name && req.body.name !== service.name) {
      const duplicate = await Service.findOne({
        name: req.body.name,
        _id: { $ne: id },
      });
      if (duplicate) {
        return next(httpError(409, 'A service with this name already exists'));
      }
    }

    if (req.body.dependsOn !== undefined) {
      await validateDependencies(id, req.body.dependsOn);
    }

    Object.assign(service, req.body);
    await service.save();

    const populated = await Service.findById(id).populate('dependsOn', 'name tier owner');
    return res.status(200).json({ service: populated });
  } catch (error) {
    if (error.code === 11000) {
      return next(httpError(409, 'A service with this name already exists'));
    }
    return next(error);
  }
}

export async function deleteService(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(httpError(400, 'Invalid service ID'));
    }

    const service = await Service.findById(id);
    if (!service) {
      return next(httpError(404, 'Service not found'));
    }

    const hasDependents = await Service.exists({ dependsOn: id });
    if (hasDependents) {
      return next(
        httpError(409, 'Cannot delete service while other services depend on it')
      );
    }

    const DeploymentModel = mongoose.models.Deployment;
    if (DeploymentModel) {
      const hasDeployments = await DeploymentModel.exists({ service: id });
      if (hasDeployments) {
        return next(
          httpError(409, 'Cannot delete service with existing deployments')
        );
      }
    }

    await service.deleteOne();
    return res.status(200).json({ message: 'Service deleted' });
  } catch (error) {
    return next(error);
  }
}

export async function getServiceImpact(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(httpError(400, 'Invalid service ID'));
    }

    const allServices = await Service.find()
      .select('_id name tier owner dependsOn')
      .lean();

    const impact = calculateImpact(id, allServices);
    if (!impact) {
      return next(httpError(404, 'Service not found'));
    }

    return res.status(200).json({ impact });
  } catch (error) {
    return next(error);
  }
}
