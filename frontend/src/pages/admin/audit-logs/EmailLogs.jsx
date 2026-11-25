import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock3, Eye, MailX, RotateCcw, Send } from "lucide-react";
import {
  Alert, Button, Card, DataTable, DateField, EmptyState, FilterBar, FilterSelect, IconButton, KeyValue, Modal, PageHeader, Pagination, StatTile, StatusBadge, useToast,
} from "../../../components/ops-ui/ui";
import { useAsync, useDebounced } from "../../../components/ops-ui/hooks";
import { dayEnd, dayStart, formatDateTime, humanize } from "../../../components/ops-ui/format";
import { listEmailLogs } from "../../../services/ops/emailLogsService";
import { resendAssignmentEmails } from "../../../services/ops/assignmentsService";
import { getErrorMessage } from "../../../services/ops/http";

const LIMIT = 15;
const STATUS_OPTIONS = [
  { value: "", label: "All statuses" }, { value: "sent", label: "Sent" }, { value: "failed", label: "Failed" }, { value: "pending", label: "Pending" },
];
const TYPE_OPTIONS = [
  { value: "", label: "All e-mail types" },
  { value: "assignment_request", label: "Assignment request" },
  { value: "assignment_updated", label: "Assignment updated" },
  { value: "assignment_cancelled", label: "Assignment cancelled" },
  { value: "assignment_reminder", label: "Reminder" },
];
const EMPTY = { recipient: "", status: "", type: "", from: "", to: "", assignmentId: "" };

export default function EmailLogs() {
  const [params] = useSearchParams();
  const [notify, toastNode] = useToast();
  const [filters, setFilters] = useState({ ...EMPTY, status: params.get("status") || "", assignmentId: params.get("assignmentId") || "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [resendingId, setResendingId] = useState(null);
  const [modalError, setModalError] = useState("");

  const recipient = useDebounced(filters.recipient);
  const { status, type, from, to, assignmentId } = filters;

  const logs = useAsync(
    () => listEmailLogs({ page, limit: LIMIT, recipient, status, type, assignmentId, from: dayStart(from), to: dayEnd(to) }),
    [page, recipient, status, type, assignmentId, from, to]
  );
  const counts = useAsync(async () => {
    const [sent, failed, pending] = await Promise.all(["sent", "failed", "pending"].map((s) => listEmailLogs({ page: 1, limit: 1, status: s }).then((r) => r.pagination.total)));
    return { sent, failed, pending };
  }, []);

  useEffect(() => { setModalError(""); }, [open]);

  const update = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const filtered = Object.entries(filters).some(([k, v]) => v !== EMPTY[k]);

  // "Retry": there is no per-e-mail retry in the API (failed e-mails are retried automatically by the server).
  // This issues new links and e-mails whoever has not answered yet, for pending assignments.
  const resend = async (log) => {
    setResendingId(log.id);
    setModalError("");
    try {
      const r = await resendAssignmentEmails(log.assignmentId);
      notify(`New response links sent${r.emails?.length ? ` to ${r.emails.length} recipient(s)` : ""}.`);
      logs.reload({ silent: true });
      counts.reload({ silent: true });
    } catch (e) {
      const message = getErrorMessage(e);
      setModalError(message);
      notify(message, "error");
    } finally {
      setResendingId(null);
    }
  };

  const canResend = (log) => log.deliveryStatus === "failed" && Boolean(log.assignmentId);

  const columns = [
    { key: "createdAt", header: "Created", render: (l) => <span className="op-nowrap">{formatDateTime(l.createdAt)}</span> },
    { key: "recipientEmail", header: "Recipient", render: (l) => <strong className="op-break">{l.recipientEmail}</strong> },
    { key: "emailType", header: "Type", render: (l) => humanize(l.emailType) },
    { key: "subject", header: "Subject", render: (l) => <span className="op-clamp-2">{l.subject}</span> },
    { key: "deliveryStatus", header: "Status", render: (l) => <StatusBadge status={l.deliveryStatus} /> },
    { key: "attempts", header: "Attempts" },
    {
      key: "result", header: "Result",
      render: (l) => (l.deliveryStatus === "failed" ? <span className="op-clamp-2 op-error-text">{l.errorMessage || "Unknown error"}</span> : l.sentAt ? formatDateTime(l.sentAt) : "—"),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="EMAIL LOGS"
        title="Email Logs"
        subtitle="Delivery history of every assignment e-mail. The e-mail text and the response links are never stored."
      />

      <div className="op-stats">
        <StatTile label="Sent" value={counts.data?.sent ?? "–"} icon={CheckCircle2} tone="green" />
        <StatTile label="Failed" value={counts.data?.failed ?? "–"} icon={MailX} tone={counts.data?.failed ? "red" : "gray"} hint={counts.data?.failed ? "Retried automatically" : undefined} />
        <StatTile label="Pending" value={counts.data?.pending ?? "–"} icon={Clock3} tone="amber" />
      </div>

      <Card>
        <FilterBar search={filters.recipient} onSearch={(v) => update({ recipient: v })} placeholder="Search by recipient e-mail">
          <FilterSelect label="Filter by status" value={status} onChange={(v) => update({ status: v })} options={STATUS_OPTIONS} />
          <FilterSelect label="Filter by type" value={type} onChange={(v) => update({ type: v })} options={TYPE_OPTIONS} />
          <DateField label="From" value={from} onChange={(v) => update({ from: v })} />
          <DateField label="To" value={to} onChange={(v) => update({ to: v })} />
          {filtered && <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => { setFilters(EMPTY); setPage(1); }}>Reset</Button>}
        </FilterBar>

        {assignmentId && <Alert type="info">Showing e-mails of assignment A-{assignmentId} only. <button type="button" className="op-link" onClick={() => update({ assignmentId: "" })}>Show all</button></Alert>}
        {from && to && from > to && <Alert type="info">“From” is after “To”, so nothing can match.</Alert>}
        {logs.error && <Alert onRetry={logs.reload}>{logs.error}</Alert>}

        <DataTable
          columns={columns} rows={logs.data?.items || []} loading={logs.loading && !logs.data} onRowClick={setOpen}
          empty={!logs.error && <EmptyState title="No e-mails found" text={filtered ? "Try changing the filters." : "E-mails sent for assignments will be listed here."} />}
          actions={(l) => (
            <>
              <IconButton icon={Eye} label="View details" onClick={() => setOpen(l)} />
              {canResend(l) && <IconButton icon={Send} label="Resend assignment e-mails" disabled={resendingId === l.id} onClick={() => resend(l)} />}
            </>
          )}
        />
        <Pagination pagination={logs.data?.pagination} onPageChange={setPage} />
      </Card>

      <Modal
        open={Boolean(open)} title="E-mail details" onClose={() => setOpen(null)}
        footer={open && canResend(open) && (
          <Button icon={Send} loading={resendingId === open.id} onClick={() => resend(open)}>Resend assignment e-mails</Button>
        )}
      >
        {open && (
          <>
            {open.deliveryStatus === "failed" && (
              <Alert type="warning">
                This e-mail failed after {open.attempts} attempt(s). The server retries failed e-mails automatically.
                {canResend(open) ? " You can also resend: new links are issued and everyone who has not answered is e-mailed again (pending assignments only)." : ""}
              </Alert>
            )}
            {modalError && <Alert>{modalError}</Alert>}
            <KeyValue items={[
              ["Recipient", open.recipientEmail], ["Type", humanize(open.emailType)],
              ["Status", <StatusBadge key="s" status={open.deliveryStatus} />], ["Attempts", open.attempts],
              ["Subject", open.subject], ["Created", formatDateTime(open.createdAt)],
              ["Sent at", open.sentAt ? formatDateTime(open.sentAt) : "—"], ["Provider message ID", open.providerMessageId],
              ["Assignment", open.assignmentId ? <Link key="a" className="op-link" to={`/admin/assignments/${open.assignmentId}`} onClick={() => setOpen(null)}>A-{open.assignmentId}</Link> : "Removed or none"],
              open.errorMessage ? ["Error", <span key="e" className="op-error-text">{open.errorMessage}</span>] : null,
            ]} />
          </>
        )}
      </Modal>
      {toastNode}
    </div>
  );
}
