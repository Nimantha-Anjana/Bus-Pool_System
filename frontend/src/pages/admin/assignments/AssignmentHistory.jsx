import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Eye, RotateCcw } from "lucide-react";
import {
  Alert, Button, Card, DataTable, DateField, EmptyState, FilterBar, FilterSelect, IconButton, PageHeader, Pagination, StatusBadge,
} from "../../../components/ops-ui/ui";
import { useAsync, useDebounced } from "../../../components/ops-ui/hooks";
import { dayEnd, dayStart, driverName, formatDateTime, formatRange } from "../../../components/ops-ui/format";
import { listAssignments } from "../../../services/ops/assignmentsService";
import { CLOSED_STATUSES } from "./parts";

const LIMIT = 10;
const OUTCOMES = [
  { value: "", label: "All outcomes" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "rejected", label: "Rejected" },
];
const EMPTY = { search: "", outcome: "", from: "", to: "" };

// Finished assignments (completed / cancelled / rejected). Open ones live on the Assignments page.
export default function AssignmentHistory() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const search = useDebounced(filters.search);
  const { outcome, from, to } = filters;

  const { data, loading, error, reload } = useAsync(
    () => listAssignments({
      page, limit: LIMIT, search, statusIn: outcome ? [outcome] : CLOSED_STATUSES,
      from: dayStart(from), to: dayEnd(to),
    }),
    [page, search, outcome, from, to]
  );

  const update = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const filtered = Object.entries(filters).some(([k, v]) => v !== EMPTY[k]);

  const closedAt = (a) => a.completedAt || a.cancelledAt || a.updatedAt;
  const note = (a) => (a.assignmentStatus === "rejected"
    ? `${a.ownerStatus === "rejected" ? "Owner" : "Driver"} rejected${a.rejectionReason ? `: ${a.rejectionReason}` : ""}`
    : a.assignmentStatus === "completed" ? "Tour finished" : "Cancelled by admin");

  const columns = [
    { key: "id", header: "Assignment", render: (a) => <strong>A-{a.id}</strong> },
    {
      key: "tour", header: "Tour",
      render: (a) => <div><strong>{a.tour.tourName}</strong><small>{a.tour.tourCode} · <span className="op-route">{a.tour.startLocation} <ArrowRight size={11} /> {a.tour.destination}</span></small></div>,
    },
    { key: "bus", header: "Bus", render: (a) => <div><strong>{a.bus.registrationNumber}</strong><small>{a.owner.ownerName}</small></div> },
    { key: "driver", header: "Driver", render: (a) => driverName(a.driver) },
    { key: "period", header: "Period", render: (a) => <span className="op-nowrap">{formatRange(a.assignedStartAt, a.assignedEndAt)}</span> },
    { key: "outcome", header: "Outcome", render: (a) => <div><StatusBadge status={a.assignmentStatus} /><small className="op-clamp">{note(a)}</small></div> },
    { key: "closed", header: "Closed on", render: (a) => <span className="op-nowrap">{formatDateTime(closedAt(a))}</span> },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="ASSIGNMENTS"
        title="Assignment History"
        subtitle="Completed, cancelled and rejected assignments, kept for reference."
        actions={<Button variant="ghost" icon={ArrowLeft} onClick={() => navigate("/admin/assignments")}>Back to assignments</Button>}
      />
      <Card>
        <FilterBar search={filters.search} onSearch={(v) => update({ search: v })} placeholder="Search tour, bus, driver or owner">
          <FilterSelect label="Filter by outcome" value={outcome} onChange={(v) => update({ outcome: v })} options={OUTCOMES} />
          <DateField label="Period from" value={from} onChange={(v) => update({ from: v })} />
          <DateField label="Period to" value={to} onChange={(v) => update({ to: v })} />
          {filtered && <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => { setFilters(EMPTY); setPage(1); }}>Reset</Button>}
        </FilterBar>
        {from && to && from > to && <Alert type="info">“Period from” is after “Period to”, so nothing can match.</Alert>}
        {error && <Alert onRetry={reload}>{error}</Alert>}
        <DataTable
          columns={columns} rows={data?.items || []} loading={loading && !data}
          onRowClick={(a) => navigate(`/admin/assignments/${a.id}`)}
          empty={!error && <EmptyState title="No past assignments" text={filtered ? "Try changing your filters." : "Finished assignments will appear here."} />}
          actions={(a) => <IconButton icon={Eye} label="View details" onClick={() => navigate(`/admin/assignments/${a.id}`)} />}
        />
        <Pagination pagination={data?.pagination} onPageChange={setPage} />
      </Card>
    </div>
  );
}
