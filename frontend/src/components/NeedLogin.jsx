import { Link, useLocation } from "react-router-dom";

export default function NeedLogin({ reason }) {
  const { pathname } = useLocation();
  return (
    <div className="page status">
      <h1>Log in {reason}</h1>
      <p>You can also come in as a guest, without signing up.</p>
      <Link className="button" to="/login" state={{ from: pathname }}>Go to log in</Link>
    </div>
  );
}
