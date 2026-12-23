import { useEffect, useRef } from "react";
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
  const [confirm, { error }] = useConfirmPaymentMutation();
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    confirm(sessionId).unwrap().then(
      ({ order }) => navigate(`/orders/${order._id}`, { replace: true }),
      () => {}, // the message below explains what went wrong
    );
  }, [confirm, navigate, sessionId]);

  return (
    <div className="page status">
      {error ? (
        <div role="alert">
          <h1>We could not confirm this payment</h1>
          <p>{messageOf(error)}. Your cart is still here.</p>
          <Link className="button" to="/cart">Back to the cart</Link>
        </div>
      ) : (
        <p role="status">Checking your payment with Stripe…</p>
      )}
    </div>
  );
}
