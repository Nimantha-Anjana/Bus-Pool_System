import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Alert, Button, Card, PageHeader, Spinner } from "../../../components/admin-ui/ui";
import { FormField } from "../../../components/admin-ui/ui";
import { useAsync } from "../../../components/ops-ui/hooks";
import { EMAIL_REGEX, NIC_REGEX } from "../../../components/admin-ui/format";
import { createOwner, getOwner, updateOwner } from "../../../services/admin/busOwnersService";
import { getErrorMessage } from "../../../services/admin/http";
import "../fleet.css";

const EMPTY = { ownerName: "", phone: "", email: "", address: "", nic: "", businessRegistrationNo: "", status: "active", notes: "" };

export default function OwnerForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const existing = useAsync(() => (editing ? getOwner(id) : Promise.resolve(null)), [id]);
  if (editing && existing.loading) return <Spinner />;
  if (editing && existing.error) return <Alert onRetry={existing.reload}>{existing.error}</Alert>;
  return <Inner key={id || "new"} id={id} initial={existing.data ? { ...EMPTY, ...Object.fromEntries(Object.entries(existing.data).map(([k, v]) => [k, v ?? ""])) } : EMPTY} navigate={navigate} />;
}

function Inner({ id, initial, navigate }) {
  const editing = Boolean(id);
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const validate = () => {
    const e = {};
    if (!f.ownerName.trim()) e.ownerName = "Owner name is required.";
    else if (f.ownerName.length > 150) e.ownerName = "Max 150 characters.";
    if (!/^\+?\d{9,15}$/.test(f.phone.replace(/[\s-]/g, ""))) e.phone = "Enter 9–15 digits (optional leading +).";
    if (!EMAIL_REGEX.test(f.email.trim())) e.email = "Enter a valid e-mail address.";
    if (f.nic.trim() && !NIC_REGEX.test(f.nic.trim())) e.nic = "9 digits + V/X, or 12 digits.";
    if (f.businessRegistrationNo.length > 50) e.businessRegistrationNo = "Max 50 characters.";
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate(); setErrors(e); setServerError("");
    if (Object.keys(e).length) return;
    setSaving(true);
    const payload = { ownerName: f.ownerName.trim(), phone: f.phone.trim(), email: f.email.trim(), address: f.address.trim() || null, nic: f.nic.trim() || null,
      businessRegistrationNo: f.businessRegistrationNo.trim() || null, status: f.status, notes: f.notes.trim() || null };
    try {
      const saved = editing ? await updateOwner(id, payload) : await createOwner(payload);
      navigate(`/admin/owners/${saved?.id || id}`, { state: { flash: editing ? "Owner updated." : "Owner added." } });
    } catch (err) { setServerError(getErrorMessage(err)); } finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader eyebrow="FLEET" title={editing ? "Edit Bus Owner" : "Add Bus Owner"} onBack={() => navigate(editing ? `/admin/owners/${id}` : "/admin/owners")} backLabel="Back" />
      <Card>
        <form onSubmit={submit} noValidate>
          {serverError && <Alert>{serverError}</Alert>}
          <div className="fl-form">
            <FormField label="Owner name" required value={f.ownerName} onChange={set("ownerName")} error={errors.ownerName} />
            <FormField label="Phone" required value={f.phone} onChange={set("phone")} error={errors.phone} placeholder="0771234567" />
            <FormField label="E-mail" required type="email" value={f.email} onChange={set("email")} error={errors.email} hint="Assignment e-mails are sent here." />
            <FormField label="NIC" value={f.nic} onChange={set("nic")} error={errors.nic} placeholder="Optional" />
            <FormField label="Business registration no." value={f.businessRegistrationNo} onChange={set("businessRegistrationNo")} error={errors.businessRegistrationNo} />
            <FormField label="Status" as="select" value={f.status} onChange={set("status")}>
              <option value="active">Active</option><option value="inactive">Inactive</option>
            </FormField>
            <FormField className="full" label="Address" value={f.address} onChange={set("address")} />
            <FormField className="full" label="Notes" as="textarea" rows={3} value={f.notes} onChange={set("notes")} />
          </div>
          <div className="fl-actions">
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? "Save changes" : "Add owner"}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
