import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, Button, Card, ConfirmDialog, DataTable, EmptyState, FilterBar, FilterSelect, IconButton, PageHeader, Pagination, StatusBadge, useToast } from "../../../components/ops-ui/ui";
import { useAsync, useDebounced } from "../../../components/ops-ui/hooks";
import { deleteBus, listBuses, assetUrl, primaryImage } from "../../../services/admin/busesService";
import { listAllOwners } from "../../../services/admin/busOwnersService";
import { getErrorMessage } from "../../../services/admin/http";
import "../fleet.css";

export const BUS_STATUS_OPTIONS = [
  { value: "available", label: "Available" }, { value: "assigned", label: "Assigned" },
  { value: "maintenance", label: "Maintenance" }, { value: "inactive", label: "Inactive" },
];

export default function BusList() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [notify, toastNode] = useToast();
  const [filters, setFilters] = useState({ search: "", status: "", ownerId: params.get("ownerId") || "", airConditioned: "" });
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const search = useDebounced(filters.search);
  const { status, ownerId, airConditioned } = filters;
  const list = useAsync(() => listBuses({ page, limit: 10, search, status, ownerId, airConditioned }), [page, search, status, ownerId, airConditioned]);
  const owners = useAsync(() => listAllOwners().catch(() => []), []);
  const update = (p) => { setFilters((f) => ({ ...f, ...p })); setPage(1); };

  const confirm = async () => {
    setBusy(true); setErr("");
    try { await deleteBus(toDelete.id); notify("Bus deleted."); setToDelete(null); list.reload(); }
    catch (e) { setErr(getErrorMessage(e)); } finally { setBusy(false); }
  };

  const columns = [
    { key: "bus", header: "Bus", render: (b) => {
      const img = primaryImage(b);
      return <div className="fl-cell">{img ? <img className="fl-thumb" src={assetUrl(img.imageUrl)} alt="" /> : <span className="fl-thumb" />}<div><strong>{b.registrationNumber}</strong><small>{b.busName || b.busType}</small></div></div>;
    } },
    { key: "type", header: "Type", render: (b) => <div><strong>{b.busType}</strong><small>{b.airConditioned ? "A/C" : "Non A/C"}</small></div> },
    { key: "seats", header: "Seats", render: (b) => b.seatingCapacity },
    { key: "owner", header: "Owner", render: (b) => b.owner?.ownerName || "—" },
    { key: "status", header: "Status", render: (b) => <StatusBadge status={b.status} /> },
  ];

  return (
    <div>
      <PageHeader eyebrow="FLEET" title="Buses" subtitle="Every bus, its owner and whether it can take a tour."
        actions={<Button icon={Plus} onClick={() => navigate("/admin/buses/new")}>Add Bus</Button>} />
      <Card>
        <FilterBar search={filters.search} onSearch={(v) => update({ search: v })} placeholder="Search registration, name or type">
          <FilterSelect label="Filter by status" value={status} onChange={(v) => update({ status: v })} options={[{ value: "", label: "All statuses" }, ...BUS_STATUS_OPTIONS]} />
          <FilterSelect label="Filter by owner" value={ownerId} onChange={(v) => update({ ownerId: v })}
            options={[{ value: "", label: "All owners" }, ...(owners.data || []).map((o) => ({ value: String(o.id), label: o.ownerName }))]} />
          <FilterSelect label="Filter by A/C" value={airConditioned} onChange={(v) => update({ airConditioned: v })}
            options={[{ value: "", label: "A/C and non A/C" }, { value: "true", label: "A/C only" }, { value: "false", label: "Non A/C only" }]} />
        </FilterBar>
        {list.error && <Alert onRetry={list.reload}>{list.error}</Alert>}
        <DataTable columns={columns} rows={list.data?.items || []} loading={list.loading && !list.data}
          onRowClick={(b) => navigate(`/admin/buses/${b.id}`)}
          empty={!list.error && <EmptyState title="No buses found" text="Try changing the filters, or add a new bus." />}
          actions={(b) => (
            <>
              <IconButton icon={Eye} label="View details" onClick={() => navigate(`/admin/buses/${b.id}`)} />
              <IconButton icon={Pencil} label="Edit" onClick={() => navigate(`/admin/buses/${b.id}/edit`)} />
              <IconButton icon={Trash2} danger label="Delete" onClick={() => { setErr(""); setToDelete(b); }} />
            </>
          )} />
        <Pagination pagination={list.data?.pagination} onPageChange={setPage} />
      </Card>
      <ConfirmDialog open={Boolean(toDelete)} title="Delete this bus?" message={toDelete ? `${toDelete.registrationNumber} will be removed permanently. Buses with assignment history cannot be deleted; set them to inactive instead.` : ""}
        confirmLabel="Delete bus" loading={busy} error={err} onConfirm={confirm} onCancel={() => setToDelete(null)} />
      {toastNode}
    </div>
  );
}
