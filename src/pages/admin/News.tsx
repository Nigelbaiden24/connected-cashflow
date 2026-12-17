import { Navigate } from "react-router-dom";

/** The news feed now opens inside the admin. */
export default function AdminNews() {
  return <Navigate to="/admin?tab=news" replace />;
}
