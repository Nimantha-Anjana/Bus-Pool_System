import { api, USE_MOCK, unwrap, wait } from "./http";
import { mock } from "./mockStore";

// Endpoints: backend/docs/API_ENDPOINTS.md -> "GPS" (admin view). A bus counts as "live" when its newest point
// was RECEIVED less than 5 minutes ago (the API sets `isLive`).

// One row per bus that is on a tour right now: { assignmentId, bus, tour, driver, location|null, isLive }
export async function getLiveBuses() {
  if (USE_MOCK) { await wait(200); return mock.gps.live(); }
  return unwrap(await api.get("/admin/gps/live")).data;
}

// Latest position of ONE bus: { bus, location|null, isLive, tour?, driver? }
export async function getBusLocation(busId) {
  if (USE_MOCK) { await wait(150); return mock.gps.location(busId); }
  return unwrap(await api.get(`/admin/buses/${busId}/location`)).data;
}

// Route history of one bus: { bus, count, limit, points: [{ latitude, longitude, speed, heading, recordedAt, ... }] }
// from / to are ISO strings; limit max 5000 (API default 500).
export async function getBusHistory(busId, { from, to, assignmentId, limit = 1000, order = "asc" } = {}) {
  if (USE_MOCK) { await wait(300); return mock.gps.history(busId, { from, to, limit, order }); }
  const params = { limit, order };
  if (from) params.from = from;
  if (to) params.to = to;
  if (assignmentId) params.assignmentId = assignmentId;
  return unwrap(await api.get(`/admin/buses/${busId}/gps-history`, { params })).data;
}
