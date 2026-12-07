// Demo data + rules for Bus Owners and Buses (same rules as the backend controllers). Shares its data with the
// Assignment pages through mockCore, so an owner / bus you add here shows up when you create an assignment.
import { mockCore } from "../ops/mockStore";
import { fail, paginate } from "./mockStore";

const { owners, buses, nextId } = mockCore;
const now = () => new Date().toISOString();
const like = (text, q) => String(text ?? "").toLowerCase().includes(q.toLowerCase());
const NIC = /^(?:\d{9}[VvXx]|\d{12})$/;
const PHONE = /^\+?\d{9,15}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sortRows = (rows, sort, order) => {
  const dir = order === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => (a[sort] > b[sort] ? 1 : a[sort] < b[sort] ? -1 : 0) * dir);
};

const ownerView = (o) => ({ ...o, busCount: buses.filter((b) => b.ownerId === o.id).length });
const busView = (b) => {
  const owner = owners.find((o) => o.id === b.ownerId);
  return {
    ...b, facilities: [...b.facilities], images: b.images.map((i) => ({ ...i })),
    owner: owner ? { id: owner.id, ownerName: owner.ownerName, phone: owner.phone, email: owner.email, status: owner.status } : null,
    isAvailable: b.status === "available",
  };
};

export const mockFleetApi = {
  owners: {
    list({ search = "", status = "", sort = "createdAt", order = "desc" } = {}) {
      let rows = owners.map(ownerView);
      if (status) rows = rows.filter((o) => o.status === status);
      if (search) rows = rows.filter((o) => [o.ownerName, o.email, o.phone, o.nic].some((v) => like(v, search)));
      return sortRows(rows, sort, order);
    },
    get(id) {
      const o = owners.find((x) => x.id === Number(id));
      if (!o) fail("Bus owner not found.", 404);
      return ownerView(o);
    },
    validate(body, partial, excludeId) {
      const has = (k) => body[k] !== undefined;
      if ((!partial || has("ownerName")) && !String(body.ownerName || "").trim()) fail("Owner name is required.", 400);
      if ((!partial || has("phone")) && !PHONE.test(String(body.phone || "").replace(/[\s-]/g, ""))) fail("A valid phone number is required (9-15 digits, optional +).", 400);
      if ((!partial || has("email")) && !EMAIL.test(String(body.email || "").trim())) fail("A valid email address is required.", 400);
      if (body.nic && !NIC.test(body.nic.trim())) fail("NIC must be 9 digits followed by V/X, or 12 digits.", 400);
      const dup = (field, label, value) => value && owners.some((o) => o.id !== excludeId && String(o[field] || "").toLowerCase() === String(value).trim().toLowerCase()) && fail(`A bus owner with this ${label} already exists.`);
      dup("email", "email", body.email); dup("nic", "NIC", body.nic); dup("businessRegistrationNo", "business registration number", body.businessRegistrationNo);
    },
    create(body) {
      this.validate(body, false);
      const o = {
        id: nextId(), ownerName: body.ownerName.trim(), phone: body.phone.trim(), email: body.email.trim().toLowerCase(),
        address: body.address?.trim() || null, nic: body.nic ? body.nic.trim().toUpperCase() : null,
        businessRegistrationNo: body.businessRegistrationNo?.trim() || null, status: body.status || "active", notes: body.notes?.trim() || null,
        createdAt: now(), updatedAt: now(),
      };
      owners.unshift(o);
      return ownerView(o);
    },
    update(id, body) {
      const o = owners.find((x) => x.id === Number(id));
      if (!o) fail("Bus owner not found.", 404);
      this.validate(body, true, o.id);
      if (body.status === "inactive" && o.status !== "inactive" && mockCore.activeAssignmentsOfOwner(o.id)) fail("Cannot deactivate a bus owner who has pending or confirmed assignments.");
      ["ownerName", "phone", "address", "businessRegistrationNo", "notes", "status"].forEach((k) => { if (body[k] !== undefined) o[k] = typeof body[k] === "string" ? body[k].trim() || (k === "ownerName" || k === "phone" || k === "status" ? o[k] : null) : body[k]; });
      if (body.email !== undefined) o.email = body.email.trim().toLowerCase();
      if (body.nic !== undefined) o.nic = body.nic ? body.nic.trim().toUpperCase() : null;
      o.updatedAt = now();
      return ownerView(o);
    },
    remove(id) {
      const o = owners.find((x) => x.id === Number(id));
      if (!o) fail("Bus owner not found.", 404);
      if (buses.some((b) => b.ownerId === o.id)) fail("This owner still has buses. Delete or move the buses first.");
      if (mockCore.anyAssignmentOfOwner(o.id)) fail("This owner has assignment history and cannot be deleted. Set the owner to inactive instead.");
      owners.splice(owners.indexOf(o), 1);
    },
  },

  buses: {
    list({ search = "", status = "", ownerId = "", airConditioned = "", sort = "createdAt", order = "desc" } = {}) {
      let rows = buses.map(busView);
      if (status === "unavailable") rows = rows.filter((b) => b.status !== "available");
      else if (status) rows = rows.filter((b) => b.status === status);
      if (ownerId) rows = rows.filter((b) => b.ownerId === Number(ownerId));
      if (airConditioned !== "") rows = rows.filter((b) => String(b.airConditioned) === String(airConditioned));
      if (search) rows = rows.filter((b) => [b.registrationNumber, b.busName, b.busType].some((v) => like(v, search)));
      return sortRows(rows, sort, order);
    },
    get(id) {
      const b = buses.find((x) => x.id === Number(id));
      if (!b) fail("Bus not found.", 404);
      return busView(b);
    },
    check(body, partial) {
      const has = (k) => body[k] !== undefined;
      if ((!partial || has("registrationNumber")) && !String(body.registrationNumber || "").trim()) fail("Registration number is required.", 400);
      if ((!partial || has("busType")) && !String(body.busType || "").trim()) fail("Bus type is required.", 400);
      if (!partial || has("seatingCapacity")) { const n = Number(body.seatingCapacity); if (!Number.isInteger(n) || n < 1 || n > 100) fail("Seating capacity must be a whole number between 1 and 100.", 400); }
      if (has("facilities") && (!Array.isArray(body.facilities) || body.facilities.length > 30)) fail("A bus can have at most 30 facilities.", 400);
    },
    create(body) {
      this.check(body, false);
      const owner = owners.find((o) => o.id === Number(body.ownerId));
      if (!owner) fail("Bus owner not found.", 404);
      if (owner.status !== "active") fail("Cannot add a bus to an inactive bus owner.");
      const reg = body.registrationNumber.trim().toUpperCase();
      if (buses.some((b) => b.registrationNumber === reg)) fail("A bus with this registration number already exists.");
      const b = {
        id: nextId(), ownerId: owner.id, registrationNumber: reg, busName: body.busName?.trim() || null, busType: body.busType.trim(),
        seatingCapacity: Number(body.seatingCapacity), airConditioned: Boolean(body.airConditioned), description: body.description?.trim() || null,
        status: body.status || "available", facilities: [...new Set((body.facilities || []).map((f) => f.trim()).filter(Boolean))], images: [], createdAt: now(), updatedAt: now(),
      };
      buses.unshift(b);
      return busView(b);
    },
    update(id, body) {
      const b = buses.find((x) => x.id === Number(id));
      if (!b) fail("Bus not found.", 404);
      this.check(body, true);
      if (body.ownerId !== undefined && Number(body.ownerId) !== b.ownerId) {
        const owner = owners.find((o) => o.id === Number(body.ownerId));
        if (!owner) fail("Bus owner not found.", 404);
        if (owner.status !== "active") fail("Cannot assign a bus to an inactive bus owner.");
        if (mockCore.activeAssignmentsOfBus(b.id)) fail("Cannot change the owner of a bus that has pending or confirmed tour assignments.");
        b.ownerId = owner.id;
      }
      if (body.registrationNumber !== undefined) {
        const reg = body.registrationNumber.trim().toUpperCase();
        if (buses.some((x) => x.id !== b.id && x.registrationNumber === reg)) fail("A bus with this registration number already exists.");
        b.registrationNumber = reg;
      }
      if (body.status !== undefined && body.status !== b.status) {
        if (b.status === "assigned" && mockCore.activeAssignmentsOfBus(b.id)) fail("Cannot change the status of a bus that has pending or confirmed tour assignments.");
        b.status = body.status;
      }
      if (body.busName !== undefined) b.busName = body.busName?.trim() || null;
      if (body.busType !== undefined) b.busType = body.busType.trim();
      if (body.seatingCapacity !== undefined) b.seatingCapacity = Number(body.seatingCapacity);
      if (body.airConditioned !== undefined) b.airConditioned = Boolean(body.airConditioned);
      if (body.description !== undefined) b.description = body.description?.trim() || null;
      if (body.facilities !== undefined) b.facilities = [...new Set(body.facilities.map((f) => f.trim()).filter(Boolean))];
      b.updatedAt = now();
      return busView(b);
    },
    setAvailability(id, status) {
      const b = buses.find((x) => x.id === Number(id));
      if (!b) fail("Bus not found.", 404);
      if (!["available", "maintenance", "inactive", "unavailable"].includes(status)) fail("Choose available, maintenance or inactive.", 400);
      if (mockCore.activeAssignmentsOfBus(b.id)) fail("Cannot change availability of a bus that has pending or confirmed tour assignments.");
      b.status = status === "unavailable" ? "inactive" : status;
      return { id: b.id, status: b.status, isAvailable: b.status === "available" };
    },
    remove(id) {
      const b = buses.find((x) => x.id === Number(id));
      if (!b) fail("Bus not found.", 404);
      if (mockCore.activeAssignmentsOfBus(b.id)) fail("Cannot delete a bus that has pending or confirmed tour assignments.");
      if (mockCore.anyAssignmentOfBus(b.id)) fail("This bus has assignment history and cannot be deleted. Set it to inactive instead.");
      buses.splice(buses.indexOf(b), 1);
    },
    addImages(id, files) {
      const b = buses.find((x) => x.id === Number(id));
      if (!b) fail("Bus not found.", 404);
      if (files.length > 5) fail("You can upload at most 5 images at a time.", 400);
      files.forEach((f) => {
        if (!/^image\/(jpeg|png|webp)$/.test(f.type)) fail("Only JPG, PNG or WEBP images are allowed.", 400);
        if (f.size > 5 * 1024 * 1024) fail("Each image must be 5 MB or smaller.", 400);
        b.images.push({ id: nextId(), imageUrl: URL.createObjectURL(f), originalName: f.name, isPrimary: b.images.length === 0 });
      });
      return busView(b).images;
    },
    setPrimary(id, imageId) {
      const b = buses.find((x) => x.id === Number(id));
      if (!b) fail("Bus not found.", 404);
      b.images.forEach((i) => { i.isPrimary = i.id === Number(imageId); });
    },
    removeImage(id, imageId) {
      const b = buses.find((x) => x.id === Number(id));
      if (!b) fail("Bus not found.", 404);
      const wasPrimary = b.images.find((i) => i.id === Number(imageId))?.isPrimary;
      b.images = b.images.filter((i) => i.id !== Number(imageId));
      if (wasPrimary && b.images[0]) b.images[0].isPrimary = true;
    },
  },
};
