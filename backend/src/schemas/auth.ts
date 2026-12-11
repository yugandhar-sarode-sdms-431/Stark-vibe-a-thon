import { z } from 'zod';
import { nameSchema, optional, phoneSchema } from './common.js';

export const registerSchema = z.object({
  name: nameSchema,
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100, 'Keep it under 100 characters'),
  phone: optional(phoneSchema),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Enter your email'),
  password: z.string().min(1, 'Enter your password'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
