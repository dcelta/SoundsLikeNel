let activeCalendarBooking = null;
let originalModalParent = null;
let originalModalNextSibling = null;

const BLOCKED_CALENDAR_STATUSES = new Set([
  "CANCELLED",
  "PENDING",
  "AWAITING_HOST_APPROVAL",
  "UNCONFIRMED",
]);

function isElementVisible(el) {
  if (!el) return false;
  if (el.hidden || el.closest("[hidden]")) return false;
  const style = window.getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    rect.height > 0 &&
    rect.width > 0
  );
}

function getScheduleDrawerHost() {
  const bookingsList = document.getElementById("my-bookings-list");
  if (!bookingsList) return null;

  const drawer =
    bookingsList.closest(".sln-expanded-section-view") ||
    bookingsList.closest(".sln-full-modal") ||
    bookingsList.closest("[role='dialog']");

  return drawer && isElementVisible(drawer) ? drawer : null;
}

function isScheduleViewActive() {
  if (getScheduleDrawerHost()) return true;

  const onScheduleHash = window.location.hash === "#schedule";
  const scheduleEl = document.getElementById("schedule");
  if (!scheduleEl) return onScheduleHash;

  return onScheduleHash && isElementVisible(scheduleEl);
}

function dockModalToDrawer(modal) {
  const host = getScheduleDrawerHost();
  if (!host || modal.parentElement === host) return;

  if (!originalModalParent) {
    originalModalParent = modal.parentElement || document.body;
    originalModalNextSibling = modal.nextSibling;
  }

  host.appendChild(modal);
  modal.classList.add("sln-cal-modal-backdrop--docked");
}

function restoreModalFromDrawer(modal) {
  modal.classList.remove("sln-cal-modal-backdrop--docked");

  const targetParent = originalModalParent || document.body;
  if (modal.parentElement !== targetParent) {
    if (
      originalModalNextSibling &&
      originalModalNextSibling.parentNode === targetParent
    ) {
      targetParent.insertBefore(modal, originalModalNextSibling);
    } else {
      targetParent.appendChild(modal);
    }
  }

  originalModalParent = null;
  originalModalNextSibling = null;
}

export function formatSessionDate(isoString) {
  if (!isoString) return "Scheduled session";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  return dt.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

function resolveEndTime(booking) {
  if (booking.endTime) {
    const endDt = new Date(booking.endTime);
    if (!Number.isNaN(endDt.getTime())) return endDt;
  }
  const startDt = booking.startTime ? new Date(booking.startTime) : new Date();
  const safeStart = Number.isNaN(startDt.getTime()) ? new Date() : startDt;
  const isDiscovery = /15\s*min|discovery|chat/i.test(booking.title || "");
  const minutes = isDiscovery ? 15 : 90;
  return new Date(safeStart.getTime() + minutes * 60000);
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
    "Booked via Sounds Like Nel (North London). Full address and session details are in your confirmation email.",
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

  if (rescheduleUrl) lines.push(`Reschedule: ${rescheduleUrl}`);
  if (cancelUrl) lines.push(`Cancel: ${cancelUrl}`);
  return lines.join("\n");
}

function buildGoogleCalendarUrl(booking, startDt, endDt) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: booking.title || "Sounds Like Nel Session",
    dates: `${formatUtcCompact(startDt)}/${formatUtcCompact(endDt)}`,
    details: buildCalendarDescription(booking),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function buildOutlookCalendarUrl(booking, startDt, endDt) {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: booking.title || "Sounds Like Nel Session",
    startdt: startDt.toISOString(),
    enddt: endDt.toISOString(),
    body: buildCalendarDescription(booking),
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

function downloadIcsFile(booking, startDt, endDt) {
  const uid = `${booking.uid || Date.now()}@soundslikenel.com`;
  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sounds Like Nel//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${formatUtcCompact(new Date())}`,
    `DTSTART:${formatUtcCompact(startDt)}`,
    `DTEND:${formatUtcCompact(endDt)}`,
    `SUMMARY:${escapeIcsText(booking.title || "Sounds Like Nel Session")}`,
    `DESCRIPTION:${escapeIcsText(buildCalendarDescription(booking))}`,
    "END:VEVENT",
    "END:VCALENDAR",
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

export function openAddToCalendarModal(booking) {
  if (!booking) return;
  if (!isScheduleViewActive()) return;

  const normalizedStatus = String(booking.status || "").trim().toUpperCase();
  if (BLOCKED_CALENDAR_STATUSES.has(normalizedStatus)) return;

  if (booking.startTime) {
    const parsedStart = new Date(booking.startTime);
    if (!Number.isNaN(parsedStart.getTime()) && Date.now() > parsedStart.getTime()) {
      return;
    }
  }

  const modal = document.getElementById("add-to-calendar-modal");
  const subtitle = document.getElementById("sln-cal-modal-subtitle");
  const googleLink = document.getElementById("sln-cal-google-link");
  const outlookLink = document.getElementById("sln-cal-outlook-link");
  if (!modal || !googleLink || !outlookLink) return;

  dockModalToDrawer(modal);

  activeCalendarBooking = booking;
  const startDt = booking.startTime ? new Date(booking.startTime) : new Date();
  const safeStart = Number.isNaN(startDt.getTime()) ? new Date() : startDt;
  const endDt = resolveEndTime({ ...booking, startTime: safeStart.toISOString() });

  if (subtitle) {
    subtitle.textContent = `${booking.title || "Session"} · ${formatSessionDate(safeStart.toISOString())}`;
  }
  googleLink.href = buildGoogleCalendarUrl(booking, safeStart, endDt);
  outlookLink.href = buildOutlookCalendarUrl(booking, safeStart, endDt);
  modal.hidden = false;
}

export function closeAddToCalendarModal() {
  const modal = document.getElementById("add-to-calendar-modal");
  const subtitle = document.getElementById("sln-cal-modal-subtitle");
  const googleLink = document.getElementById("sln-cal-google-link");
  const outlookLink = document.getElementById("sln-cal-outlook-link");

  if (modal) {
    modal.hidden = true;
    restoreModalFromDrawer(modal);
  }
  if (subtitle) subtitle.textContent = "";
  if (googleLink) googleLink.removeAttribute("href");
  if (outlookLink) outlookLink.removeAttribute("href");
  activeCalendarBooking = null;
}

export function initCalendarModal() {
  document.addEventListener("click", (e) => {
    const closeBtn = e.target.closest("#sln-cal-modal-close");
    if (closeBtn) {
      e.preventDefault();
      e.stopPropagation();
      closeAddToCalendarModal();
      return;
    }
    if (e.target && e.target.id === "add-to-calendar-modal") {
      closeAddToCalendarModal();
      return;
    }
    if (
      activeCalendarBooking &&
      e.target.closest("[data-close-modal], .sln-full-modal-close, .sln-modal-backdrop")
    ) {
      closeAddToCalendarModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeCalendarBooking) closeAddToCalendarModal();
  });

  window.addEventListener("hashchange", () => {
    if (activeCalendarBooking && window.location.hash !== "#schedule") {
      closeAddToCalendarModal();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && activeCalendarBooking) {
      closeAddToCalendarModal();
    }
  });

  document.getElementById("sln-cal-apple-btn")?.addEventListener("click", () => {
    if (!activeCalendarBooking) return;
    const startDt = activeCalendarBooking.startTime ? new Date(activeCalendarBooking.startTime) : new Date();
    const safeStart = Number.isNaN(startDt.getTime()) ? new Date() : startDt;
    const endDt = resolveEndTime({ ...activeCalendarBooking, startTime: safeStart.toISOString() });
    downloadIcsFile(activeCalendarBooking, safeStart, endDt);
  });
}
