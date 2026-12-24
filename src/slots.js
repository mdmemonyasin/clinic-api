// Small helpers for dates and times. You don't need to change this file.
// A slot is a 30-minute visit. The first starts at 09:00 and the last at 16:30.
// Slots are plain text, like "2027-01-05T10:00".

/** Is this text a date like "2027-01-05"? */
export function isDate(text) {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const day = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(text);
}

/** All 16 slots of one date: ["2027-01-05T09:00", "2027-01-05T09:30", ...] */
export function allSlots(date) {
  const slots = [];
  for (let hour = 9; hour < 17; hour++) {
    const hh = String(hour).padStart(2, "0");
    slots.push(`${date}T${hh}:00`, `${date}T${hh}:30`);
  }
  return slots;
}

/** Is this text a real slot, like "2027-01-05T10:00"? */
export function isSlot(text) {
  if (typeof text !== "string") return false;
  const date = text.slice(0, 10);
  return isDate(date) && allSlots(date).includes(text);
}
