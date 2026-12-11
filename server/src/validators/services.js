import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid service ID format');

export const createServiceSchema = z.object({
  name: z.string().trim().min(1, 'Service name is required').max(100),
  description: z
    .string()
    .trim()
    .max(500, 'Description must be 500 characters or fewer')
    .optional()
    .default(''),
  owner: z.string().trim().min(1, 'Owner is required').max(100),
  tier: z.enum(['critical', 'standard', 'low']),
  dependsOn: z.array(objectIdSchema).optional().default([]),
});

export const updateServiceSchema = createServiceSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
