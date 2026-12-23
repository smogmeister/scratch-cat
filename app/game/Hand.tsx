"use client";

import { gsap } from "gsap";
import { useEffect, useImperativeHandle, useRef } from "react";
import { Art } from "./ToyArt";

/** Index, middle, ring and little finger: where each leaves the glove and how wide it is, in % of the hand, then its reach and lean. */
const FINGERS = [
  { left: 30, top: 56.8, width: 21.4, reach: 1, lean: -7 },
  { left: 43.6, top: 54.2, width: 22, reach: 1.07, lean: -2 },
  { left: 57.1, top: 55.3, width: 21.4, reach: 1.02, lean: 3 },
  { left: 70, top: 58.9, width: 18.4, reach: 0.93, lean: 10 },
];

/** The hand grows with the technique: one finger, two, all of them, nails, then a brush. */
export function HandArt({ technique }: { technique: number }) {
  const holding = technique === 4;
  const out = holding ? 0 : technique === 0 ? 1 : technique === 1 ? 2 : 4;
  return (
    <span className="hand-art" aria-hidden="true">
      <Art name="brush" className={holding ? "hand-brush" : "hand-brush hand-brush-away"} />
      {FINGERS.map((f, i) => (
        <span key={f.left} className="finger-slot" style={{ left: `${f.left}%`, top: `${f.top}%`, width: `${f.width}%`, rotate: `${f.lean}deg` }}>
          {/* A folded finger is one seen end on: it shortens behind its knuckle. */}
          <span className="finger-reach" style={{ transform: `scaleY(${i < out ? f.reach : 0.1})`, transitionDelay: `${i * 30}ms` }}>
            <span className="finger">
              <Art name="finger" />
              <Art name="finger-nails" className={technique === 3 ? "nails" : "nails nails-off"} />
            </span>
          </span>
        </span>
      ))}
      <Art name="palm" className="hand-palm" />
    </span>
  );
}

export interface HandHandle {
  move(x: number, y: number, over: boolean): void;
  scratch(): void;
  hide(): void;
}

/** Replaces the cursor over the cat. GSAP owns the wrapper and the curl; CSS owns which fingers are out. */
export function Hand({ technique, ref }: { technique: number; ref: React.Ref<HandHandle> }) {
  const root = useRef<HTMLDivElement>(null);
  const api = useRef<HandHandle | null>(null);

  useEffect(() => {
    const el = root.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.set(el, { autoAlpha: 0, scale: 0.9 });
    const x = gsap.quickTo(el, "x", { duration: 0.11, ease: "power2.out" });
    const y = gsap.quickTo(el, "y", { duration: 0.11, ease: "power2.out" });
    const tilt = gsap.quickTo(el, "rotation", { duration: 0.45, ease: "power3.out" });
    let shown = false;
    let lastX = 0;
    const show = (on: boolean) => {
      if (on === shown) return;
      shown = on;
      gsap.to(el, { autoAlpha: on ? 1 : 0, scale: on ? 1 : 0.9, duration: on ? 0.16 : 0.12, ease: "power2.out", overwrite: "auto" });
    };
    api.current = {
      move(px, py, over) {
        if (over && !shown) {
          x(px, px);
          y(py, py);
        } else {
          x(px);
          y(py);
        }
        if (!calm) tilt(gsap.utils.clamp(-16, 16, (px - lastX) * 0.9) - 8);
        lastX = px;
        show(over);
      },
      scratch() {
        if (calm) return;
        el.querySelectorAll(".hand-one").forEach((hand, h) => {
          gsap.fromTo(hand.querySelectorAll(".finger"), { y: 0 }, { y: 9, duration: 0.07, stagger: 0.018, delay: h * 0.05, repeat: 1, yoyo: true, ease: "sine.inOut", overwrite: true });
          gsap.fromTo(hand, { y: 0 }, { y: 7, duration: 0.07, delay: h * 0.05, repeat: 1, yoyo: true, ease: "sine.inOut", overwrite: true });
        });
      },
      hide: () => show(false),
    };
    return () => gsap.killTweensOf([el, ...el.querySelectorAll(".finger, .hand-one")]);
  }, []);

  useImperativeHandle(ref, () => ({
    move: (x, y, over) => api.current?.move(x, y, over),
    scratch: () => api.current?.scratch(),
    hide: () => api.current?.hide(),
  }), []);

  return (
    <div ref={root} className="hand" data-both={technique === 5 || undefined}>
      <div className="hand-one"><HandArt technique={technique === 5 ? 2 : technique} /></div>
      {technique === 5 && <div className="hand-one hand-two"><HandArt technique={2} /></div>}
    </div>
  );
}
