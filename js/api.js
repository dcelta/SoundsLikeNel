import {
  SUPABASE_ANON_KEY,
  MARK_DISCOVERY_URL,
  SEND_ANNOUNCEMENT_URL,
  DEFAULT_REQUIRED_PAID_SESSIONS,
} from "./config.js";

let cachedLoyaltyThreshold = null;

export function getCachedLoyaltyThreshold() {
  return cachedLoyaltyThreshold;
}

export function setCachedLoyaltyThreshold(val) {
  cachedLoyaltyThreshold = val;
}

export async function callMarkDiscovery(payload, passcode) {
  const headers = {
    "Content-Type": "application/json",
    apikey: SUPABASE_ANON_KEY,
  };
  if (passcode) headers["x-admin-passcode"] = passcode;
  const res = await fetch(MARK_DISCOVERY_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export async function callSendAnnouncement(payload, passcode) {
  const res = await fetch(SEND_ANNOUNCEMENT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      "x-admin-passcode": passcode,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export async function fetchLoyaltyThreshold(forceRefresh = false) {
  if (!forceRefresh && typeof cachedLoyaltyThreshold === "number") {
    return cachedLoyaltyThreshold;
  }
  try {
    const data = await callMarkDiscovery({ action: "get_loyalty_threshold" });
    const parsed = Number(data?.required_paid_sessions);
    if (Number.isInteger(parsed) && parsed >= 1) {
      cachedLoyaltyThreshold = parsed;
      return parsed;
    }
  } catch (err) {
    console.warn("Loyalty threshold fetch fallback:", err);
  }
  return cachedLoyaltyThreshold ?? DEFAULT_REQUIRED_PAID_SESSIONS;
}
