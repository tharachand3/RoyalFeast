import { useId, useLayoutEffect, useRef } from "react";
import { messageOf } from "../api";
import { rupees } from "../lib/format";

export function Field({ label, hint, as: Input = "input", ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Input id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
    </div>
  );
}

export function FormError({ error }) {
  return <div role="alert">{error && <p className="form-error">{typeof error === "string" ? error : messageOf(error)}</p>}</div>;
}

// Shows "loading" or what went wrong, with a way to try again.
export function Status({ query, loading = "Loading…" }) {
  if (query.isFetching && !query.error) return <p className="status" role="status">{loading}</p>;
  return (
    <div className="status" role="alert">
      <p>{messageOf(query.error)}</p>
      <button type="button" className="button quiet" onClick={query.refetch}>{query.isFetching ? "Trying…" : "Try again"}</button>
    </div>
  );
}

// For pages that refresh by themselves. The last answer stays on the screen when
// a refresh fails, so the page has to say that it may be old.
export function NotLive({ query }) {
  return (
    <div role="status">
      {query.error && <p className="not-live">Not up to date. {messageOf(query.error)}</p>}
    </div>
  );
}

export function Stars({ rating, reviews }) {
  if (!reviews) return <span className="stars none">No reviews yet</span>;
  return (
    <span className="stars">
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 1.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L10 15.1 4.7 18l1.1-6L1.4 7.8l6-.8z" /></svg>
      <b>{rating.toFixed(1)}</b> ({reviews})
    </span>
  );
}

export function Bill({ itemsPrice, deliveryCharge, total }) {
  return (
    <dl className="bill">
      <div><dt>Dishes</dt><dd>{rupees(itemsPrice)}</dd></div>
      <div><dt>Delivery</dt><dd>{rupees(deliveryCharge)}</dd></div>
      <div className="bill-total"><dt>Total</dt><dd>{rupees(total)}</dd></div>
    </dl>
  );
}

// The browser's own dialog: it handles Escape and keeps the focus inside.
export function Dialog({ title, onClose, children }) {
  const dialog = useRef(null);
  const id = useId();
  // A layout effect cleans up while the dialog is still on the page. Only then can
  // the browser give the focus back to the button that opened it.
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby={id} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <h2 id={id}>{title}</h2>
      {children}
    </dialog>
  );
}
