import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useGetUserQuery } from "../api";
import { useCart } from "../lib/hooks";

export function SearchForm({ id = "search", big = false }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const current = params.get("q") || "";
  const [text, setText] = useState(current);
  const [seen, setSeen] = useState(current);
  if (seen !== current) { // the address changed, for example with the back button
    setSeen(current);
    setText(current);
  }

  const search = (event) => {
    event.preventDefault();
    const keyword = text.trim();
    navigate(keyword ? `/?q=${encodeURIComponent(keyword)}` : "/");
  };

  return (
    <form role="search" className={big ? "search big" : "search"} onSubmit={search}>
      <label className="hidden" htmlFor={id}>Search a dish or a place</label>
      <input id={id} type="search" placeholder="Search a dish or a place" value={text} onChange={(event) => setText(event.target.value)} />
      <button type="submit" className="button">Search</button>
    </form>
  );
}

function Header() {
  const { data: user } = useGetUserQuery();
  const { count } = useCart();
  const { pathname, search } = useLocation();
  const isWelcome = pathname === "/" && !search;
  const canCook = user && (user.isGuest || user.role !== "user");

  return (
    <header className="top">
      <div className="top-inner">
        <Link to="/" className="wordmark"><img src="/favicon.svg" alt="" width="34" height="34" />RoyalFeast</Link>
        {!isWelcome && <SearchForm id="top-search" />}
        <nav aria-label="Main">
          {user && <NavLink to="/orders">Orders</NavLink>}
          {canCook && <NavLink to="/kitchen">Kitchen</NavLink>}
          {user ? <NavLink to="/account">{user.name.split(" ")[0]}</NavLink> : <NavLink to="/login">Log in</NavLink>}
          <NavLink to="/cart" className="cart-link">
            Cart <b key={count} aria-label={`${count} dishes`}>{count}</b>
          </NavLink>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="bottom">
      <p>
        RoyalFeast is a student project by K Tharachand Chowdary. The restaurants, prices and sample reviews are made up,
        and no food is delivered.
      </p>
      <p>
        <a href="https://github.com/tharachand3/RoyalFeast">Read the code on GitHub</a>
      </p>
    </footer>
  );
}

// A normal website starts at the top of a new page. This one swaps the page in
// place, so the focus has to be moved by hand.
function Main() {
  const { pathname, search } = useLocation();
  const main = useRef(null);
  const here = pathname + search;
  const last = useRef(here);

  useEffect(() => {
    if (last.current === here) return;
    last.current = here;
    main.current.focus({ preventScroll: true });
  }, [here]);

  return <main id="main" ref={main} tabIndex="-1"><Outlet /></main>;
}

export default function Layout() {
  return (
    <>
      <a className="skip" href="#main">Skip to the content</a>
      <Header />
      <p id="page-news" className="hidden" role="status" />
      <Main />
      <Footer />
      <Toaster position="bottom-center" toastOptions={{ className: "toast", duration: 4000 }} />
      <ScrollRestoration />
    </>
  );
}
