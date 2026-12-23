const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export const rupees = (amount) => money.format(amount).replace(/\.00$/, "");

export const time = (date) => new Date(date).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export const day = (date) => new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
