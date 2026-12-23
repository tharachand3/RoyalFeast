// Buttons that only admins see. The server checks the role again on every call.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  messageOf, useAddCategoryMutation, useAddDishMutation, useAddRestaurantMutation, useDeleteCategoryMutation,
  useDeleteDishMutation, useDeleteRestaurantMutation, useGetFeaturesQuery, useWriteWithAIMutation,
} from "../api";
import { Dialog, Field, FormError } from "../components/Parts";

function useForm(start) {
  const [form, setForm] = useState(start);
  const field = (name) => ({ value: form[name], onChange: (event) => setForm({ ...form, [name]: event.target.value }) });
  return { form, setForm, field };
}

// A button that opens a form in a dialog and closes it after saving.
function FormDialog({ open, title, save, state, children, submitLabel }) {
  const [isOpen, setOpen] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    const result = await save();
    if (!result.error) setOpen(false);
  };
  return (
    <>
      <button type="button" className="button quiet" onClick={() => setOpen(true)}>{open}</button>
      {isOpen && (
        <Dialog title={title} onClose={() => setOpen(false)}>
          <form onSubmit={submit}>
            {children}
            <FormError error={state.error} />
            <div className="dialog-buttons">
              <button type="button" className="button quiet" onClick={() => setOpen(false)}>Cancel</button>
              <button className="button" disabled={state.isLoading}>{state.isLoading ? "Saving…" : submitLabel}</button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}

export function AddRestaurant() {
  const [add, state] = useAddRestaurantMutation();
  const { form, setForm, field } = useForm({ name: "", tagline: "", address: "", imageUrl: "", isVeg: false });
  return (
    <FormDialog open="Add a restaurant" title="Add a restaurant" submitLabel="Add restaurant" save={() => add(form)} state={state}>
      <Field label="Name" required maxLength="100" {...field("name")} />
      <Field label="One line about it" maxLength="120" {...field("tagline")} />
      <Field label="Address" required {...field("address")} />
      <Field label="Picture link (optional)" placeholder="/dishes/meals.svg" {...field("imageUrl")} />
      <label className="switch"><input type="checkbox" checked={form.isVeg} onChange={(event) => setForm({ ...form, isVeg: event.target.checked })} /> Pure veg</label>
    </FormDialog>
  );
}

export function AddCategory({ restaurantId }) {
  const [add, state] = useAddCategoryMutation();
  const { form, field } = useForm({ category: "" });
  return (
    <FormDialog open="Add a category" title="Add a category" submitLabel="Add category" save={() => add({ restaurantId, ...form })} state={state}>
      <Field label="Category name" required maxLength="40" {...field("category")} />
    </FormDialog>
  );
}

const NEW_DISH = { name: "", price: "", stock: "50", description: "", imageUrl: "", isVeg: true, aiTags: [], aiAllergens: [] };

export function AddDish({ restaurantId, category }) {
  const { data: features } = useGetFeaturesQuery();
  const [add, state] = useAddDishMutation();
  const [write, writing] = useWriteWithAIMutation();
  const [deleteCategory] = useDeleteCategoryMutation();
  const { form, setForm, field } = useForm(NEW_DISH);

  const save = async () => {
    const result = await add({ restaurantId, categoryId: category._id, ...form, price: Number(form.price), stock: Number(form.stock) });
    if (!result.error) setForm(NEW_DISH);
    return result;
  };
  const askAI = async () => {
    try {
      const answer = await write({ name: form.name, category: category.category, price: form.price }).unwrap();
      setForm({ ...form, description: answer.description, aiTags: answer.tags, aiAllergens: answer.allergens });
    } catch (error) {
      toast.error(messageOf(error));
    }
  };
  const remove = async () => {
    if (!window.confirm(`Delete "${category.category}" and its ${category.items.length} dishes?`)) return;
    const result = await deleteCategory({ restaurantId, categoryId: category._id });
    if (result.error) toast.error(messageOf(result.error));
  };

  return (
    <div className="admin-row">
      <FormDialog open={`Add to ${category.category}`} title={`Add to ${category.category}`} submitLabel="Add dish" save={save} state={state}>
        <Field label="Dish name" required maxLength="100" {...field("name")} />
        <div className="two">
          <Field label="Price in rupees" type="number" min="1" step="0.5" required {...field("price")} />
          <Field label="How many today" type="number" min="0" required {...field("stock")} />
        </div>
        <Field as="textarea" rows="2" label="Description" required maxLength="400" {...field("description")} />
        {features?.aiSummaries && (
          <button type="button" className="link" disabled={!form.name || writing.isLoading} onClick={askAI}>
            {writing.isLoading ? "Writing…" : "Write the description with AI"}
          </button>
        )}
        <Field label="Picture link (optional)" placeholder="/dishes/idli.svg" {...field("imageUrl")} />
        <label className="switch"><input type="checkbox" checked={form.isVeg} onChange={(event) => setForm({ ...form, isVeg: event.target.checked })} /> Vegetarian</label>
      </FormDialog>
      <button type="button" className="link danger" onClick={remove}>Delete {category.category}</button>
    </div>
  );
}

export function DeleteButton({ dish }) {
  const [remove, { isLoading }] = useDeleteDishMutation();
  const onClick = async () => {
    if (!window.confirm(`Delete ${dish.name}?`)) return;
    const result = await remove(dish._id);
    if (result.error) toast.error(messageOf(result.error));
  };
  return <button type="button" className="link danger" disabled={isLoading} onClick={onClick}>Delete<span className="hidden"> {dish.name}</span></button>;
}

export function DeleteRestaurant({ restaurant }) {
  const [remove, { isLoading }] = useDeleteRestaurantMutation();
  const navigate = useNavigate();
  const onClick = async () => {
    if (!window.confirm(`Delete ${restaurant.name} with its whole menu?`)) return;
    const result = await remove(restaurant._id);
    if (result.error) toast.error(messageOf(result.error));
    else navigate("/", { replace: true });
  };
  return <button type="button" className="link danger" disabled={isLoading} onClick={onClick}>Delete this restaurant</button>;
}
