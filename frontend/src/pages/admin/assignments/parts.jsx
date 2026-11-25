import { CheckCircle2, Clock3, Mail, MailX, Play, Send, UserRound, XCircle, Ban, Flag, Wrench } from "lucide-react";
import { StatusBadge } from "../../../components/ops-ui/ui";
import { formatDateTime, humanize } from "../../../components/ops-ui/format";

export const CLOSED_STATUSES = ["completed", "cancelled", "rejected"];
export const isClosed = (a) => CLOSED_STATUSES.includes(a.assignmentStatus);

export const ASSIGNMENT_STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
  { value: "completed", label: "Completed" },
];

// Two small badges: what the driver and the bus owner answered
export function ResponsePair({ assignment }) {
  return (
    <div className="op-response-pair">
      <span title="Driver response"><UserRound size={12} /> <StatusBadge status={assignment.driverStatus} /></span>
      <span title="Bus owner response"><Wrench size={12} /> <StatusBadge status={assignment.ownerStatus} /></span>
    </div>
  );
}

/* ---------- timeline ---------- */

const ICONS = {
  created: Send, confirmed: CheckCircle2, started: Play, completed: Flag, cancelled: Ban,
  accepted: CheckCircle2, rejected: XCircle, email: Mail, emailFailed: MailX, admin: Clock3,
};
const TONES = {
  created: "blue", confirmed: "green", started: "purple", completed: "blue", cancelled: "gray",
  accepted: "green", rejected: "red", email: "gray", emailFailed: "red", admin: "gray",
};

// Builds one chronological list from everything the API knows about an assignment
export function buildTimeline(assignment, activity = []) {
  const events = [];
  const add = (kind, at, title, detail) => at && events.push({ kind, at, title, detail });

  add("created", assignment.createdAt, "Assignment created", `Tour ${assignment.tour.tourCode} · ${assignment.bus.registrationNumber} · ${assignment.driver.user.firstName} ${assignment.driver.user.lastName}`);

  (assignment.responses || []).forEach((r) => {
    const who = r.responderType === "driver" ? `Driver ${assignment.driver.user.firstName} ${assignment.driver.user.lastName}` : `Bus owner ${assignment.owner.ownerName}`;
    add(r.response, r.respondedAt, `${who} ${r.response} the assignment`, r.reason ? `Reason: ${r.reason}` : null);
  });

  (assignment.emailLogs || []).forEach((e) => {
    const failed = e.deliveryStatus === "failed";
    add(failed ? "emailFailed" : "email", e.sentAt || e.createdAt, `${humanize(e.emailType)} e-mail ${e.deliveryStatus === "sent" ? "sent" : e.deliveryStatus === "failed" ? "failed" : "queued"}`, `To ${e.recipientEmail}${failed && e.errorMessage ? ` · ${e.errorMessage}` : ""}`);
  });

  add("confirmed", assignment.confirmedAt, "Assignment confirmed", "Driver and bus owner both accepted.");
  add("started", assignment.startedAt, "Tour started");
  add("completed", assignment.completedAt, "Assignment completed");
  add("cancelled", assignment.cancelledAt, "Assignment cancelled");

  activity
    .filter((a) => /^assignments\.(update|delete)/.test(a.action))
    .forEach((a) => add("admin", a.createdAt, `Admin change: ${humanize(a.action)}`, `${a.user ? `${a.user.firstName} ${a.user.lastName}` : "System"}${a.description ? ` · ${a.description}` : ""}`));

  return events.sort((x, y) => new Date(y.at) - new Date(x.at));
}

export function Timeline({ events }) {
  if (!events.length) return <p className="op-muted">No history yet.</p>;

  return (
    <ol className="op-timeline">
      {events.map((e, i) => {
        const Icon = ICONS[e.kind] || Clock3;
        return (
          <li key={`${e.kind}-${e.at}-${i}`}>
            <span className={`op-timeline-icon ${TONES[e.kind] || "gray"}`}><Icon size={14} /></span>
            <div>
              <strong>{e.title}</strong>
              {e.detail && <p>{e.detail}</p>}
              <small>{formatDateTime(e.at)}</small>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
