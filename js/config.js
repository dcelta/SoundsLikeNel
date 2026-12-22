export const SUPABASE_URL = "https://bcpngjwhziiyyimvaqjd.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_slCa8Ft-IOv9rxX4qiQDew_tnxrcxSA";
export const DISCOVERY_EVENT_TYPE_ID = 8163653;
export const DEFAULT_REQUIRED_PAID_SESSIONS = 3;

export const CAL_LINK = "nelly-fernandez-kzmccp";

// Option A: Update these slugs & event type IDs to match your Cal.com links / Supabase secrets
export const BUNDLE_LINKS = {
  150: "https://cal.com/nelly-fernandez-kzmccp/intro-bundle-offer",
  90: "https://cal.com/nelly-fernandez-kzmccp/intro-bundle-offer-90min-sessions",
};
export const BUNDLE_150_IDS = [];
export const BUNDLE_90_IDS = [];

export const STORAGE_KEY = "sln_client_bookings_v1";
export const LAST_EMAIL_KEY = "sln_last_client_email_v1";
export const ADMIN_PASSCODE_SESSION_KEY = "sln_nelly_passcode_v1";
export const PENDING_LOCAL_TTL_MS = 60 * 1000;

export const MARK_DISCOVERY_URL = `${SUPABASE_URL}/functions/v1/mark-discovery-complete`;
export const SEND_ANNOUNCEMENT_URL = `${SUPABASE_URL}/functions/v1/send-event-announcement`;
export const INSTRUCTOR_HASHES = new Set(["#instructor", "#nelly"]);
