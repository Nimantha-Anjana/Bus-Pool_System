// In-memory demo data that mimics the backend (same field names and rules), used when USE_MOCK is on.
// Everything is relative to "now", so the pages always look current. Nothing here is sent anywhere.
import { fail } from "./http";

const H = 3600e3;
const D = 24 * H;
const iso = (ms) => new Date(ms).toISOString();
const ago = (ms) => iso(Date.now() - ms);
const ahead = (ms) => iso(Date.now() + ms);
let seq = 1000;
const nextId = () => (seq += 1);

/* ---------- master data ---------- */
const owners = [
  { id: 1, ownerName: "Lanka Travels (Pvt) Ltd", email: "info@lankatravels.example", phone: "0112345678", status: "active" },
  { id: 2, ownerName: "Ceylon Coaches", email: "ops@ceyloncoaches.example", phone: "0812233445", status: "active" },
  { id: 3, ownerName: "Sunrise Transport", email: "hello@sunrise.example", phone: "0912345670", status: "active" },
];

const buses = [
  { id: 1, ownerId: 1, registrationNumber: "NB-4521", busName: "Lanka Star", busType: "Luxury", seatingCapacity: 45, airConditioned: true, status: "assigned" },
  { id: 2, ownerId: 1, registrationNumber: "NC-7788", busName: "Lanka Express", busType: "Semi-Luxury", seatingCapacity: 40, airConditioned: true, status: "assigned" },
  { id: 3, ownerId: 2, registrationNumber: "WP-1190", busName: "Ceylon Pride", busType: "Luxury", seatingCapacity: 52, airConditioned: true, status: "assigned" },
  { id: 4, ownerId: 2, registrationNumber: "CP-3302", busName: "Hill Rider", busType: "Normal", seatingCapacity: 35, airConditioned: false, status: "available" },
  { id: 5, ownerId: 3, registrationNumber: "SP-9047", busName: "Sunrise Gold", busType: "Luxury", seatingCapacity: 30, airConditioned: true, status: "available" },
  { id: 6, ownerId: 3, registrationNumber: "NW-2210", busName: "Coastal Cruiser", busType: "Semi-Luxury", seatingCapacity: 48, airConditioned: true, status: "maintenance" },
  { id: 7, ownerId: 2, registrationNumber: "EP-5561", busName: "Old Faithful", busType: "Normal", seatingCapacity: 32, airConditioned: false, status: "inactive" },
];

const mkDriver = (id, firstName, lastName, status = "active", expiry = "2031-06-30") => ({
  id,
  status,
  licenseNumber: `B${1234560 + id}`,
  licenseExpiryDate: expiry,
  user: { id: 100 + id, firstName, lastName, email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.test`, phone: `07712345${10 + id}` },
});

const drivers = [
  mkDriver(1, "Kasun", "Perera"),
  mkDriver(2, "Nimal", "Fernando"),
  mkDriver(3, "Saman", "Kumara"),
  mkDriver(4, "Ruwan", "Silva"),
  mkDriver(5, "Dilan", "Jayasinghe", "suspended"),
  mkDriver(6, "Chamara", "Bandara", "active", "2026-12-01"),
];

const tours = [
  { id: 1, tourCode: "TR-1001", tourName: "Colombo – Kandy Heritage", status: "ongoing", startLocation: "Colombo", destination: "Kandy", passengerCount: 38, startAt: ago(3 * H), endAt: ahead(2 * D) },
  { id: 2, tourCode: "TR-1002", tourName: "Southern Coast Express", status: "ongoing", startLocation: "Galle", destination: "Colombo", passengerCount: 36, startAt: ago(5 * H), endAt: ahead(1 * D) },
  { id: 3, tourCode: "TR-1003", tourName: "Sigiriya Day Trip", status: "ongoing", startLocation: "Colombo", destination: "Sigiriya", passengerCount: 50, startAt: ago(2 * H), endAt: ahead(10 * H) },
  { id: 4, tourCode: "TR-1004", tourName: "Ella Hill Country Escape", status: "planned", startLocation: "Kandy", destination: "Ella", passengerCount: 28, startAt: ahead(3 * D), endAt: ahead(6 * D) },
  { id: 5, tourCode: "TR-1005", tourName: "Yala Safari Weekend", status: "planned", startLocation: "Colombo", destination: "Yala", passengerCount: 44, startAt: ahead(5 * D), endAt: ahead(7 * D) },
  { id: 6, tourCode: "TR-1006", tourName: "Jaffna Cultural Tour", status: "planned", startLocation: "Colombo", destination: "Jaffna", passengerCount: 33, startAt: ahead(10 * D), endAt: ahead(14 * D) },
  { id: 7, tourCode: "TR-0990", tourName: "Nuwara Eliya Getaway", status: "completed", startLocation: "Colombo", destination: "Nuwara Eliya", passengerCount: 40, startAt: ago(20 * D), endAt: ago(17 * D) },
  { id: 8, tourCode: "TR-0985", tourName: "Anuradhapura Pilgrimage", status: "cancelled", startLocation: "Colombo", destination: "Anuradhapura", passengerCount: 45, startAt: ago(12 * D), endAt: ago(10 * D) },
];

/* ---------- assignments ---------- */
const mkAssignment = (id, tourId, busId, driverId, over = {}) => {
  const tour = tours.find((t) => t.id === tourId);
  const bus = buses.find((b) => b.id === busId);
  return {
    id, tourId, busId, driverId, ownerId: bus.ownerId,
    assignedStartAt: tour.startAt, assignedEndAt: tour.endAt,
    ownerStatus: "pending", driverStatus: "pending", assignmentStatus: "pending",
    assignedBy: 1, rejectionReason: null, confirmedAt: null, startedAt: null, completedAt: null, cancelledAt: null,
    createdAt: ago(6 * D), updatedAt: ago(1 * D),
    ...over,
  };
};

let assignments = [
  mkAssignment(1, 1, 1, 1, { ownerStatus: "accepted", driverStatus: "accepted", assignmentStatus: "confirmed", confirmedAt: ago(2 * D), startedAt: ago(3 * H), createdAt: ago(4 * D) }),
  mkAssignment(2, 2, 2, 2, { ownerStatus: "accepted", driverStatus: "accepted", assignmentStatus: "confirmed", confirmedAt: ago(3 * D), startedAt: ago(5 * H), createdAt: ago(5 * D) }),
  mkAssignment(3, 3, 3, 3, { ownerStatus: "accepted", driverStatus: "accepted", assignmentStatus: "confirmed", confirmedAt: ago(2 * D), startedAt: ago(2 * H), createdAt: ago(4 * D) }),
  mkAssignment(4, 4, 4, 4, { ownerStatus: "accepted", driverStatus: "pending", assignmentStatus: "pending", createdAt: ago(1 * D) }),
  mkAssignment(5, 5, 5, 6, { ownerStatus: "pending", driverStatus: "pending", assignmentStatus: "pending", createdAt: ago(3 * H) }),
  mkAssignment(6, 6, 1, 4, { ownerStatus: "rejected", driverStatus: "accepted", assignmentStatus: "rejected", rejectionReason: "Bus is booked for a private wedding that weekend.", createdAt: ago(2 * D) }),
  mkAssignment(7, 7, 3, 3, { ownerStatus: "accepted", driverStatus: "accepted", assignmentStatus: "completed", confirmedAt: ago(25 * D), startedAt: ago(20 * D), completedAt: ago(17 * D), createdAt: ago(28 * D) }),
  mkAssignment(8, 8, 2, 1, { ownerStatus: "accepted", driverStatus: "accepted", assignmentStatus: "cancelled", cancelledAt: ago(11 * D), confirmedAt: ago(15 * D), createdAt: ago(16 * D) }),
  mkAssignment(9, 6, 5, 2, { ownerStatus: "pending", driverStatus: "rejected", assignmentStatus: "rejected", rejectionReason: "I have a medical appointment on those dates.", createdAt: ago(5 * D) }),
];

let responses = [
  { id: 1, assignmentId: 1, responderType: "driver", responderId: 1, response: "accepted", reason: null, respondedAt: ago(2.5 * D) },
  { id: 2, assignmentId: 1, responderType: "owner", responderId: 1, response: "accepted", reason: null, respondedAt: ago(2 * D) },
  { id: 3, assignmentId: 4, responderType: "owner", responderId: 2, response: "accepted", reason: null, respondedAt: ago(20 * H) },
  { id: 4, assignmentId: 6, responderType: "driver", responderId: 4, response: "accepted", reason: null, respondedAt: ago(1.8 * D) },
  { id: 5, assignmentId: 6, responderType: "owner", responderId: 1, response: "rejected", reason: "Bus is booked for a private wedding that weekend.", respondedAt: ago(1.5 * D) },
  { id: 6, assignmentId: 9, responderType: "driver", responderId: 2, response: "rejected", reason: "I have a medical appointment on those dates.", respondedAt: ago(4.5 * D) },
];

/* ---------- logs ---------- */
let emailLogs = [];
const addEmail = (assignmentId, recipientEmail, emailType, status = "sent", extra = {}) => {
  const subjects = {
    assignment_request: "Action needed: tour assignment request",
    assignment_updated: "Your tour assignment was updated",
    assignment_cancelled: "Tour assignment cancelled",
    assignment_reminder: "Reminder: please respond to the tour assignment",
  };
  const createdAt = extra.createdAt || new Date().toISOString();
  emailLogs.unshift({
    id: nextId(), assignmentId, recipientEmail, emailType, subject: `${subjects[emailType] || "Assignment e-mail"} (${assignmentId ? `A-${assignmentId}` : "removed"})`,
    deliveryStatus: status, providerMessageId: status === "sent" ? `<${nextId()}@mail.example>` : null,
    errorMessage: status === "failed" ? (extra.errorMessage || "connect ETIMEDOUT smtp.example.com:587") : null,
    attempts: status === "failed" ? extra.attempts || 3 : 1, sentAt: status === "sent" ? createdAt : null, createdAt,
  });
};

[1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((id) => {
  const a = assignments.find((x) => x.id === id);
  const o = owners.find((x) => x.id === a.ownerId);
  const d = drivers.find((x) => x.id === a.driverId);
  const createdAt = a.createdAt;
  addEmail(id, o.email, "assignment_request", "sent", { createdAt });
  addEmail(id, d.user.email, "assignment_request", id === 5 ? "failed" : "sent", { createdAt, attempts: 3 });
});
addEmail(4, drivers[3].user.email, "assignment_reminder", "sent", { createdAt: ago(5 * H) });
addEmail(5, owners[2].email, "assignment_request", "failed", { createdAt: ago(3 * H), errorMessage: "Invalid recipient: mailbox unavailable", attempts: 2 });
addEmail(8, owners[0].email, "assignment_cancelled", "sent", { createdAt: ago(11 * D) });
addEmail(null, "old.driver@example.test", "assignment_cancelled", "pending", { createdAt: ago(10 * 60e3) });
for (let i = 0; i < 12; i += 1) {
  addEmail(((i * 3) % 9) + 1, i % 2 ? owners[i % 3].email : drivers[i % 5].user.email, i % 4 ? "assignment_updated" : "assignment_request", i % 5 === 0 ? "failed" : "sent", { createdAt: ago((i + 2) * 7 * H) });
}
emailLogs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

const admin = { id: 1, firstName: "System", lastName: "Administrator", email: "admin@buspoolsystem.local" };
const driverUsers = drivers.map((d) => d.user);

let activityLogs = [];
const addActivity = (user, action, entityType, entityId, description, at, ip = "192.168.1.20") => {
  activityLogs.push({
    id: nextId(), userId: user?.id ?? null, user: user ? { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email } : null,
    action, entityType, entityId, description, ipAddress: ip, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36", createdAt: at,
  });
};
assignments.forEach((a) => {
  const t = tours.find((x) => x.id === a.tourId);
  addActivity(admin, "assignments.create", "assignments", a.id, `POST /api/admin/assignments (HTTP 201) · tour ${t.tourCode}`, a.createdAt);
  responses.filter((r) => r.assignmentId === a.id).forEach((r) => {
    const who = r.responderType === "driver" ? driverUsers[r.responderId - 1] : null;
    addActivity(who, `assignment.${r.responderType}.${r.response}`, "assignments", a.id,
      `${r.responderType === "driver" ? `${who.firstName} ${who.lastName}` : "Bus owner"} ${r.response} the assignment for tour ${t.tourCode}.${r.reason ? ` Reason: ${r.reason}` : ""}`, r.respondedAt, "203.94.12.8");
  });
  if (a.cancelledAt) addActivity(admin, "assignments.update", "assignments", a.id, `PUT /api/admin/assignments/${a.id} (HTTP 200) · cancelled`, a.cancelledAt);
});
tours.slice(0, 3).forEach((t) => addActivity(admin, "tours.status.update", "tours", t.id, `PATCH /api/admin/tours/${t.id}/status (HTTP 200) · ongoing`, t.startAt));
addActivity(admin, "tours.create", "tours", 6, "POST /api/admin/tours (HTTP 201)", ago(8 * D));
addActivity(admin, "buses.update", "buses", 6, "PATCH /api/admin/buses/6/availability (HTTP 200)", ago(3 * D));
addActivity(admin, "drivers.status.update", "drivers", 5, "PATCH /api/admin/drivers/5/status (HTTP 200)", ago(6 * D));
addActivity(admin, "drivers.create", "drivers", 6, "POST /api/admin/drivers (HTTP 201)", ago(14 * D));
addActivity(admin, "auth.login", "users", 1, "Admin logged in.", ago(4 * H));
addActivity(admin, "auth.login", "users", 1, "Admin logged in.", ago(1 * D + 2 * H));
addActivity(null, "auth.login_failed", "users", null, "Failed login attempt for an unknown e-mail.", ago(30 * H), "45.12.77.9");
driverUsers.slice(0, 4).forEach((u, i) => {
  addActivity(u, "auth.login", "users", u.id, "Driver logged in.", ago((i + 1) * 5 * H), "112.134.20.4");
  addActivity(u, "auth.logout", "users", u.id, "Driver logged out.", ago((i + 1) * 5 * H - 20 * 60e3), "112.134.20.4");
});
activityLogs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

let notifications = [
  ["assignment_accepted", "Driver accepted the assignment", "Kasun Perera accepted the assignment for tour TR-1001.", "assignment", 1, 2.5 * D, true],
  ["assignment_confirmed", "Assignment confirmed", "Assignment A-1 for tour TR-1001 is now confirmed (driver and owner accepted).", "assignment", 1, 2 * D, true],
  ["assignment_rejected", "Bus owner rejected the assignment", "Lanka Travels (Pvt) Ltd rejected the assignment for tour TR-1006: Bus is booked for a private wedding that weekend.", "assignment", 6, 1.5 * D, false],
  ["assignment_rejected", "Driver rejected the assignment", "Nimal Fernando rejected the assignment for tour TR-1006: I have a medical appointment on those dates.", "assignment", 9, 4.5 * D, false],
  ["assignment_accepted", "Bus owner accepted the assignment", "Ceylon Coaches accepted the assignment for tour TR-1004. Waiting for the driver.", "assignment", 4, 20 * H, false],
  ["tour_started", "Tour started", "Tour TR-1003 (Sigiriya Day Trip) is now ongoing.", "tour", 3, 2 * H, false],
  ["gps_offline", "Bus GPS is offline", "No GPS update from bus NC-7788 (Lanka Express) for more than 5 minutes.", "assignment", 2, 40 * 60e3, false],
  ["email_failed", "E-mail could not be delivered", "The assignment request e-mail to dilan.jayasinghe@example.test failed after 3 attempts.", "assignment", 5, 3 * H, false],
  ["assignment_reminder", "Assignment still pending", "Assignment A-5 for tour TR-1005 has had no response for 3 hours.", "assignment", 5, 2 * H, false],
  ["tour_completed", "Tour completed", "Tour TR-0990 (Nuwara Eliya Getaway) was completed.", "tour", 7, 17 * D, true],
  ["assignment_cancelled", "Assignment cancelled", "Assignment A-8 for tour TR-0985 was cancelled.", "assignment", 8, 11 * D, true],
  ["license_expiry", "Driver licence expiring soon", "Chamara Bandara's licence expires on 01 Dec 2026.", "driver", 6, 6 * H, false],
].map(([notificationType, title, message, relatedType, relatedId, age, isRead], i) => ({
  id: i + 1, userId: 1, title, message, notificationType, relatedType, relatedId, isRead, readAt: isRead ? ago(age - 30 * 60e3) : null, createdAt: ago(age),
})).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

/* ---------- GPS ---------- */
const ROUTES = {
  1: [[6.9271, 79.8612], [7.001, 79.95], [7.145, 80.095], [7.2513, 80.3464], [7.254, 80.528], [7.2906, 80.6337]],
  2: [[6.0329, 80.217], [6.1395, 80.1063], [6.4, 80.02], [6.5854, 79.9607], [6.7132, 79.9026], [6.9271, 79.8612]],
  3: [[6.9271, 79.8612], [7.2083, 79.8358], [7.4867, 80.3647], [7.7, 80.5], [7.957, 80.7603]],
};

const along = (route, f) => {
  const segs = route.length - 1;
  const x = Math.min(Math.max(f, 0), 0.9999) * segs;
  const i = Math.floor(x);
  const t = x - i;
  const [a, b] = [route[i], route[i + 1]];
  return { latitude: a[0] + (b[0] - a[0]) * t, longitude: a[1] + (b[1] - a[1]) * t, heading: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI + 360) % 360 };
};

// How far along its route each ongoing assignment is (moves slowly with real time so the map looks alive)
const progress = (assignmentId) => {
  const base = { 1: 0.3, 2: 0.55 }[assignmentId] ?? 0.2;
  return Math.min(0.97, base + ((Date.now() / 1000) % 1800) / 1800 * 0.12);
};

const toPoint = (assignmentId, f, recordedAt, receivedAt = recordedAt, seed = 0) => {
  const p = along(ROUTES[assignmentId] || ROUTES[1], f);
  const jitter = (n) => Math.sin(seed * 12.9898 + n) * 0.0006;
  return {
    id: assignmentId * 100000 + seed, assignmentId,
    latitude: Number((p.latitude + jitter(1)).toFixed(7)), longitude: Number((p.longitude + jitter(2)).toFixed(7)),
    accuracy: 5 + (seed % 7), speed: assignmentId === 2 ? 0 : 9 + (seed % 6), heading: Number(p.heading.toFixed(2)),
    recordedAt, receivedAt, googleMapsUrl: "",
  };
};
const withUrl = (p) => ({ ...p, googleMapsUrl: `https://www.google.com/maps?q=${p.latitude},${p.longitude}` });

const gpsAssignmentIds = () => assignments.filter((a) => a.assignmentStatus === "confirmed" && tours.find((t) => t.id === a.tourId).status === "ongoing").map((a) => a.id);

const latestPoint = (assignmentId) => {
  if (assignmentId === 3) return null;                                  // ongoing, but the driver has not shared a location yet
  if (assignmentId === 2) return withUrl(toPoint(2, progress(2), ago(41 * 60e3), ago(40 * 60e3), 77)); // went offline 40 min ago
  const now = new Date().toISOString();
  return withUrl(toPoint(assignmentId, progress(assignmentId), now, now, Math.floor(Date.now() / 10000) % 1000));
};

const summarise = (a) => {
  const bus = buses.find((b) => b.id === a.busId);
  const driver = drivers.find((d) => d.id === a.driverId);
  const tour = tours.find((t) => t.id === a.tourId);
  const location = latestPoint(a.id);
  return {
    assignmentId: a.id,
    bus: { id: bus.id, registrationNumber: bus.registrationNumber, busName: bus.busName },
    tour: { id: tour.id, tourCode: tour.tourCode, tourName: tour.tourName, destination: tour.destination },
    driver: { id: driver.id, name: `${driver.user.firstName} ${driver.user.lastName}`, phone: driver.user.phone },
    location,
    isLive: location ? Date.now() - new Date(location.receivedAt).getTime() <= 5 * 60e3 : false,
  };
};

/* ---------- builders ---------- */
const detail = (a) => {
  const tour = tours.find((t) => t.id === a.tourId);
  const bus = buses.find((b) => b.id === a.busId);
  const driver = drivers.find((d) => d.id === a.driverId);
  const owner = owners.find((o) => o.id === a.ownerId);
  return {
    ...a,
    tour: { id: tour.id, tourCode: tour.tourCode, tourName: tour.tourName, status: tour.status, startAt: tour.startAt, endAt: tour.endAt, startLocation: tour.startLocation, destination: tour.destination, passengerCount: tour.passengerCount },
    bus: { id: bus.id, registrationNumber: bus.registrationNumber, busName: bus.busName, busType: bus.busType, seatingCapacity: bus.seatingCapacity, status: bus.status },
    driver: { id: driver.id, nic: `19${900000 + driver.id}V`, licenseNumber: driver.licenseNumber, status: driver.status, user: { ...driver.user } },
    owner: { id: owner.id, ownerName: owner.ownerName, email: owner.email, phone: owner.phone },
  };
};

const busyBetween = (start, end, excludeId) =>
  assignments.filter((a) => ["pending", "confirmed"].includes(a.assignmentStatus) && a.id !== excludeId && new Date(a.assignedStartAt) < end && new Date(a.assignedEndAt) > start);

const syncBusStatus = (busId) => {
  const bus = buses.find((b) => b.id === busId);
  if (!bus || ["maintenance", "inactive"].includes(bus.status)) return;
  bus.status = assignments.some((a) => a.busId === busId && ["pending", "confirmed"].includes(a.assignmentStatus)) ? "assigned" : "available";
};

const validate = ({ tourId, busId, driverId, start, end, excludeId }) => {
  const tour = tours.find((t) => t.id === tourId);
  const bus = buses.find((b) => b.id === busId);
  const driver = drivers.find((d) => d.id === driverId);
  if (!tour) fail("Tour not found.", 404);
  if (!bus) fail("Bus not found.", 404);
  if (!driver) fail("Driver not found.", 404);
  if (["completed", "cancelled"].includes(tour.status)) fail(`Tour ${tour.tourCode} is ${tour.status}; you cannot assign a bus to it.`);
  if (end <= start) fail("The end must be after the start.", 400);
  if (["maintenance", "inactive"].includes(bus.status)) fail(`Bus is ${bus.status}.`);
  if (driver.status !== "active") fail(`Driver is ${driver.status}.`);
  if (new Date(driver.licenseExpiryDate) < end) fail("The driver's licence expires before the end of this period.");
  const clashes = busyBetween(start, end, excludeId);
  const busClash = clashes.find((a) => a.busId === busId);
  if (busClash) fail(`Bus is already assigned to tour ${tours.find((t) => t.id === busClash.tourId).tourCode} during this period.`);
  const driverClash = clashes.find((a) => a.driverId === driverId);
  if (driverClash) fail(`Driver is already assigned to tour ${tours.find((t) => t.id === driverClash.tourId).tourCode} during this period.`);
  const warnings = [];
  if (bus.seatingCapacity < tour.passengerCount) warnings.push(`The bus has ${bus.seatingCapacity} seats but the tour has ${tour.passengerCount} passengers.`);
  return { tour, bus, driver, warnings };
};

const tourWindow = (tour) => [new Date(tour.startAt), new Date(tour.endAt)];

// Fields the Bus Owner / Bus pages need on top of what the assignment pages use
owners.forEach((o, i) => Object.assign(o, { address: "Colombo, Sri Lanka", nic: null, businessRegistrationNo: `PV-${10000 + i}`, notes: null, createdAt: ago((60 - i * 7) * D), updatedAt: ago(5 * D), ...o }));
buses.forEach((b, i) => Object.assign(b, { facilities: b.airConditioned ? ["AC", "WiFi", "USB Charging"] : ["Reclining seats"], images: [], description: null, createdAt: ago((40 - i * 4) * D), updatedAt: ago(3 * D), ...b }));

// Used by services/admin/mockFleet.js (Bus Owners, Buses) so both modules share one data set
export const mockCore = {
  owners, buses, nextId,
  activeAssignmentsOfBus: (busId) => assignments.filter((a) => a.busId === busId && ["pending", "confirmed"].includes(a.assignmentStatus)).length,
  activeAssignmentsOfOwner: (ownerId) => assignments.filter((a) => a.ownerId === ownerId && ["pending", "confirmed"].includes(a.assignmentStatus)).length,
  anyAssignmentOfBus: (busId) => assignments.some((a) => a.busId === busId),
  anyAssignmentOfOwner: (ownerId) => assignments.some((a) => a.ownerId === ownerId),
};

/* ---------- public mock API ---------- */
const textOf = (d) => [d.tour.tourCode, d.tour.tourName, d.tour.startLocation, d.tour.destination, d.bus.registrationNumber, d.bus.busName, d.owner.ownerName, d.driver.user.firstName, d.driver.user.lastName, `A-${d.id}`].join(" ").toLowerCase();

export const mock = {
  assignments: {
    list({ status, tourId, busId, driverId, ownerId, from, to, search } = {}) {
      let rows = assignments.map(detail);
      if (status) rows = rows.filter((r) => r.assignmentStatus === status);
      if (tourId) rows = rows.filter((r) => r.tourId === Number(tourId));
      if (busId) rows = rows.filter((r) => r.busId === Number(busId));
      if (driverId) rows = rows.filter((r) => r.driverId === Number(driverId));
      if (ownerId) rows = rows.filter((r) => r.ownerId === Number(ownerId));
      if (from) rows = rows.filter((r) => new Date(r.assignedEndAt) >= new Date(from));
      if (to) rows = rows.filter((r) => new Date(r.assignedStartAt) <= new Date(to));
      if (search) rows = rows.filter((r) => textOf(r).includes(search.toLowerCase()));
      return rows.sort((a, b) => new Date(b.assignedStartAt) - new Date(a.assignedStartAt));
    },
    get(id) {
      const a = assignments.find((x) => x.id === Number(id));
      if (!a) fail("Assignment not found.", 404);
      return {
        ...detail(a),
        responses: responses.filter((r) => r.assignmentId === a.id).sort((x, y) => new Date(x.respondedAt) - new Date(y.respondedAt)),
        actionTokens: ["owner", "driver"].map((type, i) => ({
          id: a.id * 10 + i, responderType: type, recipientEmail: type === "owner" ? owners.find((o) => o.id === a.ownerId).email : drivers.find((d) => d.id === a.driverId).user.email,
          expiresAt: iso(new Date(a.createdAt).getTime() + 7 * D), usedAt: a[`${type}Status`] !== "pending" ? a.updatedAt : null,
          revokedAt: ["cancelled"].includes(a.assignmentStatus) ? a.cancelledAt : null, createdAt: a.createdAt,
        })),
        emailLogs: emailLogs.filter((e) => e.assignmentId === a.id),
      };
    },
    availability({ tourId, from, to, excludeAssignmentId } = {}) {
      const tour = tours.find((t) => t.id === Number(tourId));
      const [s, e] = tour ? tourWindow(tour) : [new Date(from), new Date(to)];
      const start = from ? new Date(from) : s;
      const end = to ? new Date(to) : e;
      if (!(start < end)) fail("The end must be after the start.", 400);
      const busy = busyBetween(start, end, Number(excludeAssignmentId) || null);
      const busyBus = new Set(busy.map((a) => a.busId));
      const busyDriver = new Set(busy.map((a) => a.driverId));
      return {
        period: { start: start.toISOString(), end: end.toISOString() },
        ...(tour ? { tour: { id: tour.id, tourCode: tour.tourCode, passengerCount: tour.passengerCount } } : {}),
        availableBuses: buses.filter((b) => !["maintenance", "inactive"].includes(b.status) && !busyBus.has(b.id)).map((b) => ({ ...b, owner: { id: b.ownerId, ownerName: owners.find((o) => o.id === b.ownerId).ownerName } })),
        availableDrivers: drivers.filter((d) => d.status === "active" && new Date(d.licenseExpiryDate) >= end && !busyDriver.has(d.id)).map((d) => ({ id: d.id, licenseNumber: d.licenseNumber, licenseExpiryDate: d.licenseExpiryDate, user: d.user })),
      };
    },
    create({ tourId, busId, driverId, assignedStartAt, assignedEndAt }) {
      const tour = tours.find((t) => t.id === Number(tourId));
      if (!tour) fail("Tour not found.", 404);
      const [ds, de] = tourWindow(tour);
      const start = assignedStartAt ? new Date(assignedStartAt) : ds;
      const end = assignedEndAt ? new Date(assignedEndAt) : de;
      const { bus, warnings } = validate({ tourId: Number(tourId), busId: Number(busId), driverId: Number(driverId), start, end });
      const a = mkAssignment(nextId(), Number(tourId), Number(busId), Number(driverId), { assignedStartAt: start.toISOString(), assignedEndAt: end.toISOString(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ownerId: bus.ownerId });
      assignments.unshift(a);
      syncBusStatus(a.busId);
      const d = detail(a);
      addEmail(a.id, d.owner.email, "assignment_request");
      addEmail(a.id, d.driver.user.email, "assignment_request");
      addActivity(admin, "assignments.create", "assignments", a.id, `POST /api/admin/assignments (HTTP 201) · tour ${tour.tourCode}`, new Date().toISOString());
      activityLogs.sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt));
      return { data: d, warnings };
    },
    update(id, body) {
      const a = assignments.find((x) => x.id === Number(id));
      if (!a) fail("Assignment not found.", 404);
      if (["cancelled", "completed"].includes(a.assignmentStatus)) fail(`A ${a.assignmentStatus} assignment cannot be changed.`);
      const now = new Date().toISOString();
      if (body.assignmentStatus !== undefined) {
        if (body.assignmentStatus !== "cancelled") fail('The only status you can set here is "cancelled".', 400);
        if (a.assignmentStatus === "rejected") fail("This assignment was already rejected.");
        Object.assign(a, { assignmentStatus: "cancelled", cancelledAt: now, updatedAt: now });
        syncBusStatus(a.busId);
        const d = detail(a);
        addEmail(a.id, d.owner.email, "assignment_cancelled");
        addEmail(a.id, d.driver.user.email, "assignment_cancelled");
        addActivity(admin, "assignments.update", "assignments", a.id, `PUT /api/admin/assignments/${a.id} (HTTP 200) · cancelled`, now);
        return { data: d, warnings: [] };
      }
      const busId = body.busId !== undefined ? Number(body.busId) : a.busId;
      const driverId = body.driverId !== undefined ? Number(body.driverId) : a.driverId;
      const start = body.assignedStartAt ? new Date(body.assignedStartAt) : new Date(a.assignedStartAt);
      const end = body.assignedEndAt ? new Date(body.assignedEndAt) : new Date(a.assignedEndAt);
      const { bus, warnings } = validate({ tourId: a.tourId, busId, driverId, start, end, excludeId: a.id });
      const oldBus = a.busId;
      Object.assign(a, { busId, driverId, ownerId: bus.ownerId, assignedStartAt: start.toISOString(), assignedEndAt: end.toISOString(), ownerStatus: "pending", driverStatus: "pending", assignmentStatus: "pending", confirmedAt: null, rejectionReason: null, updatedAt: now });
      syncBusStatus(busId);
      if (oldBus !== busId) syncBusStatus(oldBus);
      const d = detail(a);
      addEmail(a.id, d.owner.email, "assignment_updated");
      addEmail(a.id, d.driver.user.email, "assignment_updated");
      addActivity(admin, "assignments.update", "assignments", a.id, `PUT /api/admin/assignments/${a.id} (HTTP 200) · bus/driver changed`, now);
      activityLogs.sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt));
      return { data: d, warnings };
    },
    resend(id) {
      const a = assignments.find((x) => x.id === Number(id));
      if (!a) fail("Assignment not found.", 404);
      if (a.assignmentStatus !== "pending") fail(`Only pending assignments can be re-sent (this one is ${a.assignmentStatus}).`);
      const d = detail(a);
      const emails = [];
      if (a.ownerStatus === "pending") { addEmail(a.id, d.owner.email, "assignment_request"); emails.push(d.owner.email); }
      if (a.driverStatus === "pending") { addEmail(a.id, d.driver.user.email, "assignment_request"); emails.push(d.driver.user.email); }
      return { emails };
    },
    remove(id) {
      const a = assignments.find((x) => x.id === Number(id));
      if (!a) fail("Assignment not found.", 404);
      if (a.assignmentStatus === "confirmed") fail("A confirmed assignment cannot be deleted. Cancel it first.");
      if (a.assignmentStatus === "completed") fail("A completed assignment is kept as history and cannot be deleted.");
      assignments = assignments.filter((x) => x.id !== a.id);
      responses = responses.filter((r) => r.assignmentId !== a.id);
      emailLogs = emailLogs.map((e) => (e.assignmentId === a.id ? { ...e, assignmentId: null } : e));
      syncBusStatus(a.busId);
    },
  },

  lookups: {
    tours: () => tours.map((t) => ({
      ...t,
      displayStatus: t.status === "planned" ? (assignments.some((a) => a.tourId === t.id && a.assignmentStatus === "confirmed") ? "scheduled" : "pending") : t.status,
      assignmentCount: assignments.filter((a) => a.tourId === t.id && ["pending", "confirmed"].includes(a.assignmentStatus)).length,
    })).sort((a, b) => new Date(a.startAt) - new Date(b.startAt)),
    buses: () => buses.map((b) => ({ ...b, owner: owners.find((o) => o.id === b.ownerId) })),
    drivers: () => drivers.map((d) => ({ ...d, user: { ...d.user } })),
    owners: () => owners.map((o) => ({ ...o })),
  },

  gps: {
    live: () => gpsAssignmentIds().map((id) => summarise(assignments.find((a) => a.id === id))),
    location(busId) {
      const bus = buses.find((b) => b.id === Number(busId));
      if (!bus) fail("Bus not found.", 404);
      const a = assignments.find((x) => x.busId === bus.id && gpsAssignmentIds().includes(x.id)) || assignments.find((x) => x.busId === bus.id && x.id <= 3);
      const s = a ? summarise(a) : null;
      if (!s || !s.location) return { bus: { id: bus.id, registrationNumber: bus.registrationNumber, busName: bus.busName }, location: null, isLive: false };
      return { bus: s.bus, location: s.location, isLive: s.isLive, tour: s.tour, driver: s.driver };
    },
    history(busId, { from, to, limit = 500, order = "asc" } = {}) {
      const bus = buses.find((b) => b.id === Number(busId));
      if (!bus) fail("Bus not found.", 404);
      const a = assignments.find((x) => x.busId === bus.id && x.id <= 3);
      const info = { id: bus.id, registrationNumber: bus.registrationNumber, busName: bus.busName };
      if (!a || a.id === 3) return { bus: info, count: 0, limit, points: [] };
      const tour = tours.find((t) => t.id === a.tourId);
      const startMs = new Date(tour.startAt).getTime();
      const endMs = a.id === 2 ? Date.now() - 41 * 60e3 : Date.now();
      const f1 = progress(a.id);
      const N = 70;
      let points = Array.from({ length: N }, (_, i) => {
        const t = startMs + ((endMs - startMs) * i) / (N - 1);
        return withUrl(toPoint(a.id, (f1 * i) / (N - 1), iso(t), iso(t), i + 1));
      });
      if (from) points = points.filter((p) => new Date(p.recordedAt) >= new Date(from));
      if (to) points = points.filter((p) => new Date(p.recordedAt) <= new Date(to));
      if (order === "desc") points.reverse();
      points = points.slice(0, limit);
      return { bus: info, count: points.length, limit, points };
    },
  },

  notifications: {
    list({ unread, page = 1, limit = 20 }) {
      const rows = notifications.filter((n) => (unread ? !n.isRead : true));
      const total = rows.length;
      return { data: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
    },
    unreadCount: () => notifications.filter((n) => !n.isRead).length,
    markRead(id) {
      const n = notifications.find((x) => x.id === Number(id));
      if (!n) fail("Notification not found.", 404);
      if (!n.isRead) Object.assign(n, { isRead: true, readAt: new Date().toISOString() });
      return n;
    },
    markAll() {
      const now = new Date().toISOString();
      let updated = 0;
      notifications.forEach((n) => { if (!n.isRead) { n.isRead = true; n.readAt = now; updated += 1; } });
      return { updated };
    },
    remove(id) {
      if (!notifications.some((n) => n.id === Number(id))) fail("Notification not found.", 404);
      notifications = notifications.filter((n) => n.id !== Number(id));
    },
  },

  activity: {
    list({ userId, action, entityType, entityId, from, to, page = 1, limit = 20 }) {
      let rows = activityLogs;
      if (userId) rows = rows.filter((r) => r.userId === Number(userId));
      if (action) rows = rows.filter((r) => r.action.startsWith(action));
      if (entityType) rows = rows.filter((r) => r.entityType === entityType);
      if (entityId) rows = rows.filter((r) => r.entityId === Number(entityId));
      if (from) rows = rows.filter((r) => new Date(r.createdAt) >= new Date(from));
      if (to) rows = rows.filter((r) => new Date(r.createdAt) <= new Date(to));
      const total = rows.length;
      return { data: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
    },
    users: () => [admin, ...driverUsers.slice(0, 4)].map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName}` })),
  },

  emails: {
    list({ status, type, recipient, assignmentId, from, to, page = 1, limit = 20 }) {
      let rows = emailLogs;
      if (status) rows = rows.filter((r) => r.deliveryStatus === status);
      if (type) rows = rows.filter((r) => r.emailType === type);
      if (recipient) rows = rows.filter((r) => r.recipientEmail.toLowerCase().includes(recipient.toLowerCase()));
      if (assignmentId) rows = rows.filter((r) => r.assignmentId === Number(assignmentId));
      if (from) rows = rows.filter((r) => new Date(r.createdAt) >= new Date(from));
      if (to) rows = rows.filter((r) => new Date(r.createdAt) <= new Date(to));
      const total = rows.length;
      return { data: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
    },
  },
};
