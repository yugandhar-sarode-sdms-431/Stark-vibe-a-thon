export const RESTAURANT = {
  name: 'Saffron & Sage',
  area: 'Baner, Pune',
  minParty: 1,
  maxParty: 10,
  bookingWindowDays: 30,
  lunchEndsAt: '16:00',
  cleaningBufferMin: 10,
}

export const turnTime = (partySize: number) => (partySize <= 2 ? 75 : partySize <= 4 ? 90 : partySize <= 6 ? 105 : 120)
