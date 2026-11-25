import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, RotateCcw } from "lucide-react";
import {
  Alert, Button, Card, DataTable, DateField, EmptyState, FilterSelect, IconButton, KeyValue, Modal, PageHeader, Pagination, Spinner, StatusBadge,
} from "../../../components/ops-ui/ui";
import { useAsync } from "../../../components/ops-ui/hooks";
import { dayEnd, dayStart, formatDateTime, humanize, speedKmh, timeAgo } from "../../../components/ops-ui/format";
import { listActivityLogs, mockLogUsers } from "../../../services/ops/activityLogsService";
import { getBusHistory } from "../../../services/ops/gpsService";
import { listBusOptions, listDriverOptions } from "../../../services/ops/assignmentsService";
import { USE_MOCK } from "../../../services/ops/http";

const LIMIT = 15;
const WIDE = 200; // the API's maximum page size, used by the Admin / Driver tabs that filter on this side

const TABS = [
  { key: "all", label: "All activity" },
  { key: "admin", label: "Admin activity" },
  { key: "driver", label: "Driver activity" },
  { key: "assignment", label: "Assignment activities" },
  { key: "gps", label: "GPS records" },
];

// "Activity" filter = action prefix (the API matches by prefix)
const ACTIVITY_OPTIONS = [
  { value: "", label: "All activities" },
  { value: "assignments", label: "Assignment created / changed" },
  { value: "assignment.driver", label: "Driver accepted / rejected" },
  { value: "assignment.owner", label: "Bus owner accepted / rejected" },
  { value: "tours", label: "Tours" },
  { value: "drivers", label: "Drivers" },
  { value: "buses", label: "Buses" },
  { value: "bus-owners", label: "Bus owners" },
  { value: "auth.login", label: "Logins" },
  { value: "auth.login_failed", label: "Failed logins" },
  { value: "auth.logout", label: "Logouts" },
];

const ENTITY_LINKS = { assignments: "/admin/assignments", tours: "/admin/tours", drivers: "/admin/drivers" };
const nameOf = (u) => (u ? [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email : "");
const EMPTY = { activity: "", userId: "", from: "", to: "" };

export default function ActivityLogs() {
  const [tab, setTab] = useState("all");
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const seen = useRef(new Map());
  const [, bump] = useState(0);

  const drivers = useAsync(() => listDriverOptions().catch(() => []), []);
  const driverUserIds = useMemo(() => new Set((drivers.data || []).map((d) => Number(d.user?.id)).filter(Boolean)), [drivers.data]);

  const clientSide = tab === "admin" || tab === "driver";
  const action = tab === "assignment" ? (filters.activity || "assignment") : filters.activity;

  const logs = useAsync(() => {
    if (tab === "gps") return Promise.resolve(null);
    return listActivityLogs({
      page: clientSide ? 1 : page, limit: clientSide ? WIDE : LIMIT,
      action, userId: filters.userId, from: dayStart(filters.from), to: dayEnd(filters.to),
    });
  }, [tab, page, action, filters.userId, filters.from, filters.to]);

  const roleOf = (row) => (!row.user ? "system" : driverUserIds.has(Number(row.userId)) ? "driver" : "admin");

  // everybody we have seen so far fills the User filter
  useEffect(() => {
    let changed = false;
    (logs.data?.items || []).forEach((r) => { if (r.user && !seen.current.has(r.userId)) { seen.current.set(r.userId, nameOf(r.user)); changed = true; } });
    if (changed) bump((n) => n + 1);
  }, [logs.data]);

  const userOptions = useMemo(() => {
    const map = new Map(seen.current);
    (drivers.data || []).forEach((d) => d.user && map.set(d.user.id, nameOf(d.user)));
    if (USE_MOCK) mockLogUsers().forEach((u) => map.set(u.id, u.name));
    return [{ value: "", label: "All users" }, ...[...map.entries()].map(([id, name]) => ({ value: String(id), label: name })).sort((a, b) => a.label.localeCompare(b.label))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drivers.data, logs.data]);

  // Admin / Driver tabs: filter the newest 200 matching records here and page them locally
  const view = useMemo(() => {
    if (!logs.data) return null;
    if (!clientSide) return logs.data;
    const rows = logs.data.items.filter((r) => (tab === "driver" ? roleOf(r) === "driver" : roleOf(r) !== "driver"));
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / LIMIT));
    const p = Math.min(page, totalPages);
    return { items: rows.slice((p - 1) * LIMIT, p * LIMIT), pagination: { page: p, limit: LIMIT, total, totalPages }, capped: logs.data.pagination.total > WIDE };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logs.data, tab, page, driverUserIds]);

  const update = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const filtered = Object.entries(filters).some(([k, v]) => v !== EMPTY[k]);

  const columns = [
    { key: "createdAt", header: "When", render: (r) => <div className="op-nowrap"><strong>{formatDateTime(r.createdAt)}</strong><small>{timeAgo(r.createdAt)}</small></div> },
    {
      key: "user", header: "User",
      render: (r) => {
        const role = roleOf(r);
        return (
          <div>
            <strong>{r.user ? nameOf(r.user) : "System / unknown"}</strong>
            <small>{r.user?.email || "—"}</small>
            <StatusBadge tone={role === "driver" ? "purple" : role === "admin" ? "blue" : "gray"} label={role === "driver" ? "Driver" : role === "admin" ? "Admin" : "System"} />
          </div>
        );
      },
    },
    { key: "action", header: "Activity", render: (r) => <div><strong>{humanize(r.action)}</strong><small>{r.action}</small></div> },
    {
      key: "entity", header: "Record",
      render: (r) => {
        if (!r.entityType) return "—";
        const base = ENTITY_LINKS[r.entityType];
        const label = `${r.entityType} #${r.entityId ?? "—"}`;
        return base && r.entityId ? <Link className="op-link" to={`${base}/${r.entityId}`} onClick={(e) => e.stopPropagation()}>{label}</Link> : label;
      },
    },
    { key: "description", header: "Details", render: (r) => <span className="op-clamp-2">{r.description || "—"}</span> },
    { key: "ipAddress", header: "IP", render: (r) => r.ipAddress || "—" },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="ACTIVITY LOGS"
        title="Activity Logs"
        subtitle="Who did what and when: admin changes, driver and bus owner responses, logins and GPS records."
      />

      <Card>
        <div className="op-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? "active" : ""} onClick={() => { setTab(t.key); setPage(1); }}>{t.label}</button>
          ))}
        </div>

        {tab === "gps" ? <GpsRecords /> : (
          <>
            <div className="op-filterbar">
              <div className="op-filters">
                <FilterSelect label="Filter by activity" value={filters.activity} onChange={(v) => update({ activity: v })} options={ACTIVITY_OPTIONS} />
                <FilterSelect label="Filter by user" value={filters.userId} onChange={(v) => update({ userId: v })} options={userOptions} />
                <DateField label="From" value={filters.from} onChange={(v) => update({ from: v })} />
                <DateField label="To" value={filters.to} onChange={(v) => update({ to: v })} />
                {filtered && <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => { setFilters(EMPTY); setPage(1); }}>Reset</Button>}
              </div>
            </div>

            {filters.from && filters.to && filters.from > filters.to && <Alert type="info">“From” is after “To”, so nothing can match.</Alert>}
            {clientSide && view?.capped && <Alert type="info">Showing {tab} activity found in the latest {WIDE} matching records. Narrow the date range to see older entries.</Alert>}
            {logs.error && <Alert onRetry={logs.reload}>{logs.error}</Alert>}

            <DataTable
              columns={columns} rows={view?.items || []} loading={logs.loading && !logs.data}
              onRowClick={setOpen}
              empty={!logs.error && <EmptyState title="No activity found" text={filtered ? "Try changing the filters." : "Activity will be recorded here as the system is used."} />}
              actions={(r) => <IconButton icon={Eye} label="View details" onClick={() => setOpen(r)} />}
            />
            <Pagination pagination={view?.pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal open={Boolean(open)} title="Activity details" onClose={() => setOpen(null)}>
        {open && (
          <KeyValue items={[
            ["When", formatDateTime(open.createdAt)],
            ["User", open.user ? `${nameOf(open.user)} (${open.user.email})` : "System / unknown"],
            ["Activity", `${humanize(open.action)} · ${open.action}`],
            ["Record", open.entityType ? `${open.entityType} #${open.entityId ?? "—"}` : "—"],
            ["Details", open.description],
            ["IP address", open.ipAddress],
            ["Browser", open.userAgent],
          ]} />
        )}
      </Modal>
    </div>
  );
}

/* ---------- GPS records: every location point a bus reported (stored separately from activity logs) ---------- */

function GpsRecords() {
  const buses = useAsync(() => listBusOptions().catch(() => []), []);
  const [busId, setBusId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const PER = 15;

  const records = useAsync(
    () => (busId ? getBusHistory(busId, { from: dayStart(from), to: dayEnd(to), limit: 2000, order: "desc" }) : Promise.resolve(null)),
    [busId, from, to]
  );
  const points = records.data?.points || [];
  const slice = points.slice((page - 1) * PER, page * PER);
  const pagination = { page, limit: PER, total: points.length, totalPages: Math.max(1, Math.ceil(points.length / PER)) };

  const columns = [
    { key: "recordedAt", header: "Recorded", render: (p) => <span className="op-nowrap">{formatDateTime(p.recordedAt)}</span> },
    { key: "receivedAt", header: "Received", render: (p) => <span className="op-nowrap">{formatDateTime(p.receivedAt)}</span> },
    { key: "latitude", header: "Latitude", render: (p) => p.latitude.toFixed(5) },
    { key: "longitude", header: "Longitude", render: (p) => p.longitude.toFixed(5) },
    { key: "speed", header: "Speed", render: (p) => (p.speed != null ? `${speedKmh(p.speed)} km/h` : "—") },
    { key: "accuracy", header: "Accuracy", render: (p) => (p.accuracy != null ? `± ${Math.round(p.accuracy)} m` : "—") },
    { key: "assignmentId", header: "Assignment", render: (p) => <Link className="op-link" to={`/admin/assignments/${p.assignmentId}`}>A-{p.assignmentId}</Link> },
    { key: "map", header: "Map", render: (p) => <a className="op-link" href={p.googleMapsUrl} target="_blank" rel="noreferrer">Open</a> },
  ];

  return (
    <>
      <Alert type="info">GPS points are not part of the admin activity log. They are stored per bus, so choose a bus to see every location it reported. Use <Link to="/admin/tracking">Live Tracking</Link> to see them on the map.</Alert>
      <div className="op-filterbar">
        <div className="op-filters">
          <FilterSelect
            label="Bus" value={busId} onChange={(v) => { setBusId(v); setPage(1); }}
            options={[{ value: "", label: "Select a bus…" }, ...(buses.data || []).map((b) => ({ value: String(b.id), label: `${b.registrationNumber}${b.busName ? ` · ${b.busName}` : ""}` }))]}
          />
          <DateField label="From" value={from} onChange={(v) => { setFrom(v); setPage(1); }} />
          <DateField label="To" value={to} onChange={(v) => { setTo(v); setPage(1); }} />
        </div>
      </div>
      {records.error && <Alert onRetry={records.reload}>{records.error}</Alert>}
      {!busId ? <EmptyState title="Choose a bus" text="Pick a bus above to list its GPS records, newest first." /> : records.loading ? <Spinner /> : (
        <>
          <DataTable columns={columns} rows={slice} rowKey="id" empty={<EmptyState title="No GPS records" text="This bus has no location points in the selected dates." />} />
          <Pagination pagination={points.length ? pagination : null} onPageChange={setPage} />
          {records.data && records.data.count >= records.data.limit && <small className="op-hint">Only the newest {records.data.limit} points are loaded. Narrow the dates to see older ones.</small>}
        </>
      )}
    </>
  );
}
