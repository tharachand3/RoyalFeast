import { Link, useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import toast from "react-hot-toast";
import { messageOf, useAddToCartMutation, useGetOrderQuery, useGetUserQuery } from "../api";
import LeafTray from "../components/LeafTray";
import NeedLogin from "../components/NeedLogin";
import { Bill, NotLive, Status } from "../components/Parts";
import { rupees, time } from "../lib/format";
import { useCart, useTitle } from "../lib/hooks";
import "../styles/orders.css";

// The four steps in order, each with the heading shown while the order is there.
const STEPS = [
  ["Placed", "The kitchen has your order"],
  ["Cooking", "Your food is on the stove"],
  ["On the way", "Your leaf is on its way"],
  ["Delivered", "Your leaf has arrived"],
];

function Steps({ order }) {
  const current = STEPS.findIndex(([status]) => status === order.orderStatus);
  return (
    <ol className="steps">
      {STEPS.map(([status], index) => {
        const reached = order.statusHistory.find((step) => step.status === status);
        const state = index < current ? "done" : index === current ? "now" : "later";
        return (
          <li key={status} className={state} aria-current={state === "now" ? "step" : undefined}>
            <b>{status}</b>
            {reached && <span>{time(reached.at)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

const paymentNote = ({ paymentInfo, orderStatus }) => {
  if (paymentInfo?.status === "paid") return "Paid by card";
  return orderStatus === "Delivered" ? "Paid in cash" : "Pay the rider in cash";
};

export default function Order() {
  const { id } = useParams();
  const navigate = useNavigate();
  const who = useGetUserQuery();
  const user = who.data;
  const [finished, setFinished] = useState(false);
  // Looks for news every 5 seconds until the food has arrived.
  const query = useGetOrderQuery(id, { skip: !user, pollingInterval: finished ? 0 : 5000, skipPollingIfUnfocused: true, refetchOnFocus: true });
  const [addToCart, adding] = useAddToCartMutation();
  const cart = useCart();
  const order = query.data;
  useTitle(order ? `Order: ${order.orderStatus}` : "Your order");

  if (order?.orderStatus === "Delivered" && !finished) setFinished(true);
  if (user === undefined) return <div className="page"><Status query={who} /></div>;
  if (!user) return <NeedLogin reason="to see this order" />;
  if (!order) return <div className="page"><Status query={query} loading="Looking up your order…" /></div>;

  const orderAgain = async () => {
    if (cart.count > 0 && !window.confirm(`This empties your cart from ${cart.restaurant?.name} first. Go on?`)) return;
    const problems = new Set();
    let started = false; // the first dish that works starts a fresh cart
    for (const item of order.orderItems) {
      try {
        await addToCart({ foodItemId: item.fooditem, quantity: item.quantity, replace: !started }).unwrap();
        started = true;
      } catch (error) {
        problems.add(messageOf(error)); // one dish is sold out, the others can still come
      }
    }
    if (problems.size) toast.error([...problems].join(". "));
    if (started) navigate("/cart");
  };

  const { address, city, postalCode, phoneNo } = order.deliveryInfo;
  return (
    <div className="page order">
      <h1>{Object.fromEntries(STEPS)[order.orderStatus] || "This order is not paid yet"}</h1>
      <Steps order={order} />
      <NotLive query={query} />

      <div className="order-grid">
        <div>
          <LeafTray
            label="Dishes in this order"
            dishes={order.orderItems.map((item) => ({ id: item._id, name: item.name, image: item.image, quantity: item.quantity }))}
          />
          {user.isGuest && order.orderStatus !== "Delivered" && (
            <p className="tip">
              This is a demo, so you are also the cook. <Link to="/kitchen" target="_blank">Open the kitchen in a new tab</Link>{" "}
              and move this order along. This page follows by itself.
            </p>
          )}
        </div>
        <div>
          <h2>{order.restaurant?.name}</h2>
          <ul className="order-items">
            {order.orderItems.map((item) => (
              <li key={item._id}><span>{item.quantity} × {item.name}</span><span>{rupees(item.price * item.quantity)}</span></li>
            ))}
          </ul>
          <Bill itemsPrice={order.itemsPrice} deliveryCharge={order.deliveryCharge} total={order.finalTotal} />
          <p>{paymentNote(order)}</p>
          <h3>Delivering to</h3>
          <p>{address}, {city} {postalCode}<br />Phone {phoneNo}</p>
          {order.note && <p>Note: {order.note}</p>}
          <button type="button" className="button quiet" onClick={orderAgain} disabled={adding.isLoading}>Order this again</button>
        </div>
      </div>
    </div>
  );
}
