import { z } from 'zod';
import { ROLES, TABLE_STATES, ZONES } from '../db/schema.js';

export const tableSchema = z.object({
  label: z.string().trim().min(1, 'Label is required').max(12, 'Keep labels under 12 characters'),
  zone: z.enum(ZONES),
  capacity: z.coerce.number().int('Capacity must be a whole number').min(2, 'Tables seat at least 2').max(12, 'Tables seat at most 12'),
  state: z.enum(TABLE_STATES).optional(),
  notes: z.string().trim().max(200, 'Keep notes under 200 characters').optional(),
});

export const tableStateSchema = z.object({ state: z.enum(TABLE_STATES) });

export const userRoleSchema = z.object({ role: z.enum(ROLES) });
