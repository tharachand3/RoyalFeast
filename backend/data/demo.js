// Sample data for the demo site. The restaurants, prices and reviews are made up.
// Each dish: [name, price, veg?, picture, description]
const V = true;
const N = false;

module.exports = [
  {
    name: "The Full Leaf",
    tagline: "Banana-leaf meals, refilled until you fold the leaf.",
    address: "East Main Street, Thanjavur",
    isVeg: V,
    image: "meals",
    coordinates: [79.1391, 10.7889],
    menu: {
      "On the leaf": [
        ["Full Meals", 140, V, "meals", "Rice, sambar, rasam, two poriyals, kootu, appalam and payasam."],
        ["Mini Meals", 95, V, "meals", "A smaller leaf: one rice, sambar, poriyal and curd."],
      ],
      "Variety rice": [
        ["Sambar Rice", 70, V, "sambar-rice", "Rice cooked soft with toor dal, drumstick and small onions."],
        ["Lemon Rice", 60, V, "lemon-rice", "Turmeric rice with peanuts, mustard and fresh lime."],
        ["Curd Rice", 55, V, "curd-rice", "Cool curd rice with pomegranate, ginger and curry leaves."],
      ],
      Sweets: [["Semiya Payasam", 45, V, "payasam", "Vermicelli in thick milk with cashews and raisins."]],
    },
    reviews: [
      ["Harini", 5, "The second helping of sambar came before I asked."],
      ["Joel", 4, "Good value for a full meal. Go before 1 pm."],
      ["Sadhana", 5, "Payasam was the best part. Not too sweet."],
    ],
  },
  {
    name: "Paper Roast",
    tagline: "Dosas longer than the plate.",
    address: "South Rampart, Thanjavur",
    isVeg: V,
    image: "masala-dosa",
    coordinates: [79.1335, 10.7831],
    menu: {
      Dosa: [
        ["Masala Dosa", 80, V, "masala-dosa", "Crisp roast with potato masala, sambar and two chutneys."],
        ["Ghee Podi Dosa", 95, V, "masala-dosa", "Brushed with ghee and spicy gunpowder."],
      ],
      Tiffin: [
        ["Idli (3)", 45, V, "idli", "Steamed to order, with sambar and coconut chutney."],
        ["Medu Vada (2)", 50, V, "vada", "Crisp outside, soft inside, with pepper and coconut."],
        ["Ven Pongal", 65, V, "pongal", "Rice and moong dal with ghee, pepper and cashews."],
        ["Poori Masala", 70, V, "poori", "Three puffed pooris with potato masala."],
      ],
      Hot: [["Filter Coffee", 30, V, "filter-coffee", "Strong decoction, hot milk, served in a davara."]],
    },
    reviews: [
      ["Vignesh", 5, "Dosa stayed crisp all the way to the hostel."],
      ["Anitha", 4, "Ask for extra podi. Coffee could be hotter."],
      ["Farhan", 5, "Pongal like home on a Sunday."],
      ["Divya", 4, "Quick delivery, chutney packed separately."],
    ],
  },
  {
    name: "Dum & Done",
    tagline: "One sealed pot, opened at your door.",
    address: "Medical College Road, Thanjavur",
    isVeg: N,
    image: "chicken-biryani",
    coordinates: [79.1109, 10.7583],
    menu: {
      Biryani: [
        ["Chicken Biryani", 190, N, "chicken-biryani", "Seeraga samba rice, slow cooked with chicken and mint."],
        ["Mutton Biryani", 270, N, "mutton-biryani", "Tender mutton, whole spices, one boiled egg."],
        ["Egg Biryani", 140, N, "egg-biryani", "Two masala eggs under spiced samba rice."],
        ["Veg Biryani", 130, V, "veg-biryani", "Carrot, beans and peas with fried onions."],
      ],
      "On the side": [
        ["Chicken 65", 150, N, "chicken-65", "Fried twice, with curry leaves and green chilli."],
        ["Onion Raita", 25, V, "curd-rice", "Thick curd with sliced onion and coriander."],
      ],
    },
    reviews: [
      ["Karthik", 5, "Proper samba rice, not basmati. Finally."],
      ["Nivetha", 3, "Taste is great but it arrived late."],
      ["Imran", 5, "Mutton falls off the bone."],
      ["Sneha", 4, "Portion is enough for two small eaters."],
      ["Arun", 5, "Order the 65 with it. Trust me."],
    ],
  },
  {
    name: "Malabar Layers",
    tagline: "Parottas with more layers than your assignments.",
    address: "Trichy Road, Thanjavur",
    isVeg: N,
    image: "parotta",
    coordinates: [79.1204, 10.7702],
    menu: {
      Parotta: [
        ["Parotta (2)", 50, V, "parotta", "Flaky, hand-beaten, with vegetable salna."],
        ["Chicken Kothu Parotta", 140, N, "kothu-parotta", "Chopped on the hot plate with egg, chicken and salna."],
        ["Egg Kothu Parotta", 110, N, "kothu-parotta", "The late-night classic, extra pepper on request."],
      ],
      Curry: [
        ["Chicken Curry", 160, N, "chicken-curry", "Roasted coconut and coriander gravy."],
        ["Egg Curry", 95, N, "egg-curry", "Two eggs in onion and tomato gravy."],
        ["Fish Fry", 180, N, "fish-fry", "Marinated overnight, shallow fried, with lime."],
      ],
    },
    reviews: [
      ["Prakash", 5, "You can hear them making the kothu on the phone."],
      ["Lakshmi", 4, "Salna is spicy. Keep water ready."],
      ["Ben", 4, "Soft parottas even after 30 minutes."],
    ],
  },
  {
    name: "Tandoor Lane",
    tagline: "Butter naan, smoky paneer, no shortcuts.",
    address: "New Bus Stand Road, Thanjavur",
    isVeg: N,
    image: "paneer-butter-masala",
    coordinates: [79.1176, 10.7521],
    menu: {
      Breads: [
        ["Butter Naan", 45, V, "naan", "Straight from the clay oven, brushed with butter."],
        ["Garlic Naan", 55, V, "naan", "With roasted garlic and coriander."],
      ],
      Curry: [
        ["Paneer Butter Masala", 180, V, "paneer-butter-masala", "Soft paneer in tomato, butter and cashew gravy."],
        ["Dal Tadka", 120, V, "dal-tadka", "Yellow dal finished with ghee, garlic and red chilli."],
      ],
      Tandoor: [["Tandoori Chicken (half)", 240, N, "tandoori-chicken", "Yoghurt and Kashmiri chilli, charred at the edges."]],
    },
    reviews: [
      ["Ritika", 4, "Paneer was fresh and soft."],
      ["Gokul", 3, "Naan gets chewy if you wait. Eat at once."],
      ["Mary", 5, "Dal tadka is better than the paneer, honestly."],
    ],
  },
  {
    name: "Midnight Noodles",
    tagline: "Open when the hostel mess is not.",
    address: "Vallam, Thanjavur",
    isVeg: N,
    image: "noodles",
    coordinates: [79.0609, 10.7209],
    menu: {
      Noodles: [
        ["Veg Hakka Noodles", 110, V, "noodles", "High flame, spring onion, crunchy cabbage."],
        ["Chicken Noodles", 140, N, "noodles", "With shredded chicken and egg."],
      ],
      Rice: [
        ["Veg Fried Rice", 105, V, "fried-rice", "Long grain rice with beans, carrot and pepper."],
        ["Egg Fried Rice", 120, N, "fried-rice", "Two eggs scrambled into the wok."],
      ],
      Starters: [
        ["Gobi Manchurian", 115, V, "gobi-manchurian", "Crisp cauliflower in a dark garlic sauce."],
        ["Chilli Chicken", 160, N, "chilli-chicken", "With capsicum, onion and green chilli."],
      ],
    },
    reviews: [
      ["Yashwin", 5, "Saved us during hackathon night."],
      ["Keerthi", 4, "Gobi is crisp even after delivery."],
      ["Dinesh", 4, "Ask for less oil and it is perfect."],
      ["Roshni", 3, "Good noodles, small box."],
    ],
  },
  {
    name: "Second Filter",
    tagline: "The coffee you order after the coffee.",
    address: "Gandhiji Road, Thanjavur",
    isVeg: V,
    image: "filter-coffee",
    coordinates: [79.1368, 10.7812],
    menu: {
      Hot: [
        ["Degree Coffee", 35, V, "filter-coffee", "First decoction with full-cream milk."],
        ["Masala Tea", 25, V, "masala-tea", "Ginger, cardamom and a little pepper."],
      ],
      "To dip": [
        ["Banana Bajji (3)", 40, V, "banana-bajji", "Raw banana in a crisp gram-flour coat."],
        ["Samosa (2)", 40, V, "samosa", "Potato and peas, with mint chutney."],
      ],
    },
    reviews: [
      ["Shruthi", 5, "Coffee arrives hot. I do not know how."],
      ["Manoj", 4, "Bajji and rain, enough said."],
    ],
  },
  {
    name: "Ghee & Jaggery",
    tagline: "Sweets in small boxes, for no reason at all.",
    address: "West Main Street, Thanjavur",
    isVeg: V,
    image: "halwa",
    coordinates: [79.1302, 10.7894],
    menu: {
      Sweets: [
        ["Wheat Halwa (100 g)", 70, V, "halwa", "Glossy, slow stirred, made with real ghee."],
        ["Rava Kesari", 45, V, "kesari", "Semolina, saffron colour, cashews and raisins."],
        ["Gulab Jamun (2)", 50, V, "gulab-jamun", "Soft khoya balls in cardamom syrup."],
        ["Palada Payasam", 60, V, "payasam", "Rice flakes in slowly reduced milk."],
      ],
    },
    reviews: [
      ["Aishwarya", 5, "The halwa melts. Dangerous shop."],
      ["Naveen", 5, "Took a box home for Pongal holidays."],
      ["Celin", 4, "Jamun could use less syrup."],
    ],
  },
];
