import {
  DISCOVERY_EVENT_TYPE_ID,
  BUNDLE_LINKS,
  BUNDLE_150_IDS,
  BUNDLE_90_IDS,
  STORAGE_KEY,
  LAST_EMAIL_KEY,
  PENDING_LOCAL_TTL_MS,
} from "./config.js";
import { getSupabase } from "./supabase-client.js";
import { callMarkDiscovery, fetchLoyaltyThreshold } from "./api.js";
import { formatSessionDate, openAddToCalendarModal } from "./calendar-modal.js";

let cachedBundlePrice = null;

function normalizeBookingStatus(rawStatus) {
  const upper = String(rawStatus || "").trim().toUpperCase();
  if (!upper) return "PENDING";
  return upper;
}

function isConfirmedBookingStatus(rawStatus) {
  const upper = normalizeBookingStatus(rawStatus);
  return upper === "ACCEPTED" || upper === "CONFIRMED";
}

function hasSessionStarted(booking) {
  if (!booking?.startTime) return false;
  const startMs = new Date(booking.startTime).getTime();
  if (Number.isNaN(startMs)) return false;
  return Date.now() > startMs;
}

function isScheduleSectionActiveForClick() {
  const scheduleEl = document.getElementById("schedule");
  if (!scheduleEl) return window.location.hash === "#schedule";
  const style = window.getComputedStyle(scheduleEl);
  const rect = scheduleEl.getBoundingClientRect();
  return (
    !scheduleEl.hidden &&
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    rect.height > 0
  );
}

export function getCachedBundlePrice() {
  return cachedBundlePrice;
}

export function setCachedBundlePrice(val) {
  cachedBundlePrice = val;
}

export function formatGbpPrice(rawValue) {
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num <= 0) return "";
  const hasDecimals = Math.round(num * 100) % 100 !== 0;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
}

export function saveLastEmail(email) {
  if (!email) return;
  try {
    localStorage.setItem(LAST_EMAIL_KEY, email.trim().toLowerCase());
  } catch {}
}

export function loadLastEmail() {
  try {
    return (localStorage.getItem(LAST_EMAIL_KEY) || "").trim().toLowerCase();
  } catch {
    return "";
  }
}

export function loadStoredBookings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

export function saveStoredBookings(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

export function extractAttendeeEmail(payload, booking) {
  const attendeeObj = Array.isArray(booking?.attendees)
    ? booking.attendees[0]
    : booking?.attendee || {};

  const candidates = [
    attendeeObj?.email,
    booking?.attendeeEmail,
    booking?.email,
    booking?.responses?.email?.value,
    booking?.responses?.email,
    payload?.responses?.email?.value,
    payload?.responses?.email,
    payload?.attendee?.email,
  ];

  for (const c of candidates) {
    if (typeof c === "string" && c.trim().includes("@")) {
      return c.trim().toLowerCase();
    }
  }
  return "";
}

export function setDiscoveryBannerState({ unlocked, email = "" }) {
  const banner = document.getElementById("discovery-gate-banner");
  if (!banner) return;

  if (unlocked) {
    banner.classList.add("discovery-gate-banner--unlocked");
    banner.innerHTML = `
      <div>
        <div class="discovery-gate-status">15-Minute Chat Completed</div>
        <strong>1-to-1 Sound Therapy Unlocked</strong>
        <p class="slot-meta">
          Your free 15-minute chat with Nelly is marked complete${email ? ` for ${email}` : ""}. You can now book 1-to-1 sessions as well as group sound baths.
        </p>
      </div>
    `;
  } else {
    banner.classList.remove("discovery-gate-banner--unlocked");
    banner.innerHTML = `
      <div>
        <div class="discovery-gate-status">Step 1 for 1-to-1 Sessions</div>
        <strong>New here? Start with a free 15-minute chat.</strong>
        <p class="slot-meta">
          Before your first 1-to-1 session we&rsquo;ll have a quick call, so I can get to know you and make sure everything is right for you. Once we&rsquo;ve spoken, I&rsquo;ll unlock 1-to-1 bookings for you. (Group sound baths do not require a chat.)
        </p>
      </div>
    `;
  }
}

export function renderBookingsList(items, hasBanner = false) {
  const panel = document.getElementById("my-bookings-panel");
  const listEl = document.getElementById("my-bookings-list");
  if (!panel || !listEl) return;

  const bookings = (items || []).filter(
    (b) => normalizeBookingStatus(b.status) !== "CANCELLED"
  );

  if (bookings.length === 0 && !hasBanner) {
    panel.hidden = true;
    listEl.innerHTML = "";
    return;
  }

  panel.hidden = false;
  panel.removeAttribute("hidden");
  listEl.innerHTML = bookings
    .map((b, idx) => {
      const confirmed = isConfirmedBookingStatus(b.status);
      const started = hasSessionStarted(b);
      const badgeText = confirmed ? "Confirmed" : "Pending confirmation";
      let calActionHtml = `<div class="saved-booking-meta" style="margin-top: 0.35rem;">Calendar invite sent by email after confirmation</div>`;

      if (confirmed) {
        calActionHtml = started
          ? `<span class="sln-session-completed">Session completed</span>`
          : `<button
                type="button"
                class="btn-link"
                data-open-cal-idx="${idx}"
                style="margin-top: 0.35rem; padding: 0;"
              >Add to calendar</button>`;
      }

      return `
        <div class="saved-booking-card">
          <div>
            <strong>${b.title}</strong>
            <div class="saved-booking-meta">${formatSessionDate(b.startTime)}</div>
            ${b.attendeeEmail ? `<div class="saved-booking-meta">Booked for: ${b.attendeeEmail}</div>` : ""}
            ${calActionHtml}
          </div>
          <span class="booking-badge">${badgeText}</span>
        </div>
      `;
    })
    .join("");

  listEl.onclick = (e) => {
    const btn = e.target.closest("[data-open-cal-idx]");
    if (!btn || !e.isTrusted) return;
    if (!isScheduleSectionActiveForClick()) return;
    const idx = Number(btn.getAttribute("data-open-cal-idx"));
    const booking = bookings[idx];
    if (booking && isConfirmedBookingStatus(booking.status) && !hasSessionStarted(booking)) {
      if (window.location.hash !== "#schedule") {
        window.history.replaceState(null, "", "#schedule");
      }
      openAddToCalendarModal(booking);
    }
  };
}

export function resetBundleAllowanceUI() {
  const actionsWrap = document.getElementById("bundle-allowance-actions");
  const summary = document.getElementById("bundle-allowance-summary");
  const btn150 = document.getElementById("btn-book-150");
  const btn90 = document.getElementById("btn-book-90");
  const fallbackLink = document.getElementById("intro-bundle-fallback-link");

  if (actionsWrap) actionsWrap.hidden = true;
  if (summary) summary.textContent = "";
  if (btn150) btn150.hidden = true;
  if (btn90) btn90.hidden = true;
  if (fallbackLink) fallbackLink.hidden = false;
}

async function renderBundleAllowance(email) {
  const actionsWrap = document.getElementById("bundle-allowance-actions");
  const summary = document.getElementById("bundle-allowance-summary");
  const btn150 = document.getElementById("btn-book-150");
  const btn90 = document.getElementById("btn-book-90");
  const fallbackLink = document.getElementById("intro-bundle-fallback-link");

  const cleanEmail = (email || "").toLowerCase().trim();
  if (!cleanEmail || !actionsWrap || !summary || !btn150 || !btn90) {
    resetBundleAllowanceUI();
    return;
  }

  const sb = await getSupabase();
  if (!sb) {
    resetBundleAllowanceUI();
    return;
  }

  try {
    const { data, error } = await sb.rpc("get_bundle_allowance", {
      p_email: cleanEmail,
      p_bundle_150_ids: BUNDLE_150_IDS,
      p_bundle_90_ids: BUNDLE_90_IDS,
    });

    if (error || !data) {
      console.warn("Bundle allowance RPC fallback:", error?.message);
      resetBundleAllowanceUI();
      return;
    }

    const cycle = Number(data.bundle_cycle ?? 1);
    const rem150 = Math.max(0, Number(data.remaining_150 ?? 0));
    const rem90 = Math.max(0, Number(data.remaining_90 ?? 0));

    actionsWrap.hidden = false;
    if (fallbackLink) fallbackLink.hidden = true;

    btn150.hidden = rem150 <= 0;
    btn90.hidden = rem90 <= 0;
    btn150.textContent = `Book 150-min Session (${rem150} left)`;
    btn90.textContent = `Book 90-min Session (${rem90} left)`;

    if (rem150 === 0 && rem90 === 0) {
      summary.textContent = `Cycle ${cycle} is complete. Contact Nelly to start a new bundle.`;
    } else {
      summary.textContent = `Cycle ${cycle}: ${rem150}\u00d7 150m and ${rem90}\u00d7 90m remaining.`;
    }

    btn150.onclick = () => {
      window.mountCalInline?.(BUNDLE_LINKS[150], cleanEmail);
      document.getElementById("my-cal-inline")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    btn90.onclick = () => {
      window.mountCalInline?.(BUNDLE_LINKS[90], cleanEmail);
      document.getElementById("my-cal-inline")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
  } catch (err) {
    console.warn("Bundle allowance render error:", err);
    resetBundleAllowanceUI();
  }
}

async function hasCompletedDiscovery(email) {
  const sb = await getSupabase();
  const cleanEmail = (email || "").toLowerCase().trim();
  if (!sb || !cleanEmail || !DISCOVERY_EVENT_TYPE_ID) return false;

  const { data, error } = await sb
    .from("bookings")
    .select("id, status, discovery_completed_at")
    .eq("attendee_email", cleanEmail)
    .eq("event_type_id", DISCOVERY_EVENT_TYPE_ID)
    .not("discovery_completed_at", "is", null)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("Discovery status lookup error:", error);
    return false;
  }

  return Boolean(data);
}

async function renderBundleProgress(email) {
  const container = document.getElementById("bundle-progress-banner");
  if (!container) return false;

  const cleanEmail = (email || "").toLowerCase().trim();
  if (!cleanEmail) {
    container.innerHTML = "";
    return false;
  }

  try {
    const progress = await callMarkDiscovery({
      action: "get_bundle_progress",
      clientEmail: cleanEmail,
    });

    if (!progress?.has_bundle) {
      container.innerHTML = "";
      return false;
    }

    const completed = Number(progress.completed ?? 0);
    const total = Number(progress.total ?? 4);
    const upcoming = Number(progress.upcoming ?? 0);
    const remaining = Number(progress.remaining_to_attend ?? Math.max(0, total - completed));
    const cycle = Number(progress.cycle_number ?? 1);
    const priceText =
      progress.price_snapshot !== null && progress.price_snapshot !== undefined
        ? ` &middot; Locked-in price: ${formatGbpPrice(progress.price_snapshot)}`
        : "";

    container.innerHTML = `
      <div class="saved-booking-card" style="margin-bottom: 1rem;">
        <div>
          <strong>Bundle Progress (Cycle ${cycle})</strong>
          <div class="saved-booking-meta">
            ${completed} of ${total} sessions attended &middot; ${upcoming} upcoming &middot; ${remaining} left to attend${priceText}
          </div>
        </div>
        <span class="booking-badge">${completed}/${total}</span>
      </div>
    `;
    return true;
  } catch (err) {
    console.warn("Bundle progress lookup error:", err);
    container.innerHTML = "";
    return false;
  }
}

async function renderLoyaltyReward(email) {
  const container = document.getElementById("loyalty-reward-banner");
  if (!container) return false;

  const cleanEmail = (email || "").toLowerCase().trim();
  if (!cleanEmail) {
    container.innerHTML = "";
    return false;
  }

  const sb = await getSupabase();
  if (!sb) return false;

  const requiredSessions = await fetchLoyaltyThreshold();
  const sessionWord = requiredSessions === 1 ? "session" : "sessions";
  const nowIso = new Date().toISOString();

  const { data: activeLink, error: linkError } = await sb
    .from("loyalty_links")
    .select("booking_url, cycle_number")
    .eq("attendee_email", cleanEmail)
    .eq("used", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (linkError) {
    console.error("Loyalty link lookup error:", linkError);
    return false;
  }

  if (activeLink?.booking_url) {
    container.innerHTML = `
      <div class="saved-booking-card" style="margin-bottom: 1rem;">
        <div>
          <strong>Loyalty Reward Unlocked</strong>
          <div class="saved-booking-meta">
            You&rsquo;ve completed ${requiredSessions} full-price ${sessionWord}. Use your personal link to book your loyalty session:
          </div>
        </div>
        <a href="${activeLink.booking_url}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
          Book Your Loyalty Session
        </a>
      </div>
    `;
    return true;
  }

  const { data: lastLoyalty, error: loyaltyError } = await sb
    .from("bookings")
    .select("created_at")
    .eq("attendee_email", cleanEmail)
    .eq("is_loyalty", true)
    .neq("status", "CANCELLED")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (loyaltyError) {
    console.error("Loyalty history lookup error:", loyaltyError);
    return false;
  }

  let countQuery = sb
    .from("bookings")
    .select("*", { count: "exact", head: true })
    .eq("attendee_email", cleanEmail)
    .eq("is_loyalty", false)
    .eq("is_bundle", false)
    .eq("is_paid", true)
    .eq("status", "ACCEPTED")
    .eq("no_show", false)
    .lte("end_time", nowIso);

  if (DISCOVERY_EVENT_TYPE_ID > 0) {
    countQuery = countQuery.or(
      `event_type_id.is.null,event_type_id.neq.${DISCOVERY_EVENT_TYPE_ID}`
    );
  }

  if (lastLoyalty?.created_at) {
    countQuery = countQuery.gt("created_at", lastLoyalty.created_at);
  }

  const { count, error: countError } = await countQuery;
  if (countError) {
    console.error("Punch-card count error:", countError);
    return false;
  }

  const completed = Math.min(count ?? 0, requiredSessions);
  container.innerHTML = `
    <div class="saved-booking-card" style="margin-bottom: 1rem;">
      <div>
        <strong>Loyalty Punch Card</strong>
        <div class="saved-booking-meta">
          ${completed} of ${requiredSessions} paid &amp; attended full-price ${sessionWord} completed toward your next loyalty discount.
        </div>
      </div>
      <span class="booking-badge">${completed}/${requiredSessions}</span>
    </div>
  `;
  return true;
}

export async function syncFromSupabase(overrideEmail = "") {
  const cached = loadStoredBookings();
  const email =
    (overrideEmail || "").trim().toLowerCase() ||
    cached.find((b) => b.attendeeEmail)?.attendeeEmail ||
    loadLastEmail();

  const inputEl = document.getElementById("client-lookup-email");
  if (email && inputEl && document.activeElement !== inputEl) {
    inputEl.value = email;
  }

  if (!email) {
    setDiscoveryBannerState({ unlocked: false, email: "" });
    const loyaltyBanner = document.getElementById("loyalty-reward-banner");
    if (loyaltyBanner) loyaltyBanner.innerHTML = "";
    const bundleBanner = document.getElementById("bundle-progress-banner");
    if (bundleBanner) bundleBanner.innerHTML = "";
    resetBundleAllowanceUI();
    renderBookingsList([], false);
    return;
  }

  const cleanEmail = email.toLowerCase().trim();
  saveLastEmail(cleanEmail);

  let listToRender = cached.filter(
    (b) => (b.attendeeEmail || "").toLowerCase() === cleanEmail
  );
  if (listToRender.length > 0) {
    renderBookingsList(listToRender, false);
  }

  try {
    const sb = await getSupabase();
    if (sb) {
      const { data, error } = await sb
        .from("bookings")
        .select("cal_uid, title, start_time, end_time, attendee_email, status")
        .eq("attendee_email", cleanEmail)
        .neq("status", "CANCELLED")
        .order("start_time", { ascending: true });

      if (!error && Array.isArray(data)) {
        const cachedByUid = new Map(
          cached.filter((item) => item?.uid).map((item) => [item.uid, item])
        );

        const serverList = data.map((row) => {
          const prev = cachedByUid.get(row.cal_uid);
          return {
            uid: row.cal_uid,
            title: row.title,
            startTime: row.start_time,
            endTime: row.end_time || "",
            attendeeEmail: row.attendee_email,
            status: normalizeBookingStatus(row.status),
            rescheduleUrl: prev?.rescheduleUrl || "",
            cancelUrl: prev?.cancelUrl || "",
          };
        });

        const serverUids = new Set(serverList.map((item) => item.uid));
        const nowMs = Date.now();
        const pendingLocal = cached.filter((item) => {
          if (!item?.uid) return false;
          if ((item.attendeeEmail || "").toLowerCase() !== cleanEmail) return false;
          if (serverUids.has(item.uid)) return false;
          if (normalizeBookingStatus(item.status) === "CANCELLED") return false;
          const savedAtMs = Number(item.savedAt || 0);
          return savedAtMs > 0 && nowMs - savedAtMs <= PENDING_LOCAL_TTL_MS;
        });

        listToRender = [...serverList, ...pendingLocal].sort(
          (a, b) => new Date(a.startTime) - new Date(b.startTime)
        );
        saveStoredBookings(listToRender);
        renderBookingsList(listToRender, false);
      }
    }
  } catch (err) {
    console.error("Bookings sync error:", err);
  }

  let discoveryDone = false;
  try {
    discoveryDone = await hasCompletedDiscovery(cleanEmail);
  } catch (err) {
    console.error("Discovery check error:", err);
  }
  setDiscoveryBannerState({ unlocked: discoveryDone, email: cleanEmail });

  const [hasLoyaltyBanner, hasBundleBanner] = await Promise.all([
    renderLoyaltyReward(cleanEmail).catch((err) => {
      console.error("Loyalty reward render error:", err);
      return false;
    }),
    renderBundleProgress(cleanEmail).catch((err) => {
      console.error("Bundle progress render error:", err);
      return false;
    }),
    renderBundleAllowance(cleanEmail).catch((err) => {
      console.error("Bundle allowance render error:", err);
    }),
  ]);
  renderBookingsList(listToRender, Boolean(hasLoyaltyBanner || hasBundleBanner));
}

export function initClientBookings() {
  window.syncClientBookingsByEmail = async function (email) {
    const clean = (email || "").trim().toLowerCase();
    if (!clean) return;
    saveLastEmail(clean);
    await syncFromSupabase(clean);
  };

  document.getElementById("client-lookup-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("client-lookup-email")?.value?.trim().toLowerCase() || "";
    if (!email) return;
    await window.syncClientBookingsByEmail(email);
  });

  document.getElementById("clear-bookings-btn")?.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LAST_EMAIL_KEY);
    const inputEl = document.getElementById("client-lookup-email");
    if (inputEl) inputEl.value = "";
    setDiscoveryBannerState({ unlocked: false, email: "" });
    const loyaltyBanner = document.getElementById("loyalty-reward-banner");
    if (loyaltyBanner) loyaltyBanner.innerHTML = "";
    const bundleBanner = document.getElementById("bundle-progress-banner");
    if (bundleBanner) bundleBanner.innerHTML = "";
    resetBundleAllowanceUI();
    renderBookingsList([], false);
  });

  window.Cal?.("on", {
    action: "bookingSuccessfulV2",
    callback: (e) => {
      const payload = e?.detail?.data || e?.detail || {};
      const booking = payload.booking || payload;
      const eventType = payload.eventType || {};
      const attendeeEmail = extractAttendeeEmail(payload, booking) || loadLastEmail();
      if (attendeeEmail) saveLastEmail(attendeeEmail);
      const confirmBanner = document.getElementById("booking-confirmation-banner");
      if (confirmBanner) confirmBanner.hidden = false;

      const rawStatus = booking.status || payload.status || "PENDING";
      const entry = {
        uid: booking.uid || String(Date.now()),
        title: booking.title || eventType.title || "Sound Therapy Session",
        startTime: booking.startTime || booking.start || "",
        endTime: booking.endTime || booking.end || "",
        attendeeEmail,
        status: normalizeBookingStatus(rawStatus),
        rescheduleUrl: booking.rescheduleUrl || payload.rescheduleUrl || booking.urls?.reschedule || "",
        cancelUrl: booking.cancelUrl || payload.cancelUrl || booking.urls?.cancel || "",
        savedAt: Date.now(),
      };

      const existing = loadStoredBookings();
      if (!existing.some((item) => item.uid === entry.uid)) {
        existing.push(entry);
        existing.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
        saveStoredBookings(existing);
      }

      renderBookingsList(existing);
      // Option B: do not pop the Add to calendar modal automatically; calendar links are sent by email after confirmation.
      setTimeout(() => syncFromSupabase(), 1500);
    },
  });

  window.addEventListener("message", (event) => {
    if (event.origin !== "https://app.cal.com") return;
    const msg = event.data;
    if (msg && (msg.type === "bookingSuccessful" || msg.type === "bookingSuccessfulV2")) {
      const confirmBanner = document.getElementById("booking-confirmation-banner");
      if (confirmBanner) confirmBanner.hidden = false;
      const email = loadLastEmail();
      if (email) setTimeout(() => syncFromSupabase(email), 1500);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncFromSupabase();
  });
}
