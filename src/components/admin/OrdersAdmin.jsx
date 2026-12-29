import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  FaCheck,
  FaClipboardList,
  FaClock,
  FaEnvelope,
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaSearch,
  FaSyncAlt,
  FaTimes,
  FaTimesCircle,
  FaTruck,
} from "react-icons/fa";
import { getAllOrders, setOrderStatus } from "../../services/admin";
import { confirmToast } from "./confirmToast";
import { ui } from "./ui";

const STATUS_FILTERS = [
  { key: "all", label: "All orders" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "rejected", label: "Rejected" },
];

const PAYMENT_LABELS = {
  card: "Credit / Debit Card (Stripe)",
  paypal: "PayPal",
  cod: "Cash on Delivery",
};

const PAYMENT_STATUS_LABELS = {
  paid: "Paid",
  unpaid: "Payment unpaid",
  refunded: "Refunded",
  failed: "Payment failed",
};

const orderBtnBase =
  "inline-flex cursor-pointer items-center justify-center gap-[7px] whitespace-nowrap rounded-full border px-[15px] py-2 font-sans text-[12.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 max-[750px]:flex-1";
const orderBtnConfirm =
  "border-[#00c853]/25 bg-[#00c853]/10 text-[#008a3a] enabled:hover:border-[#00a344] enabled:hover:bg-[#00a344] enabled:hover:text-white";
const orderBtnReject =
  "border-[#e74c3c]/20 bg-[#e74c3c]/10 text-[#d63a2a] enabled:hover:border-[#e74c3c] enabled:hover:bg-[#e74c3c] enabled:hover:text-white";
const orderBodyTitle =
  "mb-2 text-[11.5px] font-bold uppercase tracking-[0.5px] text-[#8a8f98]";
const metaIconClass = "mt-[3px] shrink-0 text-xs text-[#aaa]";

function formatMoney(value) {
  return `$${(Number(value) || 0).toFixed(2)}`;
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

function getItems(order) {
  return Array.isArray(order.items) ? order.items : [];
}

function getItemCount(order) {
  return getItems(order).reduce(
    (total, item) => total + (Number(item.quantity) || 0),
    0,
  );
}

function getCustomerLabel(order) {
  return order.customer_name || order.email || "Customer";
}

export default function OrdersAdmin() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setRefreshing(true);
    try {
      const data = await getAllOrders();
      setOrders(data);
      setError("");
    } catch (err) {
      console.error("Failed to load orders:", err);
      if (!silent) {
        setError(err.message || "Could not load orders.");
      }
    } finally {
      if (!silent) setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const handleFocus = () => loadOrders({ silent: true });
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [loadOrders]);

  const stats = useMemo(() => {
    return {
      total: orders.length,
      pending: orders.filter((order) => order.status === "pending").length,
      confirmed: orders.filter((order) => order.status === "confirmed").length,
      rejected: orders.filter((order) => order.status === "rejected").length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      if (filter !== "all" && order.status !== filter) return false;
      if (!term) return true;

      const itemsText = getItems(order)
        .map((item) => item.title || "")
        .join(" ");
      const haystack = [
        order.id,
        order.customer_name,
        order.email,
        order.phone,
        order.city,
        order.state,
        itemsText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(term);
    });
  }, [orders, search, filter]);

  const handleStatusChange = async (order, nextStatus) => {
    const customer = getCustomerLabel(order);
    const isConfirm = nextStatus === "confirmed";
    const confirmed = await confirmToast({
      title: `${isConfirm ? "Confirm" : "Reject"} order #${order.id}?`,
      message: `Customer: ${customer} · Total: ${formatMoney(order.total)}`,
      confirmLabel: isConfirm ? "Confirm order" : "Reject order",
      tone: isConfirm ? "primary" : "danger",
    });
    if (!confirmed) return;

    setUpdatingId(order.id);
    try {
      const updated = await setOrderStatus(order.id, nextStatus);
      setOrders((previous) =>
        previous.map((item) =>
          item.id === order.id
            ? { ...item, ...(updated || {}), status: updated?.status ?? nextStatus }
            : item,
        ),
      );
      toast.success(
        nextStatus === "confirmed"
          ? `Order #${order.id} was confirmed`
          : `Order #${order.id} was rejected`,
      );
    } catch (err) {
      console.error("Failed to update order status:", err);
      toast.error(err.message || "Failed to update order. Please try again.");
      loadOrders({ silent: true });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <>
      <div
        className={`${ui.statGrid} grid-cols-4 max-[1100px]:grid-cols-2 max-[750px]:grid-cols-1`}
      >
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconBrand}`}>
            <FaClipboardList />
          </div>
          <div>
            <span className={ui.statLabel}>Total orders</span>
            <strong className={ui.statValue}>{stats.total}</strong>
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconAmber}`}>
            <FaClock />
          </div>
          <div>
            <span className={ui.statLabel}>Pending</span>
            <strong className={ui.statValue}>{stats.pending}</strong>
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconGreen}`}>
            <FaCheck />
          </div>
          <div>
            <span className={ui.statLabel}>Confirmed</span>
            <strong className={ui.statValue}>{stats.confirmed}</strong>
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconRed}`}>
            <FaTimes />
          </div>
          <div>
            <span className={ui.statLabel}>Rejected</span>
            <strong className={ui.statValue}>{stats.rejected}</strong>
          </div>
        </div>
      </div>

      <div className={ui.toolbar}>
        <div className={ui.search}>
          <FaSearch className={ui.searchIcon} />
          <input
            type="text"
            placeholder="Search by order #, customer, email or product..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search orders"
            className={ui.searchInput}
          />
        </div>
        <div className={ui.toolbarRight}>
          <div className={ui.filters}>
            {STATUS_FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`${ui.filterBtn} ${
                  filter === item.key ? ui.filterBtnActive : ui.filterBtnIdle
                }`}
                onClick={() => setFilter(item.key)}
              >
                {item.label}
                {item.key === "pending" && stats.pending > 0
                  ? ` (${stats.pending})`
                  : ""}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
            onClick={() => loadOrders()}
            disabled={refreshing || loading}
          >
            <FaSyncAlt className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      <div className={ui.card}>
        {error && (
          <div className={ui.errorBar}>
            <p className={ui.errorText}>{error}</p>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
              onClick={() => loadOrders()}
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className={ui.stateBox}>
            <span className={ui.spinner} />
            <p className={ui.stateText}>Loading orders...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className={ui.stateBox}>
            <FaClipboardList className={ui.stateIcon} />
            <h3 className={ui.stateTitle}>No orders found</h3>
            <p className={ui.stateText}>
              {orders.length === 0
                ? "Customer orders will appear here after they check out."
                : "Try a different search or status filter."}
            </p>
          </div>
        ) : (
          <div className="flex flex-col">
            {filteredOrders.map((order) => {
              const items = getItems(order);
              const itemCount = getItemCount(order);
              const busy = updatingId === order.id;
              const status = order.status || "pending";
              const customer = getCustomerLabel(order);
              const statusClass =
                status === "confirmed"
                  ? "bg-[#00c853]/15 text-[#008a3a]"
                  : status === "rejected"
                    ? "bg-[#e74c3c]/10 text-[#d63a2a]"
                    : "bg-[#f1c40f]/20 text-[#9c7700]";
              const paymentStatus = order.payment_status || "unpaid";
              const paymentStatusLabel =
                paymentStatus === "unpaid" && order.payment_method === "cod"
                  ? "Pay on delivery"
                  : PAYMENT_STATUS_LABELS[paymentStatus] || paymentStatus;
              const paymentStatusClass =
                paymentStatus === "paid"
                  ? "bg-[#00c853]/15 text-[#008a3a]"
                  : paymentStatus === "failed"
                    ? "bg-[#e74c3c]/10 text-[#d63a2a]"
                    : paymentStatus === "refunded"
                      ? "bg-[#f1f1f1] text-[#555]"
                      : "bg-[#f1c40f]/20 text-[#9c7700]";

              return (
                <article
                  className="border-b border-[#f1f1f1] p-5 last:border-b-0"
                  key={order.id}
                >
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="mb-1 flex flex-wrap items-center gap-2.5">
                        <h3 className="m-0 text-lg text-heading">
                          Order #{order.id}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold capitalize tracking-[0.2px] ${statusClass}`}
                        >
                          {status === "confirmed" ? (
                            <FaCheck className="text-[10px]" />
                          ) : status === "rejected" ? (
                            <FaTimesCircle className="text-[10px]" />
                          ) : (
                            <FaClock className="text-[10px]" />
                          )}
                          {status}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold tracking-[0.2px] ${paymentStatusClass}`}
                        >
                          {paymentStatus === "paid" ? (
                            <FaCheck className="text-[10px]" />
                          ) : paymentStatus === "unpaid" ? (
                            <FaClock className="text-[10px]" />
                          ) : (
                            <FaTimesCircle className="text-[10px]" />
                          )}
                          {paymentStatusLabel}
                        </span>
                      </div>
                      <p className="m-0 text-[12.5px] text-muted">
                        Placed {formatDateTime(order.created_at)}
                      </p>
                    </div>
                    <div className="text-right max-[750px]:text-left">
                      <span className="mb-0.5 block text-[11px] uppercase tracking-[0.4px] text-muted">
                        Order total
                      </span>
                      <strong className="font-display text-[21px] text-heading">
                        {formatMoney(order.total)}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-5 rounded-xl border border-[#f0f0f0] bg-[#fafafa] p-4 max-[750px]:grid-cols-1">
                    <div>
                      <h4 className={orderBodyTitle}>Customer</h4>
                      <strong className="mb-2 block font-display text-[15px] text-heading">
                        {customer}
                      </strong>
                      <div className="flex flex-col gap-1.5">
                        {order.email && (
                          <span className="flex items-start gap-2 break-words text-[13px] leading-normal text-muted">
                            <FaEnvelope className={metaIconClass} /> {order.email}
                          </span>
                        )}
                        {order.phone && (
                          <span className="flex items-start gap-2 break-words text-[13px] leading-normal text-muted">
                            <FaPhoneAlt className={metaIconClass} /> {order.phone}
                          </span>
                        )}
                        {(order.address ||
                          order.city ||
                          order.state ||
                          order.zip_code) && (
                          <span className="flex items-start gap-2 break-words text-[13px] leading-normal text-muted">
                            <FaMapMarkerAlt className={metaIconClass} />{" "}
                            {[
                              order.address,
                              order.city,
                              order.state,
                              order.zip_code,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        )}
                        <span className="flex items-start gap-2 break-words text-[13px] leading-normal text-muted">
                          <FaTruck className={metaIconClass} />{" "}
                          {PAYMENT_LABELS[order.payment_method] ||
                            order.payment_method}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h4 className={orderBodyTitle}>
                        Items ({itemCount} {itemCount === 1 ? "item" : "items"})
                      </h4>
                      <div className="flex max-h-60 flex-col gap-2 overflow-y-auto pr-1">
                        {items.length === 0 ? (
                          <p className="m-0 text-[13px] text-muted">
                            No items recorded.
                          </p>
                        ) : (
                          items.map((item, index) => (
                            <div
                              className="flex items-center gap-2.5 rounded-[10px] border border-[#eee] bg-white p-2"
                              key={`${order.id}-${item.id ?? index}`}
                            >
                              {item.image ? (
                                <img
                                  className="size-10 shrink-0 rounded-lg bg-[#f5f5f5] object-cover"
                                  src={item.image}
                                  alt=""
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#f5f5f5] text-[13px] text-[#bbb]">
                                  <FaClipboardList />
                                </div>
                              )}
                              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <strong className="truncate text-[13px] text-heading">
                                  {item.title || "Product"}
                                </strong>
                                <span className="text-xs text-muted">
                                  {item.quantity} × {formatMoney(item.price)}
                                </span>
                              </div>
                              <span className="whitespace-nowrap text-[13px] font-bold text-heading">
                                {formatMoney(
                                  (Number(item.price) || 0) *
                                    (Number(item.quantity) || 0),
                                )}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3.5">
                    <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-muted">
                      <span>
                        Subtotal{" "}
                        <strong className="ml-0.5 text-heading">
                          {formatMoney(order.subtotal)}
                        </strong>
                      </span>
                      <span>
                        Shipping{" "}
                        <strong className="ml-0.5 text-heading">
                          {Number(order.shipping) === 0
                            ? "Free"
                            : formatMoney(order.shipping)}
                        </strong>
                      </span>
                      <span>
                        Tax{" "}
                        <strong className="ml-0.5 text-heading">
                          {formatMoney(order.tax)}
                        </strong>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 max-[750px]:w-full">
                      {status === "pending" ? (
                        <>
                          <button
                            type="button"
                            className={`${orderBtnBase} ${orderBtnConfirm}`}
                            disabled={busy}
                            onClick={() =>
                              handleStatusChange(order, "confirmed")
                            }
                          >
                            {busy ? (
                              <>
                                <span
                                  className={`${ui.spinner} ${ui.spinnerSm}`}
                                />
                                Saving...
                              </>
                            ) : (
                              <>
                                <FaCheck /> Confirm order
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className={`${orderBtnBase} ${orderBtnReject}`}
                            disabled={busy}
                            onClick={() =>
                              handleStatusChange(order, "rejected")
                            }
                          >
                            <FaTimes /> Reject order
                          </button>
                        </>
                      ) : status === "confirmed" ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#008a3a]">
                            <FaCheck /> Confirmed by admin
                          </span>
                          <button
                            type="button"
                            className={`${orderBtnBase} ${orderBtnReject}`}
                            disabled={busy}
                            onClick={() =>
                              handleStatusChange(order, "rejected")
                            }
                          >
                            {busy ? "Saving..." : "Reject instead"}
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#d63a2a]">
                            <FaTimesCircle /> Rejected by admin
                          </span>
                          <button
                            type="button"
                            className={`${orderBtnBase} ${orderBtnConfirm}`}
                            disabled={busy}
                            onClick={() =>
                              handleStatusChange(order, "confirmed")
                            }
                          >
                            {busy ? "Saving..." : "Confirm instead"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <p className={ui.hint}>
        New customer orders start as{" "}
        <code className={ui.hintCode}>pending</code>. Stripe card payments are
        marked <code className={ui.hintCode}>paid</code> automatically once
        confirmed, while admins still confirm or reject fulfillment.
      </p>
    </>
  );
}
