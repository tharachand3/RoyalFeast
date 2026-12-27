import { useCallback, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { messageOf, useConfirmPaymentMutation } from "../api";
import { useTitle } from "../lib/hooks";

// Stripe sends the customer back to this page. The server then asks Stripe
// whether the money arrived, and only then the order goes to the kitchen.
export default function PaymentReturn() {
  useTitle("Checking your payment");
  const [params] = useSearchParams();
  const sessionId = params.get("session_id") || "";
  const navigate = useNavigate();
  const [confirm, { error, isLoading }] = useConfirmPaymentMutation();
  const asked = useRef(false);

  const check = useCallback(
    () =>
      confirm(sessionId).unwrap().then(
        ({ order }) => navigate(`/orders/${order._id}`, { replace: true }),
        () => {}, // the message below explains what went wrong
      ),
    [confirm, navigate, sessionId],
  );

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    check();
  }, [check]);

  if (!error || isLoading) {
    return <div className="page status"><p role="status">Checking your payment with Stripe…</p></div>;
  }

  // Only 402 means "not paid". After any other problem, such as a lost
  // connection, the money may be there, so we must not send anyone to pay again.
  const notPaid = error.status === 402;
  return (
    <div className="page status">
      <div role="alert">
        <h1>{notPaid ? "This payment did not go through" : "We could not check your payment yet"}</h1>
        <p>{messageOf(error)}</p>
        <p>{notPaid ? "Your cart is still here." : "If you have paid, please do not pay again. Check once more in a minute."}</p>
      </div>
      {notPaid ? (
        <Link className="button" to="/cart">Back to the cart</Link>
      ) : (
        <button type="button" className="button" onClick={check}>Check again</button>
      )}
    </div>
  );
}
