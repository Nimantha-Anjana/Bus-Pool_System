// One place that gives the Assignment / GPS / Notification / Log services their API client.
//
// * If the team's shared client (src/services/admin/http.js) exists, it is used, so these pages automatically get the
//   same base URL, access token, refresh handling and the same USE_MOCK switch as the Drivers / Tours pages.
// * If it does not exist (stand-alone use), a small client following backend/docs/FRONTEND_INTEGRATION.md is used.
//   Set VITE_USE_MOCK=true in frontend/.env to run every page on built-in demo data without a backend.
import axios from "axios";

const shared = import.meta.glob("/src/services/admin/http.js", { eager: true })["/src/services/admin/http.js"];

const standalone = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`,
  withCredentials: true,
});

const standaloneMessage = (error) =>
  error?.response?.data?.message ||
  (error?.response ? `Request failed (${error.response.status}).` : error?.code === "ERR_NETWORK" ? "Cannot reach the server. Check your connection and try again." : error?.message) ||
  "Something went wrong.";

export const api = shared?.api ?? standalone;
export const USE_MOCK = shared ? Boolean(shared.USE_MOCK) : import.meta.env.VITE_USE_MOCK === "true";
export const unwrap = shared?.unwrap ?? ((response) => response.data);
export const getErrorMessage = shared?.getErrorMessage ?? standaloneMessage;

// Mock mode never waits on a network; this keeps the loading states visible for a moment.
export const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

export const paginate = (items, { page = 1, limit = 10 } = {}) => {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    items: items.slice((safePage - 1) * limit, safePage * limit),
    pagination: { page: safePage, limit, total, totalPages },
  };
};

// Throws an Error that looks like an API error, for mock mode
export const fail = (message, status = 409) => {
  const error = new Error(message);
  error.response = { status, data: { success: false, message } };
  error.userMessage = message;
  throw error;
};
