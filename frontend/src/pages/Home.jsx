import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useGetRestaurantsQuery, useGetUserQuery } from "../api";
import { SearchForm } from "../components/Layout";
import LeafTray from "../components/LeafTray";
import { DishPicture, VegMark } from "../components/Dish";
import { Stars, Status } from "../components/Parts";
import { AddRestaurant } from "../admin/AdminTools";
import { plural, rupees } from "../lib/format";
import { useTitle } from "../lib/hooks";
import "../styles/home.css";

const IDEAS = ["Dosa", "Biryani", "Parotta", "Coffee", "Payasam"];

function Welcome({ restaurants }) {
  // One dish from each kitchen. Each one opens the menu it comes from.
  const dishes = restaurants.slice(0, 8).filter((place) => place.dishes.length).map((place) => ({
    id: place._id,
    name: place.dishes[0].name,
    image: place.dishes[0].images[0]?.url,
    title: `${place.dishes[0].name} at ${place.name}`,
    to: `/restaurants/${place._id}`,
  }));

  return (
    <section className="welcome">
      <div className="welcome-inner">
        <div className="welcome-words">
          <h1>What goes on your leaf today?</h1>
          <p>
            Order from kitchens around Thanjavur. Every dish you add lands on a banana leaf, so you see the whole meal
            before you pay.
          </p>
          <SearchForm id="welcome-search" big />
          <ul className="ideas" aria-label="Popular searches">
            {IDEAS.map((idea) => <li key={idea}><Link to={`/?q=${idea}`}>{idea}</Link></li>)}
          </ul>
        </div>
        <LeafTray dishes={dishes} label="Dishes to try. Each one opens its restaurant." />
      </div>
    </section>
  );
}

function Place({ place }) {
  return (
    <li className="place">
      <div className="place-words">
        <h3><Link to={`/restaurants/${place._id}`}>{place.name}</Link></h3>
        {place.tagline && <p>{place.tagline}</p>}
        <p className="place-facts">
          <Stars rating={place.ratings} reviews={place.numOfReviews} />
          <span>{place.address}</span>
          {place.isVeg && <span className="pure-veg"><VegMark isVeg /> Pure veg</span>}
        </p>
      </div>
      <ul className="place-dishes" aria-label={`Some dishes at ${place.name}`}>
        {place.dishes.map((dish) => (
          <li key={dish._id}>
            <DishPicture dish={dish} size={104} />
            <span>{dish.name}</span>
            <b>{rupees(dish.price)}</b>
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function Home() {
  const [params] = useSearchParams();
  const keyword = params.get("q") || "";
  const [vegOnly, setVegOnly] = useState(false);
  const [sortBy, setSortBy] = useState("");
  const { data: user } = useGetUserQuery();

  const all = useGetRestaurantsQuery({}, { skip: Boolean(keyword) });
  const query = useGetRestaurantsQuery({ ...(keyword && { keyword }), ...(sortBy && { sortBy }) });
  // "data" would still hold the answer to the last search. "currentData" is only this one.
  const found = query.currentData;
  const places = (found || []).filter((place) => !vegOnly || place.isVeg);

  const Heading = keyword ? "h1" : "h2"; // on the home page the welcome has the h1
  let heading = keyword ? `Searching for “${keyword}”` : "Kitchens near Thanjavur";
  if (found && keyword) heading = `${plural(places.length, "place")} for “${keyword}”`;
  else if (found) heading = `${plural(places.length, "kitchen")} near Thanjavur`;
  useTitle(keyword ? heading : "");

  return (
    <>
      {!keyword && <Welcome restaurants={all.data || []} />}
      <section className="page places">
        <div className="places-top">
          <Heading>{heading}</Heading>
          <label className="switch">
            <input type="checkbox" checked={vegOnly} onChange={(event) => setVegOnly(event.target.checked)} />
            Pure veg only
          </label>
          <label className="sort">
            Sort by{" "}
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="">Our order</option>
              <option value="ratings">Best rated</option>
              <option value="reviews">Most reviewed</option>
            </select>
          </label>
        </div>

        {!found ? (
          <Status query={query} loading="Asking the kitchens what is cooking…" />
        ) : places.length ? (
          <ul className="place-list">{places.map((place) => <Place key={place._id} place={place} />)}</ul>
        ) : (
          <div className="status">
            <p>{keyword ? `Nobody here serves “${keyword}”${vegOnly ? " in a pure veg kitchen" : ""}. Try dosa, biryani or coffee.` : "No kitchens yet."}</p>
            <Link className="button quiet" to="/">See every kitchen</Link>
          </div>
        )}
        {user?.role === "admin" && <AddRestaurant />}
      </section>
    </>
  );
}
