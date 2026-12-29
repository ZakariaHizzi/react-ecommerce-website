import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { cartContext } from "../context/contextcategory";
import { authContext } from "../context/authcontext";
import {
  createOrder,
  startStripeCheckout,
  verifyStripeCheckout,
} from "../services/orders";
import {
  FaCreditCard,
  FaCcVisa,
  FaCcMastercard,
  FaApplePay,
  FaLock,
  FaMapMarkerAlt,
  FaUser,
  FaEnvelope,
  FaPhoneAlt,
  FaCheckCircle,
  FaTimesCircle,
} from "react-icons/fa";
import "./slidProduct/product.css";
import Pagetransition from "./pagetransition";
import Footer from "../footer";
import Header from "./header";

function clearCheckoutQuery() {
  if (typeof window === "undefined" || !window.location.search) return;
  const hash = window.location.hash || "#/checkout";
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${hash}`,
  );
}

export default function Checkout() {
  const { cartItem, clearCart } = useContext(cartContext);
  const { user } = useContext(authContext);
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [placed, setPlaced] = useState(false);
  const [orderNumber, setOrderNumber] = useState(null);
  const [orderPaymentStatus, setOrderPaymentStatus] = useState("unpaid");
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [canceledNotice, setCanceledNotice] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const [verifySessionId, setVerifySessionId] = useState("");
  const verifyInFlightRef = useRef(false);
  const autoVerifiedSessionRef = useRef(null);

  const subtotal = cartItem.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0,
  );
  const shipping = subtotal > 0 ? (subtotal > 100 ? 0 : 15) : 0;
  const tax = subtotal * 0.08;
  const total = subtotal + shipping + tax;

  const verifyPayment = useCallback(
    async (sessionId) => {
      if (!sessionId || verifyInFlightRef.current) return;
      verifyInFlightRef.current = true;
      setVerifying(true);
      setVerifyError("");
      setCanceledNotice(false);

      try {
        const result = await verifyStripeCheckout(sessionId);
        if (result?.paymentStatus === "paid") {
          setOrderNumber(result.orderId ?? null);
          setOrderPaymentStatus("paid");
          setPlaced(true);
          clearCart();
          clearCheckoutQuery();
        } else if (result?.paymentStatus === "refunded") {
          setVerifyError(
            "This payment was refunded. Please contact support if you have questions.",
          );
        } else if (result?.paymentStatus === "failed") {
          setVerifyError(
            "Your payment was not completed. Your cart is still saved, so you can try checkout again.",
          );
        } else if (result?.sessionStatus === "complete") {
          setVerifyError(
            "Your payment is still processing. We will update your order as soon as Stripe confirms it — you can refresh this page to check again.",
          );
        } else {
          setVerifyError(
            "Your payment has not been completed yet. Your cart is still saved, so you can try checkout again.",
          );
        }
      } catch (err) {
        console.error("Failed to verify Stripe payment:", err);
        setVerifyError(
          err.message || "Could not verify your payment. Please try again.",
        );
      } finally {
        verifyInFlightRef.current = false;
        setVerifying(false);
      }
    },
    [clearCart],
  );

  // Handle the redirect back from Stripe Checkout:
  //   ?session_id=cs_test_...  -> verify payment, then show success
  //   ?canceled=1&order_id=... -> keep cart and show a notice
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");

    if (sessionId) {
      setVerifySessionId(sessionId);
      if (autoVerifiedSessionRef.current !== sessionId) {
        autoVerifiedSessionRef.current = sessionId;
        verifyPayment(sessionId);
      }
      return;
    }

    if (params.get("canceled") === "1") {
      setCanceledNotice(true);
      clearCheckoutQuery();
    }
  }, [verifyPayment]);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setOrderError("");
    setCanceledNotice(false);
    const form = new FormData(e.currentTarget);
    const customer = {
      firstName: form.get("firstName") || "",
      lastName: form.get("lastName") || "",
      email: form.get("email") || "",
      phone: form.get("phone") || "",
      address: form.get("address") || "",
      city: form.get("city") || "",
      state: form.get("state") || "",
      zipCode: form.get("zipCode") || "",
    };

    setSubmitting(true);
    try {
      if (paymentMethod === "card") {
        const checkout = await startStripeCheckout({
          user,
          customer,
          items: cartItem,
        });
        // Keep the cart until Stripe redirects back and payment is verified.
        window.location.assign(checkout.url);
        return;
      }

      const order = await createOrder({
        user,
        customer,
        paymentMethod,
        items: cartItem,
        subtotal,
        shipping,
        tax,
        total,
      });
      setOrderNumber(order?.id ?? null);
      setOrderPaymentStatus("unpaid");
      setPlaced(true);
      clearCart();
      setSubmitting(false);
    } catch (err) {
      console.error("Failed to place order:", err);
      setOrderError(
        err.message || "Could not place your order. Please try again.",
      );
      setSubmitting(false);
    }
  };

  const handleReturnToCheckout = () => {
    clearCheckoutQuery();
    setVerifyError("");
    setVerifySessionId("");
  };

  if (verifying) {
    return (
      <>
        <Header />
        <Pagetransition>
          <div className="checkout-page">
            <div className="checkout-success">
              <span className="mx-auto mb-5 block size-10 animate-spin rounded-full border-4 border-[#ff8716]/25 border-t-[#ff8716]" />
              <h1>Verifying your payment...</h1>
              <p>
                Please wait while we confirm your payment securely with Stripe.
              </p>
            </div>
          </div>
        </Pagetransition>
        <Footer />
      </>
    );
  }

  if (verifyError) {
    return (
      <>
        <Header />
        <Pagetransition>
          <div className="checkout-page">
            <div className="checkout-success">
              <FaTimesCircle className="!text-[#e74c3c]" />
              <h1>Payment not verified</h1>
              <p>{verifyError}</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {verifySessionId && (
                  <button
                    type="button"
                    className="btn checkout-success-btn disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={() => verifyPayment(verifySessionId)}
                  >
                    Try Again
                  </button>
                )}
                <button
                  type="button"
                  className="cursor-pointer rounded-full border border-[#e3e3e8] bg-white px-5 py-2.5 text-[13px] font-semibold text-heading transition hover:border-[#ff8716] hover:text-[#ff8716]"
                  onClick={handleReturnToCheckout}
                >
                  Back to Checkout
                </button>
              </div>
            </div>
          </div>
        </Pagetransition>
        <Footer />
      </>
    );
  }

  if (placed) {
    const paidByStripe = orderPaymentStatus === "paid";
    return (
      <>
        <Header />
        <Pagetransition>
          <div className="checkout-page">
            <div className="checkout-success">
              <FaCheckCircle />
              <h1>
                {paidByStripe
                  ? "Payment Successful!"
                  : "Order Placed Successfully!"}
              </h1>
              <p>
                Thank you for your purchase.
                {orderNumber ? ` Your order number is #${orderNumber}.` : ""}{" "}
                {paidByStripe
                  ? "Your payment was received securely through Stripe. Your order is pending admin confirmation."
                  : "It is pending admin confirmation — please pay cash when your order is delivered."}
              </p>
              <Link to="/products" className="btn checkout-success-btn">
                Continue Shopping
              </Link>
            </div>
          </div>
        </Pagetransition>
        <Footer />
      </>
    );
  }

  if (cartItem.length === 0) {
    return (
      <>
        <Header />
        <Pagetransition>
          <div className="checkout-page">
            <div className="checkout-success">
              <FaCheckCircle />
              <h1>Your cart is empty</h1>
              <p>Add some products before heading to checkout.</p>
              <Link to="/products" className="btn checkout-success-btn">
                Browse Products
              </Link>
            </div>
          </div>
        </Pagetransition>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <Pagetransition>
        <div className="checkout-page">
          <div className="site-container">
            <div className="checkout-title">
              <h1>Checkout</h1>
              <p>Complete your purchase with secure payment</p>
            </div>

            <form className="checkout-layout" onSubmit={handlePlaceOrder}>
              <div className="checkout-forms">
                <section className="checkout-section">
                  <div className="checkout-section-title">
                    <FaUser />
                    <h2>Shipping Information</h2>
                  </div>
                  <div className="checkout-row">
                    <div className="checkout-field">
                      <label>First Name</label>
                      <input
                        type="text"
                        name="firstName"
                        placeholder="John"
                        defaultValue={
                          user?.user_metadata?.first_name ??
                          user?.user_metadata?.firstName ??
                          ""
                        }
                        required
                      />
                    </div>
                    <div className="checkout-field">
                      <label>Last Name</label>
                      <input
                        type="text"
                        name="lastName"
                        placeholder="Doe"
                        defaultValue={user?.user_metadata?.last_name ?? ""}
                        required
                      />
                    </div>
                  </div>
                  <div className="checkout-row">
                    <div className="checkout-field">
                      <label>Email</label>
                      <div className="checkout-input-icon">
                        <FaEnvelope />
                        <input
                          type="email"
                          name="email"
                          placeholder="you@example.com"
                          defaultValue={user?.email ?? ""}
                          required
                        />
                      </div>
                    </div>
                    <div className="checkout-field">
                      <label>Phone</label>
                      <div className="checkout-input-icon">
                        <FaPhoneAlt />
                        <input
                          type="tel"
                          name="phone"
                          placeholder="+1 234 567 8900"
                          required
                        />
                      </div>
                    </div>
                  </div>
                  <div className="checkout-field">
                    <label>Address</label>
                    <div className="checkout-input-icon">
                      <FaMapMarkerAlt />
                      <input
                        type="text"
                        name="address"
                        placeholder="Street address"
                        required
                      />
                    </div>
                  </div>
                  <div className="checkout-row">
                    <div className="checkout-field">
                      <label>City</label>
                      <input type="text" name="city" placeholder="City" required />
                    </div>
                    <div className="checkout-field">
                      <label>State / Province</label>
                      <input type="text" name="state" placeholder="State" required />
                    </div>
                    <div className="checkout-field">
                      <label>Zip Code</label>
                      <input type="text" name="zipCode" placeholder="00000" required />
                    </div>
                  </div>
                </section>

                <section className="checkout-section">
                  <div className="checkout-section-title">
                    <FaCreditCard />
                    <h2>Payment Information</h2>
                  </div>

                  <div className="payment-methods">
                    <button
                      type="button"
                      className={`payment-method ${
                        paymentMethod === "card" ? "active" : ""
                      }`}
                      onClick={() => setPaymentMethod("card")}
                    >
                      <FaCreditCard /> Credit / Debit Card
                    </button>
                    <button
                      type="button"
                      className={`payment-method ${
                        paymentMethod === "cod" ? "active" : ""
                      }`}
                      onClick={() => setPaymentMethod("cod")}
                    >
                      <FaMapMarkerAlt /> Cash on Delivery
                    </button>
                  </div>

                  {paymentMethod === "card" && (
                    <div className="card-details">
                      <div className="accepted-cards">
                        <FaCcVisa />
                        <FaCcMastercard />
                        <FaApplePay />
                      </div>
                      <p className="paypal-note">
                        You will be redirected to Stripe&apos;s secure checkout
                        page to pay by card or wallet. Your card details are
                        never stored on this website.
                      </p>
                      <p className="secure-note">
                        <FaLock /> Sandbox test mode: use card 4242 4242 4242
                        4242, any future expiry date, and any CVC.
                      </p>
                    </div>
                  )}

                  {paymentMethod === "cod" && (
                    <p className="paypal-note">
                      Pay cash when your order is delivered to your door. Please
                      have the exact amount ready.
                    </p>
                  )}
                </section>
              </div>

              <aside className="checkout-summary">
                <div className="checkout-section-title">
                  <h2>Order Summary</h2>
                </div>
                <div className="checkout-summary-items">
                  {cartItem.map((item, index) => (
                    <div className="checkout-summary-item" key={index}>
                      <img src={item.images[0]} alt="" />
                      <div className="checkout-summary-info">
                        <p className="checkout-summary-name">{item.title}</p>
                        <span>
                          {item.quantity} x ${item.price}
                        </span>
                      </div>
                      <p className="checkout-summary-price">
                        ${(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="checkout-summary-totals">
                  <div className="checkout-total-row">
                    <span>Subtotal</span>
                    <p>${subtotal.toFixed(2)}</p>
                  </div>
                  <div className="checkout-total-row">
                    <span>Shipping</span>
                    <p>{shipping === 0 ? "Free" : `$${shipping.toFixed(2)}`}</p>
                  </div>
                  <div className="checkout-total-row">
                    <span>Tax (8%)</span>
                    <p>${tax.toFixed(2)}</p>
                  </div>
                  <div className="checkout-total-row checkout-grand-total">
                    <span>Total</span>
                    <p>${total.toFixed(2)}</p>
                  </div>
                </div>
                {canceledNotice && (
                  <p
                    className="mb-3 rounded-[10px] border border-[#f1c40f]/30 bg-[#f1c40f]/10 px-3.5 py-2.5 text-[13px] font-medium text-[#8a6d00]"
                    role="status"
                  >
                    Payment was canceled. Your cart is still saved — you can try
                    again whenever you&apos;re ready.
                  </p>
                )}
                {orderError && (
                  <p
                    className="mb-3 rounded-[10px] border border-[#e74c3c]/20 bg-[#e74c3c]/10 px-3.5 py-2.5 text-[13px] font-medium text-[#d63a2a]"
                    role="alert"
                  >
                    {orderError}
                  </p>
                )}
                <button
                  type="submit"
                  className="checkout-place-order disabled:cursor-not-allowed disabled:opacity-70"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <span className="inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-white/30 border-t-white" />{" "}
                      {paymentMethod === "card"
                        ? "Redirecting to Stripe..."
                        : "Placing Order..."}
                    </>
                  ) : (
                    <>
                      <FaLock />{" "}
                      {paymentMethod === "card"
                        ? "Continue to Secure Payment"
                        : "Place Order"}
                    </>
                  )}
                </button>
                <Link to="/cart" className="back-to-cart">
                  Back to Cart
                </Link>
              </aside>
            </form>
          </div>
        </div>
      </Pagetransition>
      <Footer />
    </>
  );
}
