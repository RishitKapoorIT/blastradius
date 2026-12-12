import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid service ID format');

export const createDeploymentSchema = z.object({
  serviceId: objectIdSchema,
  version: z.string().trim().min(1, 'Version is required').max(50),
  summary: z
    .string()
    .trim()
    .max(500, 'Summary must be 500 characters or fewer')
    .optional()
    .default(''),
  reviewMode: z.enum(['approver', 'peer_first']).optional().default('approver'),
});

export const updateDeploymentStatusSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'deployed', 'rolled_back']),
});
