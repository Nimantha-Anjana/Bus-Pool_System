import { api, USE_MOCK, unwrap, wait } from "./http";
import { mock } from "./mockStore";

// Endpoints: backend/docs/API_ENDPOINTS.md -> "Notifications". Every call is scoped to the logged-in user.

export async function listNotifications({ page = 1, limit = 15, unread = false } = {}) {
  if (USE_MOCK) { await wait(200); const r = mock.notifications.list({ page, limit, unread }); return { items: r.data, pagination: r.pagination }; }
  const body = unwrap(await api.get("/notifications", { params: { page, limit, unread: unread ? "true" : undefined } }));
  return { items: body.data, pagination: body.pagination };
}

export async function getUnreadCount() {
  if (USE_MOCK) return mock.notifications.unreadCount();
  return unwrap(await api.get("/notifications/unread-count")).data.unreadCount;
}

export async function markNotificationRead(id) {
  if (USE_MOCK) { await wait(100); return mock.notifications.markRead(id); }
  return unwrap(await api.patch(`/notifications/${id}/read`)).data;
}

export async function markAllNotificationsRead() {
  if (USE_MOCK) { await wait(150); return mock.notifications.markAll(); }
  return unwrap(await api.patch("/notifications/read-all")).data;
}

export async function deleteNotification(id) {
  if (USE_MOCK) { await wait(150); return mock.notifications.remove(id); }
  await api.delete(`/notifications/${id}`);
}

// Lets the sidebar bell and the Notifications page stay in sync without a global store
const EVENT = "bp:notifications-changed";
export const announceNotificationsChanged = () => window.dispatchEvent(new Event(EVENT));
export const onNotificationsChanged = (handler) => {
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
};
