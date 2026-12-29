import { Link, useLocation } from "react-router-dom";
import { cartContext } from "../context/contextcategory";
import {
  FaSignOutAlt,
  FaUser,
  FaHome,
  FaBoxOpen,
  FaSignInAlt,
  FaUserPlus,
  FaShoppingCart,
  FaUserShield,
} from "react-icons/fa";
import { useContext } from "react";
import { authContext } from "../context/authcontext";
import Searchbar from "./searchbar";

function Bottumheader() {
  const location = useLocation();
  const { user, profile, isAuthenticated, isAdmin, logout } =
    useContext(authContext);
  const { cartItem } = useContext(cartContext);
  const displayName =
    (profile?.first_name || "").trim() ||
    user?.user_metadata?.first_name ||
    user?.user_metadata?.firstName ||
    user?.email?.split("@")[0] ||
    "Account";

  return (
    <div>
      <div className="btm-header">
        <div className="site-container">
          <nav className="nav">
            {isAdmin ? (
              <Link
                to="/admin"
                title="Admin Dashboard"
                className={`nav-link ${
                  location.pathname.startsWith("/admin") ? "active" : ""
                }`}
              >
                <FaUserShield />{" "}
                <span className="nav-text">Admin Dashboard</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/"
                  title="Home"
                  className={`nav-link ${
                    location.pathname === "/" ? "active" : ""
                  }`}
                >
                  <FaHome /> <span className="nav-text">Home</span>
                </Link>
                <Link
                  to="/products"
                  title="All Products"
                  className={`nav-link ${
                    location.pathname === "/products" ? "active" : ""
                  }`}
                >
                  <FaBoxOpen /> <span className="nav-text">All Products</span>
                </Link>
              </>
            )}
          </nav>
          {!isAdmin && <Searchbar />}
          <div className="sign-regester">
            {isAuthenticated ? (
              <>
                {!isAdmin && (
                  <Link
                    to="/cart"
                    className="btm-auth-link cart-link"
                    title="Cart"
                  >
                    <FaShoppingCart />
                    <span className="count">{cartItem.length}</span>
                  </Link>
                )}
                {isAdmin ? (
                  <span className="btm-user-name">
                    <FaUser />
                    <span>{displayName}</span>
                    <span className="btm-admin-badge">Admin</span>
                  </span>
                ) : (
                  <Link
                    to="/profile"
                    title="My Profile"
                    className={`btm-user-name btm-profile-link ${
                      location.pathname === "/profile" ? "active" : ""
                    }`}
                  >
                    <FaUser />
                    <span>{displayName}</span>
                  </Link>
                )}
                <button
                  className="btm-logout-btn"
                  onClick={logout}
                  title="Logout"
                >
                  <FaSignOutAlt />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btm-auth-link" title="Login">
                  <FaSignInAlt /> <span className="btm-auth-text">Login</span>
                </Link>
                <Link
                  to="/createaccount"
                  className="btm-auth-link"
                  title="Sign Up"
                >
                  <FaUserPlus /> <span className="btm-auth-text">Sign Up</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Bottumheader;
