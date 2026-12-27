/** Что показать, когда угадан секрет. */
type Effect =
  | { kind: "run"; image: string; move: "run" | "hop"; count?: number }
  | { kind: "rain"; images: readonly string[] }
  | { kind: "letters" }
  | { kind: "seesaw" };

export const EFFECTS: Readonly<Record<string, Effect>> = {
  secret_goose: { kind: "run", image: "secret_goose", move: "run" },
  secret_meow: { kind: "run", image: "secret_meow", move: "run" },
  secret_ribbit: { kind: "run", image: "secret_ribbit", move: "hop" },
  secret_cheremsha: { kind: "run", image: "meme_cheremsha", move: "hop" },
  secret_shark: { kind: "run", image: "meme_shark", move: "run" },
  secret_beaver: { kind: "run", image: "meme_beaver", move: "run" },
  secret_crab: { kind: "run", image: "meme_crab", move: "hop", count: 5 },
  secret_cats: {
    kind: "rain",
    images: ["meme_happy_cat", "meme_box", "meme_banana_cat", "meme_bread", "meme_longcat", "meme_wizard", "meme_cat_cry", "secret_meow"],
  },
  secret_matrix: { kind: "letters" },
  secret_67: { kind: "seesaw" },
};

/** Через столько всё исчезает само. */
export const EFFECT_MS = 4600;
