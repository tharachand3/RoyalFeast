import { createBrowserRouter } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Restaurant from "./pages/Restaurant";
import Cart from "./pages/Cart";
import PaymentReturn from "./pages/PaymentReturn";
import Orders from "./pages/Orders";
import Order from "./pages/Order";
import Kitchen from "./pages/Kitchen";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Account from "./pages/Account";
import { ForgotPassword, ResetPassword } from "./pages/Password";
import NotFound from "./pages/NotFound";

export const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <NotFound crashed />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/restaurants/:id", element: <Restaurant /> },
      { path: "/cart", element: <Cart /> },
      { path: "/payment", element: <PaymentReturn /> },
      { path: "/orders", element: <Orders /> },
      { path: "/orders/:id", element: <Order /> },
      { path: "/kitchen", element: <Kitchen /> },
      { path: "/login", element: <Login /> },
      { path: "/signup", element: <Signup /> },
      { path: "/account", element: <Account /> },
      { path: "/forgot-password", element: <ForgotPassword /> },
      { path: "/reset-password/:token", element: <ResetPassword /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
