export const TECHNIQUES = [
  { name: "One finger", note: "Careful. Respectful.", power: 1, cost: 0 },
  { name: "Two fingers", note: "Twice the finger.", power: 3, cost: 60 },
  { name: "Whole hand", note: "Now you are committed.", power: 10, cost: 700 },
  { name: "Fingernails", note: "His back leg starts going.", power: 45, cost: 9_000 },
  { name: "Grooming brush", note: "Enough fluff for a second cat.", power: 240, cost: 120_000 },
  { name: "Both hands", note: "Everything he ever wanted.", power: 1_500, cost: 1_800_000 },
] as const;

export const TOYS = [
  { id: "wool", name: "Wool ball", note: "He won’t chase it. He’ll watch it.", cost: 15, rate: 1 },
  { id: "wand", name: "Feather wand", note: "Ignored until you put it down.", cost: 120, rate: 5 },
  { id: "box", name: "Cardboard box", note: "Better than what came in it.", cost: 1_300, rate: 40 },
  { id: "post", name: "Sisal post", note: "He still prefers the sofa.", cost: 14_000, rate: 250 },
  { id: "blanket", name: "Fleece blanket", note: "It was yours until just now.", cost: 160_000, rate: 1_500 },
  { id: "lights", name: "String lights", note: "He has checked every bulb.", cost: 2_000_000, rate: 10_000 },
] as const;

export type ToyId = (typeof TOYS)[number]["id"];

export const RIBBONS = [
  { id: "scratch", name: "First contact", note: "Scratch him once." },
  { id: "name", name: "First-name terms", note: "Give him a name." },
  { id: "mittens", name: "Not the mittens", note: "Touch a paw. He will object." },
  { id: "biscuits", name: "Biscuits", note: "Keep scratching until he melts." },
  { id: "toy", name: "Housewarming", note: "Buy him a toy." },
  { id: "million", name: "Purr millionaire", note: "Have a million purrs at once." },
  { id: "trained", name: "Fully trained", note: "Learn every way to scratch him." },
  { id: "spoiled", name: "Spoiled", note: "Own one of every toy." },
  { id: "nap", name: "Cat nap", note: "Let him sleep on it." },
  { id: "nine", name: "Nine naps", note: "One for each life." },
] as const;

export type RibbonId = (typeof RIBBONS)[number]["id"];

export interface Save {
  purrs: number;
  technique: number;
  toys: Record<ToyId, number>;
  muted: boolean;
  /** The cabinet is folded down to its narrow side. */
  tucked: boolean;
  name: string;
  ribbons: RibbonId[];
  /** Each nap starts everything over and doubles every purr for good. */
  naps: number;
  /** When this was last stored, in ms. 0 if it never was. */
  seen: number;
}

export const fresh = (): Save => ({ purrs: 0, technique: 0, toys: { wool: 0, wand: 0, box: 0, post: 0, blanket: 0, lights: 0 }, muted: false, tucked: false, name: "", ribbons: [], naps: 0, seen: 0 });

export const toyCost = (id: ToyId, owned: number) => Math.ceil(TOYS.find((t) => t.id === id)!.cost * 1.15 ** owned);
export const boost = (save: Save) => 2 ** save.naps;
export const perSecond = (save: Save) => boost(save) * TOYS.reduce((sum, t) => sum + t.rate * save.toys[t.id], 0);
/** What one scratch is worth, with the technique he knows or any other. */
export const power = (save: Save, technique = save.technique) => TECHNIQUES[technique].power * boost(save);

const AWAY_SECONDS = 8 * 3_600;

/** What his toys purred up since the save was stored. A quick reload, a clock set back or a save with no date earns nothing. */
export function away(save: Save, now: number) {
  const seconds = save.seen ? (now - save.seen) / 1_000 : 0;
  return seconds < 60 ? 0 : perSecond(save) * Math.min(seconds, AWAY_SECONDS);
}

/** What one more of a toy costs him now, what it adds, and how to say so. */
export function offer(save: Save, toy: (typeof TOYS)[number]) {
  const owned = save.toys[toy.id];
  const cost = toyCost(toy.id, owned);
  const rate = toy.rate * boost(save);
  return { owned, cost, rate, can: save.purrs >= cost, label: `${toy.name}, ${format(cost)} purrs. Adds ${format(rate)} a second. You have ${owned}.` };
}

const UNITS = [["day", 86_400], ["hour", 3_600], ["minute", 60], ["second", 1]] as const;

/** How long his toys need to purr up the rest of a price. Null if they never will. */
export function wait(save: Save, cost: number): string | null {
  const seconds = Math.ceil((cost - save.purrs) / perSecond(save));
  if (!Number.isFinite(seconds)) return null;
  const [unit, size] = UNITS.find(([, length]) => seconds >= length) ?? UNITS[3];
  return new Intl.NumberFormat("en-US", { style: "unit", unit, unitDisplay: "long" }).format(Math.ceil(seconds / size));
}

/** Returns the save after buying, or null if he can't afford it. */
export function buyToy(save: Save, id: ToyId): Save | null {
  const cost = toyCost(id, save.toys[id]);
  if (save.purrs < cost) return null;
  return { ...save, purrs: save.purrs - cost, toys: { ...save.toys, [id]: save.toys[id] + 1 } };
}

export function learnNext(save: Save): Save | null {
  const next = TECHNIQUES[save.technique + 1];
  if (!next || save.purrs < next.cost) return null;
  return { ...save, purrs: save.purrs - next.cost, technique: save.technique + 1 };
}

/** He has nine lives, and a nap in each. */
export const NAPS = 9;

/** The price of his next nap. Null until he is fully trained, and after the last one. */
export const napCost = (save: Save) => (save.technique === TECHNIQUES.length - 1 && save.naps < NAPS ? 20_000_000 * 4 ** save.naps : null);

/** He wakes up as if you had never met. Only his name, his ribbons and your settings stay. */
export function takeNap(save: Save): Save | null {
  const cost = napCost(save);
  if (cost === null || save.purrs < cost) return null;
  const { muted, tucked, name, ribbons, naps } = save;
  return { ...fresh(), muted, tucked, name, ribbons, naps: naps + 1 };
}

/** Ribbons he has just won: any the save now shows, plus one that can only be seen as it happens. */
export function newRibbons(save: Save, happened?: RibbonId): RibbonId[] {
  const won: Partial<Record<RibbonId, boolean>> = {
    scratch: save.purrs > 0,
    toy: TOYS.some((t) => save.toys[t.id] > 0),
    million: save.purrs >= 1_000_000,
    trained: save.technique === TECHNIQUES.length - 1,
    spoiled: TOYS.every((t) => save.toys[t.id] > 0),
    nap: save.naps > 0,
    nine: save.naps === NAPS,
  };
  return RIBBONS.map((b) => b.id).filter((id) => (won[id] || id === happened) && !save.ribbons.includes(id));
}

/** Counted in code points, so a plain emoji is never cut in half. */
export const shortName = (name: string) => [...name].slice(0, 16).join("");

/** localStorage can hold anything, so every field is checked and a bad one falls back to its default. */
export function parseSave(raw: string | null): Save {
  const save = fresh();
  let data: Partial<Record<keyof Save, unknown>> | null;
  try {
    data = JSON.parse(raw ?? "null");
  } catch {
    return save;
  }
  if (!data || typeof data !== "object") return save;
  const amount = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  save.purrs = amount(data.purrs);
  save.technique = Math.min(Math.floor(amount(data.technique)), TECHNIQUES.length - 1);
  save.muted = data.muted === true;
  save.tucked = data.tucked === true;
  save.naps = Math.min(Math.floor(amount(data.naps)), NAPS);
  save.seen = amount(data.seen);
  const toys = (data.toys ?? {}) as Partial<Record<ToyId, unknown>>;
  for (const t of TOYS) save.toys[t.id] = Math.min(Math.floor(amount(toys[t.id])), 1_000);
  if (typeof data.name === "string") save.name = shortName(data.name.trim());
  const kept: unknown[] = Array.isArray(data.ribbons) ? data.ribbons : [];
  save.ribbons = RIBBONS.map((b) => b.id).filter((id) => kept.includes(id));
  // Anything earned before there were ribbons is handed over here, without a fuss.
  save.ribbons.push(...newRibbons(save));
  return save;
}

/** 9876 but 12,345. On the wall, a four-figure comma would hang right behind his ear. */
export const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0, useGrouping: "min2" });
const tenth = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumSignificantDigits: 3 });
export const format = (n: number) => (n >= 100_000 ? short : n < 100 ? tenth : whole).format(n);
