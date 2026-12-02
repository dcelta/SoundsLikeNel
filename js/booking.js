import { INITIAL_SCHEDULE } from "./data.js";

const SCHEDULE_KEY = "ys_schedule_state";
const BOOKINGS_KEY = "ys_user_bookings";

export function getSchedule() {
  const raw = localStorage.getItem(SCHEDULE_KEY);
  if (!raw) {
    localStorage.setItem(SCHEDULE_KEY, JSON.stringify(INITIAL_SCHEDULE));
    return [...INITIAL_SCHEDULE];
  }
  return JSON.parse(raw);
}

export function getUserBookings(email) {
  const all = JSON.parse(localStorage.getItem(BOOKINGS_KEY) || "{}");
  return all[email] || [];
}

export function bookSlot(email, slotId) {
  const schedule = getSchedule();
  const slot = schedule.find((s) => s.id === slotId);
  if (!slot || slot.bookedCount >= slot.capacity) {
    return { ok: false, message: "This session is fully booked." };
  }

  const allBookings = JSON.parse(localStorage.getItem(BOOKINGS_KEY) || "{}");
  const userList = allBookings[email] || [];
  if (userList.includes(slotId)) {
    return { ok: false, message: "You have already booked this session." };
  }

  slot.bookedCount += 1;
  userList.push(slotId);
  allBookings[email] = userList;

  localStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule));
  localStorage.setItem(BOOKINGS_KEY, JSON.stringify(allBookings));
  return { ok: true };
}

export function cancelBooking(email, slotId) {
  const schedule = getSchedule();
  const slot = schedule.find((s) => s.id === slotId);
  if (slot && slot.bookedCount > 0) {
    slot.bookedCount -= 1;
  }

  const allBookings = JSON.parse(localStorage.getItem(BOOKINGS_KEY) || "{}");
  allBookings[email] = (allBookings[email] || []).filter((id) => id !== slotId);

  localStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule));
  localStorage.setItem(BOOKINGS_KEY, JSON.stringify(allBookings));
}