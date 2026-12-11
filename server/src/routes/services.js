import { Router } from 'express';
import {
  createService,
  deleteService,
  getService,
  getServiceImpact,
  listServices,
  updateService,
} from '../controllers/serviceController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createServiceSchema, updateServiceSchema } from '../validators/services.js';

const router = Router();

router.use(requireAuth);

router.get('/', listServices);
router.post('/', validate(createServiceSchema), createService);
router.get('/:id', getService);
router.patch('/:id', validate(updateServiceSchema), updateService);
router.delete('/:id', deleteService);
router.get('/:id/impact', getServiceImpact);

export default router;
