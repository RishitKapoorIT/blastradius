import { Router } from 'express';
import {
  createDeployment,
  listDeployments,
  updateDeploymentStatus,
} from '../controllers/deploymentController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createDeploymentSchema,
  updateDeploymentStatusSchema,
} from '../validators/deployments.js';

const router = Router();

router.use(requireAuth);

router.get('/', listDeployments);
router.post('/', validate(createDeploymentSchema), createDeployment);
router.patch('/:id/status', validate(updateDeploymentStatusSchema), updateDeploymentStatus);

export default router;
