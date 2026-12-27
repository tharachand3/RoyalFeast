import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { messageOf, useCheckoutMutation, useGetFeaturesQuery, useGetUserQuery } from "../api";
import LeafTray from "../components/LeafTray";
import { DishPicture, Stepper, VegMark } from "../components/Dish";
import { Bill, Field, FormError, Status } from "../components/Parts";
import { rupees } from "../lib/format";
import { useCart, useTitle } from "../lib/hooks";
import "../styles/checkout.css";

const DELIVERY_CHARGE = 55; // shown here; the server works out the real bill
const SAMPLE = { address: "Room 12, Sample Hostel, Medical College Road", city: "Thanjavur", postalCode: "613004", phoneNo: "9000000000" };
const BLANK = { address: "", city: "Thanjavur", postalCode: "", phoneNo: "" };

export default function Cart() {
  useTitle("Your cart");
  const cart = useCart();
  const navigate = useNavigate();
  const { data: user } = useGetUserQuery();
  const { data: features } = useGetFeaturesQuery();
  const [checkout, { isLoading, error }] = useCheckoutMutation();
  const [delivery, setDelivery] = useState(BLANK);
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");

  // After the last press on "−" the whole line disappears, with the focused button in it.
  const title = useRef(null);
  const lines = useRef(0);
  useEffect(() => {
    if (cart.items.length < lines.current && document.activeElement === document.body) title.current?.focus();
    lines.current = cart.items.length;
  }, [cart.items.length]);

  const field = (name) => ({
    value: delivery[name],
    onChange: (event) => setDelivery({ ...delivery, [name]: event.target.value }),
    required: true,
  });

  const placeOrder = async (event) => {
    event.preventDefault();
    const { data, error: problem } = await checkout({ deliveryInfo: delivery, note, paymentMethod });
    if (data?.url) window.location.assign(data.url); // Stripe's payment page
    else if (data?.order) navigate(`/orders/${data.order._id}`, { replace: true });
    else if (problem?.data?.code === "ALREADY_ORDERED") {
      toast(messageOf(problem));
      navigate("/orders", { replace: true });
    }
  };

  if (cart.waitingFor) return <div className="page"><Status query={cart.waitingFor} loading="Laying your leaf…" /></div>;
  if (!cart.items.length) {
    return (
      <div className="page empty-cart">
        <LeafTray dishes={[]} label="Your cart" />
        <h1 ref={title} tabIndex="-1">Your leaf is empty</h1>
        <p>Pick a kitchen and add a dish. It will land here.</p>
        <Link className="button" to="/">Choose a kitchen</Link>
      </div>
    );
  }

  const total = cart.itemsPrice + DELIVERY_CHARGE;
  return (
    <div className="page checkout">
      <section aria-labelledby="cart-title">
        <h1 id="cart-title" ref={title} tabIndex="-1">Your leaf from {cart.restaurant?.name}</h1>
        <LeafTray
          label="Dishes in your cart"
          dishes={cart.items.map(({ foodItem, quantity }) => ({ id: foodItem._id, name: foodItem.name, image: foodItem.images[0]?.url, quantity }))}
        />
        <ul className="cart-lines">
          {cart.items.map(({ foodItem, quantity }) => (
            <li key={foodItem._id}>
              <DishPicture dish={foodItem} size={56} />
              <span><VegMark isVeg={foodItem.isVeg} /> {foodItem.name}</span>
              <Stepper dish={foodItem} quantity={quantity} />
              <b>{rupees(foodItem.price * quantity)}</b>
            </li>
          ))}
        </ul>
        <Link to={`/restaurants/${cart.restaurant?._id}`}>Add more from {cart.restaurant?.name}</Link>
      </section>

      <form className="checkout-form" onSubmit={placeOrder}>
        <h2>Where should it go?</h2>
        {user?.isGuest && (
          <p className="tip">
            This is a demo, so you do not need your real address.{" "}
            <button type="button" className="link" onClick={() => setDelivery(SAMPLE)}>Use a sample address</button>
          </p>
        )}
        <Field label="Address" autoComplete="street-address" maxLength="200" {...field("address")} />
        <div className="two">
          <Field label="City" autoComplete="address-level2" maxLength="60" {...field("city")} />
          <Field label="PIN code" inputMode="numeric" autoComplete="postal-code" pattern="[1-9][0-9]{5}" title="6 digits" {...field("postalCode")} />
        </div>
        <Field label="Phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[0-9]{10}" title="10 digits" {...field("phoneNo")} />
        <Field label="Note for the kitchen (optional)" maxLength="200" value={note} onChange={(event) => setNote(event.target.value)} />

        <fieldset className="pay">
          <legend>How will you pay?</legend>
          <label>
            <input type="radio" name="pay" checked={paymentMethod === "cash"} onChange={() => setPaymentMethod("cash")} />
            <span><b>Cash on delivery</b></span>
          </label>
          {features?.cardPayments && (
            <label>
              <input type="radio" name="pay" checked={paymentMethod === "card"} onChange={() => setPaymentMethod("card")} />
              <span><b>Card, through Stripe</b> Test mode: use 4242 4242 4242 4242, any future date and any CVC. No real money moves.</span>
            </label>
          )}
        </fieldset>

        <Bill itemsPrice={cart.itemsPrice} deliveryCharge={DELIVERY_CHARGE} total={total} />
        <FormError error={error} />
        <button className="button wide" disabled={isLoading}>
          {isLoading ? "Sending your order…" : paymentMethod === "card" ? `Pay ${rupees(total)}` : "Place order"}
        </button>
      </form>
    </div>
  );
}
