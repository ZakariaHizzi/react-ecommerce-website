import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  FaArrowRight,
  FaBoxOpen,
  FaCalendarAlt,
  FaCheck,
  FaCheckCircle,
  FaClock,
  FaEdit,
  FaEnvelope,
  FaMapMarkerAlt,
  FaSave,
  FaShoppingBag,
  FaSyncAlt,
  FaTimes,
  FaTimesCircle,
  FaTruck,
  FaUserCircle,
  FaShieldAlt,
} from "react-icons/fa";
import { authContext } from "../context/authcontext";
import { getMyOrders } from "../services/profile";
import Header from "./header";
import Footer from "../footer";
import Pagetransition from "./pagetransition";

const ORDER_FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "rejected", label: "Rejected" },
];

const STATUS_META = {
  pending: {
    label: "Pending",
    icon: FaClock,
    badgeClass: "bg-[#f1c40f]/20 text-[#9c7700]",
    noteClass: "border-[#f1c40f]/25 bg-[#f1c40f]/10 text-[#8a6d00]",
    note: "Your order is waiting for confirmation from our team.",
  },
  confirmed: {
    label: "Confirmed",
    icon: FaCheckCircle,
    badgeClass: "bg-[#00c853]/15 text-[#008a3a]",
    noteClass: "border-[#00c853]/25 bg-[#00c853]/10 text-[#008a3a]",
    note: "Your order has been confirmed and is being prepared for delivery.",
  },
  rejected: {
    label: "Rejected",
    icon: FaTimesCircle,
    badgeClass: "bg-[#e74c3c]/10 text-[#d63a2a]",
    noteClass: "border-[#e74c3c]/20 bg-[#e74c3c]/10 text-[#d63a2a]",
    note: "This order was declined. Please contact support if you have questions.",
  },
};

const PAYMENT_STATUS_META = {
  paid: {
    label: "Paid",
    icon: FaCheck,
    badgeClass: "bg-[#00c853]/15 text-[#008a3a]",
  },
  unpaid: {
    label: "Payment pending",
    icon: FaClock,
    badgeClass: "bg-[#f1c40f]/20 text-[#9c7700]",
  },
  refunded: {
    label: "Refunded",
    icon: FaTimesCircle,
    badgeClass: "bg-[#f1f1f1] text-[#555]",
  },
  failed: {
    label: "Payment failed",
    icon: FaTimesCircle,
    badgeClass: "bg-[#e74c3c]/10 text-[#d63a2a]",
  },
};

const PAYMENT_METHOD_LABELS = {
  card: "Credit / Debit Card",
  paypal: "PayPal",
  cod: "Cash on Delivery",
};

const filterBtnBase =
  "cursor-pointer rounded-full border px-[15px] py-2 font-sans text-[13px] font-medium transition";
const filterBtnActive = "border-brand bg-brand text-white";
const filterBtnIdle =
  "border-line bg-white text-heading hover:border-brand hover:text-brand";
const secondaryBtn =
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line bg-white px-3.5 py-2 font-sans text-[13px] font-semibold text-heading transition hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-60";
const statCardClass =
  "flex items-center gap-3.5 rounded-2xl border border-line bg-white px-5 py-[18px] shadow-[0_8px_24px_rgba(0,0,0,0.03)]";
const statIconClass =
  "flex size-[46px] shrink-0 items-center justify-center rounded-xl text-[19px]";
const statLabelClass =
  "mb-0.5 block text-xs font-medium uppercase tracking-[0.4px] text-muted";
const statValueClass =
  "block font-display text-2xl leading-none text-heading";

function formatMoney(value) {
  return `$${(Number(value) || 0).toFixed(2)}`;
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

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getOrderItems(order) {
  return Array.isArray(order?.items) ? order.items : [];
}

function getItemCount(order) {
  return getOrderItems(order).reduce(
    (total, item) => total + (Number(item.quantity) || 0),
    0,
  );
}

function getPaymentStatusMeta(order) {
  const status = order?.payment_status || "unpaid";
  const meta = PAYMENT_STATUS_META[status] || PAYMENT_STATUS_META.unpaid;

  if (status === "unpaid" && order?.payment_method === "cod") {
    return { ...meta, label: "Pay on delivery" };
  }
  if (status === "unpaid" && order?.payment_method === "card") {
    return { ...meta, label: "Payment pending" };
  }
  return meta;
}

function getShippingAddress(order) {
  return [order?.address, order?.city, order?.state, order?.zip_code]
    .filter(Boolean)
    .join(", ");
}

function OrderCard({ order }) {
  const statusKey = STATUS_META[order.status] ? order.status : "pending";
  const statusMeta = STATUS_META[statusKey];
  const StatusIcon = statusMeta.icon;
  const paymentMeta = getPaymentStatusMeta(order);
  const PaymentIcon = paymentMeta.icon;
  const items = getOrderItems(order);
  const itemCount = getItemCount(order);
  const shippingAddress = getShippingAddress(order);
  const paymentMethod =
    PAYMENT_METHOD_LABELS[order.payment_method] ||
    order.payment_method ||
    "Not specified";

  return (
    <article className="p-5 max-[560px]:p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <h3 className="m-0 font-display text-[18px] font-bold text-heading">
              Order #{order.id}
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${statusMeta.badgeClass}`}
            >
              <StatusIcon className="text-[10px]" />
              {statusMeta.label}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${paymentMeta.badgeClass}`}
            >
              <PaymentIcon className="text-[10px]" />
              {paymentMeta.label}
            </span>
          </div>
          <p className="m-0 flex items-center gap-1.5 text-[12.5px] text-muted">
            <FaCalendarAlt className="text-[11px] text-[#aaa]" />
            Placed {formatDateTime(order.created_at)}
          </p>
        </div>
        <div className="text-right max-[420px]:text-left">
          <span className="mb-0.5 block text-[10.5px] font-bold uppercase tracking-[0.4px] text-muted">
            Order total
          </span>
          <strong className="font-display text-[21px] text-heading">
            {formatMoney(order.total)}
          </strong>
        </div>
      </div>

      <div className="rounded-2xl border border-[#f0f0f0] bg-[#fafafa] p-3 max-[560px]:p-2.5">
        <span className="mb-2 block px-1 text-[11px] font-bold uppercase tracking-[0.5px] text-[#8a8f98]">
          Items ({itemCount} {itemCount === 1 ? "item" : "items"})
        </span>
        <div className="flex flex-col gap-2">
          {items.length === 0 ? (
            <p className="m-0 rounded-xl border border-[#eee] bg-white px-3 py-3 text-[13px] text-muted">
              No items recorded for this order.
            </p>
          ) : (
            items.map((item, index) => {
              const quantity = Number(item.quantity) || 0;
              const price = Number(item.price) || 0;
              return (
                <div
                  className="flex items-center gap-3 rounded-xl border border-[#eee] bg-white p-2.5"
                  key={`${order.id}-${item.id ?? index}`}
                >
                  {item.image ? (
                    <img
                      className="size-12 shrink-0 rounded-lg border border-[#f0f0f0] bg-white object-contain p-1"
                      src={item.image}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-[#f5f5f5] text-[15px] text-[#bbb]">
                      <FaBoxOpen />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate text-[13.5px] font-semibold text-heading">
                      {item.title || "Product"}
                    </strong>
                    <span className="text-xs text-muted">
                      {quantity} × {formatMoney(price)}
                    </span>
                  </div>
                  <span className="whitespace-nowrap text-[13.5px] font-bold text-heading">
                    {formatMoney(price * quantity)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-[420px] flex-col gap-1.5">
          <span className="flex items-start gap-2 break-words text-[13px] leading-normal text-muted">
            <FaTruck className="mt-[3px] shrink-0 text-xs text-[#aaa]" />
            {paymentMethod}
          </span>
          {shippingAddress && (
            <span className="flex items-start gap-2 break-words text-[13px] leading-normal text-muted">
              <FaMapMarkerAlt className="mt-[3px] shrink-0 text-xs text-[#aaa]" />
              Shipping to {shippingAddress}
            </span>
          )}
        </div>

        <div className="min-w-[200px] rounded-xl border border-[#f0f0f0] bg-[#fafafa] px-3.5 py-2.5 max-[560px]:w-full">
          <div className="flex items-center justify-between gap-4 py-0.5 text-[12.5px]">
            <span className="text-muted">Subtotal</span>
            <strong className="font-semibold text-heading">
              {formatMoney(order.subtotal)}
            </strong>
          </div>
          <div className="flex items-center justify-between gap-4 py-0.5 text-[12.5px]">
            <span className="text-muted">Shipping</span>
            <strong className="font-semibold text-heading">
              {Number(order.shipping) === 0
                ? "Free"
                : formatMoney(order.shipping)}
            </strong>
          </div>
          <div className="flex items-center justify-between gap-4 py-0.5 text-[12.5px]">
            <span className="text-muted">Tax</span>
            <strong className="font-semibold text-heading">
              {formatMoney(order.tax)}
            </strong>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-[#e9e9e9] pt-2 text-[13px]">
            <span className="font-bold text-heading">Total</span>
            <strong className="text-brand">{formatMoney(order.total)}</strong>
          </div>
        </div>
      </div>

      <p
        className={`mb-0 mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[12.5px] leading-relaxed ${statusMeta.noteClass}`}
      >
        <StatusIcon className="mt-0.5 shrink-0" />
        {statusMeta.note}
      </p>
    </article>
  );
}

export default function Profile() {
  const { user, profile, updateProfile } = useContext(authContext);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [orderFilter, setOrderFilter] = useState("all");

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");

  const loadOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (!user?.id) return;
      if (!silent) setLoadingOrders(true);

      try {
        const data = await getMyOrders(user.id);
        setOrders(data);
        setOrdersError("");
      } catch (error) {
        console.error("Failed to load customer orders:", error);
        if (!silent) {
          setOrdersError(error.message || "Could not load your orders.");
        }
      } finally {
        if (!silent) setLoadingOrders(false);
      }
    },
    [user?.id],
  );

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Refresh quietly when the customer returns to the tab (for example after an
  // admin confirms an order in another tab).
  useEffect(() => {
    if (!user?.id) return undefined;
    const handleFocus = () => loadOrders({ silent: true });
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [loadOrders, user?.id]);

  const profileFirstName = (profile?.first_name || "").trim();
  const profileLastName = (profile?.last_name || "").trim();
  const metadataFirstName = (
    user?.user_metadata?.first_name ||
    user?.user_metadata?.firstName ||
    ""
  ).trim();
  const metadataLastName = (
    user?.user_metadata?.last_name ||
    user?.user_metadata?.lastName ||
    ""
  ).trim();

  const fullName =
    `${profileFirstName} ${profileLastName}`.trim() ||
    `${metadataFirstName} ${metadataLastName}`.trim() ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Customer";
  const firstName = profileFirstName || metadataFirstName || "there";
  const email = profile?.email || user?.email || "";
  const initials =
    `${profileFirstName.charAt(0)}${profileLastName.charAt(0)}`.toUpperCase() ||
    fullName.charAt(0).toUpperCase() ||
    "?";
  const memberSince = formatDate(profile?.created_at || user?.created_at);

  useEffect(() => {
    if (editing) return;
    setForm({
      firstName: profileFirstName,
      lastName: profileLastName,
    });
  }, [editing, profileFirstName, profileLastName]);

  const stats = useMemo(() => {
    return orders.reduce(
      (totals, order) => {
        totals.total += 1;
        if (order.status === "pending") totals.pending += 1;
        if (order.status === "confirmed") totals.confirmed += 1;
        if (
          order.status !== "rejected" &&
          (order.status === "confirmed" || order.payment_status === "paid")
        ) {
          totals.totalSpent += Number(order.total) || 0;
        }
        return totals;
      },
      { total: 0, pending: 0, confirmed: 0, totalSpent: 0 },
    );
  }, [orders]);

  const filterCounts = useMemo(() => {
    const counts = { all: orders.length, pending: 0, confirmed: 0, rejected: 0 };
    for (const order of orders) {
      const status = STATUS_META[order.status] ? order.status : "pending";
      counts[status] += 1;
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === "all") return orders;
    return orders.filter(
      (order) =>
        (STATUS_META[order.status] ? order.status : "pending") === orderFilter,
    );
  }, [orders, orderFilter]);

  const startEditing = () => {
    setForm({ firstName: profileFirstName, lastName: profileLastName });
    setProfileError("");
    setEditing(true);
  };

  const cancelEditing = () => {
    setForm({ firstName: profileFirstName, lastName: profileLastName });
    setProfileError("");
    setEditing(false);
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (savingProfile) return;

    const nextFirstName = form.firstName.trim();
    const nextLastName = form.lastName.trim();

    if (!nextFirstName) {
      setProfileError("First name is required.");
      return;
    }
    if (nextFirstName.length > 60 || nextLastName.length > 60) {
      setProfileError("Names must be 60 characters or fewer.");
      return;
    }

    setSavingProfile(true);
    setProfileError("");
    try {
      await updateProfile({
        firstName: nextFirstName,
        lastName: nextLastName,
      });
      setEditing(false);
      toast.success("Profile updated successfully");
    } catch (error) {
      console.error("Failed to update profile:", error);
      setProfileError(error.message || "Could not update your profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const statsLoading = loadingOrders && orders.length === 0 && !ordersError;

  return (
    <>
      <Header />
      <Pagetransition>
        <div className="min-h-screen pb-[70px] pt-[130px] max-[750px]:pt-[112px]">
          <div className="site-container">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
              <div>
                <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.6px] text-brand">
                  <FaUserCircle className="text-[13px]" /> My Account
                </span>
                <h1 className="mb-2 text-[34px] font-bold text-heading max-[750px]:text-[28px]">
                  Hello, {firstName}!
                </h1>
                <p className="max-w-[620px] text-[15px] leading-relaxed text-muted">
                  Manage your personal details and keep track of your orders in
                  one place.
                </p>
              </div>
              <Link
                to="/products"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-brand px-5 py-2.5 font-sans text-sm font-semibold text-white no-underline shadow-[0_8px_20px_rgba(255,135,22,0.25)] transition hover:-translate-y-px hover:bg-[#e9760f]"
              >
                <FaShoppingBag className="text-[13px]" /> Continue Shopping{" "}
                <FaArrowRight className="text-[12px]" />
              </Link>
            </div>

            <div className="mb-[22px] grid grid-cols-4 gap-4 max-[1000px]:grid-cols-2 max-[520px]:grid-cols-1">
              <div className={statCardClass}>
                <div
                  className={`${statIconClass} bg-brand/15 text-brand`}
                >
                  <FaShoppingBag />
                </div>
                <div>
                  <span className={statLabelClass}>Total orders</span>
                  <strong className={statValueClass}>
                    {statsLoading ? "—" : stats.total}
                  </strong>
                </div>
              </div>
              <div className={statCardClass}>
                <div
                  className={`${statIconClass} bg-[#f1c40f]/20 text-[#c79a00]`}
                >
                  <FaClock />
                </div>
                <div>
                  <span className={statLabelClass}>Pending</span>
                  <strong className={statValueClass}>
                    {statsLoading ? "—" : stats.pending}
                  </strong>
                </div>
              </div>
              <div className={statCardClass}>
                <div
                  className={`${statIconClass} bg-[#00c853]/10 text-[#00a344]`}
                >
                  <FaCheckCircle />
                </div>
                <div>
                  <span className={statLabelClass}>Confirmed</span>
                  <strong className={statValueClass}>
                    {statsLoading ? "—" : stats.confirmed}
                  </strong>
                </div>
              </div>
              <div className={statCardClass}>
                <div
                  className={`${statIconClass} bg-[#ff8716]/10 text-[#d96c00]`}
                >
                  <FaShieldAlt />
                </div>
                <div>
                  <span className={statLabelClass}>Total spent</span>
                  <strong className={statValueClass}>
                    {statsLoading ? "—" : formatMoney(stats.totalSpent)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-[minmax(280px,340px)_minmax(0,1fr)] items-start gap-6 max-[900px]:grid-cols-1">
              <aside className="overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_10px_30px_rgba(0,0,0,0.04)]">
                <div className="relative h-[96px] overflow-hidden bg-gradient-to-r from-[#ff8716] via-[#ff9a38] to-[#ffb14f]">
                  <span className="absolute -right-6 -top-10 size-32 rounded-full bg-white/15" />
                  <span className="absolute -bottom-12 left-10 size-28 rounded-full bg-white/10" />
                  <span className="absolute bottom-3 right-16 size-12 rounded-full bg-white/10" />
                </div>

                <div className="px-5 pb-6 sm:px-6">
                  <div className="-mt-10 mb-4 flex items-end justify-between gap-3">
                    <div className="flex size-20 shrink-0 items-center justify-center rounded-full border-4 border-white bg-[#fff3e5] font-display text-[26px] font-bold text-brand shadow-[0_6px_18px_rgba(0,0,0,0.08)]">
                      {initials}
                    </div>
                    <span className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[#00c853]/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.4px] text-[#008a3a]">
                      <FaCheckCircle className="text-[10px]" /> Customer
                    </span>
                  </div>

                  {editing ? (
                    <form onSubmit={handleSaveProfile} noValidate>
                      <h2 className="mb-1 font-display text-[20px] font-bold text-heading">
                        Edit profile
                      </h2>
                      <p className="mb-4 text-[13px] text-muted">
                        Update the name shown on your account.
                      </p>

                      <div className="mb-3">
                        <label
                          htmlFor="profile-first-name"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-[0.4px] text-heading"
                        >
                          First name
                        </label>
                        <input
                          id="profile-first-name"
                          type="text"
                          value={form.firstName}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              firstName: event.target.value,
                            }))
                          }
                          maxLength={60}
                          autoComplete="given-name"
                          autoFocus
                          required
                          className="w-full rounded-xl border-[1.5px] border-[#e8e8ec] bg-[#fafafa] px-3.5 py-3 font-sans text-sm text-heading transition placeholder:text-[#b0b0b8] focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(255,135,22,0.1)]"
                        />
                      </div>

                      <div className="mb-3">
                        <label
                          htmlFor="profile-last-name"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-[0.4px] text-heading"
                        >
                          Last name
                        </label>
                        <input
                          id="profile-last-name"
                          type="text"
                          value={form.lastName}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              lastName: event.target.value,
                            }))
                          }
                          maxLength={60}
                          autoComplete="family-name"
                          className="w-full rounded-xl border-[1.5px] border-[#e8e8ec] bg-[#fafafa] px-3.5 py-3 font-sans text-sm text-heading transition placeholder:text-[#b0b0b8] focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(255,135,22,0.1)]"
                        />
                      </div>

                      <div className="mb-4 rounded-xl border border-[#f0f0f0] bg-[#fafafa] px-3.5 py-3">
                        <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.5px] text-muted">
                          Email
                        </span>
                        <strong className="block break-all text-[13px] font-medium text-heading">
                          {email || "—"}
                        </strong>
                        <span className="mt-1 block text-[11.5px] text-muted">
                          Email address cannot be changed here.
                        </span>
                      </div>

                      {profileError && (
                        <p
                          role="alert"
                          className="mb-3 rounded-[10px] border border-[#e74c3c]/20 bg-[#e74c3c]/10 px-3 py-2.5 text-[12.5px] font-medium text-[#d63a2a]"
                        >
                          {profileError}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={savingProfile}
                          className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-brand bg-brand px-4 py-2.5 font-sans text-[13px] font-semibold text-white transition enabled:hover:bg-[#e9760f] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {savingProfile ? (
                            <>
                              <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                              Saving...
                            </>
                          ) : (
                            <>
                              <FaSave /> Save changes
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditing}
                          disabled={savingProfile}
                          className={secondaryBtn}
                        >
                          <FaTimes /> Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <h2 className="mb-1 break-words font-display text-[22px] font-bold leading-tight text-heading">
                        {fullName}
                      </h2>
                      <p className="mb-4 break-all text-sm text-muted">
                        {email || "No email on file"}
                      </p>

                      <div className="mb-5 flex flex-col gap-2.5 rounded-2xl border border-[#f0f0f0] bg-[#fafafa] p-4">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-[12px] text-brand">
                            <FaEnvelope />
                          </span>
                          <div className="min-w-0">
                            <span className="block text-[10.5px] font-bold uppercase tracking-[0.5px] text-muted">
                              Email
                            </span>
                            <strong className="block break-all text-[13px] font-medium text-heading">
                              {email || "—"}
                            </strong>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-[12px] text-brand">
                            <FaCalendarAlt />
                          </span>
                          <div className="min-w-0">
                            <span className="block text-[10.5px] font-bold uppercase tracking-[0.5px] text-muted">
                              Member since
                            </span>
                            <strong className="block text-[13px] font-medium text-heading">
                              {memberSince}
                            </strong>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-[12px] text-brand">
                            <FaShieldAlt />
                          </span>
                          <div className="min-w-0">
                            <span className="block text-[10.5px] font-bold uppercase tracking-[0.5px] text-muted">
                              Account type
                            </span>
                            <strong className="block text-[13px] font-medium capitalize text-heading">
                              {profile?.role || "user"}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={startEditing}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 font-sans text-[13px] font-semibold text-heading transition hover:border-brand hover:text-brand"
                      >
                        <FaEdit /> Edit profile
                      </button>
                    </>
                  )}
                </div>
              </aside>

              <section className="min-w-0 overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_10px_30px_rgba(0,0,0,0.04)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f1f1f1] px-5 py-5 sm:px-6">
                  <div>
                    <h2 className="mb-1 font-display text-[21px] font-bold text-heading">
                      Order History
                    </h2>
                    <p className="m-0 text-[13.5px] text-muted">
                      Track the status of your recent orders.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadOrders()}
                    disabled={loadingOrders}
                    className={secondaryBtn}
                  >
                    <FaSyncAlt
                      className={loadingOrders ? "animate-spin" : ""}
                    />
                    Refresh
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-b border-[#f1f1f1] px-5 py-4 sm:px-6">
                  {ORDER_FILTERS.map((item) => {
                    const active = orderFilter === item.key;
                    const count = filterCounts[item.key] || 0;
                    const showCount = item.key === "all" || count > 0;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={active}
                        className={`${filterBtnBase} ${
                          active ? filterBtnActive : filterBtnIdle
                        }`}
                        onClick={() => setOrderFilter(item.key)}
                      >
                        {item.label}
                        {showCount ? ` (${count})` : ""}
                      </button>
                    );
                  })}
                </div>

                {ordersError && orders.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e74c3c]/15 bg-[#e74c3c]/10 px-5 py-3.5 sm:px-6">
                    <p className="m-0 text-sm text-[#e74c3c]">{ordersError}</p>
                    <button
                      type="button"
                      onClick={() => loadOrders()}
                      className={secondaryBtn}
                    >
                      Try again
                    </button>
                  </div>
                )}

                {loadingOrders && orders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 px-5 py-[60px] text-center">
                    <span className="inline-block size-6 animate-spin rounded-full border-[3px] border-brand/20 border-t-brand" />
                    <p className="m-0 text-sm text-muted">
                      Loading your orders...
                    </p>
                  </div>
                ) : ordersError && orders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 px-5 py-[60px] text-center">
                    <FaTimesCircle className="text-[34px] text-[#e74c3c]" />
                    <h3 className="mt-0.5 font-display text-[19px] font-bold text-heading">
                      Could not load orders
                    </h3>
                    <p className="m-0 max-w-[360px] text-sm text-muted">
                      {ordersError}
                    </p>
                    <button
                      type="button"
                      onClick={() => loadOrders()}
                      className={secondaryBtn}
                    >
                      <FaSyncAlt /> Try again
                    </button>
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 px-5 py-[60px] text-center">
                    <FaBoxOpen className="text-[34px] text-[#d6d6d6]" />
                    <h3 className="mt-0.5 font-display text-[19px] font-bold text-heading">
                      {orders.length === 0
                        ? "No orders yet"
                        : `No ${orderFilter} orders`}
                    </h3>
                    <p className="m-0 max-w-[360px] text-sm leading-relaxed text-muted">
                      {orders.length === 0
                        ? "When you place an order, it will show up here so you can track its status."
                        : "Try another status filter to see more of your orders."}
                    </p>
                    {orders.length === 0 ? (
                      <Link
                        to="/products"
                        className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-brand px-5 py-2.5 font-sans text-sm font-semibold text-white no-underline transition hover:bg-[#e9760f]"
                      >
                        <FaShoppingBag /> Start shopping
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setOrderFilter("all")}
                        className={`${secondaryBtn} mt-1`}
                      >
                        Show all orders
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[#f1f1f1]">
                    {filteredOrders.map((order) => (
                      <OrderCard key={order.id} order={order} />
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </Pagetransition>
      <Footer />
    </>
  );
}
