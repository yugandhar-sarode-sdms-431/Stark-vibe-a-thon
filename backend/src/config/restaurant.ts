export const RESTAURANT = {
  name: 'Saffron & Sage',
  area: 'Baner, Pune',
  openMin: 12 * 60,
  closeMin: 23 * 60,
  slotMin: 15,
  bufferMin: 10,
  minPartySize: 1,
  maxPartySize: 10,
  bookingWindowDays: 30,
  lateAfterMin: 15,
  reservedSoonMin: 30,
} as const;

export function turnTime(partySize: number): number {
  if (partySize <= 2) return 75;
  if (partySize <= 4) return 90;
  if (partySize <= 6) return 105;
  return 120;
}

export const lastSeating = (partySize: number) => RESTAURANT.closeMin - turnTime(partySize);
