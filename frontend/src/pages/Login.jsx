import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useGetFeaturesQuery, useGetUserQuery, useGuestLoginMutation, useLoginMutation } from "../api";
import { Field, FormError } from "../components/Parts";
import { useTitle } from "../lib/hooks";

export default function Login() {
  useTitle("Log in");
  const from = useLocation().state?.from || "/";
  const { data: user } = useGetUserQuery();
  const { data: features } = useGetFeaturesQuery();
  const [login, { isLoading, error }] = useLoginMutation();
  const [guestLogin, guest] = useGuestLoginMutation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (user && !user.isGuest) return <Navigate to={from} replace />;
  if (user?.isGuest && guest.isSuccess) return <Navigate to={from} replace />;

  return (
    <div className="page narrow">
      <h1>Log in</h1>
      <form onSubmit={(event) => { event.preventDefault(); login({ email, password }); }}>
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        <FormError error={error || guest.error} />
        <button className="button wide" disabled={isLoading}>{isLoading ? "Logging in…" : "Log in"}</button>
      </form>
      {features?.passwordReset && <p><Link to="/forgot-password">I forgot my password</Link></p>}
      <p>New here? <Link to="/signup" state={{ from }}>Create an account</Link></p>
      {!user && (
        <div className="or-guest">
          <h2>Just looking?</h2>
          <p>Come in as a guest. No email needed, and everything you do is deleted after a day.</p>
          <button type="button" className="button quiet" disabled={guest.isLoading} onClick={() => guestLogin()}>Continue as a guest</button>
        </div>
      )}
    </div>
  );
}
