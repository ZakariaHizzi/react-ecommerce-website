import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  FaEnvelope,
  FaSearch,
  FaShieldAlt,
  FaSyncAlt,
  FaUserCheck,
  FaUserMinus,
  FaUserPlus,
  FaUsers,
} from "react-icons/fa";
import { authContext } from "../../context/authcontext";
import { getAllProfiles, setUserRole } from "../../services/admin";
import { confirmToast } from "./confirmToast";
import { ui } from "./ui";

function getDisplayName(profile) {
  const fullName = `${profile.first_name || ""} ${profile.last_name || ""}`.trim();
  return fullName || profile.email?.split("@")[0] || "Unnamed user";
}

function getInitials(profile) {
  const first = (profile.first_name || "").trim();
  const last = (profile.last_name || "").trim();
  if (first || last) {
    return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase() || "?";
  }
  return (profile.email || "?").charAt(0).toUpperCase();
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export default function UsersAdmin() {
  const { user } = useContext(authContext);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [search, setSearch] = useState("");

  const loadProfiles = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setRefreshing(true);
    try {
      const data = await getAllProfiles();
      setProfiles(data);
      setError("");
    } catch (err) {
      console.error("Failed to load users:", err);
      if (!silent) {
        setError(err.message || "Could not load users.");
      }
    } finally {
      if (!silent) setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  // Keep the list fresh when an admin comes back to the tab.
  useEffect(() => {
    const handleFocus = () => loadProfiles({ silent: true });
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [loadProfiles]);

  const stats = useMemo(() => {
    const admins = profiles.filter((profile) => profile.role === "admin").length;
    return {
      total: profiles.length,
      admins,
      users: profiles.length - admins,
    };
  }, [profiles]);

  // Admin accounts are not listed in the users table; only regular users.
  const userProfiles = useMemo(
    () => profiles.filter((profile) => profile.role !== "admin"),
    [profiles],
  );

  const filteredProfiles = useMemo(() => {
    const term = search.trim().toLowerCase();

    return userProfiles.filter((profile) => {
      if (!term) return true;

      const haystack = [profile.first_name, profile.last_name, profile.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(term);
    });
  }, [userProfiles, search]);

  const handleToggleRole = async (profile) => {
    const nextRole = profile.role === "admin" ? "user" : "admin";
    const name = getDisplayName(profile);

    const confirmed = await confirmToast({
      title:
        nextRole === "admin"
          ? `Make ${name} an admin?`
          : `Remove admin access from ${name}?`,
      message:
        nextRole === "admin"
          ? "Admins can manage users, products and customer orders."
          : "They will become a regular user.",
      confirmLabel: nextRole === "admin" ? "Make admin" : "Remove admin",
      tone: nextRole === "admin" ? "primary" : "danger",
    });
    if (!confirmed) return;

    setUpdatingId(profile.id);
    try {
      const updated = await setUserRole(profile.id, nextRole);
      setProfiles((previous) =>
        previous.map((item) =>
          item.id === profile.id
            ? { ...item, ...(updated || {}), role: updated?.role ?? nextRole }
            : item,
        ),
      );
      toast.success(
        nextRole === "admin"
          ? `${name} is now an admin`
          : `${name} is now a regular user`,
      );
    } catch (err) {
      console.error("Failed to update role:", err);
      toast.error(err.message || "Failed to update role. Please try again.");
      loadProfiles({ silent: true });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <>
      <div className={`${ui.statGrid} grid-cols-3 max-[750px]:grid-cols-1`}>
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconBrand}`}>
            <FaUsers />
          </div>
          <div>
            <span className={ui.statLabel}>Total users</span>
            <strong className={ui.statValue}>{stats.total}</strong>
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconRed}`}>
            <FaShieldAlt />
          </div>
          <div>
            <span className={ui.statLabel}>Admins</span>
            <strong className={ui.statValue}>{stats.admins}</strong>
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconGreen}`}>
            <FaUserCheck />
          </div>
          <div>
            <span className={ui.statLabel}>Regular users</span>
            <strong className={ui.statValue}>{stats.users}</strong>
          </div>
        </div>
      </div>

      <div className={ui.toolbar}>
        <div className={ui.search}>
          <FaSearch className={ui.searchIcon} />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search users"
            className={ui.searchInput}
          />
        </div>
        <div className={ui.toolbarRight}>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
            onClick={() => loadProfiles()}
            disabled={refreshing || loading}
          >
            <FaSyncAlt className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      <div className={`${ui.card} overflow-hidden`}>
        {error && (
          <div className={ui.errorBar}>
            <p className={ui.errorText}>{error}</p>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
              onClick={() => loadProfiles()}
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className={ui.stateBox}>
            <span className={ui.spinner} />
            <p className={ui.stateText}>Loading users...</p>
          </div>
        ) : filteredProfiles.length === 0 ? (
          <div className={ui.stateBox}>
            <FaUsers className={ui.stateIcon} />
            <h3 className={ui.stateTitle}>No users found</h3>
            <p className={ui.stateText}>
              {userProfiles.length === 0
                ? "New customer accounts will appear here after they sign up."
                : "Try a different search."}
            </p>
          </div>
        ) : (
          <div className={ui.tableWrap}>
            <table className={`${ui.table} min-w-[720px]`}>
              <thead className="max-[750px]:hidden">
                <tr>
                  <th className={ui.th}>User</th>
                  <th className={ui.th}>Role</th>
                  <th className={ui.th}>Joined</th>
                  <th className={ui.th}>Action</th>
                </tr>
              </thead>
              <tbody className="max-[750px]:block max-[750px]:w-full">
                {filteredProfiles.map((profile) => {
                  const isSelf = profile.id === user?.id;
                  const isAdminRow = profile.role === "admin";
                  const busy = updatingId === profile.id;
                  const name = getDisplayName(profile);

                  return (
                    <tr key={profile.id} className={ui.tr}>
                      <td
                        data-label="User"
                        className={`${ui.td} max-[750px]:block max-[750px]:pb-2.5`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex size-[42px] shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                              isAdminRow
                                ? "bg-brand/15 text-brand"
                                : "bg-[#f1f1f1] text-[#666]"
                            }`}
                          >
                            {getInitials(profile)}
                          </div>
                          <div className="flex min-w-0 flex-col gap-[3px]">
                            <strong className="flex items-center gap-2 font-display text-[15px] text-heading">
                              {name}
                              {isSelf && (
                                <span className="inline-block rounded-full bg-brand/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.5px] text-brand">
                                  You
                                </span>
                              )}
                            </strong>
                            <span className="inline-flex items-center gap-1.5 break-words text-[12.5px] text-muted">
                              <FaEnvelope className="text-[11px] text-[#aaa]" />
                              {profile.email || "No email"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td data-label="Role" className={ui.tdRow}>
                        <span
                          className={`${ui.pill} ${
                            isAdminRow ? ui.pillAdmin : ui.pillUser
                          }`}
                        >
                          {isAdminRow ? (
                            <FaShieldAlt className="text-[11px]" />
                          ) : (
                            <FaUserCheck className="text-[11px]" />
                          )}
                          {isAdminRow ? "Admin" : "User"}
                        </span>
                      </td>
                      <td data-label="Joined" className={ui.tdRow}>
                        <span className="whitespace-nowrap text-[13px] text-muted">
                          {formatDate(profile.created_at)}
                        </span>
                      </td>
                      <td
                        data-label="Action"
                        className={`${ui.tdRow} max-[750px]:pt-2.5`}
                      >
                        {isSelf ? (
                          <span className="whitespace-nowrap text-[12.5px] italic text-[#9a9a9a]">
                            Your account
                          </span>
                        ) : (
                          <button
                            type="button"
                            className={`${ui.actionBtn} ${
                              isAdminRow ? ui.actionDanger : ui.actionPromote
                            }`}
                            disabled={busy || updatingId !== null}
                            onClick={() => handleToggleRole(profile)}
                          >
                            {busy ? (
                              <>
                                <span
                                  className={`${ui.spinner} ${ui.spinnerSm}`}
                                />
                                Saving...
                              </>
                            ) : isAdminRow ? (
                              <>
                                <FaUserMinus /> Remove admin
                              </>
                            ) : (
                              <>
                                <FaUserPlus /> Make admin
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className={ui.hint}>
        Tip: you can also set roles directly in Supabase under{" "}
        <code className={ui.hintCode}>public.profiles</code> →{" "}
        <code className={ui.hintCode}>role</code> column (
        <code className={ui.hintCode}>user</code> or{" "}
        <code className={ui.hintCode}>admin</code>).
      </p>
    </>
  );
}
