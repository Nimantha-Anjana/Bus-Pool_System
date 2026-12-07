import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Pencil, Power, Trash2 } from "lucide-react";
import { Alert, Button, Card, ConfirmDialog, KeyValue, PageHeader, Spinner, StatusBadge, useToast } from "../../../components/admin-ui/ui";
import { useAsync } from "../../../components/ops-ui/hooks";
import { formatDateTime } from "../../../components/ops-ui/format";
import { deleteOwner, getOwner, updateOwner } from "../../../services/admin/busOwnersService";
import { getErrorMessage } from "../../../services/admin/http";
import "../fleet.css";

export default function OwnerDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [notify, toastNode] = useToast();
  const owner = useAsync(() => getOwner(id), [id]);
  const [confirm, setConfirm] = useState(null); // "delete" | "toggle"
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => { if (location.state?.flash) { notify(location.state.flash); window.history.replaceState({}, ""); } }, []); // eslint-disable-line

  if (owner.loading && !owner.data) return <Spinner />;
  if (owner.error) return <Alert onRetry={owner.reload}>{owner.error}</Alert>;
  const o = owner.data;
  const activate = o.status !== "active";

  const run = async () => {
    setBusy(true); setErr("");
    try {
      if (confirm === "delete") { await deleteOwner(o.id); navigate("/admin/owners"); return; }
      await updateOwner(o.id, { status: activate ? "active" : "inactive" });
      notify(activate ? "Owner activated." : "Owner deactivated."); setConfirm(null); owner.reload({ silent: true });
    } catch (e) { setErr(getErrorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader eyebrow="FLEET" title={o.ownerName} subtitle={o.email} onBack={() => navigate("/admin/owners")} backLabel="Bus owners"
        actions={(
          <>
            <Button variant="outline" icon={Power} onClick={() => { setErr(""); setConfirm("toggle"); }}>{activate ? "Activate" : "Deactivate"}</Button>
            <Button variant="outline" icon={Pencil} onClick={() => navigate(`/admin/owners/${o.id}/edit`)}>Edit</Button>
            <Button variant="danger-outline" icon={Trash2} onClick={() => { setErr(""); setConfirm("delete"); }}>Delete</Button>
          </>
        )} />
      <Card title="Owner details">
        <KeyValue items={[
          ["Status", <StatusBadge status={o.status} />], ["Phone", o.phone], ["E-mail", o.email], ["NIC", o.nic], ["Business reg. no.", o.businessRegistrationNo],
          ["Address", o.address], ["Buses", <a href={`/admin/buses?ownerId=${o.id}`} onClick={(e) => { e.preventDefault(); navigate(`/admin/buses?ownerId=${o.id}`); }}>{o.busCount} bus(es)</a>],
          ["Added", formatDateTime(o.createdAt)], ["Last updated", formatDateTime(o.updatedAt)], ["Notes", o.notes],
        ]} />
      </Card>
      <ConfirmDialog open={Boolean(confirm)} danger={confirm === "delete"}
        title={confirm === "delete" ? "Delete this bus owner?" : activate ? "Activate this owner?" : "Deactivate this owner?"}
        message={confirm === "delete" ? "This cannot be undone. Owners with buses or assignment history cannot be deleted." : activate ? "The owner can receive assignments again." : "Not allowed while the owner has pending or confirmed assignments."}
        confirmLabel={confirm === "delete" ? "Delete" : activate ? "Activate" : "Deactivate"} loading={busy} error={err} onConfirm={run} onCancel={() => setConfirm(null)} />
      {toastNode}
    </div>
  );
}
