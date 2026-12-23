import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useForgotPasswordMutation, useResetPasswordMutation } from "../api";
import { Field, FormError } from "../components/Parts";
import { useTitle } from "../lib/hooks";

export function ForgotPassword() {
  useTitle("Forgot password");
  const [send, { isLoading, error, data }] = useForgotPasswordMutation();
  const [email, setEmail] = useState("");
  return (
    <div className="page narrow">
      <h1>Forgot your password?</h1>
      {data ? (
        <p role="status">{data.message} The link works for 10 minutes.</p>
      ) : (
        <form onSubmit={(event) => { event.preventDefault(); send({ email }); }}>
          <p>Enter your email and we will send you a link to choose a new one.</p>
          <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          <FormError error={error} />
          <button className="button wide" disabled={isLoading}>{isLoading ? "Sending…" : "Send the link"}</button>
        </form>
      )}
      <p><Link to="/login">Back to log in</Link></p>
    </div>
  );
}

export function ResetPassword() {
  useTitle("Choose a new password");
  const { token } = useParams();
  const navigate = useNavigate();
  const [reset, { isLoading, error }] = useResetPasswordMutation();
  const [form, setForm] = useState({ password: "", passwordConfirm: "" });

  const submit = async (event) => {
    event.preventDefault();
    const result = await reset({ token, ...form });
    if (result.error) return;
    toast.success("Password changed. You are logged in.");
    navigate("/", { replace: true });
  };
  return (
    <div className="page narrow">
      <h1>Choose a new password</h1>
      <form onSubmit={submit}>
        <Field label="New password" type="password" autoComplete="new-password" minLength="6" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
        <Field label="New password again" type="password" autoComplete="new-password" required value={form.passwordConfirm} onChange={(event) => setForm({ ...form, passwordConfirm: event.target.value })} />
        <FormError error={error} />
        <button className="button wide" disabled={isLoading}>{isLoading ? "Saving…" : "Save password"}</button>
      </form>
    </div>
  );
}
