import { z } from 'zod';
import { RESTAURANT } from '../config/restaurant.js';
import { isRealDate } from '../services/time.js';

const blankToUndefined = (value: unknown) => (value === '' || value === null ? undefined : value);

export const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema.optional());

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const nameSchema = z.string().trim().min(2, 'Enter at least 2 characters').max(80, 'Keep it under 80 characters');

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine(isRealDate, 'Enter a real calendar date');

export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use the format HH:mm');

export const partySizeSchema = z.coerce
  .number('Enter the number of guests')
  .int('Party size must be a whole number')
  .min(RESTAURANT.minPartySize, 'At least 1 guest')
  .max(RESTAURANT.maxPartySize, 'For more than 10 guests, call us for group events');

export const requestsSchema = optional(z.string().trim().max(300, 'Keep requests under 300 characters'));
