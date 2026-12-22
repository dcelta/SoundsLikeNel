import { initCalEmbed } from "./cal-embed.js";
import { initCalendarModal } from "./calendar-modal.js";
import { initCategoryModal } from "./category-modal.js";
import { initClientBookings, syncFromSupabase } from "./client-bookings.js";
import { initInstructorPanel, refreshSiteSettings } from "./instructor-panel.js";
import { initNewsletter } from "./newsletter.js";

initCalEmbed();
initCalendarModal();
initCategoryModal();
initClientBookings();
initInstructorPanel();
initNewsletter();

refreshSiteSettings();
syncFromSupabase();
