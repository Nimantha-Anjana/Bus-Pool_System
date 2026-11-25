# Assignments / Live GPS / Notifications / Activity Logs / Email Logs

Routes (wired in `src/App.jsx` via `src/pages/admin/memberThreeAdminRoutes.jsx`):
/admin/assignments, /new, /history, /:id, /:id/reassign · /admin/tracking · /admin/notifications · /admin/activity-logs · /admin/email-logs

* `src/services/ops/*` – API services. Uses `src/services/admin/http.js` automatically if present (shared auth + USE_MOCK), else its own axios client.
* Demo mode without backend: `VITE_USE_MOCK=true` in `frontend/.env` (only when the shared http.js is absent; otherwise the shared USE_MOCK decides).
* Google Maps: `VITE_GOOGLE_MAPS_API_KEY` (+ optional `VITE_GOOGLE_MAPS_MAP_ID`). Without a key a schematic map is shown.
* Email "Retry": API has no per-email retry; button calls `POST /admin/assignments/:id/resend` (pending assignments only).
