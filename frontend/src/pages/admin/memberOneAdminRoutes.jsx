import { Route } from "react-router-dom";
import OwnerList from "./owners/OwnerList";
import OwnerForm from "./owners/OwnerForm";
import OwnerDetails from "./owners/OwnerDetails";
import BusList from "./buses/BusList";
import BusForm from "./buses/BusForm";
import BusDetails from "./buses/BusDetails";
import Settings from "./settings/Settings";

// Bus Owners, Buses and Settings
export const memberOneAdminRoutes = (
  <>
    <Route path="owners" element={<OwnerList />} />
    <Route path="owners/new" element={<OwnerForm />} />
    <Route path="owners/:id" element={<OwnerDetails />} />
    <Route path="owners/:id/edit" element={<OwnerForm />} />
    <Route path="buses" element={<BusList />} />
    <Route path="buses/new" element={<BusForm />} />
    <Route path="buses/:id" element={<BusDetails />} />
    <Route path="buses/:id/edit" element={<BusForm />} />
    <Route path="settings" element={<Settings />} />
  </>
);
