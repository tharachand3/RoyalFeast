import { useEffect } from "react";
import { useAddToCartMutation, useGetCartQuery, useGetUserQuery, useGuestLoginMutation } from "../api";

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | RoyalFeast` : "RoyalFeast: order dinner on a banana leaf";
  }, [title]);
}

const NOTHING = { items: [], restaurant: null };

export function useCart() {
  const { data: user } = useGetUserQuery();
  const { data, isLoading } = useGetCartQuery(undefined, { skip: !user });
  const cart = (user && data) || NOTHING;
  return {
    ...cart,
    isLoading,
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
