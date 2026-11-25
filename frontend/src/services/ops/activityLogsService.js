import { api, USE_MOCK, unwrap, wait } from "./http";
import { mock } from "./mockStore";

// GET /api/admin/activity-logs?userId=&action=&entityType=&entityId=&from=&to=&page=&limit=
// `action` matches by PREFIX, e.g. action=assignments finds assignments.create, assignments.update ...
const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null));

export async function listActivityLogs({ page = 1, limit = 20, ...filters } = {}) {
  if (USE_MOCK) { await wait(250); const r = mock.activity.list({ page, limit, ...filters }); return { items: r.data, pagination: r.pagination }; }
  const body = unwrap(await api.get("/admin/activity-logs", { params: clean({ page, limit, ...filters }) }));
  return { items: body.data, pagination: body.pagination };
}

// Demo users for the "User" filter in mock mode. The real API has no user list endpoint: the page lists the users it has seen.
export const mockLogUsers = () => mock.activity.users();
