import toast from "react-hot-toast";
import { messageOf, useRemoveFromCartMutation, useSetQuantityMutation } from "../api";

const FALLBACK = "/dishes/meals.svg";

export function DishPicture({ dish, size = 88 }) {
  return (
    <img
      className="dish-picture"
      src={dish.images?.[0]?.url || dish.image || FALLBACK}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={(event) => {
        // A broken photo link is replaced by our own drawing, once.
        if (!event.target.src.endsWith(FALLBACK)) event.target.src = FALLBACK;
      }}
    />
  );
}

// The mark printed on food packs in India: green dot or brown triangle.
export function VegMark({ isVeg }) {
  return (
    <span className={isVeg ? "veg-mark" : "veg-mark non-veg"}>
      <span className="hidden">{isVeg ? "Vegetarian" : "Non-vegetarian"}</span>
    </span>
  );
}

export function Stepper({ dish, quantity }) {
  const [setQuantity, setting] = useSetQuantityMutation();
  const [remove, removing] = useRemoveFromCartMutation();
  const busy = setting.isLoading || removing.isLoading;

  const change = async (next) => {
    try {
      if (next === 0) await remove(dish._id).unwrap();
      else await setQuantity({ foodItemId: dish._id, quantity: next }).unwrap();
    } catch (error) {
      toast.error(messageOf(error));
    }
  };

  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${dish.name}`}>
      <button type="button" onClick={() => change(quantity - 1)} disabled={busy} aria-label={quantity === 1 ? `Remove ${dish.name}` : "One less"}>−</button>
      <output aria-live="polite">{quantity}</output>
      <button type="button" onClick={() => change(quantity + 1)} disabled={busy || quantity >= dish.stock} aria-label="One more">+</button>
    </div>
  );
}
