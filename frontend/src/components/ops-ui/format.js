// Small formatting helpers shared by the Assignment / Tracking / Notification / Log pages.

const pad = (n) => String(n).padStart(2, "0");

export const toDate = (value) => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const formatDate = (value) => {
  const d = toDate(value);
  return d ? `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "—";
};

export const formatTime = (value) => {
  const d = toDate(value);
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : "—";
};

export const formatDateTime = (value) => {
  const d = toDate(value);
  return d ? `${formatDate(d)}, ${formatTime(d)}` : "—";
};

export const formatRange = (start, end) => {
  const s = toDate(start);
  const e = toDate(end);
  if (!s || !e) return "—";
  const sameDay = s.toDateString() === e.toDateString();
  return sameDay
    ? `${formatDate(s)}, ${formatTime(s)} – ${formatTime(e)}`
    : `${formatDate(s)} ${formatTime(s)} → ${formatDate(e)} ${formatTime(e)}`;
};

export const timeAgo = (value, now = Date.now()) => {
  const d = toDate(value);
  if (!d) return "never";
  const seconds = Math.round((now - d.getTime()) / 1000);
  if (seconds < 0) return "just now";
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days} d ago` : formatDate(d);
};

export const fullName = (user) => (user ? [user.firstName, user.lastName].filter(Boolean).join(" ") : "");

// A driver row from the API is { id, user: { firstName, lastName, ... } }
export const driverName = (driver) => fullName(driver?.user) || driver?.name || (driver ? `Driver #${driver.id}` : "—");

export const busLabel = (bus) =>
  bus ? `${bus.registrationNumber}${bus.busName ? ` · ${bus.busName}` : ""}` : "—";

// Date <-> <input type="datetime-local"> (local time, no timezone suffix)
export const toInputDateTime = (value) => {
  const d = toDate(value);
  return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` : "";
};

export const fromInputDateTime = (value) => (value ? new Date(value).toISOString() : undefined);

// yyyy-mm-dd (from <input type="date">) -> ISO start / end of that day
export const dayStart = (d) => (d ? new Date(`${d}T00:00:00`).toISOString() : undefined);
export const dayEnd = (d) => (d ? new Date(`${d}T23:59:59`).toISOString() : undefined);

// "assignment_created" / "assignments.status.update" -> "Assignment created" / "Assignments status update"
export const humanize = (key) => {
  if (!key) return "—";
  const text = String(key).replace(/[._]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const speedKmh = (metersPerSecond) =>
  metersPerSecond === null || metersPerSecond === undefined ? null : Math.round(metersPerSecond * 3.6);

// Distance of a route in km (haversine), used on the GPS history panel
export const routeDistanceKm = (points) => {
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const dLat = rad(b.latitude - a.latitude);
    const dLng = rad(b.longitude - a.longitude);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
    total += 2 * R * Math.asin(Math.sqrt(h));
  }
  return total;
};
