import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { authContext } from "../context/authcontext";

// Admins manage the store from the dashboard only; they don't use the
// customer-facing shopping pages. Redirect any admin trying to open them.
export default function CustomerOnly({ children }) {
  const { isAdmin, loading } = useContext(authContext);
  if (loading) return null;
  if (isAdmin) {
    return <Navigate to="/admin/users" replace />;
  }
  return children;
}
