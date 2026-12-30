import { initCalEmbed } from "./cal-embed.js";
import { initCalendarModal } from "./calendar-modal.js";
import { initCategoryModal } from "./category-modal.js";
import { initClientBookings, syncFromSupabase } from "./client-bookings.js";
import { initInstructorPanel, refreshSiteSettings } from "./instructor-panel.js";
import { initNewsletter } from "./newsletter.js";

const SUPABASE_INIT_TIMEOUT_MS = 6000;

function withTimeout(promise, ms, label) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`Timed out after ${ms}ms (${label})`));
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

function safeInit(name, fn, { timeoutMs = 0 } = {}) {
  try {
    const rawResult = fn();
    if (!rawResult || typeof rawResult.catch !== "function") {
      return Promise.resolve(rawResult);
    }

    const guarded =
      timeoutMs > 0
        ? withTimeout(rawResult, timeoutMs, name)
        : rawResult;

    return guarded.catch((err) => {
      console.warn(`[SLN] ${name} failed:`, err?.message || err);
      return null;
    });
  } catch (err) {
    console.warn(`[SLN] ${name} failed:`, err?.message || err);
    return Promise.resolve(null);
  }
}

function wireUiInitializers() {
  safeInit("initCategoryModal", initCategoryModal);
  safeInit("initCalEmbed", initCalEmbed);
  safeInit("initCalendarModal", initCalendarModal);
  safeInit("initClientBookings", initClientBookings);
  safeInit("initInstructorPanel", initInstructorPanel);
  safeInit("initNewsletter", initNewsletter);
}

async function hydrateSupabaseInBackground() {
  await Promise.allSettled([
    safeInit("refreshSiteSettings", refreshSiteSettings, {
      timeoutMs: SUPABASE_INIT_TIMEOUT_MS,
    }),
    safeInit("syncFromSupabase", syncFromSupabase, {
      timeoutMs: SUPABASE_INIT_TIMEOUT_MS,
    }),
  ]);
}

wireUiInitializers();

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    () => {
      void hydrateSupabaseInBackground();
    },
    { once: true }
  );
} else {
  void hydrateSupabaseInBackground();
}
