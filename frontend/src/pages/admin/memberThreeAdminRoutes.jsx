import { Route } from "react-router-dom";

import AssignmentList from "./assignments/AssignmentList";
import AssignmentForm from "./assignments/AssignmentForm";
import AssignmentDetails from "./assignments/AssignmentDetails";
import AssignmentHistory from "./assignments/AssignmentHistory";
import LiveTracking from "./tracking/LiveTracking";
import NotificationList from "./notifications/NotificationList";
import ActivityLogs from "./audit-logs/ActivityLogs";
import EmailLogs from "./audit-logs/EmailLogs";

// Assignments, Live GPS Tracking, Notifications, Activity Logs, Email Logs.
// Used inside <Route path="/admin" element={<AdminLayout />}> in App.jsx, ABOVE the catch-all ComingSoon route.
// ("new" and "history" are listed before ":id"; React Router ranks static paths higher anyway.)
export const memberThreeAdminRoutes = (
  <>
    <Route path="assignments" element={<AssignmentList />} />
    <Route path="assignments/new" element={<AssignmentForm />} />
    <Route path="assignments/history" element={<AssignmentHistory />} />
    <Route path="assignments/:id" element={<AssignmentDetails />} />
    <Route path="assignments/:id/reassign" element={<AssignmentForm />} />

    <Route path="tracking" element={<LiveTracking />} />
    <Route path="notifications" element={<NotificationList />} />
    <Route path="activity-logs" element={<ActivityLogs />} />
    <Route path="email-logs" element={<EmailLogs />} />
  </>
);
