import { ADMIN_PASSCODE_SESSION_KEY, INSTRUCTOR_HASHES } from "./config.js";
import { callMarkDiscovery, callSendAnnouncement, setCachedLoyaltyThreshold } from "./api.js";
import { formatSessionDate } from "./calendar-modal.js";
import {
  formatGbpPrice,
  getCachedBundlePrice,
  setCachedBundlePrice,
  syncFromSupabase,
} from "./client-bookings.js";

function setNellyStatus(message) {
  const el = document.getElementById("nelly-admin-status");
  if (el) el.textContent = message;
}
function setLoyaltyThresholdStatus(message) {
  const el = document.getElementById("nelly-loyalty-threshold-status");
  if (el) el.textContent = message;
}
function setAnnouncementStatus(message) {
  const el = document.getElementById("nelly-announcement-status");
  if (el) el.textContent = message;
}
function setSubscriberCountBadge(count) {
  const badge = document.getElementById("nelly-subscriber-count-badge");
  if (badge) {
    badge.textContent = typeof count === "number" ? `Active subscribers: ${count}` : "Active subscribers: \u2014";
  }
}
function setPaidStatus(message) {
  const el = document.getElementById("nelly-paid-status");
  if (el) el.textContent = message;
}
function setBundleSizeStatus(message) {
  const el = document.getElementById("nelly-bundle-size-status");
  if (el) el.textContent = message;
}
function setBundlePriceStatus(message) {
  const el = document.getElementById("nelly-bundle-price-status");
  if (el) el.textContent = message;
}
function setIntroLimitStatus(message) {
  const el = document.getElementById("nelly-intro-limit-status");
  if (el) el.textContent = message;
}
function setSubscribersStatus(message) {
  const el = document.getElementById("nelly-subscribers-status");
  if (el) el.textContent = message;
}

function toLocalDateTimeInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInput(val) {
  if (!val || !String(val).trim()) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function escapeSubscriberHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function applyBundlePriceUI(rawPrice) {
  const num = Number(rawPrice);
  const hasValidPrice =
    rawPrice !== null && rawPrice !== undefined && rawPrice !== "" && Number.isFinite(num) && num > 0;
  setCachedBundlePrice(hasValidPrice ? num : null);

  const inputEl = document.getElementById("nelly-bundle-price-input");
  if (inputEl && document.activeElement !== inputEl) {
    inputEl.value = hasValidPrice ? String(num) : "";
  }

  const priceDisplayEl = document.getElementById("intro-bundle-price-display");
  const formatted = hasValidPrice ? formatGbpPrice(num) : "";
  if (priceDisplayEl) {
    if (formatted) {
      priceDisplayEl.textContent = `Intro bundle price: ${formatted}`;
      priceDisplayEl.hidden = false;
    } else {
      priceDisplayEl.textContent = "";
      priceDisplayEl.hidden = true;
    }
  }

  setBundlePriceStatus(
    formatted ? `Currently set to ${formatted}.` : "No bundle offer price set yet."
  );
}

function applyIntroBundleUI(settings) {
  const limit = Number(settings?.intro_bundle_limit ?? 5);
  const booked = Number(settings?.intro_bundles_booked ?? 0);
  const windowState = settings?.intro_bundle_window_state || "active";
  const remaining =
    typeof settings?.intro_bundles_remaining === "number"
      ? Math.max(0, settings.intro_bundles_remaining)
      : Math.max(0, limit - booked);

  const inputEl = document.getElementById("nelly-intro-limit-input");
  const startsEl = document.getElementById("nelly-intro-starts-input");
  const endsEl = document.getElementById("nelly-intro-ends-input");

  if (inputEl && document.activeElement !== inputEl) inputEl.value = String(limit);
  if (startsEl && document.activeElement !== startsEl) {
    startsEl.value = toLocalDateTimeInput(settings?.intro_bundle_starts_at);
  }
  if (endsEl && document.activeElement !== endsEl) {
    endsEl.value = toLocalDateTimeInput(settings?.intro_bundle_ends_at);
  }

  if (windowState === "upcoming") {
    setIntroLimitStatus(`Scheduled (opens ${formatSessionDate(settings?.intro_bundle_starts_at)}). Cap: ${limit}.`);
  } else if (windowState === "expired") {
    setIntroLimitStatus(`Offer window ended (${formatSessionDate(settings?.intro_bundle_ends_at)}). ${booked} of ${limit} booked.`);
  } else {
    setIntroLimitStatus(`Currently ${booked} of ${limit} intro bundle spot(s) booked (${remaining} left).`);
  }

  const offerEl = document.getElementById("intro-bundle-offer");
  const badgeEl = document.getElementById("intro-bundle-spots-badge");
  const heroBannerEl = document.getElementById("opening-offer-banner");
  const heroOfferTextEl = document.getElementById("hero-bundle-offer-text");
  const isOfferActive = windowState === "active" && remaining > 0;

  if (badgeEl) {
    if (windowState === "upcoming") badgeEl.textContent = "Opening soon";
    else if (windowState === "expired") badgeEl.textContent = "Offer window ended";
    else badgeEl.textContent = remaining > 0 ? `${remaining} of ${limit} intro spots left` : "Intro offer full";
  }
  if (offerEl) offerEl.hidden = !isOfferActive;
  if (heroBannerEl && heroOfferTextEl) {
    if (isOfferActive) {
      const spotLabel = remaining === 1 ? "1 intro bundle spot left" : `${remaining} intro bundle spots left`;
      const cachedPrice = getCachedBundlePrice();
      const priceSuffix = cachedPrice ? ` at ${formatGbpPrice(cachedPrice)}` : "";
      heroOfferTextEl.textContent = `Introductory bundle offer available${priceSuffix} (${spotLabel} \u2014 see Schedule & Booking for details).`;
      heroBannerEl.hidden = false;
      heroBannerEl.style.display = "inline-block";
    } else {
      heroBannerEl.hidden = true;
      heroBannerEl.style.display = "none";
      heroOfferTextEl.textContent = "";
    }
  }
}

export async function refreshSiteSettings() {
  try {
    const data = await callMarkDiscovery({ action: "get_loyalty_threshold" });
    const thresholdInput = document.getElementById("nelly-loyalty-threshold-input");
    if (thresholdInput && data.required_paid_sessions != null) {
      setCachedLoyaltyThreshold(Number(data.required_paid_sessions));
      thresholdInput.value = String(data.required_paid_sessions);
      setLoyaltyThresholdStatus(
        `Currently set to ${data.required_paid_sessions} paid ${data.required_paid_sessions === 1 ? "session" : "sessions"}.`
      );
    }
    const bundleInput = document.getElementById("nelly-bundle-size-input");
    if (bundleInput && data.bundle_sessions_count != null) {
      bundleInput.value = String(data.bundle_sessions_count);
      setBundleSizeStatus(`Currently ${data.bundle_sessions_count} sessions per bundle.`);
    }
    const rawBundlePrice =
      data.bundle_offer_price ?? data.bundle_price ?? data.bundlePrice ?? null;
    applyBundlePriceUI(rawBundlePrice);
    applyIntroBundleUI(data);
  } catch (err) {
    console.warn("Site settings load fallback:", err);
  }
}

function getCurrentPasscode() {
  return (
    sessionStorage.getItem(ADMIN_PASSCODE_SESSION_KEY) ||
    document.getElementById("nelly-passcode-input")?.value?.trim() ||
    ""
  );
}

async function refreshUnpaidBookings(passcode) {
  const listEl = document.getElementById("nelly-unpaid-list");
  if (!listEl || !passcode) return;
  setPaidStatus("Loading unpaid sessions...");
  try {
    const { bookings } = await callMarkDiscovery({ action: "list_unpaid" }, passcode);
    if (!bookings || bookings.length === 0) {
      listEl.innerHTML = "";
      setPaidStatus("No unpaid sessions awaiting direct deposit.");
      return;
    }
    setPaidStatus(`${bookings.length} unpaid session(s). Click "Mark Paid" once direct deposit clears.`);
    listEl.innerHTML = bookings
      .map((b) => {
        const bundleTag = b.is_bundle ? ` <span class="booking-badge">Bundle (no loyalty)</span>` : "";
        return `
          <div class="saved-booking-card">
            <div>
              <strong>${b.title || "Session"} &mdash; ${b.attendee_name || b.attendee_email}</strong>${bundleTag}
              <div class="saved-booking-meta">${b.attendee_email}</div>
              <div class="saved-booking-meta">${formatSessionDate(b.start_time)}</div>
            </div>
            <button
              type="button"
              class="btn btn-secondary"
              data-mark-paid-id="${b.id}"
              data-mark-paid-email="${b.attendee_email}"
            >Mark Paid</button>
          </div>
        `;
      })
      .join("");
  } catch (err) {
    listEl.innerHTML = "";
    setPaidStatus(err.message);
  }
}

async function refreshSubscriberCount(passcode) {
  if (!passcode) return;
  try {
    const data = await callSendAnnouncement({ action: "count_subscribers" }, passcode);
    if (typeof data.count === "number") setSubscriberCountBadge(data.count);
  } catch (err) {
    console.warn("Subscriber count lookup failed:", err);
  }
}

async function refreshSubscribersList(passcode) {
  const listEl = document.getElementById("nelly-subscribers-list");
  if (!listEl || !passcode) return;

  setSubscribersStatus("Loading subscribers...");
  try {
    const data = await callSendAnnouncement({ action: "list_subscribers" }, passcode);
    const rows = Array.isArray(data.subscribers) ? data.subscribers : [];
    setSubscriberCountBadge(rows.length);

    if (rows.length === 0) {
      listEl.innerHTML = "";
      setSubscribersStatus("No active subscribers yet.");
      return;
    }

    setSubscribersStatus(`${rows.length} active subscriber(s).`);
    listEl.innerHTML = rows
      .map((row) => {
        const safeEmail = escapeSubscriberHtml(row.email || "");
        const safeSource = escapeSubscriberHtml(row.source || "signup");
        const safeId = escapeSubscriberHtml(row.id || "");
        return `
          <div class="saved-booking-card">
            <div>
              <strong>${safeEmail}</strong>
              <div class="saved-booking-meta">Source: ${safeSource}</div>
            </div>
            <button
              type="button"
              class="btn-link"
              data-delete-subscriber-id="${safeId}"
              data-delete-subscriber-email="${safeEmail}"
            >Remove</button>
          </div>
        `;
      })
      .join("");
  } catch (err) {
    listEl.innerHTML = "";
    setSubscribersStatus(err.message);
  }
}

function setNellyUnlockedUI(unlocked) {
  const emailForm = document.getElementById("nelly-email-complete-form");
  const lockBtn = document.getElementById("nelly-lock-btn");
  const loyaltySection = document.getElementById("nelly-loyalty-settings-section");
  const annSection = document.getElementById("nelly-announcement-section");
  const unpaidSection = document.getElementById("nelly-unpaid-section");
  if (unpaidSection) unpaidSection.hidden = !unlocked;
  const unpaidList = document.getElementById("nelly-unpaid-list");
  if (unpaidList) unpaidList.innerHTML = "";
  setPaidStatus("");
  if (emailForm) {
    emailForm.hidden = !unlocked;
    emailForm.style.display = unlocked ? "flex" : "none";
    emailForm.style.flexWrap = "wrap";
    emailForm.style.gap = "0.5rem";
    emailForm.style.alignItems = "center";
  }
  if (lockBtn) lockBtn.hidden = !unlocked;
  if (loyaltySection) loyaltySection.hidden = !unlocked;
  if (annSection) annSection.hidden = !unlocked;
  if (!unlocked) {
    setSubscriberCountBadge(null);
    setLoyaltyThresholdStatus("");
    setAnnouncementStatus("");
  }
}

async function refreshPendingDiscoveries(passcode) {
  const listEl = document.getElementById("nelly-pending-list");
  if (!listEl) return;
  setNellyStatus("Loading pending 15-minute chats...");
  try {
    const { bookings } = await callMarkDiscovery({ action: "list_pending" }, passcode);
    sessionStorage.setItem(ADMIN_PASSCODE_SESSION_KEY, passcode);
    setNellyUnlockedUI(true);
    await Promise.all([
      refreshUnpaidBookings(passcode),
      refreshSiteSettings(),
      refreshSubscriberCount(passcode),
      refreshSubscribersList(passcode),
    ]);
    if (!bookings || bookings.length === 0) {
      listEl.innerHTML = "";
      setNellyStatus("No pending 15-minute chats.");
      return;
    }
    setNellyStatus(`${bookings.length} pending 15-minute chat(s). Click an email to fill the box above.`);
    listEl.innerHTML = bookings
      .map(
        (b) => `
          <div class="saved-booking-card">
            <div>
              <strong>${b.attendee_name || b.attendee_email}</strong>
              <div class="saved-booking-meta">
                <button type="button" class="btn-link" data-fill-email="${b.attendee_email}">${b.attendee_email}</button>
              </div>
              <div class="saved-booking-meta">${formatSessionDate(b.start_time)}</div>
            </div>
          </div>
        `
      )
      .join("");
  } catch (err) {
    sessionStorage.removeItem(ADMIN_PASSCODE_SESSION_KEY);
    setNellyUnlockedUI(false);
    listEl.innerHTML = "";
    setNellyStatus(err.message);
  }
}

function syncInstructorPanelVisibility(shouldScroll = false) {
  const panel = document.getElementById("nelly-instructor-panel");
  if (!panel) return;
  const hash = (window.location.hash || "").toLowerCase();
  const isInstructor = INSTRUCTOR_HASHES.has(hash);
  panel.hidden = !isInstructor;
  if (isInstructor) {
    panel.open = true;
    if (shouldScroll) {
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }
}

export function initInstructorPanel() {
  window.addEventListener("hashchange", () => syncInstructorPanelVisibility(true));
  syncInstructorPanelVisibility(false);

  document.getElementById("nelly-mark-paid-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = getCurrentPasscode();
    const emailInput = document.getElementById("nelly-paid-client-email-input");
    const submitBtn = document.getElementById("nelly-mark-paid-btn");
    const clientEmail = emailInput?.value?.trim().toLowerCase() || "";
    if (!passcode || !clientEmail) return;
    if (submitBtn) submitBtn.disabled = true;
    setPaidStatus(`Marking latest session paid for ${clientEmail}...`);
    try {
      const res = await callMarkDiscovery({ action: "mark_paid", clientEmail }, passcode);
      if (emailInput) emailInput.value = "";
      await refreshUnpaidBookings(passcode);
      await syncFromSupabase();
      setPaidStatus(`Marked paid: ${res.booking?.title || "Session"} for ${res.booking?.attendee_email || clientEmail}.`);
    } catch (err) {
      setPaidStatus(err.message);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  document.getElementById("nelly-unpaid-list")?.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-mark-paid-id]");
    if (!btn) return;
    const passcode = getCurrentPasscode();
    const bookingId = btn.getAttribute("data-mark-paid-id") || "";
    const clientEmail = btn.getAttribute("data-mark-paid-email") || "";
    if (!passcode || !bookingId) return;
    btn.disabled = true;
    setPaidStatus(`Confirming payment for ${clientEmail}...`);
    try {
      const res = await callMarkDiscovery({ action: "mark_paid", bookingId }, passcode);
      await refreshUnpaidBookings(passcode);
      await syncFromSupabase();
      setPaidStatus(`Marked paid: ${res.booking?.title || "Session"} for ${res.booking?.attendee_email || clientEmail}.`);
    } catch (err) {
      setPaidStatus(err.message);
      btn.disabled = false;
    }
  });

  document.getElementById("nelly-bundle-size-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = getCurrentPasscode();
    const input = document.getElementById("nelly-bundle-size-input");
    const saveBtn = document.getElementById("nelly-bundle-size-btn");
    const bundleSessionsCount = Number(input?.value);
    if (!passcode || !Number.isInteger(bundleSessionsCount)) return;
    if (saveBtn) saveBtn.disabled = true;
    setBundleSizeStatus("Saving bundle size...");
    try {
      const res = await callMarkDiscovery({ action: "set_bundle_size", bundleSessionsCount }, passcode);
      setBundleSizeStatus(`Saved: ${res.bundle_sessions_count} sessions per bundle.`);
    } catch (err) {
      setBundleSizeStatus(err.message);
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  document.getElementById("nelly-bundle-price-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = getCurrentPasscode();
    const input = document.getElementById("nelly-bundle-price-input");
    const saveBtn = document.getElementById("nelly-bundle-price-btn");
    const bundlePrice = Number(input?.value);
    if (!passcode) {
      setBundlePriceStatus("Please unlock the instructor panel first.");
      return;
    }
    if (!Number.isFinite(bundlePrice) || bundlePrice < 0) {
      setBundlePriceStatus("Enter a valid bundle price in GBP.");
      return;
    }
    if (saveBtn) saveBtn.disabled = true;
    setBundlePriceStatus("Saving bundle price...");
    try {
      const res = await callMarkDiscovery({ action: "set_bundle_price", bundlePrice }, passcode);
      const savedPrice = res.bundle_offer_price ?? res.bundle_price ?? res.bundlePrice ?? bundlePrice;
      applyBundlePriceUI(savedPrice);
      await refreshSiteSettings();
      setBundlePriceStatus(`Saved: ${formatGbpPrice(savedPrice)}.`);
    } catch (err) {
      setBundlePriceStatus(err.message);
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  document.getElementById("nelly-intro-limit-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = getCurrentPasscode();
    const input = document.getElementById("nelly-intro-limit-input");
    const startsEl = document.getElementById("nelly-intro-starts-input");
    const endsEl = document.getElementById("nelly-intro-ends-input");
    const saveBtn = document.getElementById("nelly-intro-limit-btn");
    const introBundleLimit = Number(input?.value);
    const introBundleStartsAt = fromLocalDateTimeInput(startsEl?.value || "");
    const introBundleEndsAt = fromLocalDateTimeInput(endsEl?.value || "");
    if (!passcode || !Number.isInteger(introBundleLimit)) return;
    if (saveBtn) saveBtn.disabled = true;
    setIntroLimitStatus("Saving intro bundle window...");
    try {
      await callMarkDiscovery(
        { action: "set_intro_bundle_limit", introBundleLimit, introBundleStartsAt, introBundleEndsAt },
        passcode
      );
      await refreshSiteSettings();
    } catch (err) {
      setIntroLimitStatus(err.message);
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  document.getElementById("nelly-intro-clear-dates-btn")?.addEventListener("click", () => {
    const startsEl = document.getElementById("nelly-intro-starts-input");
    const endsEl = document.getElementById("nelly-intro-ends-input");
    if (startsEl) startsEl.value = "";
    if (endsEl) endsEl.value = "";
    setIntroLimitStatus("Dates cleared. Click 'Save Intro Bundle Window' to apply an always-on cap.");
  });

  document.getElementById("nelly-add-subscriber-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = getCurrentPasscode();
    const input = document.getElementById("nelly-new-subscriber-email");
    const btn = document.getElementById("nelly-add-subscriber-btn");
    const email = (input?.value || "").trim().toLowerCase();
    if (!passcode || !email) return;

    if (btn) btn.disabled = true;
    setSubscribersStatus(`Adding ${email}...`);
    try {
      await callSendAnnouncement({ action: "add_subscriber", email }, passcode);
      if (input) input.value = "";
      await refreshSubscribersList(passcode);
      setSubscribersStatus(`Added ${email} to active subscribers.`);
    } catch (err) {
      setSubscribersStatus(err.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  document.getElementById("nelly-reload-subscribers-btn")?.addEventListener("click", async () => {
    const passcode = getCurrentPasscode();
    if (!passcode) {
      setSubscribersStatus("Unlock the instructor panel first.");
      return;
    }
    await refreshSubscribersList(passcode);
  });

  document.getElementById("nelly-subscribers-list")?.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-delete-subscriber-id], [data-delete-subscriber-email]");
    if (!btn) return;

    const passcode = getCurrentPasscode();
    const id = btn.getAttribute("data-delete-subscriber-id") || "";
    const email = btn.getAttribute("data-delete-subscriber-email") || "";
    if (!passcode || (!id && !email)) return;

    if (!window.confirm(`Remove ${email || "this subscriber"} from the list?`)) return;

    btn.disabled = true;
    setSubscribersStatus(`Removing ${email}...`);
    try {
      await callSendAnnouncement({ action: "delete_subscriber", id, email }, passcode);
      await refreshSubscribersList(passcode);
      setSubscribersStatus(`Removed ${email}.`);
    } catch (err) {
      setSubscribersStatus(err.message);
      btn.disabled = false;
    }
  });

  document.getElementById("nelly-unlock-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = document.getElementById("nelly-passcode-input")?.value?.trim() || "";
    if (!passcode) return;
    await refreshPendingDiscoveries(passcode);
  });

  document.getElementById("nelly-loyalty-threshold-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = getCurrentPasscode();
    const input = document.getElementById("nelly-loyalty-threshold-input");
    const saveBtn = document.getElementById("nelly-loyalty-threshold-btn");
    const requiredPaidSessions = Number(input?.value);
    if (!passcode) {
      setLoyaltyThresholdStatus("Please unlock the instructor panel first.");
      return;
    }
    if (!Number.isInteger(requiredPaidSessions) || requiredPaidSessions < 1 || requiredPaidSessions > 50) {
      setLoyaltyThresholdStatus("Enter a whole number between 1 and 50.");
      return;
    }
    if (saveBtn) saveBtn.disabled = true;
    setLoyaltyThresholdStatus("Saving loyalty threshold...");
    try {
      const result = await callMarkDiscovery({ action: "set_loyalty_threshold", requiredPaidSessions }, passcode);
      const savedVal = Number(result.required_paid_sessions) || requiredPaidSessions;
      setCachedLoyaltyThreshold(savedVal);
      if (input) input.value = String(savedVal);
      setLoyaltyThresholdStatus(
        `Saved: clients now unlock a loyalty session after ${savedVal} paid ${savedVal === 1 ? "session" : "sessions"}.`
      );
      await syncFromSupabase();
    } catch (err) {
      setLoyaltyThresholdStatus(err.message);
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  document.getElementById("nelly-email-complete-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = getCurrentPasscode();
    const emailInput = document.getElementById("nelly-client-email-input");
    const clientEmail = emailInput?.value?.trim().toLowerCase() || "";
    if (!passcode || !clientEmail) return;
    setNellyStatus(`Unlocking 1-to-1 bookings for ${clientEmail}...`);
    try {
      await callMarkDiscovery({ action: "mark_complete", clientEmail }, passcode);
      if (emailInput) emailInput.value = "";
      await refreshPendingDiscoveries(passcode);
      await syncFromSupabase();
      setNellyStatus(`15-minute chat marked complete by Nelly for ${clientEmail}.`);
    } catch (err) {
      setNellyStatus(err.message);
    }
  });

  document.getElementById("nelly-pending-list")?.addEventListener("click", (e) => {
    const fillBtn = e.target.closest("[data-fill-email]");
    if (!fillBtn) return;
    const emailInput = document.getElementById("nelly-client-email-input");
    if (emailInput) {
      emailInput.value = fillBtn.getAttribute("data-fill-email") || "";
      emailInput.focus();
    }
  });

  document.getElementById("nelly-refresh-count-btn")?.addEventListener("click", async () => {
    const passcode = getCurrentPasscode();
    if (!passcode) {
      setAnnouncementStatus("Unlock the instructor panel first to check subscriber count.");
      return;
    }
    setAnnouncementStatus("Checking active subscribers...");
    try {
      const data = await callSendAnnouncement({ action: "count_subscribers" }, passcode);
      if (typeof data.count === "number") {
        setSubscriberCountBadge(data.count);
        setAnnouncementStatus(`Active subscribers ready: ${data.count}.`);
      }
    } catch (err) {
      setAnnouncementStatus(err.message);
    }
  });

  document.getElementById("nelly-announcement-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const passcode = getCurrentPasscode();
    if (!passcode) {
      setAnnouncementStatus("Please enter your instructor passcode first.");
      return;
    }
    const subjectEl = document.getElementById("nelly-announcement-subject");
    const messageEl = document.getElementById("nelly-announcement-message");
    const urlEl = document.getElementById("nelly-announcement-url");
    const ctaEl = document.getElementById("nelly-announcement-cta");
    const imageUrlEl = document.getElementById("nelly-announcement-image-url");
    const imageAltEl = document.getElementById("nelly-announcement-image-alt");
    const testEmailEl = document.getElementById("nelly-announcement-test-email");
    const submitBtn = document.getElementById("nelly-announcement-submit-btn");
    const subject = (subjectEl?.value || "").trim();
    const message = (messageEl?.value || "").trim();
    const bookingUrl = (urlEl?.value || "").trim();
    const ctaLabel = (ctaEl?.value || "").trim() || "See dates & book";
    const imageUrl = (imageUrlEl?.value || "").trim();
    const imageAlt = (imageAltEl?.value || "").trim();
    const testEmail = (testEmailEl?.value || "").trim().toLowerCase();
    if (!subject || !message) {
      setAnnouncementStatus("Please fill in both a subject line and a message.");
      return;
    }
    if (!testEmail) {
      const confirmed = window.confirm(
        `Send "${subject}" to ALL active event subscribers now? Leave "Test recipient email" filled if you want a test copy first.`
      );
      if (!confirmed) return;
    }
    if (submitBtn) submitBtn.disabled = true;
    setAnnouncementStatus(
      testEmail ? `Sending test announcement to ${testEmail}...` : "Sending announcement to active subscribers..."
    );
    try {
      const result = await callSendAnnouncement(
        { action: "send", subject, message, imageUrl, imageAlt, bookingUrl, ctaLabel, testEmail },
        passcode
      );
      const sent = result.sent ?? 0;
      const total = result.total ?? 0;
      const failed = Array.isArray(result.failures) ? result.failures.length : 0;
      if (result.testMode) {
        setAnnouncementStatus(
          failed > 0
            ? `Test send to ${testEmail} had an issue: ${result.failures[0].error}`
            : `Test announcement sent to ${testEmail}.`
        );
      } else {
        setAnnouncementStatus(
          failed > 0
            ? `Sent ${sent} of ${total} emails (${failed} failed).`
            : `Announcement sent to ${sent} of ${total} active subscriber(s).`
        );
        if (subjectEl) subjectEl.value = "";
        if (messageEl) messageEl.value = "";
        if (urlEl) urlEl.value = "";
        if (ctaEl) ctaEl.value = "";
        if (imageUrlEl) imageUrlEl.value = "";
        if (imageAltEl) imageAltEl.value = "";
        await refreshSubscriberCount(passcode);
      }
    } catch (err) {
      setAnnouncementStatus(err.message);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  document.getElementById("nelly-lock-btn")?.addEventListener("click", () => {
    sessionStorage.removeItem(ADMIN_PASSCODE_SESSION_KEY);
    const passInput = document.getElementById("nelly-passcode-input");
    const listEl = document.getElementById("nelly-pending-list");
    if (passInput) passInput.value = "";
    if (listEl) listEl.innerHTML = "";
    const subListEl = document.getElementById("nelly-subscribers-list");
    if (subListEl) subListEl.innerHTML = "";
    setSubscribersStatus("");
    setNellyUnlockedUI(false);
    setNellyStatus("Locked.");
  });
}
