// Shared formatting helpers used by the Driver / Tour pages and the Driver Portal.
// (Re-uses the helpers of components/ops-ui so there is a single implementation.)
export { formatDate, formatDateTime, timeAgo } from "../ops-ui/format";

export const initials = (name = "") =>
  String(name).trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_REGEX = /^(?:\+94|0)?\d{9,10}$/;          // 0771234567, 771234567, +94771234567
export const NIC_REGEX = /^(?:\d{9}[VvXx]|\d{12})$/;          // old (9 digits + V/X) or new (12 digits) Sri Lankan NIC
