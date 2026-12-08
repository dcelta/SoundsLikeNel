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

function resolveEndDate(booking) {
  if (booking.endTime) {
    const endDt = new Date(booking.endTime);
    if (!Number.isNaN(endDt.getTime())) return endDt;
  }
  const startDt = booking.startTime ? new Date(booking.startTime) : new Date();
  const safeStart = Number.isNaN(startDt.getTime()) ? new Date() : startDt;
  const isDiscovery = /15\s*min|discovery/i.test(booking.title || "");
  const durationMinutes = Number(booking.durationMinutes) || (isDiscovery ? 15 : 60);
  return new Date(safeStart.getTime() + durationMinutes * 60000);
}

function formatUtcCompact(dateObj) {
  return dateObj.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(str = "") {
  return String(str)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function buildCalendarDescription(booking) {
  const lines = [
    "Booked via Sounds Like Nel (London). Check your confirmation email for session details."
  ];

  const rescheduleUrl =
    booking?.rescheduleUrl ||
    booking?.reschedule_url ||
    booking?.urls?.reschedule ||
    (booking?.uid ? `https://app.cal.com/reschedule/${encodeURIComponent(booking.uid)}` : "");

  const cancelUrl =
    booking?.cancelUrl ||
    booking?.cancel_url ||
    booking?.urls?.cancel ||
    (booking?.uid ? `https://app.cal.com/cancel/${encodeURIComponent(booking.uid)}` : "");

  if (rescheduleUrl) {
    lines.push(`Reschedule: ${rescheduleUrl}`);
  }
  if (cancelUrl) {
    lines.push(`Cancel: ${cancelUrl}`);
  }

  return lines.join("\n");
}

export function buildGoogleCalendarUrl(booking) {
  const startDt = booking.startTime ? new Date(booking.startTime) : new Date();
  const safeStart = Number.isNaN(startDt.getTime()) ? new Date() : startDt;
  const endDt = resolveEndDate({ ...booking, startTime: safeStart.toISOString() });

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: booking.title || "Sounds Like Nel Session",
    dates: `${formatUtcCompact(safeStart)}/${formatUtcCompact(endDt)}`,
    details: buildCalendarDescription(booking)
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarUrl(booking) {
  const startDt = booking.startTime ? new Date(booking.startTime) : new Date();
  const safeStart = Number.isNaN(startDt.getTime()) ? new Date() : startDt;
  const endDt = resolveEndDate({ ...booking, startTime: safeStart.toISOString() });

  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: booking.title || "Sounds Like Nel Session",
    startdt: safeStart.toISOString(),
    enddt: endDt.toISOString(),
    body: buildCalendarDescription(booking)
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

export function downloadIcsFile(booking) {
  const startDt = booking.startTime ? new Date(booking.startTime) : new Date();
  const safeStart = Number.isNaN(startDt.getTime()) ? new Date() : startDt;
  const endDt = resolveEndDate({ ...booking, startTime: safeStart.toISOString() });
  const uid = `${booking.uid || Date.now()}@soundslikenel.com`;

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sounds Like Nel//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${formatUtcCompact(new Date())}`,
    `DTSTART:${formatUtcCompact(safeStart)}`,
    `DTEND:${formatUtcCompact(endDt)}`,
    `SUMMARY:${escapeIcsText(booking.title || "Sounds Like Nel Session")}`,
    `DESCRIPTION:${escapeIcsText(buildCalendarDescription(booking))}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "sounds-like-nel-session.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}