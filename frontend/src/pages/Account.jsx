import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useGetUserQuery, useLogoutMutation, useUpdatePasswordMutation, useUpdateProfileMutation } from "../api";
import NeedLogin from "../components/NeedLogin";
import PhotoField from "../components/PhotoField";
import { Field, FormError, Status } from "../components/Parts";
import { day } from "../lib/format";
import { useTitle } from "../lib/hooks";

function ProfileForm({ user }) {
  const [save, { isLoading, error }] = useUpdateProfileMutation();
  const [form, setForm] = useState({ name: user.name, email: user.email, password: "" });
  const newEmail = form.email.trim().toLowerCase() !== user.email;

  const submit = async (event) => {
    event.preventDefault();
    const result = await save(form);
    if (result.error) return;
    setForm({ ...form, password: "" });
    toast.success("Profile saved");
  };
  return (
    <form onSubmit={submit}>
      <h2>Your details</h2>
      <Field label="Name" autoComplete="name" maxLength="30" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
      <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
      {newEmail && (
        <Field label="Current password" type="password" autoComplete="current-password" required hint="Needed to change the email." value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
      )}
      <PhotoField current={user.avatar?.url} onChange={(avatar) => setForm({ ...form, avatar })} />
      <FormError error={error} />
      <button className="button quiet" disabled={isLoading}>{isLoading ? "Saving…" : "Save details"}</button>
    </form>
  );
}

const EMPTY = { oldPassword: "", newPassword: "", newPasswordConfirm: "" };

function PasswordForm() {
  const [change, { isLoading, error }] = useUpdatePasswordMutation();
  const [form, setForm] = useState(EMPTY);
  const field = (name) => ({ type: "password", required: true, value: form[name], onChange: (event) => setForm({ ...form, [name]: event.target.value }) });

  const submit = async (event) => {
    event.preventDefault();
    const result = await change(form);
    if (result.error) return;
    setForm(EMPTY);
    toast.success("Password changed. Other devices are logged out.");
  };
  return (
    <form onSubmit={submit}>
      <h2>Change password</h2>
      <Field label="Old password" autoComplete="current-password" {...field("oldPassword")} />
      <Field label="New password" autoComplete="new-password" minLength="6" {...field("newPassword")} />
      <Field label="New password again" autoComplete="new-password" {...field("newPasswordConfirm")} />
      <FormError error={error} />
      <button className="button quiet" disabled={isLoading}>{isLoading ? "Changing…" : "Change password"}</button>
    </form>
  );
}

export default function Account() {
  useTitle("Your account");
  const who = useGetUserQuery();
  const user = who.data;
  const [logout] = useLogoutMutation();

  if (user === undefined) return <div className="page"><Status query={who} /></div>;
  if (!user) return <NeedLogin reason="to see your account" />;
  const leave = () => {
    // A guest has no password, so there is no way back into this account.
    if (user.isGuest && !window.confirm("Log out? You cannot open this guest cart and its orders again.")) return;
    logout();
  };
  return (
    <div className="page narrow account">
      <h1>Hello, {user.name}</h1>
      {user.isGuest ? (
        <div className="tip">
          <p>You are here as a guest. This account, its cart and its orders are deleted on {day(user.expiresAt)}.</p>
          <p>
            To keep your orders, <Link to="/signup">create an account</Link> or <Link to="/login">log in</Link> before you
            order. What you did as a guest does not move to the new account.
          </p>
        </div>
      ) : (
        <>
          <p>With us since {day(user.createdAt)}.</p>
          <ProfileForm key={user._id} user={user} />
          <PasswordForm />
        </>
      )}
      <button type="button" className="button quiet" onClick={leave}>Log out</button>
    </div>
  );
}
