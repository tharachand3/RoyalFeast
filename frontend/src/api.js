// All calls to our server. RTK Query makes one React hook for each entry below,
// remembers the answers, and loads them again when a tag is marked as outdated.
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

// Cart changes answer with the new cart, so the page can show it at once.
const showNewCart = async (_, { dispatch, queryFulfilled }) => {
  try {
    const { data } = await queryFulfilled;
    dispatch(api.util.upsertQueryData("getCart", undefined, data.cart));
  } catch {
    // The component that made the change shows the error.
  }
};

const NEW_PERSON = ["User", "Cart", "Order", "Kitchen"];

const ask = fetchBaseQuery({ baseUrl: "/api/v1", timeout: 25_000 });

// A login can end while the tab stays open: a guest account is deleted after a
// day, or the password was changed elsewhere. 401 means "please log in", so the
// website asks again who is here and shows the right buttons.
const askAndNoticeLogout = async (args, store, options) => {
  const answer = await ask(args, store, options);
  if (answer.error?.status === 401) store.dispatch(api.util.invalidateTags(["User"]));
  return answer;
};

export const api = createApi({
  reducerPath: "api",
  baseQuery: askAndNoticeLogout,
  tagTypes: [...NEW_PERSON, "Restaurant", "Menu"],
  endpoints: (build) => ({
    getFeatures: build.query({ query: () => "/features", transformResponse: ({ features }) => features }),

    // ---- people
    getUser: build.query({
      query: () => "/users/session",
      transformResponse: ({ user }) => user,
      providesTags: ["User"],
    }),
    guestLogin: build.mutation({
      query: () => ({ url: "/users/guest", method: "POST", body: {} }),
      invalidatesTags: NEW_PERSON,
    }),
    login: build.mutation({
      query: (body) => ({ url: "/users/login", method: "POST", body }),
      invalidatesTags: NEW_PERSON,
    }),
    signup: build.mutation({
      query: (body) => ({ url: "/users/signup", method: "POST", body }),
      invalidatesTags: NEW_PERSON,
    }),
    logout: build.mutation({
      query: () => ({ url: "/users/logout", method: "POST", body: {} }),
      invalidatesTags: NEW_PERSON,
    }),
    updateProfile: build.mutation({
      query: (body) => ({ url: "/users/me/update", method: "PUT", body }),
      invalidatesTags: ["User"],
    }),
    updatePassword: build.mutation({
      query: (body) => ({ url: "/users/password/update", method: "PUT", body }),
    }),
    forgotPassword: build.mutation({
      query: (body) => ({ url: "/users/forgetPassword", method: "POST", body }),
    }),
    resetPassword: build.mutation({
      query: ({ token, ...body }) => ({ url: `/users/resetPassword/${token}`, method: "PATCH", body }),
      invalidatesTags: NEW_PERSON,
    }),

    // ---- restaurants and menus
    getRestaurants: build.query({
      query: (params) => ({ url: "/eats/stores", params }),
      transformResponse: ({ restaurants }) => restaurants,
      providesTags: ["Restaurant"],
    }),
    getRestaurant: build.query({
      query: (id) => `/eats/stores/${id}`,
      transformResponse: ({ data }) => data,
      providesTags: ["Restaurant"],
    }),
    addReview: build.mutation({
      query: ({ restaurantId, ...body }) => ({ url: `/eats/stores/${restaurantId}/reviews`, method: "POST", body }),
      invalidatesTags: ["Restaurant"],
    }),
    getMenu: build.query({
      query: (restaurantId) => `/eats/stores/${restaurantId}/menus`,
      transformResponse: ({ data }) => data.menu,
      providesTags: ["Menu"],
    }),

    // ---- cart and orders
    getCart: build.query({
      query: () => "/eats/cart/get-cart",
      transformResponse: ({ data }) => data,
      providesTags: ["Cart"],
    }),
    addToCart: build.mutation({
      query: (body) => ({ url: "/eats/cart/add-to-cart", method: "POST", body }),
      onQueryStarted: showNewCart,
      invalidatesTags: ["Cart"],
    }),
    setQuantity: build.mutation({
      query: (body) => ({ url: "/eats/cart/update-cart-item", method: "POST", body }),
      onQueryStarted: showNewCart,
    }),
    removeFromCart: build.mutation({
      query: (foodItemId) => ({ url: "/eats/cart/delete-cart-item", method: "DELETE", body: { foodItemId } }),
      onQueryStarted: showNewCart,
    }),
    checkout: build.mutation({
      query: (body) => ({ url: "/eats/orders/checkout", method: "POST", body }),
      // An error can also mean that something changed: sold out, or ordered in another tab.
      invalidatesTags: (result) => (result?.url ? [] : ["Cart", "Order", "Kitchen", "Menu"]),
    }),
    confirmPayment: build.mutation({
      query: (session_id) => ({ url: "/eats/orders/confirm", method: "POST", body: { session_id } }),
      invalidatesTags: ["Cart", "Order", "Kitchen", "Menu"],
    }),
    getOrders: build.query({
      query: () => "/eats/orders/me/myOrders",
      transformResponse: ({ orders }) => orders,
      providesTags: ["Order"],
    }),
    getOrder: build.query({
      query: (id) => `/eats/orders/${id}`,
      transformResponse: ({ order }) => order,
      providesTags: ["Order"],
    }),

    // ---- kitchen
    getKitchenOrders: build.query({
      query: () => "/kitchen/orders",
      transformResponse: ({ orders }) => orders,
      providesTags: ["Kitchen"],
    }),
    moveOrder: build.mutation({
      query: ({ id, from }) => ({ url: `/kitchen/orders/${id}/next`, method: "PATCH", body: { from } }),
      invalidatesTags: ["Kitchen", "Order"],
    }),

    // ---- admin
    addRestaurant: build.mutation({
      query: (body) => ({ url: "/eats/stores", method: "POST", body }),
      invalidatesTags: ["Restaurant"],
    }),
    deleteRestaurant: build.mutation({
      query: (id) => ({ url: `/eats/stores/${id}`, method: "DELETE" }),
      invalidatesTags: ["Restaurant"],
    }),
    addCategory: build.mutation({
      query: ({ restaurantId, category }) => ({ url: `/eats/stores/${restaurantId}/menus`, method: "POST", body: { category } }),
      invalidatesTags: ["Menu"],
    }),
    deleteCategory: build.mutation({
      query: ({ restaurantId, categoryId }) => ({ url: `/eats/stores/${restaurantId}/menus/${categoryId}`, method: "DELETE" }),
      invalidatesTags: ["Menu", "Restaurant"],
    }),
    addDish: build.mutation({
      query: ({ restaurantId, categoryId, ...body }) => ({ url: `/eats/stores/${restaurantId}/menus/${categoryId}/items`, method: "POST", body }),
      invalidatesTags: ["Menu", "Restaurant"],
    }),
    deleteDish: build.mutation({
      query: (id) => ({ url: `/eats/item/${id}`, method: "DELETE" }),
      invalidatesTags: ["Menu", "Restaurant"],
    }),
    writeWithAI: build.mutation({
      query: (body) => ({ url: "/ai/generate-food-ai", method: "POST", body }),
      transformResponse: ({ data }) => data,
    }),
  }),
});

export const {
  useGetFeaturesQuery,
  useGetUserQuery,
  useGuestLoginMutation,
  useLoginMutation,
  useSignupMutation,
  useLogoutMutation,
  useUpdateProfileMutation,
  useUpdatePasswordMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useGetRestaurantsQuery,
  useGetRestaurantQuery,
  useAddReviewMutation,
  useGetMenuQuery,
  useGetCartQuery,
  useAddToCartMutation,
  useSetQuantityMutation,
  useRemoveFromCartMutation,
  useCheckoutMutation,
  useConfirmPaymentMutation,
  useGetOrdersQuery,
  useGetOrderQuery,
  useGetKitchenOrdersQuery,
  useMoveOrderMutation,
  useAddRestaurantMutation,
  useDeleteRestaurantMutation,
  useAddCategoryMutation,
  useDeleteCategoryMutation,
  useAddDishMutation,
  useDeleteDishMutation,
  useWriteWithAIMutation,
} = api;

// The server's own sentence when there is one, otherwise a plain explanation.
export const messageOf = (error) =>
  error?.data?.message ||
  (error?.status === "TIMEOUT_ERROR"
    ? "The server is taking too long. Please try again."
    : "Could not reach the server. Check your internet and try again.");
