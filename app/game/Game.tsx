"use client";

import { gsap } from "gsap";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createCat, type Cat } from "./cat";
import { away as earnedAway, boost, buyToy, format, fresh, learnNext, newRibbons, parseSave, perSecond, power, RIBBONS, takeNap, TECHNIQUES, toyCost, TOYS, wait, type RibbonId, type Save, type ToyId } from "./economy";
import { Hand, type HandHandle } from "./Hand";
import { Score } from "./Score";
import { Shop } from "./Shop";
import { createSound, type Sound } from "./sound";
import { Art, Garland, ToyArt } from "./ToyArt";

const SAVE_KEY = "good-boy";
const BLISS_SECONDS = 10;
/** Pixels of rubbing that count as one scratch, and the fastest rubbing can score. */
const STROKE = 44;
const STROKE_GAP = 85;

const moodFor = (purr: number) => (purr > 0.75 ? "Melting" : purr > 0.45 ? "Purring" : purr > 0.15 ? "Tolerating you" : "Unimpressed");

/** Something to tell you, on the bench for a moment. */
interface News {
  line: string;
  side: string;
  ribbon?: RibbonId;
  /** The answer to pressing something too soon. Only the last one counts. */
  tooSoon?: boolean;
}

interface View extends Save {
  mood: string;
  bliss: boolean;
  met: boolean;
}

export function Game() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const touch = useRef<HTMLButtonElement>(null);
  const bench = useRef<HTMLDivElement>(null);
  const hand = useRef<HandHandle>(null);
  const cat = useRef<Cat | null>(null);
  const sound = useRef<Sound | null>(null);
  const save = useRef<Save>(fresh());
  const feel = useRef({ purr: 0, bliss: 0, rest: 0, scratches: 0 });
  const drag = useRef({ on: false, x: 0, y: 0, travel: 0, last: 0 });
  const [view, setView] = useState<View>(() => ({ ...fresh(), mood: "Unimpressed", bliss: false, met: false }));

  const [news, setNews] = useState<News[]>([]);
  const [asleep, setAsleep] = useState(false);
  const [naming, setNaming] = useState(false);
  /** Only a press slides the cabinet. A saved game opens with it already how you left it. */
  const [sliding, setSliding] = useState(false);

  const sync = useCallback((happened?: RibbonId) => {
    const f = feel.current;
    const ribbons = newRibbons(save.current, happened);
    if (ribbons.length) {
      save.current = { ...save.current, ribbons: [...save.current.ribbons, ...ribbons] };
      setNews((queue) => [...queue, ...ribbons.map((id) => ({ line: RIBBONS.find((r) => r.id === id)!.name, side: "New ribbon", ribbon: id }))]);
    }
    setView({ ...save.current, purrs: save.current.purrs, mood: moodFor(f.purr), bliss: f.bliss > 0, met: f.scratches >= 4 });
  }, []);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const c = (cat.current = createCat(canvas.current!, bench.current!, calm));
    const s = (sound.current = createSound());
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(SAVE_KEY);
    } catch {
      // Storage is blocked: the game still runs, it just won't remember.
    }
    save.current = parseSave(stored);
    const earned = earnedAway(save.current, Date.now());
    if (earned > 0) {
      save.current.purrs += earned;
      setNews((queue) => [...queue, { line: "While you were out", side: `+${format(Math.floor(earned))} purrs` }]);
    }
    s.setMuted(save.current.muted);
    c.enter();
    sync();

    const store = () => {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save.current, seen: Date.now() }));
      } catch {
        // Same: nothing to do if storage is blocked or full.
      }
    };

    let last = performance.now();
    let sinceSync = 0;
    let sinceStore = 0;
    const tick = () => {
      // Real elapsed time, so toys keep earning while the tab is in the background.
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      const f = feel.current;
      save.current.purrs += perSecond(save.current) * dt;
      f.rest += dt;
      if (f.bliss > 0) {
        f.bliss -= dt;
        if (f.bliss <= 0) {
          f.bliss = 0;
          f.purr = 0.4;
          c.setBliss(false);
        }
      } else if (f.rest > 0.6) f.purr = Math.max(0, f.purr - 0.07 * dt);
      c.setPurr(f.purr);
      s.setPurr(f.purr);
      if ((sinceSync += dt) > 0.12) {
        sinceSync = 0;
        sync();
      }
      if ((sinceStore += dt) > 3) {
        sinceStore = 0;
        store();
      }
    };
    gsap.ticker.add(tick);
    const onVisibility = () => {
      s.setHidden(document.hidden);
      if (document.hidden) store();
    };
    // Closed while hidden, the purrs are as old as the last store. A new time beside them would lose the hours between.
    const onPageHide = () => {
      if (!document.hidden) store();
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      store();
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
      gsap.ticker.remove(tick);
      c.destroy();
      s.close();
    };
  }, [sync]);

  // News takes turns on the bench.
  const latest = news[0];
  useEffect(() => {
    if (!latest) return;
    const timer = setTimeout(() => setNews((queue) => queue.slice(1)), 3500);
    return () => clearTimeout(timer);
  }, [latest]);

  function scratch(x: number, y: number, warmth: number) {
    const c = cat.current;
    const zone = c?.zoneAt(x, y);
    if (!c || !zone) return;
    const f = feel.current;
    const gain = power(save.current) * (f.bliss > 0 ? 2 : 1);
    save.current.purrs += gain;
    f.scratches++;
    f.rest = 0;
    sound.current?.scratch();
    hand.current?.scratch();
    c.scratch(x, y, `+${format(gain)}`, f.bliss > 0);
    if (f.bliss > 0) return;
    if (zone.startsWith("paw")) sync("mittens");
    f.purr = Math.min(1, f.purr + warmth);
    if (f.purr >= 1) {
      f.bliss = BLISS_SECONDS;
      c.setBliss(true);
      sound.current?.rise();
      sync("biscuits");
    }
  }

  function at(e: React.PointerEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    const { x, y } = at(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { on: true, x, y, travel: 0, last: performance.now() };
    hand.current?.move(x, y, !!cat.current?.zoneAt(x, y));
    cat.current?.move(x, y, 0, 0, true);
    scratch(x, y, 0.026);
  }

  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const { x, y } = at(e);
    const d = drag.current;
    const over = !!cat.current?.zoneAt(x, y);
    e.currentTarget.style.cursor = over ? "none" : "default";
    cat.current?.move(x, y, x - d.x, y - d.y, d.on);
    hand.current?.move(x, y, over);
    if (d.on) {
      d.travel += Math.hypot(x - d.x, y - d.y);
      const now = performance.now();
      if (d.travel > STROKE && now - d.last > STROKE_GAP) {
        d.travel = 0;
        d.last = now;
        scratch(x, y, 0.014);
      }
    }
    d.x = x;
    d.y = y;
  }

  function release(e: React.PointerEvent<HTMLButtonElement>) {
    drag.current.on = false;
    sound.current?.wake();
    if (e.pointerType !== "mouse") away();
  }

  function away() {
    if (drag.current.on) return;
    cat.current?.leave();
    hand.current?.hide();
  }

  /** Pointers score on press; a click with no pointer behind it is the keyboard or a screen reader. */
  function onClick(e: React.MouseEvent) {
    if (e.detail !== 0 || !cat.current) return;
    const { x, y } = cat.current.spot();
    hand.current?.move(x, y, true);
    scratch(x, y, 0.026);
  }

  /** Pressed before he has purred enough: the bench says how far off it is, ahead of any other news. */
  function tooSoon(cost: number) {
    const more = Math.ceil(cost - save.current.purrs);
    const left = wait(save.current, cost);
    const answer = { line: `${format(more)} more ${more === 1 ? "purr" : "purrs"}`, side: left ? `Ready in ${left}` : "Give him a scratch", tooSoon: true };
    setNews((queue) => [answer, ...queue.filter((n) => !n.tooSoon)]);
  }

  function learn() {
    const next = learnNext(save.current);
    if (!next) {
      const wanted = TECHNIQUES[save.current.technique + 1];
      if (wanted) tooSoon(wanted.cost);
      return;
    }
    save.current = next;
    sound.current?.wake();
    sound.current?.rise();
    sync();
  }

  function buy(id: ToyId) {
    const next = buyToy(save.current, id);
    if (!next) return tooSoon(toyCost(id, save.current.toys[id]));
    save.current = next;
    sound.current?.wake();
    sound.current?.knock();
    sync();
    requestAnimationFrame(() => {
      // Where it will come to rest, not where it is on its way down.
      const toy = document.querySelector<HTMLElement>(`[data-toy="${id}"]`);
      if (toy) cat.current?.glanceAt(toy.offsetLeft + toy.offsetWidth / 2, toy.offsetTop + toy.offsetHeight / 2);
    });
  }

  /** The room closes in on him, everything starts over in the dark, and he climbs back up as if nothing happened. */
  async function nap() {
    if (asleep || !takeNap(save.current)) return;
    sound.current?.wake();
    setAsleep(true);
    feel.current = { purr: 0, bliss: 0, rest: 0, scratches: 0 };
    cat.current?.setBliss(false);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dark = stage.current!.animate(
      calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ clipPath: "circle(110% at 50% 62%)" }, { clipPath: "circle(0% at 50% 62%)" }],
      { duration: 900, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "forwards" },
    );
    await dark.finished;
    save.current = takeNap(save.current)!;
    flushSync(() => {
      setNews((queue) => [{ line: "He has never met you", side: `Purrs count ×${format(boost(save.current))}` }, ...queue]);
      sync();
    });
    // Long enough in the dark for the old number to be gone.
    await new Promise((resolve) => setTimeout(resolve, 400));
    flushSync(() => setAsleep(false));
    touch.current?.focus({ preventScroll: true });
    cat.current?.enter();
    sound.current?.rise();
    dark.reverse();
  }

  function mute(muted: boolean) {
    save.current = { ...save.current, muted };
    sound.current?.setMuted(muted);
    sync();
  }

  function tuck() {
    save.current = { ...save.current, tucked: !save.current.tucked };
    setSliding(true);
    sync();
  }

  function rename(name: string) {
    save.current = { ...save.current, name };
    setNaming(true);
    sync();
  }

  function closeName() {
    const name = save.current.name.trim();
    save.current = { ...save.current, name };
    setNaming(false);
    sync(name ? "name" : undefined);
  }

  const purrs = Math.floor(view.purrs);
  const rate = perSecond(view);
  const untouched = purrs === 0 && rate === 0 && view.technique === 0;
  const name = view.name.trim();
  const mood = view.bliss ? "Making biscuits" : !view.met && view.purrs < 20 ? null : view.mood;
  const line = latest?.line ?? mood ?? "Give him a scratch";

  return (
    <MotionConfig reducedMotion="user">
      <main className="game" data-bliss={view.bliss || undefined} data-tucked={view.tucked || undefined} data-sliding={sliding || undefined} inert={asleep}>
        <VisuallyHidden as="h1">Good Boy</VisuallyHidden>
        <div ref={stage} className="stage">
          <div className="flood" />
          <Score purrs={purrs} title={untouched || naming ? name || "Good Boy" : null} name={name} />

          <div ref={bench} className="bench">
            <div className="bench-mood" role="status">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p key={line} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}>
                  {latest?.ribbon && <Art name={`ribbon-${latest.ribbon}`} />}
                  {latest && <VisuallyHidden>{latest.side}: </VisuallyHidden>}
                  {!latest && mood && name ? <><span className="bench-who">{name} is </span>{mood.toLowerCase()}</> : line}
                </motion.p>
              </AnimatePresence>
            </div>
            <p className="bench-rate">
              {view.bliss ? "Scratches count double" : latest ? latest.side : rate > 0 ? `${format(rate)} a second` : "Tap, or hold and rub"}
            </p>
          </div>

          <AnimatePresence>
            {TOYS.map((toy, i) =>
              view.toys[toy.id] > 0 ? (
                <motion.div
                  key={toy.id}
                  data-toy={toy.id}
                  className={`placed placed-${toy.id}`}
                  initial={{ y: "-70vh", rotate: i % 2 ? 9 : -9 }}
                  animate={{ y: 0, rotate: 0 }}
                  // Barely past its mark: any more and it falls through the shelf before it lands on it.
                  transition={{ type: "spring", duration: 0.85, bounce: 0.15 }}
                >
                  <motion.div key={view.toys[toy.id]} style={{ originY: toy.id === "lights" ? 0 : 1 }} initial={{ scaleY: 0.84, scaleX: 1.08 }} animate={{ scaleY: 1, scaleX: 1 }} transition={{ type: "spring", duration: 0.6, bounce: 0.55, delay: 0.05 }}>
                    {toy.id === "lights" ? <Garland /> : <ToyArt id={toy.id} />}
                  </motion.div>
                </motion.div>
              ) : null,
            )}
          </AnimatePresence>

          <canvas ref={canvas} className="cat" />
          <button
            ref={touch}
            type="button"
            className="cat-touch"
            aria-label={`Scratch ${name || "the cat"}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={release}
            onPointerCancel={release}
            onPointerLeave={away}
            onClick={onClick}
            onKeyDown={(e) => e.repeat && e.preventDefault()}
            onBlur={() => hand.current?.hide()}
            onContextMenu={(e) => e.preventDefault()}
          />
          <Hand ref={hand} technique={view.technique} />
        </div>
        <Shop save={view} sliding={sliding} onLearn={learn} onBuy={buy} onNap={nap} onMute={mute} onTuck={tuck} onName={rename} onNameClose={closeName} />
      </main>
    </MotionConfig>
  );
}
