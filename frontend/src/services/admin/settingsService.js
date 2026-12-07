import { api, USE_MOCK, unwrap } from "./http";
import { fail, wait } from "./mockStore";

// GET /api/admin/profile  ->  the logged-in admin { id, firstName, lastName, email, role ... }
export async function getAdminProfile() {
  if (USE_MOCK) {
    await wait(200);
    return { id: 1, firstName: "System", lastName: "Administrator", email: "admin@buspoolsystem.local", phone: "0771234567", role: "Admin", status: "active", lastLoginAt: new Date().toISOString() };
  }
  return unwrap(await api.get("/admin/profile")).data;
}

// POST /api/auth/change-password. The server then signs the user out on every device.
export async function changePassword({ currentPassword, newPassword, confirmPassword }) {
  if (USE_MOCK) {
    await wait(500);
    if (currentPassword !== "Admin@123") fail("Current password is incorrect. (Demo mode: the password is Admin@123.)", 401);
    if (newPassword !== confirmPassword) fail("New password and confirmation do not match.", 400);
    return { message: "Password changed. Please log in again." };
  }
  const body = unwrap(await api.post("/auth/change-password", { currentPassword, newPassword, confirmPassword }));
  return { message: body.message };
}
