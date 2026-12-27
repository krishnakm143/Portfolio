// Typical home portions. Real plates differ, so these are close guesses, not lab values.
export const FOODS = [
  {id: "roti", name: "Chapati (roti)", portion: "1 medium", kcal: 110, protein: 3, veg: true},
  {id: "paratha", name: "Paratha, plain", portion: "1 medium", kcal: 220, protein: 5, veg: true},
  {id: "aloo-paratha", name: "Aloo paratha", portion: "1 medium", kcal: 290, protein: 6, veg: true},
  {id: "chawal", name: "Rice (chawal)", portion: "1 bowl, 150 g", kcal: 195, protein: 4, veg: true},
  {id: "jeera-rice", name: "Jeera rice", portion: "1 bowl, 150 g", kcal: 240, protein: 4, veg: true},
  {id: "khichdi", name: "Khichdi", portion: "1 bowl, 200 g", kcal: 220, protein: 8, veg: true},
  {id: "dal", name: "Dal (lentils)", portion: "1 bowl, 150 g", kcal: 150, protein: 8, veg: true},
  {id: "chana", name: "Chickpeas (chana, chole)", portion: "1 bowl, 150 g", kcal: 220, protein: 10, veg: true},
  {id: "rajma", name: "Kidney beans (rajma)", portion: "1 bowl, 150 g", kcal: 200, protein: 10, veg: true},
  {id: "sambar", name: "Sambar", portion: "1 bowl, 150 g", kcal: 100, protein: 4, veg: true},
  {id: "sabzi", name: "Mixed vegetables (sabzi)", portion: "1 bowl, 150 g", kcal: 130, protein: 3, veg: true},
  {id: "aloo-sabzi", name: "Potato curry (aloo sabzi)", portion: "1 bowl, 150 g", kcal: 180, protein: 3, veg: true},
  {id: "palak-paneer", name: "Palak paneer", portion: "1 bowl, 150 g", kcal: 260, protein: 12, veg: true},
  {id: "paneer", name: "Paneer", portion: "100 g", kcal: 290, protein: 18, veg: true},
  {id: "tofu", name: "Tofu (soya paneer)", portion: "100 g", kcal: 120, protein: 13, veg: true},
  {id: "soya-chunks", name: "Soya chunks", portion: "50 g dry", kcal: 173, protein: 26, veg: true},
  {id: "sprouts", name: "Moong sprouts", portion: "1 bowl, 100 g", kcal: 60, protein: 6, veg: true},
  {id: "bhuna-chana", name: "Roasted chickpeas (bhuna chana)", portion: "1 handful, 30 g", kcal: 110, protein: 6, veg: true},
  {id: "egg", name: "Egg, boiled (anda)", portion: "1 large", kcal: 75, protein: 6, veg: false},
  {id: "egg-white", name: "Egg white (anda)", portion: "1 large", kcal: 17, protein: 4, veg: false},
  {id: "omelette", name: "Omelette", portion: "2 eggs", kcal: 200, protein: 13, veg: false},
  {id: "chicken-breast", name: "Chicken breast, grilled", portion: "100 g cooked", kcal: 165, protein: 31, veg: false},
  {id: "chicken-curry", name: "Chicken curry", portion: "1 bowl, 200 g", kcal: 290, protein: 25, veg: false},
  {id: "chicken-biryani", name: "Chicken biryani", portion: "1 plate, 300 g", kcal: 480, protein: 24, veg: false},
  {id: "fish", name: "Fish, grilled (machli)", portion: "100 g cooked", kcal: 130, protein: 24, veg: false},
  {id: "mutton-curry", name: "Mutton curry", portion: "1 bowl, 200 g", kcal: 350, protein: 25, veg: false},
  {id: "milk", name: "Milk, full cream (doodh)", portion: "1 glass, 250 ml", kcal: 160, protein: 8, veg: true},
  {id: "toned-milk", name: "Milk, toned (doodh)", portion: "1 glass, 250 ml", kcal: 120, protein: 8, veg: true},
  {id: "dahi", name: "Curd (dahi)", portion: "1 bowl, 150 g", kcal: 95, protein: 5, veg: true},
  {id: "chaas", name: "Buttermilk (chaas)", portion: "1 glass, 250 ml", kcal: 45, protein: 2, veg: true},
  {id: "lassi", name: "Lassi, sweet", portion: "1 glass, 250 ml", kcal: 210, protein: 6, veg: true},
  {id: "whey", name: "Whey protein", portion: "1 scoop, 30 g", kcal: 120, protein: 24, veg: true},
  {id: "peanuts", name: "Peanuts (moongfali)", portion: "1 handful, 30 g", kcal: 170, protein: 8, veg: true},
  {id: "peanut-butter", name: "Peanut butter", portion: "1 tablespoon, 16 g", kcal: 95, protein: 4, veg: true},
  {id: "almonds", name: "Almonds (badam)", portion: "10 almonds", kcal: 70, protein: 3, veg: true},
  {id: "banana", name: "Banana (kela)", portion: "1 medium", kcal: 105, protein: 1, veg: true},
  {id: "apple", name: "Apple (seb)", portion: "1 medium", kcal: 95, protein: 0, veg: true},
  {id: "oats", name: "Oats", portion: "40 g dry", kcal: 155, protein: 5, veg: true},
  {id: "poha", name: "Poha", portion: "1 plate, 200 g", kcal: 270, protein: 5, veg: true},
  {id: "upma", name: "Upma", portion: "1 plate, 200 g", kcal: 250, protein: 6, veg: true},
  {id: "idli", name: "Idli", portion: "2 idli", kcal: 120, protein: 4, veg: true},
  {id: "dosa", name: "Dosa, plain", portion: "1 medium", kcal: 170, protein: 4, veg: true},
  {id: "masala-dosa", name: "Masala dosa", portion: "1 medium", kcal: 330, protein: 7, veg: true},
  {id: "besan-chilla", name: "Besan chilla", portion: "1 medium", kcal: 140, protein: 6, veg: true},
  {id: "bread", name: "Brown bread", portion: "2 slices", kcal: 150, protein: 6, veg: true},
  {id: "samosa", name: "Samosa", portion: "1 large", kcal: 260, protein: 4, veg: true},
  {id: "chai", name: "Tea with milk and sugar (chai)", portion: "1 cup, 150 ml", kcal: 80, protein: 2, veg: true},
  {id: "ghee", name: "Ghee", portion: "1 teaspoon, 5 g", kcal: 45, protein: 0, veg: true}
];

// Every typed word has to start a word of the name, so "chana dal" is narrow and "ch" is wide.
export function searchFoods(text) {
  const typed = text.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!typed) return text.trim() ? [] : FOODS;
  const rank = new Map();
  for (const food of FOODS) {
    const words = `${food.name} ${food.id}`.toLowerCase().match(/[a-z0-9]+/g);
    if (typed.every(part => words.some(word => word.startsWith(part)))) rank.set(food, words[0].startsWith(typed[0]) ? 0 : 1);
  }
  return [...rank.keys()].sort((a, b) => rank.get(a) - rank.get(b));
}
