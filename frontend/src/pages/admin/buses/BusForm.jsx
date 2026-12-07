import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { X } from "lucide-react";
import { Alert, Button, Card, PageHeader, Spinner, FormField } from "../../../components/admin-ui/ui";
import { useAsync } from "../../../components/ops-ui/hooks";
import { createBus, getBus, updateBus } from "../../../services/admin/busesService";
import { listAllOwners } from "../../../services/admin/busOwnersService";
import { getErrorMessage } from "../../../services/admin/http";
import "../fleet.css";

const TYPES = ["Luxury", "Semi-Luxury", "Normal", "Mini Bus", "Coach", "Van"];
const EMPTY = { ownerId: "", registrationNumber: "", busName: "", busType: "Luxury", seatingCapacity: "", airConditioned: true, description: "", status: "available", facilities: [] };

export default function BusForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const bus = useAsync(() => (editing ? getBus(id) : Promise.resolve(null)), [id]);
  const owners = useAsync(() => listAllOwners(), []);
  if ((editing && bus.loading) || owners.loading) return <Spinner />;
  const loadError = bus.error || owners.error;
  if (loadError) return <Alert onRetry={() => { bus.reload(); owners.reload(); }}>{loadError}</Alert>;
  const b = bus.data;
  const initial = b ? { ...EMPTY, ...b, ownerId: String(b.ownerId), busName: b.busName || "", description: b.description || "", seatingCapacity: String(b.seatingCapacity) } : EMPTY;
  return <Inner key={id || "new"} id={id} initial={initial} owners={owners.data} navigate={navigate} />;
}

function Inner({ id, initial, owners, navigate }) {
  const editing = Boolean(id);
  const [f, setF] = useState(initial);
  const [facility, setFacility] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  // Owners: active ones, plus the bus's current owner so editing never loses it
  const ownerOptions = owners.filter((o) => o.status === "active" || String(o.id) === initial.ownerId);
  const typeOptions = TYPES.includes(f.busType) ? TYPES : [f.busType, ...TYPES];

  const addFacility = () => {
    const v = facility.trim();
    if (!v) return;
    if (v.length > 80) return setErrors((e) => ({ ...e, facilities: "Each facility is at most 80 characters." }));
    if (f.facilities.length >= 30) return setErrors((e) => ({ ...e, facilities: "At most 30 facilities." }));
    if (!f.facilities.some((x) => x.toLowerCase() === v.toLowerCase())) setF((x) => ({ ...x, facilities: [...x.facilities, v] }));
    setFacility(""); setErrors((e) => ({ ...e, facilities: "" }));
  };

  const submit = async (ev) => {
    ev.preventDefault(); setServerError("");
    const e = {};
    if (!f.ownerId) e.ownerId = "Choose the bus owner.";
    if (!f.registrationNumber.trim()) e.registrationNumber = "Registration number is required.";
    else if (f.registrationNumber.length > 30) e.registrationNumber = "Max 30 characters.";
    const n = Number(f.seatingCapacity);
    if (!Number.isInteger(n) || n < 1 || n > 100) e.seatingCapacity = "Enter a whole number from 1 to 100.";
    if (f.busName.length > 150) e.busName = "Max 150 characters.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const payload = { ownerId: Number(f.ownerId), registrationNumber: f.registrationNumber.trim(), busName: f.busName.trim() || null, busType: f.busType,
      seatingCapacity: n, airConditioned: f.airConditioned, description: f.description.trim() || null, facilities: f.facilities };
    if (!editing || f.status !== initial.status) payload.status = f.status;
    try {
      const saved = editing ? await updateBus(id, payload) : await createBus(payload);
      navigate(`/admin/buses/${saved?.id || id}`, { state: { flash: editing ? "Bus updated." : "Bus added. You can upload photos below." } });
    } catch (err) { setServerError(getErrorMessage(err)); } finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader eyebrow="FLEET" title={editing ? "Edit Bus" : "Add Bus"} onBack={() => navigate(editing ? `/admin/buses/${id}` : "/admin/buses")} backLabel="Back" />
      <Card>
        <form onSubmit={submit} noValidate>
          {serverError && <Alert>{serverError}</Alert>}
          <div className="fl-form">
            <FormField label="Bus owner" required as="select" value={f.ownerId} onChange={set("ownerId")} error={errors.ownerId}>
              <option value="">Select owner…</option>
              {ownerOptions.map((o) => <option key={o.id} value={o.id}>{o.ownerName}{o.status !== "active" ? " (inactive)" : ""}</option>)}
            </FormField>
            <FormField label="Registration number" required value={f.registrationNumber} onChange={set("registrationNumber")} error={errors.registrationNumber} placeholder="NB-1234" hint="Saved in upper case." />
            <FormField label="Bus name" value={f.busName} onChange={set("busName")} error={errors.busName} />
            <FormField label="Bus type" required as="select" value={f.busType} onChange={set("busType")}>
              {typeOptions.map((t) => <option key={t}>{t}</option>)}
            </FormField>
            <FormField label="Seating capacity" required type="number" min="1" max="100" value={f.seatingCapacity} onChange={set("seatingCapacity")} error={errors.seatingCapacity} />
            <FormField label="Status" as="select" value={f.status} onChange={set("status")} hint={f.status === "assigned" ? "Set by the system while assigned." : "Cannot be changed while the bus has pending or confirmed assignments."}>
              <option value="available">Available</option><option value="maintenance">Maintenance</option><option value="inactive">Inactive</option>
              {f.status === "assigned" && <option value="assigned" disabled>Assigned</option>}
            </FormField>
            <label className="fl-check"><input type="checkbox" checked={f.airConditioned} onChange={(e) => setF((x) => ({ ...x, airConditioned: e.target.checked }))} /> Air conditioned</label>
            <div className="op-field full">
              <label htmlFor="fac">Facilities</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input id="fac" className="op-input" value={facility} placeholder="e.g. WiFi, USB Charging" onChange={(e) => setFacility(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addFacility(); } }} />
                <Button type="button" variant="outline" onClick={addFacility}>Add</Button>
              </div>
              {errors.facilities && <small className="err">{errors.facilities}</small>}
              <div className="fl-chips">
                {f.facilities.map((x) => <span key={x} className="fl-chip">{x}<button type="button" aria-label={`Remove ${x}`} onClick={() => setF((s) => ({ ...s, facilities: s.facilities.filter((y) => y !== x) }))}><X size={12} /></button></span>)}
              </div>
            </div>
            <FormField className="full" label="Description" as="textarea" rows={3} value={f.description} onChange={set("description")} />
          </div>
          <div className="fl-actions">
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? "Save changes" : "Add bus"}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
