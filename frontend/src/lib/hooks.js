import { useEffect } from "react";
import { useAddToCartMutation, useGetCartQuery, useGetUserQuery, useGuestLoginMutation } from "../api";

// Sets the title of the tab. Screen readers do not notice when a title changes
// inside a page, so the same words also go into a hidden line that they read out.
export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | RoyalFeast` : "RoyalFeast: order dinner on a banana leaf";
    const news = document.getElementById("page-news");
    if (news) news.textContent = title || "RoyalFeast";
  }, [title]);
}

const NOTHING = { items: [], restaurant: null };

export function useCart() {
  const who = useGetUserQuery();
  const query = useGetCartQuery(undefined, { skip: !who.data });
  const cart = (who.data && query.data) || NOTHING;

  // "Nobody is logged in" is null. "We do not know yet" is undefined. Until we
  // know, the cart is not empty, we are still waiting for one of these answers.
  let waitingFor = null;
  if (who.data === undefined) waitingFor = who;
  else if (who.data && !query.data) waitingFor = query;

  return {
    ...cart,
    waitingFor,
    count: cart.items.reduce((sum, line) => sum + line.quantity, 0),
    itemsPrice: cart.items.reduce((sum, line) => sum + line.quantity * line.foodItem.price, 0),
    quantityOf: (dishId) => cart.items.find((line) => line.foodItem._id === dishId)?.quantity || 0,
  };
}

// Adds a dish. Visitors who are not logged in get a guest account first, so
// nobody has to sign up just to try the site.
export function useServe() {
  const { data: user } = useGetUserQuery();
  const [guestLogin, guest] = useGuestLoginMutation();
  const [addToCart, add] = useAddToCartMutation();

  const serve = async (dishId, options = {}) => {
    if (!user) await guestLogin().unwrap();
    return addToCart({ foodItemId: dishId, quantity: 1, ...options }).unwrap();
  };
  return [serve, guest.isLoading || add.isLoading];
}
