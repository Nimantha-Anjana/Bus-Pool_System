import { api, USE_MOCK, unwrap } from "./http";
import { mockFleetApi } from "./mockFleet";
import { paginate, wait } from "./mockStore";

// Endpoints: backend/docs/API_ENDPOINTS.md -> "Bus owners"
// Owner: { id, ownerName, phone, email, address, nic, businessRegistrationNo, status: active|inactive, notes, busCount? }

export async function listOwners({ page = 1, limit = 10, search = "", status = "" } = {}) {
  if (USE_MOCK) { await wait(); return paginate(mockFleetApi.owners.list({ search, status }), { page, limit }); }
  const body = unwrap(await api.get("/admin/bus-owners", { params: { page, limit, search: search || undefined, status: status || undefined } }));
  return { items: body.data, pagination: body.pagination };
}

export async function listAllOwners() {
  if (USE_MOCK) { await wait(150); return mockFleetApi.owners.list(); }
  return unwrap(await api.get("/admin/bus-owners")).data;
}

export async function getOwner(id) {
  if (USE_MOCK) { await wait(200); return mockFleetApi.owners.get(id); }
  return unwrap(await api.get(`/admin/bus-owners/${id}`)).data;
}

export async function createOwner(payload) {
  if (USE_MOCK) { await wait(400); return mockFleetApi.owners.create(payload); }
  return unwrap(await api.post("/admin/bus-owners", payload)).data;
}

export async function updateOwner(id, payload) {
  if (USE_MOCK) { await wait(400); return mockFleetApi.owners.update(id, payload); }
  return unwrap(await api.put(`/admin/bus-owners/${id}`, payload)).data;
}

export async function deleteOwner(id) {
  if (USE_MOCK) { await wait(300); return mockFleetApi.owners.remove(id); }
  await api.delete(`/admin/bus-owners/${id}`);
}
