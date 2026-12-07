// The one API client used by every admin / driver service.
//
// * If the team lead's shared client exists (src/api/client.js: axios instance with the access token + refresh handling),
//   it is used and the pages talk to the real backend.
// * If it does not exist yet, or VITE_USE_MOCK=true, USE_MOCK is on and the services answer from in-memory demo data.
import axios from "axios";

const clientModule = import.meta.glob("/src/api/client.js", { eager: true })["/src/api/client.js"];
const shared = clientModule?.api ?? clientModule?.default;

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true" || !shared;

export const api = shared ?? axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`,
  withCredentials: true,
});

// axios response -> the API body: { success, data, pagination?, message? }
export const unwrap = (response) => response.data;

export const getErrorMessage = (error) =>
  error?.userMessage ||
  error?.response?.data?.message ||
  (error?.response ? `Request failed (${error.response.status}).` : error?.code === "ERR_NETWORK" ? "Cannot reach the server. Check your connection and try again." : error?.message) ||
  "Something went wrong.";
