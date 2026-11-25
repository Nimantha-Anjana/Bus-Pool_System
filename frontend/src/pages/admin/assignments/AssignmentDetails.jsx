import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Ban, MapPin, Repeat, Send, Trash2 } from "lucide-react";
import {
  Alert, Button, Card, ConfirmDialog, KeyValue, PageHeader, Spinner, StatusBadge, useToast,
} from "../../../components/ops-ui/ui";
import { useAsync } from "../../../components/ops-ui/hooks";
import { driverName, formatDateTime, formatRange, humanize } from "../../../components/ops-ui/format";
import {
  cancelAssignment, deleteAssignment, getAssignment, resendAssignmentEmails,
} from "../../../services/ops/assignmentsService";
import { listActivityLogs } from "../../../services/ops/activityLogsService";
import { getErrorMessage } from "../../../services/ops/http";
import { Timeline, buildTimeline } from "./parts";

const linkState = (t) => {
  if (t.revokedAt) return ["gray", "Revoked"];
  if (t.usedAt) return ["green", "Used"];
  if (new Date(t.expiresAt) < new Date()) return ["red", "Expired"];
  return ["blue", "Active"];
};

export default function AssignmentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [notify, toastNode] = useToast();
  const [flash, setFlash] = useState(location.state?.flash || null);
  const [dialog, setDialog] = useState(null); // "cancel" | "delete" | null
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [resending, setResending] = useState(false);

  const detail = useAsync(() => getAssignment(id), [id]);
  const activity = useAsync(() => listActivityLogs({ entityType: "assignments", entityId: id, limit: 50 }).then((r) => r.items).catch(() => []), [id]);

  if (detail.loading && !detail.data) return <Spinner label="Loading assignment…" />;
  if (detail.error) {
    return (
      <div>
        <Alert onRetry={detail.reload}>{detail.error}</Alert>
        <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate("/admin/assignments")}>Back to assignments</Button>
      </div>
    );
  }

  const a = detail.data;
  const status = a.assignmentStatus;
  const open = ["pending", "confirmed"].includes(status);
  const lastResponse = (type) => [...(a.responses || [])].reverse().find((r) => r.responderType === type);
  const driverReply = lastResponse("driver");
  const ownerReply = lastResponse("owner");
  const trackable = status === "confirmed" && a.tour.status === "ongoing";

  const run = async (fn, doneMessage) => {
    setBusy(true);
    setDialogError("");
    try {
      await fn();
      if (doneMessage) notify(doneMessage);
      setDialog(null);
      return true;
    } catch (e) {
      setDialogError(getErrorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const doCancel = async () => {
    if (await run(() => cancelAssignment(a.id), "Assignment cancelled. Owner and driver were e-mailed.")) { setFlash(null); detail.reload({ silent: true }); activity.reload({ silent: true }); }
  };
  const doDelete = async () => {
    if (await run(() => deleteAssignment(a.id))) navigate("/admin/assignments");
  };
  const doResend = async () => {
    setResending(true);
    try {
      const r = await resendAssignmentEmails(a.id);
      notify(`New response links sent${r.emails?.length ? ` to ${r.emails.length} recipient(s)` : ""}. Older links no longer work.`);
      detail.reload({ silent: true });
    } catch (e) {
      notify(getErrorMessage(e), "error");
    } finally {
      setResending(false);
    }
  };

  const failedEmails = (flash?.emails || []).filter((e) => e.status === "failed" || e.deliveryStatus === "failed");

  return (
    <div>
      <PageHeader
        eyebrow="ASSIGNMENT DETAILS"
        title={`A-${a.id} · ${a.tour.tourName}`}
        subtitle={`${a.tour.tourCode} · ${a.tour.startLocation} → ${a.tour.destination}`}
        actions={(
          <>
            <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate("/admin/assignments")}>Back</Button>
            {trackable && <Button variant="secondary" icon={MapPin} onClick={() => navigate(`/admin/tracking?bus=${a.bus.id}`)}>Track bus</Button>}
            {status === "pending" && <Button variant="secondary" icon={Send} loading={resending} onClick={doResend}>Resend links</Button>}
            {open || status === "rejected" ? <Button variant="secondary" icon={Repeat} onClick={() => navigate(`/admin/assignments/${a.id}/reassign`)}>Re-assign</Button> : null}
            {open && <Button variant="danger-outline" icon={Ban} onClick={() => { setDialogError(""); setDialog("cancel"); }}>Cancel</Button>}
            {!["confirmed", "completed"].includes(status) && <Button variant="danger-outline" icon={Trash2} onClick={() => { setDialogError(""); setDialog("delete"); }}>Delete</Button>}
          </>
        )}
      />

      {flash && (
        <>
          <Alert type="success">{flash.message}</Alert>
          {flash.warnings?.map((w) => <Alert key={w} type="warning">{w}</Alert>)}
          {failedEmails.length > 0 && <Alert type="warning">{failedEmails.length} e-mail(s) could not be sent. The server retries automatically; see <Link to={`/admin/email-logs?assignmentId=${a.id}`}>Email Logs</Link>.</Alert>}
        </>
      )}

      {/* status */}
      <div className="op-status-grid">
        <div className="op-status-box overall">
          <small>Assignment status</small>
          <StatusBadge status={status} />
          <p>
            {status === "pending" && "Waiting for the driver and the bus owner."}
            {status === "confirmed" && `Confirmed ${formatDateTime(a.confirmedAt)}.`}
            {status === "rejected" && (a.rejectionReason || "Rejected. Re-assign a different bus or driver.")}
            {status === "cancelled" && `Cancelled ${formatDateTime(a.cancelledAt)}.`}
            {status === "completed" && `Completed ${formatDateTime(a.completedAt)}.`}
          </p>
        </div>
        <ResponseBox title="Driver response" name={driverName(a.driver)} status={a.driverStatus} reply={driverReply} />
        <ResponseBox title="Bus owner response" name={a.owner.ownerName} status={a.ownerStatus} reply={ownerReply} />
      </div>

      <div className="op-grid-2">
        <Card title="Tour" actions={<Link className="op-link" to={`/admin/tours/${a.tour.id}`}>Open tour <ArrowRight size={12} /></Link>}>
          <KeyValue items={[
            ["Tour", a.tour.tourName], ["Code", a.tour.tourCode],
            ["Route", `${a.tour.startLocation} → ${a.tour.destination}`], ["Passengers", a.tour.passengerCount],
            ["Tour dates", formatRange(a.tour.startAt, a.tour.endAt)], ["Tour status", <StatusBadge key="s" status={a.tour.status} />],
            ["Assigned period", formatRange(a.assignedStartAt, a.assignedEndAt)],
          ]} />
        </Card>
        <Card title="Bus & owner">
          <KeyValue items={[
            ["Registration", a.bus.registrationNumber], ["Name", a.bus.busName],
            ["Type", a.bus.busType], ["Seats", a.bus.seatingCapacity],
            ["Owner", a.owner.ownerName], ["Owner contact", `${a.owner.phone || "—"} · ${a.owner.email || "—"}`],
          ]} />
        </Card>
        <Card title="Driver">
          <KeyValue items={[
            ["Name", driverName(a.driver)], ["Phone", a.driver.user?.phone], ["E-mail", a.driver.user?.email],
            ["Licence", a.driver.licenseNumber], ["NIC", a.driver.nic], ["Driver status", <StatusBadge key="d" status={a.driver.status} />],
          ]} />
        </Card>
        <Card title="Response links" subtitle="Single-use links e-mailed to the owner and the driver. The links themselves are never shown.">
          {(a.actionTokens || []).length === 0 ? <p className="op-muted">No links have been issued.</p> : (
            <ul className="op-links">
              {a.actionTokens.map((t) => {
                const [tone, label] = linkState(t);
                return (
                  <li key={t.id}>
                    <div><strong>{humanize(t.responderType)}</strong><small>{t.recipientEmail}</small></div>
                    <div className="op-right"><StatusBadge tone={tone} label={label} /><small>Expires {formatDateTime(t.expiresAt)}</small></div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="Assignment history"
        subtitle="Everything that happened to this assignment, newest first."
        actions={<Link className="op-link" to={`/admin/email-logs?assignmentId=${a.id}`}>E-mail log <ArrowRight size={12} /></Link>}
      >
        <Timeline events={buildTimeline(a, activity.data || [])} />
      </Card>

      <ConfirmDialog
        open={dialog === "cancel"} title="Cancel this assignment?" confirmLabel="Cancel assignment"
        message="The bus owner and the driver will be notified by e-mail and their response links stop working. The bus is released if it has no other assignment."
        loading={busy} error={dialogError} onConfirm={doCancel} onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "delete"} title="Delete this assignment?" confirmLabel="Delete"
        message="This removes the assignment and its response history permanently. Use Cancel instead if you want to keep a record."
        loading={busy} error={dialogError} onConfirm={doDelete} onCancel={() => setDialog(null)}
      />
      {toastNode}
    </div>
  );
}

function ResponseBox({ title, name, status, reply }) {
  return (
    <div className="op-status-box">
      <small>{title}</small>
      <StatusBadge status={status} />
      <p><strong>{name}</strong></p>
      {reply ? (
        <p>{humanize(reply.response)} {formatDateTime(reply.respondedAt)}{reply.reason ? <><br />“{reply.reason}”</> : null}</p>
      ) : (
        <p>{status === "pending" ? "No answer yet." : "—"}</p>
      )}
    </div>
  );
}
