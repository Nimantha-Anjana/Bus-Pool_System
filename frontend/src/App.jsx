import { Navigate, Route, Routes } from "react-router-dom";

import AdminLayout from "./layouts/AdminLayout";
import DriverLayout from "./layouts/DriverLayout";

import AdminDashboard from "./pages/admin/AdminDashboard";
import { memberTwoAdminRoutes } from "./pages/admin/memberTwoAdminRoutes";
import { memberThreeAdminRoutes } from "./pages/admin/memberThreeAdminRoutes";
import { memberOneAdminRoutes } from "./pages/admin/memberOneAdminRoutes";
import DriverDashboard from "./pages/driver/DriverDashboard";
import { driverPortalRoutes, driverLoginRoute } from "./pages/driver/driverRoutes";

function ComingSoon() {
  return (
    <div className="content-card">
      <h5>Page Under Development</h5>
      <p className="text-secondary mb-0">
        This module will be developed in an upcoming phase.
      </p>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />

      <Route path="/admin" element={<AdminLayout />}>
        <Route path="dashboard" element={<AdminDashboard />} />
        {memberTwoAdminRoutes}
        {memberOneAdminRoutes}
        {memberThreeAdminRoutes}
        <Route path="*" element={<ComingSoon />} />
      </Route>

      {driverLoginRoute}

      <Route path="/driver" element={<DriverLayout />}>
        <Route path="dashboard" element={<DriverDashboard />} />
        {driverPortalRoutes}
        <Route path="*" element={<ComingSoon />} />
      </Route>

      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
    </Routes>
  );
}

export default App;