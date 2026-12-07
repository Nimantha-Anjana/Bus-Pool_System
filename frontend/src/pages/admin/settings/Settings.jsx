import { useState } from "react";
import { Alert, Button, Card, FormField, KeyValue, PageHeader, Spinner, StatusBadge } from "../../../components/admin-ui/ui";
import { useAsync } from "../../../components/ops-ui/hooks";
import { formatDateTime } from "../../../components/ops-ui/format";
import { changePassword, getAdminProfile } from "../../../services/admin/settingsService";
import { getErrorMessage } from "../../../services/admin/http";
import "../fleet.css";

export default function Settings() {
  const profile = useAsync(() => getAdminProfile(), []);
  const [f, setF] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState({ type: "", text: "" });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault(); setResult({ type: "", text: "" });
    const e = {};
    if (!f.currentPassword) e.currentPassword = "Enter your current password.";
    if (f.newPassword.length < 8 || f.newPassword.length > 72) e.newPassword = "Use 8 to 72 characters.";
    else if (!/[A-Za-z]/.test(f.newPassword) || !/\d/.test(f.newPassword)) e.newPassword = "Include at least one letter and one number.";
    else if (f.newPassword === f.currentPassword) e.newPassword = "The new password must differ from the current one.";
    if (f.confirmPassword !== f.newPassword) e.confirmPassword = "Passwords do not match.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      const r = await changePassword(f);
      setResult({ type: "success", text: r.message || "Password changed. You will be signed out on all devices." });
      setF({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) { setResult({ type: "error", text: getErrorMessage(err) }); } finally { setSaving(false); }
  };

  const p = profile.data;
  return (
    <div>
      <PageHeader eyebrow="ACCOUNT" title="Settings" subtitle="Your administrator profile and password." />
      <Card title="Profile">
        {profile.loading && !p ? <Spinner /> : profile.error ? <Alert onRetry={profile.reload}>{profile.error}</Alert> : (
          <KeyValue items={[
            ["Name", [p.firstName, p.lastName].filter(Boolean).join(" ") || "—"], ["E-mail", p.email], ["Phone", p.phone], ["Role", p.role],
            ["Status", p.status ? <StatusBadge status={p.status} /> : null], ["Last login", p.lastLoginAt ? formatDateTime(p.lastLoginAt) : null],
          ]} />
        )}
      </Card>
      <Card title="Change password" subtitle="After a change you are signed out on every device.">
        <form className="fl-narrow" onSubmit={submit} noValidate>
          {result.text && <Alert type={result.type}>{result.text}</Alert>}
          <div className="fl-form" style={{ gridTemplateColumns: "1fr" }}>
            <FormField label="Current password" type="password" autoComplete="current-password" value={f.currentPassword} onChange={set("currentPassword")} error={errors.currentPassword} />
            <FormField label="New password" type="password" autoComplete="new-password" value={f.newPassword} onChange={set("newPassword")} error={errors.newPassword} hint="8–72 characters, with a letter and a number." />
            <FormField label="Confirm new password" type="password" autoComplete="new-password" value={f.confirmPassword} onChange={set("confirmPassword")} error={errors.confirmPassword} />
          </div>
          <div className="fl-actions"><Button type="submit" loading={saving}>Change password</Button></div>
        </form>
      </Card>
    </div>
  );
}
