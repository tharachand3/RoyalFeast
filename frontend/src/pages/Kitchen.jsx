import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { messageOf, useGetKitchenOrdersQuery, useGetUserQuery, useGuestLoginMutation, useMoveOrderMutation } from "../api";
import { FormError, NotLive, Status } from "../components/Parts";
import { useTitle } from "../lib/hooks";
import "../styles/kitchen.css";

const COLUMNS = [
  ["Placed", "New", "Start cooking"],
  ["Cooking", "Cooking", "Send it out"],
  ["On the way", "On the way", "Mark delivered"],
];

function Ticket({ order, action, now }) {
  const [move, { isLoading }] = useMoveOrderMutation();
  const minutes = Math.max(0, Math.floor((now - new Date(order.createdAt)) / 60000));
  const age = minutes >= 20 ? "late" : minutes >= 10 ? "soon" : "";

  const next = async () => {
    try {
      await move({ id: order._id, from: order.status }).unwrap();
    } catch (error) {
      toast.error(messageOf(error));
    }
  };

  return (
    <li className="ticket">
      <p className="ticket-top"><b>{order.customer}</b><span className={`age ${age}`}>{minutes} min</span></p>
      <ul>
        {order.items.map((item) => <li key={item.name}><b>{item.quantity}</b> {item.name}</li>)}
      </ul>
      {order.note && <p className="ticket-note">{order.note}</p>}
      <p className="ticket-place">{order.restaurant}</p>
      <button type="button" className="button wide" onClick={next} disabled={isLoading}>{action}</button>
    </li>
  );
}

function Board() {
  const query = useGetKitchenOrdersQuery(undefined, { pollingInterval: 5000, skipPollingIfUnfocused: true, refetchOnFocus: true });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  if (!query.data) return <Status query={query} loading="Opening the kitchen…" />;
  return (
    <>
      <NotLive query={query} />
      <div className="board">
        {COLUMNS.map(([status, title, action]) => {
          const orders = query.data.filter((order) => order.status === status);
          return (
            <section key={status} aria-label={title}>
              <h2>{title} <span>{orders.length}</span></h2>
              {orders.length ? (
                <ul>{orders.map((order) => <Ticket key={order._id} order={order} action={action} now={now} />)}</ul>
              ) : (
                <p className="nothing">{status === "Placed" ? "New orders appear here by themselves." : "Nothing here."}</p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function Kitchen() {
  useTitle("Kitchen");
  const who = useGetUserQuery();
  const user = who.data;
  const [guestLogin, guest] = useGuestLoginMutation();
  const canCook = user && (user.isGuest || user.role !== "user");

  return (
    <div className="kitchen">
      <div className="kitchen-inner">
        <h1>Kitchen</h1>
        {user === undefined ? (
          <Status query={who} />
        ) : canCook ? (
          <>
            {user.isGuest && <p>You see the demo orders of all guests, first names only. <Link to="/">Place one yourself</Link> and move it along.</p>}
            <Board />
          </>
        ) : user ? (
          <p>This page is for restaurant staff. To try it, log out and come in as a guest.</p>
        ) : (
          <>
            <p>This is where cooks see new orders and move them from the stove to the door.</p>
            <FormError error={guest.error} />
            <button type="button" className="button" disabled={guest.isLoading} onClick={() => guestLogin()}>Open the demo kitchen</button>
          </>
        )}
      </div>
    </div>
  );
}
