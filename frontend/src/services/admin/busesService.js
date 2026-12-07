import { api, USE_MOCK, unwrap } from "./http";
import { mockFleetApi } from "./mockFleet";
import { paginate, wait } from "./mockStore";

// Endpoints: backend/docs/API_ENDPOINTS.md -> "Buses"
// Bus: { id, ownerId, owner, registrationNumber, busName, busType, seatingCapacity, airConditioned, description,
//        status: available|assigned|maintenance|inactive, isAvailable, facilities: string[], images: [{ id, imageUrl, isPrimary }] }

// Image URLs from the API are paths on the API server ("/uploads/buses/x.jpg")
export const assetUrl = (path) => {
  if (!path) return "";
  if (/^(https?:|blob:|data:)/.test(path)) return path;
  return `${import.meta.env.VITE_API_URL || "http://localhost:5000"}${path}`;
};

export const primaryImage = (bus) => bus?.images?.find((i) => i.isPrimary) || bus?.images?.[0] || null;

export async function listBuses({ page = 1, limit = 10, search = "", status = "", ownerId = "", airConditioned = "" } = {}) {
  if (USE_MOCK) { await wait(); return paginate(mockFleetApi.buses.list({ search, status, ownerId, airConditioned }), { page, limit }); }
  const body = unwrap(await api.get("/admin/buses", {
    params: { page, limit, search: search || undefined, status: status || undefined, ownerId: ownerId || undefined, airConditioned: airConditioned === "" ? undefined : airConditioned },
  }));
  return { items: body.data, pagination: body.pagination };
}

export async function getBus(id) {
  if (USE_MOCK) { await wait(200); return mockFleetApi.buses.get(id); }
  return unwrap(await api.get(`/admin/buses/${id}`)).data;
}

// payload: { ownerId, registrationNumber, busName?, busType, seatingCapacity, airConditioned, description?, status?, facilities?: string[] }
export async function createBus(payload) {
  if (USE_MOCK) { await wait(400); return mockFleetApi.buses.create(payload); }
  return unwrap(await api.post("/admin/buses", payload)).data;
}

export async function updateBus(id, payload) {
  if (USE_MOCK) { await wait(400); return mockFleetApi.buses.update(id, payload); }
  return unwrap(await api.put(`/admin/buses/${id}`, payload)).data;
}

// status: available | maintenance | inactive  (not allowed while the bus has pending / confirmed assignments)
export async function setBusAvailability(id, status) {
  if (USE_MOCK) { await wait(250); return mockFleetApi.buses.setAvailability(id, status); }
  return unwrap(await api.patch(`/admin/buses/${id}/availability`, { status })).data;
}

export async function deleteBus(id) {
  if (USE_MOCK) { await wait(300); return mockFleetApi.buses.remove(id); }
  await api.delete(`/admin/buses/${id}`);
}

// files: File[] (JPG / PNG / WEBP, max 5 MB each, max 5 per request). Form field name must be "images".
export async function uploadBusImages(id, files) {
  if (USE_MOCK) { await wait(500); return mockFleetApi.buses.addImages(id, files); }
  const form = new FormData();
  files.forEach((f) => form.append("images", f));
  return unwrap(await api.post(`/admin/buses/${id}/images`, form)).data;
}

export async function setPrimaryBusImage(id, imageId) {
  if (USE_MOCK) { await wait(200); return mockFleetApi.buses.setPrimary(id, imageId); }
  await api.patch(`/admin/buses/${id}/images/${imageId}/primary`);
}

export async function deleteBusImage(id, imageId) {
  if (USE_MOCK) { await wait(200); return mockFleetApi.buses.removeImage(id, imageId); }
  await api.delete(`/admin/buses/${id}/images/${imageId}`);
}
