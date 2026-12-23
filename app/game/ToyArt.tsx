import type { ToyId } from "./economy";

/** A drawing from public/art. Change them in art/draw.mjs, then run it. */
export function Art({ name, className }: { name: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- small static SVGs, nothing for the image optimiser to do
  return <img src={`/art/${name}.svg`} alt="" draggable={false} className={className} />;
}

/** One drawing per toy, used both on the shelf and on the bench. Every toy stands on the bottom edge. */
export function ToyArt({ id }: { id: ToyId }) {
  return (
    <span className="toy-art">
      <Art name={id} />
      {id === "wand" && <Art name="feathers" className="toy-sway" />}
    </span>
  );
}

/** The string lights as they hang across the whole wall: a wider wall gets more of them, not bigger ones. Three sets of bulbs take turns to glow. */
export function Garland() {
  return (
    <span className="garland">
      {["garland", "glow-0", "glow-1", "glow-2"].map((name, i) => (
        <span key={name} className={i ? "glow" : undefined} style={{ backgroundImage: `url("/art/${name}.svg")` }} />
      ))}
    </span>
  );
}
