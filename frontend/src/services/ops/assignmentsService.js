import { api, USE_MOCK, unwrap, wait, paginate } from "./http";
import { mock } from "./mockStore";

// Endpoints: backend/docs/API_ENDPOINTS.md -> "Assignments"
// assignment_status: pending | confirmed | rejected | cancelled | completed

const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null));

const searchText = (a) => [
  a.tour?.tourCode, a.tour?.tourName, a.tour?.startLocation, a.tour?.destination, a.bus?.registrationNumber, a.bus?.busName,
  a.owner?.ownerName, a.driver?.user?.firstName, a.driver?.user?.lastName, `A-${a.id}`, a.id,
].join(" ").toLowerCase();

/**
 * Assignment list. Filters: status, tourId, busId, driverId, ownerId, from, to (ISO), search.
 * The API has no free-text search, so with `search` we load the filtered list once and page it here;
 * without it the server does the paging.
 */
export async function listAssignments({ page = 1, limit = 10, search = "", statusIn = null, sort = "assignedStartAt", order = "desc", ...filters } = {}) {
  const text = search.trim().toLowerCase();
  const keep = (a) => (!text || searchText(a).includes(text)) && (!statusIn || statusIn.includes(a.assignmentStatus));

  if (USE_MOCK) {
    await wait();
    return paginate(mock.assignments.list(filters).filter(keep), { page, limit });
  }

  // `statusIn` (several statuses at once, used by the History page) and `search` are applied here, the rest by the server
  if (text || statusIn) {
    const all = unwrap(await api.get("/admin/assignments", { params: clean({ ...filters, sort, order }) })).data;
    return paginate(all.filter(keep), { page, limit });
  }

  const body = unwrap(await api.get("/admin/assignments", { params: clean({ ...filters, page, limit, sort, order }) }));
  return { items: body.data, pagination: body.pagination };
}

// Assignment + responses (accept / reject history) + e-mail log + link status (never the link itself)
export async function getAssignment(id) {
  if (USE_MOCK) { await wait(200); return mock.assignments.get(id); }
  return unwrap(await api.get(`/admin/assignments/${id}`)).data;
}

// Buses and drivers that are FREE for a tour (or a from/to window). excludeAssignmentId = when re-assigning.
export async function getAvailability({ tourId, from, to, excludeAssignmentId } = {}) {
  if (USE_MOCK) { await wait(300); return mock.assignments.availability({ tourId, from, to, excludeAssignmentId }); }
  return unwrap(await api.get("/admin/assignments/availability", { params: clean({ tourId, from, to, excludeAssignmentId }) })).data;
}

// payload: { tourId, busId, driverId, assignedStartAt?, assignedEndAt? }  -> { assignment, warnings, emails }
export async function createAssignment(payload) {
  if (USE_MOCK) { await wait(500); const r = mock.assignments.create(payload); return { assignment: r.data, warnings: r.warnings, emails: [] }; }
  const body = unwrap(await api.post("/admin/assignments", payload));
  return { assignment: body.data, warnings: body.warnings || [], emails: body.emails || [] };
}

// Re-assign: { busId?, driverId?, assignedStartAt?, assignedEndAt? } - owner and driver must answer again
export async function reassignAssignment(id, payload) {
  if (USE_MOCK) { await wait(500); const r = mock.assignments.update(id, payload); return { assignment: r.data, warnings: r.warnings, emails: [] }; }
  const body = unwrap(await api.put(`/admin/assignments/${id}`, payload));
  return { assignment: body.data, warnings: body.warnings || [], emails: body.emails || [] };
}

export async function cancelAssignment(id) {
  if (USE_MOCK) { await wait(400); return { assignment: mock.assignments.update(id, { assignmentStatus: "cancelled" }).data, emails: [] }; }
  const body = unwrap(await api.put(`/admin/assignments/${id}`, { assignmentStatus: "cancelled" }));
  return { assignment: body.data, emails: body.emails || [] };
}

// Issues NEW response links and e-mails whoever has not answered yet (pending assignments only). Old links stop working.
export async function resendAssignmentEmails(id) {
  if (USE_MOCK) { await wait(400); return mock.assignments.resend(id); }
  const body = unwrap(await api.post(`/admin/assignments/${id}/resend`));
  return { emails: body.emails || [], message: body.message };
}

export async function deleteAssignment(id) {
  if (USE_MOCK) { await wait(300); return mock.assignments.remove(id); }
  await api.delete(`/admin/assignments/${id}`);
}

/* ---------- dropdown data (tours / buses / drivers / owners belong to other modules; read-only here) ---------- */

export async function listTourOptions() {
  if (USE_MOCK) { await wait(150); return mock.lookups.tours(); }
  return unwrap(await api.get("/admin/tours", { params: { limit: 100, sort: "startAt", order: "asc" } })).data;
}

export async function listBusOptions() {
  if (USE_MOCK) { await wait(150); return mock.lookups.buses(); }
  return unwrap(await api.get("/admin/buses", { params: { limit: 100 } })).data;
}

export async function listDriverOptions() {
  if (USE_MOCK) { await wait(150); return mock.lookups.drivers(); }
  return unwrap(await api.get("/admin/drivers", { params: { limit: 100 } })).data;
}

export async function listOwnerOptions() {
  if (USE_MOCK) { await wait(150); return mock.lookups.owners(); }
  return unwrap(await api.get("/admin/bus-owners", { params: { limit: 100 } })).data;
}

// Counts for the summary tiles (the API has no stats endpoint, so one tiny request per status)
export async function getAssignmentCounts() {
  const statuses = ["pending", "confirmed", "rejected", "cancelled", "completed"];
  if (USE_MOCK) {
    await wait(150);
    const all = mock.assignments.list();
    return Object.fromEntries(statuses.map((s) => [s, all.filter((a) => a.assignmentStatus === s).length]));
  }
  const totals = await Promise.all(
    statuses.map(async (status) => unwrap(await api.get("/admin/assignments", { params: { status, page: 1, limit: 1 } })).pagination?.total ?? 0)
  );
  return Object.fromEntries(statuses.map((s, i) => [s, totals[i]]));
}
