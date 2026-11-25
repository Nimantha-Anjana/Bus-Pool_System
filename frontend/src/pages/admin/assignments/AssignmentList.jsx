import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Ban, Eye, History, Plus, Repeat, RotateCcw, Send } from "lucide-react";
import {
  Alert, Button, Card, ConfirmDialog, DataTable, DateField, EmptyState, FilterBar, FilterSelect, IconButton, PageHeader,
  Pagination, StatTile, StatusBadge, useToast,
} from "../../../components/ops-ui/ui";
import { useAsync, useDebounced } from "../../../components/ops-ui/hooks";
import { busLabel, dayEnd, dayStart, driverName, formatRange, formatDate } from "../../../components/ops-ui/format";
import {
  cancelAssignment, getAssignmentCounts, listAssignments, listBusOptions, listDriverOptions, listOwnerOptions,
} from "../../../services/ops/assignmentsService";
import { getErrorMessage } from "../../../services/ops/http";
import { ASSIGNMENT_STATUS_OPTIONS, ResponsePair, isClosed } from "./parts";

const LIMIT = 10;
const EMPTY = { search: "", status: "", busId: "", driverId: "", ownerId: "", from: "", to: "" };

export default function AssignmentList() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [notify, toastNode] = useToast();
  const [filters, setFilters] = useState({ ...EMPTY, status: params.get("status") || "" });
  const [page, setPage] = useState(1);
  const [toCancel, setToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const search = useDebounced(filters.search);
  const { status, busId, driverId, ownerId, from, to } = filters;

  const list = useAsync(
    () => listAssignments({ page, limit: LIMIT, search, status, busId, driverId, ownerId, from: dayStart(from), to: dayEnd(to) }),
    [page, search, status, busId, driverId, ownerId, from, to]
  );
  const counts = useAsync(() => getAssignmentCounts(), []);
  const buses = useAsync(() => listBusOptions().catch(() => []), []);
  const drivers = useAsync(() => listDriverOptions().catch(() => []), []);
  const owners = useAsync(() => listOwnerOptions().catch(() => []), []);

  const update = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const filtered = useMemo(() => Object.entries(filters).some(([k, v]) => v !== EMPTY[k]), [filters]);
  const rangeInvalid = from && to && from > to;

  const options = (label, rows, toLabel) => [{ value: "", label }, ...(rows || []).map((r) => ({ value: String(r.id), label: toLabel(r) }))];

  const confirmCancel = async () => {
    setCancelling(true);
    setCancelError("");
    try {
      await cancelAssignment(toCancel.id);
      notify(`Assignment A-${toCancel.id} cancelled. Owner and driver were e-mailed.`);
      setToCancel(null);
      list.reload();
      counts.reload();
    } catch (e) {
      setCancelError(getErrorMessage(e));
    } finally {
      setCancelling(false);
    }
  };

  const columns = [
    {
      key: "id", header: "Assignment",
      render: (a) => <div><strong>A-{a.id}</strong><small>Created {formatDate(a.createdAt)}</small></div>,
    },
    {
      key: "tour", header: "Tour",
      render: (a) => (
        <div>
          <strong>{a.tour.tourName}</strong>
          <small>{a.tour.tourCode} · <span className="op-route">{a.tour.startLocation} <ArrowRight size={11} /> {a.tour.destination}</span></small>
        </div>
      ),
    },
    { key: "bus", header: "Bus", render: (a) => <div><strong>{a.bus.registrationNumber}</strong><small>{a.bus.busName} · {a.bus.seatingCapacity} seats</small></div> },
    { key: "driver", header: "Driver", render: (a) => <div><strong>{driverName(a.driver)}</strong><small>{a.owner.ownerName}</small></div> },
    { key: "period", header: "Period", render: (a) => <span className="op-nowrap">{formatRange(a.assignedStartAt, a.assignedEndAt)}</span> },
    { key: "responses", header: "Responses", render: (a) => <ResponsePair assignment={a} /> },
    { key: "assignmentStatus", header: "Status", render: (a) => <StatusBadge status={a.assignmentStatus} /> },
  ];

  const countOf = (s) => (counts.data ? counts.data[s] : "–");

  return (
    <div>
      <PageHeader
        eyebrow="ASSIGNMENTS"
        title="Assignment Management"
        subtitle="Assign a bus and a driver to each tour, and follow whether the driver and the bus owner have accepted."
        actions={(
          <>
            <Button variant="ghost" icon={History} onClick={() => navigate("/admin/assignments/history")}>History</Button>
            <Button icon={Plus} onClick={() => navigate("/admin/assignments/new")}>New Assignment</Button>
          </>
        )}
      />

      <div className="op-stats">
        <StatTile label="Awaiting response" value={countOf("pending")} icon={Send} tone="amber" />
        <StatTile label="Confirmed" value={countOf("confirmed")} icon={Eye} tone="green" />
        <StatTile label="Rejected" value={countOf("rejected")} icon={Ban} tone="red" />
        <StatTile label="Completed" value={countOf("completed")} icon={History} tone="blue" />
      </div>

      <Card>
        <FilterBar search={filters.search} onSearch={(v) => update({ search: v })} placeholder="Search tour, bus, driver or owner">
          <FilterSelect label="Filter by status" value={status} onChange={(v) => update({ status: v })} options={ASSIGNMENT_STATUS_OPTIONS} />
          <FilterSelect label="Filter by bus" value={busId} onChange={(v) => update({ busId: v })} options={options("All buses", buses.data, (b) => busLabel(b))} />
          <FilterSelect label="Filter by driver" value={driverId} onChange={(v) => update({ driverId: v })} options={options("All drivers", drivers.data, driverName)} />
          <FilterSelect label="Filter by bus owner" value={ownerId} onChange={(v) => update({ ownerId: v })} options={options("All owners", owners.data, (o) => o.ownerName)} />
          <DateField label="Period from" value={from} onChange={(v) => update({ from: v })} />
          <DateField label="Period to" value={to} onChange={(v) => update({ to: v })} />
          {filtered && <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => { setFilters(EMPTY); setPage(1); }}>Reset</Button>}
        </FilterBar>

        {rangeInvalid && <Alert type="info">“Period from” is after “Period to”, so nothing can match.</Alert>}
        {list.error && <Alert onRetry={list.reload}>{list.error}</Alert>}

        <DataTable
          columns={columns}
          rows={list.data?.items || []}
          loading={list.loading && !list.data}
          onRowClick={(a) => navigate(`/admin/assignments/${a.id}`)}
          empty={!list.error && (
            <EmptyState
              title="No assignments found"
              text={filtered ? "Try changing your search or filters." : "Create the first assignment to get a tour on the road."}
              action={!filtered && <Button size="sm" icon={Plus} onClick={() => navigate("/admin/assignments/new")}>New Assignment</Button>}
            />
          )}
          actions={(a) => (
            <>
              <IconButton icon={Eye} label="View details" onClick={() => navigate(`/admin/assignments/${a.id}`)} />
              <IconButton
                icon={Repeat}
                label={isClosed(a) ? `A ${a.assignmentStatus} assignment cannot be re-assigned` : "Re-assign bus / driver"}
                disabled={a.assignmentStatus === "cancelled" || a.assignmentStatus === "completed"}
                onClick={() => navigate(`/admin/assignments/${a.id}/reassign`)}
              />
              <IconButton
                icon={Ban} danger
                label={["pending", "confirmed"].includes(a.assignmentStatus) ? "Cancel assignment" : "Only pending or confirmed assignments can be cancelled"}
                disabled={!["pending", "confirmed"].includes(a.assignmentStatus)}
                onClick={() => { setCancelError(""); setToCancel(a); }}
              />
            </>
          )}
        />
        <Pagination pagination={list.data?.pagination} onPageChange={setPage} />
      </Card>

      <ConfirmDialog
        open={Boolean(toCancel)}
        title="Cancel this assignment?"
        message={toCancel ? `A-${toCancel.id}: ${toCancel.tour.tourName} (${toCancel.bus.registrationNumber}). The bus owner and the driver will be notified by e-mail and their response links stop working.` : ""}
        confirmLabel="Cancel assignment"
        loading={cancelling}
        error={cancelError}
        onConfirm={confirmCancel}
        onCancel={() => setToCancel(null)}
      />
      {toastNode}
    </div>
  );
}
