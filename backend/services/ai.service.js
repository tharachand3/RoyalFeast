const askAI = require("./groq");

const list = (value) => (Array.isArray(value) ? value.map(String).slice(0, 6) : []);

exports.generateDishDescription = async ({ name, category, price }) => {
  const answer = await askAI(`Describe this dish for a restaurant menu in India.
Dish: ${name}
Category: ${category || "Main course"}
Price in rupees: ${price || "unknown"}

Answer only with JSON:
{"description": "one sentence, at most 20 words", "tags": ["..."], "allergens": ["..."]}`);

  if (!answer.description) throw new Error("The answer has no description");
  return {
    description: String(answer.description).slice(0, 400),
    tags: list(answer.tags),
    allergens: list(answer.allergens),
  };
};
