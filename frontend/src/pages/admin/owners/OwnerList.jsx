import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, Button, Card, ConfirmDialog, DataTable, EmptyState, FilterBar, FilterSelect, IconButton, PageHeader, Pagination, StatusBadge, useToast } from "../../../components/ops-ui/ui";
import { useAsync, useDebounced } from "../../../components/ops-ui/hooks";
import { deleteOwner, listOwners } from "../../../services/admin/busOwnersService";
import { getErrorMessage } from "../../../services/admin/http";
import "../fleet.css";

export default function OwnerList() {
  const navigate = useNavigate();
  const [notify, toastNode] = useToast();
  const [filters, setFilters] = useState({ search: "", status: "" });
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const search = useDebounced(filters.search);
  const list = useAsync(() => listOwners({ page, limit: 10, search, status: filters.status }), [page, search, filters.status]);
  const update = (p) => { setFilters((f) => ({ ...f, ...p })); setPage(1); };

  const confirm = async () => {
    setBusy(true); setErr("");
    try { await deleteOwner(toDelete.id); notify("Bus owner deleted."); setToDelete(null); list.reload(); }
    catch (e) { setErr(getErrorMessage(e)); } finally { setBusy(false); }
  };

  const columns = [
    { key: "ownerName", header: "Owner", render: (o) => <div><strong>{o.ownerName}</strong><small>{o.businessRegistrationNo || "No business reg. no."}</small></div> },
    { key: "contact", header: "Contact", render: (o) => <div><strong>{o.phone}</strong><small>{o.email}</small></div> },
    { key: "nic", header: "NIC", render: (o) => o.nic || "—" },
    { key: "busCount", header: "Buses", render: (o) => o.busCount },
    { key: "status", header: "Status", render: (o) => <StatusBadge status={o.status} /> },
  ];

  return (
    <div>
      <PageHeader eyebrow="FLEET" title="Bus Owners" subtitle="The owners whose buses are used for tours."
        actions={<Button icon={Plus} onClick={() => navigate("/admin/owners/new")}>Add Owner</Button>} />
      <Card>
        <FilterBar search={filters.search} onSearch={(v) => update({ search: v })} placeholder="Search name, e-mail, phone or NIC">
          <FilterSelect label="Filter by status" value={filters.status} onChange={(v) => update({ status: v })}
            options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
        </FilterBar>
        {list.error && <Alert onRetry={list.reload}>{list.error}</Alert>}
        <DataTable columns={columns} rows={list.data?.items || []} loading={list.loading && !list.data}
          onRowClick={(o) => navigate(`/admin/owners/${o.id}`)}
          empty={!list.error && <EmptyState title="No bus owners found" text="Try changing your search, or add a new owner." />}
          actions={(o) => (
            <>
              <IconButton icon={Eye} label="View details" onClick={() => navigate(`/admin/owners/${o.id}`)} />
              <IconButton icon={Pencil} label="Edit" onClick={() => navigate(`/admin/owners/${o.id}/edit`)} />
              <IconButton icon={Trash2} danger label="Delete" onClick={() => { setErr(""); setToDelete(o); }} />
            </>
          )} />
        <Pagination pagination={list.data?.pagination} onPageChange={setPage} />
      </Card>
      <ConfirmDialog open={Boolean(toDelete)} title="Delete this bus owner?" message={toDelete ? `${toDelete.ownerName} will be removed permanently. Owners that still have buses or assignment history cannot be deleted.` : ""}
        confirmLabel="Delete owner" loading={busy} error={err} onConfirm={confirm} onCancel={() => setToDelete(null)} />
      {toastNode}
    </div>
  );
}
