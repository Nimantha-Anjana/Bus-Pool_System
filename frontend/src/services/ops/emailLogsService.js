import { api, USE_MOCK, unwrap, wait } from "./http";
import { mock } from "./mockStore";

// GET /api/admin/email-logs?status=pending|sent|failed&type=&recipient=&assignmentId=&from=&to=&page=&limit=&sort=&order=
// The e-mail body and the response links are never stored, only who / what / delivery status.
const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null));

export async function listEmailLogs({ page = 1, limit = 15, ...filters } = {}) {
  if (USE_MOCK) { await wait(250); const r = mock.emails.list({ page, limit, ...filters }); return { items: r.data, pagination: r.pagination }; }
  const body = unwrap(await api.get("/admin/email-logs", { params: clean({ page, limit, sort: "createdAt", order: "desc", ...filters }) }));
  return { items: body.data, pagination: body.pagination };
}

// There is no "retry this one e-mail" endpoint: failed mails are retried automatically by the server every 10 minutes
// (up to a limit). What an admin CAN do is POST /api/admin/assignments/:id/resend, which issues new links and e-mails
// whoever has not answered yet. That is what the "Resend" button calls (see assignmentsService.resendAssignmentEmails).
