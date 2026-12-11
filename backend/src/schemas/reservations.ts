import { z } from 'zod';
import { OCCASIONS } from '../db/schema.js';
import { dateSchema, nameSchema, optional, partySizeSchema, phoneSchema, requestsSchema, timeSchema } from './common.js';

export const bookingSchema = z.object({
  partySize: partySizeSchema,
  date: dateSchema,
  time: timeSchema,
  guestName: optional(nameSchema),
  guestPhone: optional(phoneSchema),
  occasion: optional(z.enum(OCCASIONS)),
  specialRequests: requestsSchema,
});

export const walkInSchema = z.object({
  source: z.literal('walk_in'),
  partySize: partySizeSchema,
  guestName: nameSchema,
  guestPhone: phoneSchema,
  specialRequests: requestsSchema,
  quotedWaitMin: optional(z.coerce.number().int().min(0).max(600)),
});

export const statusSchema = z.object({
  status: z.enum(['seated', 'completed', 'cancelled', 'no_show']),
  tableId: optional(z.string().max(64)),
});

export const availabilityQuery = z.object({ date: dateSchema, partySize: partySizeSchema });

export const suggestQuery = z
  .object({
    partySize: optional(partySizeSchema),
    reservationId: optional(z.string().max(64)),
    date: optional(dateSchema),
    time: optional(timeSchema),
  })
  .refine((q) => q.partySize !== undefined || q.reservationId !== undefined, 'Give a party size or a reservation');

export const waitQuery = z.object({ partySize: partySizeSchema });

export type BookingInput = z.infer<typeof bookingSchema>;
export type WalkInInput = z.infer<typeof walkInSchema>;
export type StatusInput = z.infer<typeof statusSchema>;
export type SuggestQuery = z.infer<typeof suggestQuery>;
