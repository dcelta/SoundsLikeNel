import { getSupabase } from "./supabase-client.js";

export function initNewsletter() {
  document.getElementById("newsletter-signup-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById("newsletter-email-input");
    const statusEl = document.getElementById("newsletter-signup-status");
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const subscriberEmail = (emailInput?.value || "").trim().toLowerCase();
    if (!subscriberEmail) return;
    if (submitBtn) submitBtn.disabled = true;
    if (statusEl) statusEl.textContent = "Saving your email for new session dates...";
    try {
      const sb = await getSupabase();
      if (!sb) throw new Error("Could not connect to the database right now.");
      const { error } = await sb.from("event_subscribers").insert({
        email: subscriberEmail,
        source: "hear_about_new_dates_first",
        subscribed: true,
      });
      if (error && error.code !== "23505") throw error;
      if (statusEl) {
        statusEl.textContent =
          error?.code === "23505"
            ? `You're already on the list (${subscriberEmail}) \u2014 I'll let you know first when new dates open.`
            : `You're on the list (${subscriberEmail}) \u2014 I'll let you know first when new dates open.`;
      }
      if (emailInput) emailInput.value = "";
    } catch (err) {
      console.error("Event subscriber save error:", err);
      const subject = encodeURIComponent("New session dates mailing list");
      const body = encodeURIComponent(
        `Hi Nelly,\n\nPlease add ${subscriberEmail} to your list to hear about new sound bath and session dates first.\n\nThanks!`
      );
      if (statusEl) {
        statusEl.innerHTML = `Couldn't save directly just now. <a href="mailto:nelly@soundslikenel.com?subject=${subject}&body=${body}">Click here to email Nelly directly</a> so you don't miss new dates.`;
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
