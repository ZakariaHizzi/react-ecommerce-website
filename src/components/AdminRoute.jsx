import { useContext } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { FaArrowLeft, FaHome, FaLock } from "react-icons/fa";
import { authContext } from "../context/authcontext";
import { ui } from "./admin/ui";

export default function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, loading } = useContext(authContext);
  const location = useLocation();

  if (loading) {
    return (
      <div className="auth-page">
        <div className="auth-card flex flex-col items-center gap-3.5 text-center">
          <span className={ui.spinner} />
          <p className="auth-subtitle">Checking your access...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (!isAdmin) {
    return (
      <div className="auth-page">
        <div className="auth-card flex flex-col items-center gap-3.5 text-center">
          <Link to="/" className="auth-back-home self-start">
            <FaArrowLeft /> <FaHome /> Back to Home
          </Link>
          <div className="flex size-16 items-center justify-center rounded-full bg-brand/15 text-2xl text-brand">
            <FaLock />
          </div>
          <div className="auth-header">
            <h1 className="auth-title">Admins only</h1>
            <p className="auth-subtitle">
              You don't have permission to view this page. Ask an admin to
              promote your account.
            </p>
          </div>
          <Link
            to="/"
            className={`${ui.btn} ${ui.btnPrimary} ${ui.btnMd} w-full`}
          >
            Back to store
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
