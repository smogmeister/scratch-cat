"use client";

import { Tooltip } from "@astryxdesign/core/Tooltip";
import { motion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import { Nap, Saved } from "./Card";
import { boost, format, napCost, offer, power, TECHNIQUES, TOYS, wait, type Save, type ToyId } from "./economy";
import { HandArt } from "./Hand";
import { Art, ToyArt } from "./ToyArt";

interface SlotProps {
  save: Save;
  /** Its place in the cabinet, so the labels take turns when several fill up at once. */
  at: number;
  id: string;
  label: string;
  name: string;
  note: string;
  /** What it does for you. */
  gives: string;
  art: ReactNode;
  owned?: number;
  /** Missing when there is nothing left to buy here. */
  cost?: number;
  onBuy?: () => void;
  /** His nap opens a card first, so it can always be pressed. */
  onNap?: () => void;
}

/** One space in the narrow cabinet. The picture and the price stay; everything else is on the card beside it. */
function Slot({ save, at, id, label, name, note, gives, art, owned = 0, cost, onBuy, onNap }: SlotProps) {
  const can = cost !== undefined && save.purrs >= cost;
  const left = cost === undefined || can ? null : wait(save, cost);
  const slot = (open = false) => (
    <Tooltip
      isEnabled={!open}
      placement="start"
      delay={80}
      maxWidth={300}
      // Under a finger there is no hover, so something you can't afford yet explains itself instead.
      touchTrigger={can || onNap ? "auto" : "tap"}
      content={
        <span className="tip">
          <span className="tip-art">{art}</span>
          <span className="tip-text">
            <span className="tip-name">{name}{owned > 0 && <span> ×{owned}</span>}</span>
            <span>{note}</span>
            <span className="tip-gives">{gives}</span>
          </span>
          {cost !== undefined && (
            <span className={onNap ? "tip-price tag night" : "tip-price tag"}>
              <Saved share={save.purrs / cost} />
              <span>{can ? `Yours for ${format(cost)}` : `${format(Math.ceil(cost - save.purrs))} to go`}</span>
              {left && <span>ready in {left}</span>}
            </span>
          )}
        </span>
      }
    >
      <button type="button" className="slot" aria-label={label} aria-disabled={!can && !onNap} data-can={can || undefined} onClick={onBuy}>
        <span className="nook">
          {art}
          {owned > 0 && <span className="slot-count">×{owned}</span>}
        </span>
        <span className="ledge">
          {cost !== undefined && (
            <span className={onNap ? "tag night" : "tag"}>
              <Saved share={save.purrs / cost} />
              <span>{format(cost)}</span>
            </span>
          )}
        </span>
      </button>
    </Tooltip>
  );
  return <li data-for={id} style={{ "--at": at } as CSSProperties}>{onNap ? <Nap save={save} onNap={onNap}>{slot}</Nap> : slot()}</li>;
}

interface Props {
  save: Save;
  /** False when a saved game opens already folded, so there is nothing to fade. */
  sliding: boolean;
  onLearn: () => void;
  onBuy: (id: ToyId) => void;
  onNap: () => void;
}

/** The cabinet folded down to its narrow side: the same shelves in the same order. */
export function Rail({ save, sliding, onLearn, onBuy, onNap }: Props) {
  const now = TECHNIQUES[save.technique];
  const next = TECHNIQUES[save.technique + 1];
  const shown = next ?? now;
  const hand = TECHNIQUES.indexOf(shown);
  const worth = `${format(power(save, hand))} purrs a scratch`;
  const nap = napCost(save);
  return (
    <motion.ul
      className="rail"
      aria-label="Things for the cat"
      initial={sliding ? { opacity: 0 } : false}
      animate={{ opacity: 1, transition: { duration: 0.18, ease: "easeOut" } }}
      exit={{ opacity: 0, transition: { duration: 0.12, ease: "easeOut" } }}
    >
      <Slot
        save={save}
        at={0}
        id="hand"
        label={next ? `Try ${next.name.toLowerCase()} for ${format(next.cost)} purrs. ${worth}.` : `${now.name}. ${worth}. ${nap ? `Let him nap for ${format(nap)} purrs.` : "There is nothing left to teach you."}`}
        name={nap ? "Let him nap" : shown.name}
        note={nap ? "He’ll wake up and pretend you’ve never met." : shown.note}
        gives={nap ? `Every purr counts ×${format(boost(save) * 2)}` : next ? `${worth}, up from ${format(power(save))}` : worth}
        art={<span className="toy-pic">{nap ? <span className="toy-art"><Art name="moon" /></span> : <HandArt technique={hand === 5 ? 2 : hand} />}</span>}
        cost={next?.cost ?? nap ?? undefined}
        onBuy={next && onLearn}
        onNap={nap ? onNap : undefined}
      />
      {TOYS.map((toy, i) => {
        const { owned, cost, rate, label } = offer(save, toy);
        return (
          <Slot
            key={toy.id}
            save={save}
            at={i + 1}
            id={toy.id}
            label={label}
            name={toy.name}
            note={toy.note}
            gives={owned > 1 ? `+${format(rate)} a second each, ${format(rate * owned)} in all` : `+${format(rate)} a second`}
            art={<span className={`toy-pic toy-pic-${toy.id}`}><ToyArt id={toy.id} /></span>}
            owned={owned}
            cost={cost}
            onBuy={() => onBuy(toy.id)}
          />
        );
      })}
    </motion.ul>
  );
}
