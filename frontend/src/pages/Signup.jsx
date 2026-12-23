import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useGetUserQuery, useSignupMutation } from "../api";
import { Field, FormError } from "../components/Parts";
import PhotoField from "../components/PhotoField";
import { useTitle } from "../lib/hooks";

export default function Signup() {
  useTitle("Create an account");
  const from = useLocation().state?.from || "/";
  const { data: user } = useGetUserQuery();
  const [signup, { isLoading, error }] = useSignupMutation();
  const [form, setForm] = useState({ name: "", email: "", phoneNumber: "", password: "", passwordConfirm: "", avatar: "" });
  const field = (name) => ({
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
    required: true,
  });
  const differs = form.passwordConfirm && form.password !== form.passwordConfirm;

  if (user && !user.isGuest) return <Navigate to={from} replace />;
  return (
    <div className="page narrow">
      <h1>Create an account</h1>
      <form onSubmit={(event) => { event.preventDefault(); if (!differs) signup(form); }}>
        <Field label="Name" autoComplete="name" maxLength="30" {...field("name")} />
        <Field label="Email" type="email" autoComplete="email" {...field("email")} />
        <Field label="Phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[0-9]{10}" title="10 digits" {...field("phoneNumber")} />
        <Field label="Password" type="password" autoComplete="new-password" minLength="6" hint="At least 6 characters." {...field("password")} />
        <Field label="Password again" type="password" autoComplete="new-password" {...field("passwordConfirm")} />
        <PhotoField onChange={(avatar) => setForm({ ...form, avatar })} />
        <FormError error={differs ? "The two passwords are not the same" : error} />
        <button className="button wide" disabled={isLoading}>{isLoading ? "Creating your account…" : "Create account"}</button>
      </form>
      <p>Already have one? <Link to="/login" state={{ from }}>Log in</Link></p>
    </div>
  );
}
