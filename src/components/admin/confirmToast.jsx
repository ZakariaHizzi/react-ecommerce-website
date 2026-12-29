import toast from "react-hot-toast";
import { FaExclamationTriangle, FaQuestionCircle } from "react-icons/fa";

let cancelActive = null;

/**
 * Toast-based replacement for window.confirm(). Renders a small action toast
 * and resolves true when confirmed or false when cancelled / replaced.
 */
export function confirmToast({
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
}) {
  // Only one confirmation should be open at a time.
  if (typeof cancelActive === "function") cancelActive();

  return new Promise((resolve) => {
    let settled = false;
    let toastId;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (cancelActive === cancel) cancelActive = null;
      toast.remove(toastId);
      resolve(result);
    };

    const cancel = () => finish(false);
    cancelActive = cancel;

    const isDanger = tone === "danger";
    const confirmClass = isDanger
      ? "border-[#e74c3c] bg-[#e74c3c] text-white hover:bg-[#d63a2a]"
      : "border-brand bg-brand text-white hover:bg-[#e9760f]";

    toastId = toast(
      () => (
        <div
          className="w-[min(380px,calc(100vw-32px))] rounded-2xl border border-line bg-white p-4 text-left shadow-[0_18px_45px_rgba(0,0,0,0.18)]"
          role="alertdialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="flex items-start gap-3">
            <span
              className={`flex size-9 shrink-0 items-center justify-center rounded-full text-base ${
                isDanger
                  ? "bg-[#e74c3c]/10 text-[#e74c3c]"
                  : "bg-brand/15 text-brand"
              }`}
            >
              {isDanger ? <FaExclamationTriangle /> : <FaQuestionCircle />}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="m-0 font-display text-[15px] font-bold leading-snug text-heading">
                {title}
              </p>
              {message && (
                <p className="mb-0 mt-1.5 text-[13px] leading-relaxed text-muted">
                  {message}
                </p>
              )}
            </div>
          </div>
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => finish(false)}
              className="inline-flex cursor-pointer items-center justify-center rounded-full border border-line bg-white px-4 py-2 font-sans text-[13px] font-semibold text-heading transition hover:border-brand hover:text-brand"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => finish(true)}
              className={`inline-flex cursor-pointer items-center justify-center rounded-full border px-4 py-2 font-sans text-[13px] font-semibold transition ${confirmClass}`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      ),
      {
        duration: Infinity,
        position: "top-center",
        style: {
          background: "transparent",
          boxShadow: "none",
          padding: 0,
          maxWidth: "none",
        },
      },
    );
  });
}
