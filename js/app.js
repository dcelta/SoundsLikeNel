import { initCalEmbed } from "./cal-embed.js";
import { initCalendarModal } from "./calendar-modal.js";
import { initCategoryModal } from "./category-modal.js";
import { initClientBookings, syncFromSupabase } from "./client-bookings.js";
import { initInstructorPanel, refreshSiteSettings } from "./instructor-panel.js";
import { initNewsletter } from "./newsletter.js";

function safeInit(name, fn) {
  try {
    const result = fn();
    if (result && typeof result.catch === "function") {
      result.catch((err) => {
        console.error(`[SLN] ${name} failed:`, err);
      });
    }
  } catch (err) {
    console.error(`[SLN] ${name} failed:`, err);
  }
}

safeInit("initCategoryModal", initCategoryModal);
safeInit("initCalEmbed", initCalEmbed);
safeInit("initCalendarModal", initCalendarModal);
safeInit("initClientBookings", initClientBookings);
safeInit("initInstructorPanel", initInstructorPanel);
safeInit("initNewsletter", initNewsletter);

safeInit("refreshSiteSettings", refreshSiteSettings);
safeInit("syncFromSupabase", syncFromSupabase);
