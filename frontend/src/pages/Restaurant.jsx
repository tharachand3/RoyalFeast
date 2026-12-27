import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { messageOf, useAddReviewMutation, useGetMenuQuery, useGetRestaurantQuery, useGetUserQuery } from "../api";
import LeafTray from "../components/LeafTray";
import { DishPicture, Stepper, VegMark } from "../components/Dish";
import { Dialog, Field, FormError, Stars, Status } from "../components/Parts";
import { AddCategory, AddDish, DeleteButton, DeleteRestaurant } from "../admin/AdminTools";
import { day, plural, rupees } from "../lib/format";
import { useCart, useServe, useTitle } from "../lib/hooks";
import "../styles/restaurant.css";

function DishRow({ dish, quantity, onAdd, busy, isAdmin }) {
  const buy = useRef(null);
  const pressed = useRef(false);
  const inCart = quantity > 0;

  // "Add" turns into "− 1 +" and back. The pressed button is gone then, so the
  // focus moves to the button that took its place.
  useEffect(() => {
    if (pressed.current && document.activeElement === document.body) {
      buy.current.querySelector(inCart ? ".stepper button:last-of-type" : ".button")?.focus();
    }
    pressed.current = false;
  }, [inCart]);

  return (
    <li className="dish-row">
      <DishPicture dish={dish} size={96} />
      <div>
        <h3><VegMark isVeg={dish.isVeg} /> {dish.name}</h3>
        <p>{dish.description}</p>
      </div>
      <div className="dish-buy" ref={buy} onClick={() => { pressed.current = true; }}>
        <b>{rupees(dish.price)}</b>
        {inCart ? (
          <Stepper dish={dish} quantity={quantity} />
        ) : (
          <button type="button" className="button small" disabled={dish.stock === 0} aria-disabled={busy} onClick={() => busy || onAdd(dish)}>
            {dish.stock === 0 ? "Sold out" : <>Add<span className="hidden"> {dish.name}</span></>}
          </button>
        )}
        {isAdmin && <DeleteButton dish={dish} />}
      </div>
    </li>
  );
}

function YourLeaf() {
  const cart = useCart();
  const dishes = cart.items.map(({ foodItem, quantity }) => ({
    id: foodItem._id, name: foodItem.name, image: foodItem.images[0]?.url, quantity,
  }));
  return (
    <aside className="your-leaf" aria-label="Your cart">
      <LeafTray dishes={dishes} label="Dishes in your cart" empty="Your leaf is laid. Add a dish." />
      {cart.count > 0 && (
        <div className="your-leaf-bar">
          <p>
            <b>{rupees(cart.itemsPrice)}</b> {plural(cart.count, "dish", "dishes")} from {cart.restaurant?.name}
          </p>
          <Link className="button" to="/cart">Go to checkout</Link>
        </div>
      )}
    </aside>
  );
}

function Reviews({ restaurant }) {
  const { data: user } = useGetUserQuery();
  const [addReview, { isLoading, error }] = useAddReviewMutation();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const newest = [...restaurant.reviews].reverse();

  const send = async (event) => {
    event.preventDefault();
    const result = await addReview({ restaurantId: restaurant._id, rating, comment });
    if (result.error) return;
    setRating(0);
    setComment("");
    toast.success("Review saved");
  };

  return (
    <section className="reviews" aria-labelledby="reviews-title">
      <h2 id="reviews-title">What people say</h2>
      {restaurant.reviewSummaryBullets.length > 0 && (
        <div className="summary">
          <h3>In short</h3>
          <ul>{restaurant.reviewSummaryBullets.map((point) => <li key={point}>{point}</li>)}</ul>
          <p className="hint">Written by AI from the reviews below.</p>
        </div>
      )}
      <ul className="review-list">
        {newest.map((review) => (
          <li key={review._id}>
            <p>{review.Comment}</p>
            <p className="hint">{review.name} gave {plural(review.rating, "star")} on {day(review.createdAt)}</p>
          </li>
        ))}
      </ul>

      {user && !user.isGuest ? (
        <form className="review-form" onSubmit={send}>
          <fieldset>
            <legend>Your rating{rating > 0 && `: ${plural(rating, "star")}`}</legend>
            <div className="rate">
              {[1, 2, 3, 4, 5].map((stars) => (
                <label key={stars} className={stars <= rating ? "on" : ""}>
                  <input type="radio" name="rating" value={stars} checked={rating === stars} onChange={() => setRating(stars)} required />
                  <span className="hidden">{plural(stars, "star")}</span>
                  <svg viewBox="0 0 20 20" width="30" height="30" aria-hidden="true"><path d="M10 1.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L10 15.1 4.7 18l1.1-6L1.4 7.8l6-.8z" /></svg>
                </label>
              ))}
            </div>
          </fieldset>
          <Field as="textarea" label="Your review" rows="3" maxLength="500" required value={comment} onChange={(event) => setComment(event.target.value)} hint="One review per person. A new one replaces your old one." />
          <FormError error={error} />
          <button className="button quiet" disabled={isLoading}>{isLoading ? "Saving…" : "Save review"}</button>
        </form>
      ) : (
        <p>
          Reviews stay on the site, so they need an account.{" "}
          <Link to={user ? "/signup" : "/login"} state={{ from: `/restaurants/${restaurant._id}` }}>{user ? "Create an account" : "Log in"}</Link>{" "}
          to write one.
        </p>
      )}
    </section>
  );
}

export default function Restaurant() {
  const { id } = useParams();
  const restaurantQuery = useGetRestaurantQuery(id);
  const menuQuery = useGetMenuQuery(id);
  const { data: user } = useGetUserQuery();
  const cart = useCart();
  const [serve, busy] = useServe();
  const [conflict, setConflict] = useState(null);
  const restaurant = restaurantQuery.data;
  useTitle(restaurant?.name || "Menu");

  const add = async (dish, options) => {
    setConflict(null);
    try {
      await serve(dish._id, options);
    } catch (error) {
      if (error.data?.code === "OTHER_RESTAURANT") setConflict({ dish, from: error.data.restaurant });
      else toast.error(messageOf(error));
    }
  };

  if (!restaurant) return <div className="page"><Status query={restaurantQuery} loading="Fetching the menu…" /></div>;
  const isAdmin = user?.role === "admin";
  const menu = menuQuery.data || [];

  return (
    <div className="page">
      <div className="restaurant-top">
        <h1>{restaurant.name}</h1>
        {restaurant.tagline && <p className="tagline">{restaurant.tagline}</p>}
        <p className="place-facts">
          <Stars rating={restaurant.ratings} reviews={restaurant.numOfReviews} />
          <span>{restaurant.address}</span>
          {restaurant.isVeg && <span className="pure-veg"><VegMark isVeg /> Pure veg</span>}
        </p>
        {isAdmin && <DeleteRestaurant restaurant={restaurant} />}
      </div>

      <div className="restaurant-grid">
        <div>
          {!menuQuery.data && <Status query={menuQuery} loading="Fetching the menu…" />}
          {menuQuery.data && !menu.length && <p className="status">This kitchen has not written its menu yet.</p>}
          {menu.map((part) => (
            <section key={part._id} className="menu-part" aria-labelledby={`part-${part._id}`}>
              <h2 id={`part-${part._id}`}>{part.category}</h2>
              <ul>
                {part.items.map((dish) => (
                  <DishRow key={dish._id} dish={dish} quantity={cart.quantityOf(dish._id)} onAdd={add} busy={busy} isAdmin={isAdmin} />
                ))}
              </ul>
              {isAdmin && <AddDish restaurantId={id} category={part} />}
            </section>
          ))}
          {isAdmin && <AddCategory restaurantId={id} />}
          <Reviews restaurant={restaurant} />
        </div>
        <YourLeaf />
      </div>

      {conflict && (
        <Dialog title="Start a new cart?" onClose={() => setConflict(null)}>
          <p>
            Your cart has dishes from {conflict.from}. One order comes from one kitchen, so adding {conflict.dish.name} will
            empty it first.
          </p>
          <div className="dialog-buttons">
            <button type="button" className="button quiet" onClick={() => setConflict(null)}>Keep my cart</button>
            <button type="button" className="button" onClick={() => add(conflict.dish, { replace: true })}>Start a new cart</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
