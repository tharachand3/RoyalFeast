import { Link } from "react-router-dom";
import "../styles/leaf.css";

// Where the dishes sit on the leaf, as [left %, top %], for 1 to 8 dishes.
const SPOTS = [
  [[55, 50]],
  [[38, 50], [69, 50]],
  [[31, 50], [56, 50], [81, 50]],
  [[40, 29], [70, 28], [40, 72], [70, 73]],
  [[33, 31], [58, 27], [83, 28], [45, 73], [71, 74]],
  [[32, 31], [57, 27], [82, 28], [32, 70], [57, 74], [82, 73]],
  [[37, 29], [61, 26], [84, 28], [25, 64], [45, 74], [65, 75], [85, 74]],
  [[28, 33], [48, 27], [68, 26], [88, 28], [28, 68], [48, 74], [68, 75], [88, 73]],
];
const SIZE = [42, 30, 25, 23, 22, 22, 19.5, 18.5];

function Dish({ dish, spot, size, order }) {
  const picture = <img src={dish.image} alt={dish.name} width="200" height="200" />;
  return (
    <li
      className="leaf-dish"
      style={{ left: `${spot[0]}%`, top: `${spot[1]}%`, width: `${size}%`, animationDelay: `${order * 60}ms` }}
    >
      {dish.to ? <Link to={dish.to} title={dish.title}>{picture}</Link> : picture}
      {dish.quantity > 1 && <span className="leaf-count" aria-label={`${dish.quantity} portions`}>{dish.quantity}</span>}
    </li>
  );
}

// The banana leaf with dishes on it. It is the cart, the bill and the welcome.
export default function LeafTray({ dishes, label, empty }) {
  const shown = dishes.slice(0, dishes.length > 8 ? 7 : 8);
  const places = dishes.length > 8 ? 8 : shown.length;
  const more = dishes.length - shown.length;

  return (
    <div className="leaf">
      <ul aria-label={label}>
        {shown.map((dish, index) => (
          <Dish key={dish.id} dish={dish} spot={SPOTS[places - 1][index]} size={SIZE[places - 1]} order={index} />
        ))}
        {more > 0 && (
          <li className="leaf-dish leaf-more" style={{ left: "88%", top: "73%", width: "15%" }}>+{more}</li>
        )}
      </ul>
      {!dishes.length && empty && <p className="leaf-empty">{empty}</p>}
    </div>
  );
}
