import { Link } from "react-router-dom";
import { useGetOrdersQuery, useGetUserQuery } from "../api";
import { DishPicture } from "../components/Dish";
import { Status } from "../components/Parts";
import NeedLogin from "../components/NeedLogin";
import { day, rupees, time } from "../lib/format";
import { useTitle } from "../lib/hooks";
import "../styles/orders.css";

export default function Orders() {
  useTitle("Your orders");
  const { data: user, isLoading } = useGetUserQuery();
  const query = useGetOrdersQuery(undefined, { skip: !user });

  if (isLoading) return <div className="page"><p className="status" role="status">Loading…</p></div>;
  if (!user) return <NeedLogin reason="to see your orders" />;
  return (
    <div className="page">
      <h1>Your orders</h1>
      {!query.data ? (
        <Status query={query} />
      ) : query.data.length ? (
        <ul className="order-list">
          {query.data.map((order) => (
            <li key={order._id}>
              <DishPicture dish={order.orderItems[0]} size={72} />
              <div>
                <h2><Link to={`/orders/${order._id}`}>{order.restaurant?.name || "A closed kitchen"}</Link></h2>
                <p>{order.orderItems.map((item) => (item.quantity > 1 ? `${item.quantity} × ${item.name}` : item.name)).join(", ")}</p>
                <p className="hint">{day(order.createdAt)}, {time(order.createdAt)}</p>
              </div>
              <p className="order-side"><b>{rupees(order.finalTotal)}</b><span>{order.orderStatus}</span></p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="status">
          <p>You have not ordered anything yet.</p>
          <Link className="button" to="/">Choose a kitchen</Link>
        </div>
      )}
    </div>
  );
}
