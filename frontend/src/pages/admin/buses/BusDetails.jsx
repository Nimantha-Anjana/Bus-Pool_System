import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Pencil, Star, Trash2, Upload, X } from "lucide-react";
import { Alert, Button, Card, ConfirmDialog, KeyValue, PageHeader, Spinner, StatusBadge, useToast } from "../../../components/admin-ui/ui";
import { useAsync } from "../../../components/ops-ui/hooks";
import { formatDateTime } from "../../../components/ops-ui/format";
import { assetUrl, deleteBus, deleteBusImage, getBus, setBusAvailability, setPrimaryBusImage, uploadBusImages } from "../../../services/admin/busesService";
import { getErrorMessage } from "../../../services/admin/http";
import "../fleet.css";

export default function BusDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fileRef = useRef(null);
  const [notify, toastNode] = useToast();
  const bus = useAsync(() => getBus(id), [id]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => { if (location.state?.flash) { notify(location.state.flash); window.history.replaceState({}, ""); } }, []); // eslint-disable-line

  if (bus.loading && !bus.data) return <Spinner />;
  if (bus.error && !bus.data) return <Alert onRetry={bus.reload}>{bus.error}</Alert>;
  const b = bus.data;

  const act = async (fn, okMsg) => {
    try { await fn(); if (okMsg) notify(okMsg); bus.reload({ silent: true }); } catch (e) { notify(getErrorMessage(e), "error"); }
  };

  const onFiles = async (e) => {
    const files = [...e.target.files]; e.target.value = "";
    if (!files.length) return;
    setUploading(true);
    await act(() => uploadBusImages(b.id, files), `${files.length} photo(s) uploaded.`);
    setUploading(false);
  };

  const remove = async () => {
    setBusy(true); setErr("");
    try { await deleteBus(b.id); navigate("/admin/buses"); } catch (e) { setErr(getErrorMessage(e)); setBusy(false); }
  };

  return (
    <div>
      <PageHeader eyebrow="FLEET" title={b.registrationNumber} subtitle={[b.busName, b.busType].filter(Boolean).join(" · ")} onBack={() => navigate("/admin/buses")} backLabel="Buses"
        actions={(
          <>
            <Button variant="outline" icon={Pencil} onClick={() => navigate(`/admin/buses/${b.id}/edit`)}>Edit</Button>
            <Button variant="danger-outline" icon={Trash2} onClick={() => { setErr(""); setConfirmDelete(true); }}>Delete</Button>
          </>
        )} />
      {bus.error && <Alert onRetry={bus.reload}>{bus.error}</Alert>}
      <Card title="Bus details">
        <KeyValue items={[
          ["Status", <StatusBadge status={b.status} />], ["Owner", b.owner ? <a href={`/admin/owners/${b.owner.id}`} onClick={(e) => { e.preventDefault(); navigate(`/admin/owners/${b.owner.id}`); }}>{b.owner.ownerName}</a> : "—"],
          ["Seats", b.seatingCapacity], ["Air conditioned", b.airConditioned ? "Yes" : "No"], ["Added", formatDateTime(b.createdAt)], ["Last updated", formatDateTime(b.updatedAt)], ["Description", b.description],
        ]} />
        <div className="fl-chips">{b.facilities.length ? b.facilities.map((x) => <span key={x} className="fl-chip">{x}</span>) : <small>No facilities listed.</small>}</div>
      </Card>

      <Card title="Availability" subtitle="Set whether this bus can be given new tours. Not allowed while it has pending or confirmed assignments.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {["available", "maintenance", "inactive"].map((s) => (
            <Button key={s} size="sm" variant={b.status === s ? "primary" : "outline"} disabled={b.status === s || b.status === "assigned"}
              onClick={() => act(() => setBusAvailability(b.id, s), `Bus marked ${s}.`)}>{s[0].toUpperCase() + s.slice(1)}</Button>
          ))}
        </div>
        {b.status === "assigned" && <small>This bus is assigned to a tour, so its status is controlled by the assignment.</small>}
      </Card>

      <Card title="Photos" subtitle="JPG, PNG or WEBP, up to 5 MB each, 5 at a time."
        actions={<><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={onFiles} />
          <Button size="sm" icon={Upload} loading={uploading} onClick={() => fileRef.current?.click()}>Upload photos</Button></>}>
        {b.images.length === 0 ? <small>No photos yet.</small> : (
          <div className="fl-gallery">
            {b.images.map((im) => (
              <div key={im.id} className="fl-img">
                <img src={assetUrl(im.imageUrl)} alt={im.originalName || "Bus photo"} />
                {im.isPrimary && <span className="op-badge green primary">Primary</span>}
                <div className="bar">
                  <Button size="sm" variant="ghost" icon={Star} disabled={im.isPrimary} onClick={() => act(() => setPrimaryBusImage(b.id, im.id), "Primary photo updated.")}>Primary</Button>
                  <Button size="sm" variant="ghost" icon={X} aria-label="Delete photo" onClick={() => act(() => deleteBusImage(b.id, im.id), "Photo deleted.")} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ConfirmDialog open={confirmDelete} title="Delete this bus?" message="This cannot be undone. Buses with assignment history cannot be deleted; set them to inactive instead."
        confirmLabel="Delete bus" loading={busy} error={err} onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
      {toastNode}
    </div>
  );
}
