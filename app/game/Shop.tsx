"use client";

import { Button } from "@astryxdesign/core/Button";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { AnimatePresence, motion } from "motion/react";
import { Nap, NameTag, Ribbons, Saved } from "./Card";
import { format, napCost, offer, power, TECHNIQUES, TOYS, type Save, type ToyId } from "./economy";
import { HandArt } from "./Hand";
import { Rail } from "./Rail";
import { Art, ToyArt } from "./ToyArt";

const ease = [0.23, 1, 0.32, 1] as const;
const swap = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -10 }, transition: { duration: 0.2, ease } };

const SoundIcon = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />
    {on ? <path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.2 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
  </svg>
);

/** The cabinet beside him: its side of the frame is filled in while it is open. */
const CabinetIcon = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M14 5h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5Z" fill={open ? "currentColor" : "none"} />
  </svg>
);

interface Props {
  save: Save;
  sliding: boolean;
  onLearn: () => void;
  onBuy: (id: ToyId) => void;
  onNap: () => void;
  onMute: (muted: boolean) => void;
  onTuck: () => void;
  onName: (name: string) => void;
  onNameClose: () => void;
}

export function Shop({ save, sliding, onLearn, onBuy, onNap, onMute, onTuck, onName, onNameClose }: Props) {
  const now = TECHNIQUES[save.technique];
  const next = TECHNIQUES[save.technique + 1];
  const both = save.technique === 5;
  const canLearn = !!next && save.purrs >= next.cost;
  const worth = power(save);
  const nap = napCost(save);

  return (
    <aside className="shop" aria-label="Things for the cat">
      <header className="shop-top">
        <NameTag save={save} onName={onName} onClose={onNameClose} />
        <Ribbons save={save} />
        <ToggleButton className="mute" label="Mute sound" size="lg" isIconOnly isPressed={save.muted} onPressedChange={onMute} icon={<SoundIcon on />} pressedIcon={<SoundIcon on={false} />} />
      </header>
      <Button
        className="tuck"
        variant="ghost"
        size="lg"
        isIconOnly
        label={save.tucked ? "Open the cabinet" : "Fold the cabinet"}
        icon={<CabinetIcon open={!save.tucked} />}
        aria-expanded={!save.tucked}
        aria-controls="shelves"
        onClick={onTuck}
      />

      <div id="shelves" className="shelves" inert={save.tucked}>
        <section className="technique" aria-labelledby="technique-name">
          <div className="nook">
            <div className="technique-text">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={now.name} {...swap}>
                  <h2 id="technique-name">{now.name}</h2>
                  <p>{now.note}</p>
                  <p className="technique-power">
                    {format(worth)} {worth === 1 ? "purr" : "purrs"} a scratch
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="technique-hand">
              <HandArt technique={both ? 2 : save.technique} />
              {both && <span className="technique-other"><HandArt technique={2} /></span>}
            </div>
          </div>
          <div className="ledge">
            {next ? (
              <Button
                className="learn tag"
                variant="primary"
                size="lg"
                label={`Try ${next.name.toLowerCase()} for ${format(next.cost)} purrs`}
                aria-disabled={!canLearn}
                onClick={onLearn}
                data-can={canLearn || undefined}
              >
                <Saved share={save.purrs / next.cost} />
                <span className="learn-name">Try {next.name.toLowerCase()}</span>
                <span className="learn-cost">{format(next.cost)}</span>
              </Button>
            ) : nap ? (
              <Nap save={save} onNap={onNap}>
                {() => (
                  <Button className="learn tag night" variant="primary" size="lg" label={`Let him nap for ${format(nap)} purrs`} data-can={save.purrs >= nap || undefined}>
                    <Saved share={save.purrs / nap} />
                    <span className="learn-name"><Art name="moon" />Let him nap</span>
                    <span className="learn-cost">{format(nap)}</span>
                  </Button>
                )}
              </Nap>
            ) : (
              <p className="learn-done">There is nothing left to teach you.</p>
            )}
          </div>
        </section>

        <ul className="toys">
          {TOYS.map((toy, i) => {
            const { owned, cost, rate, can, label } = offer(save, toy);
            return (
              <li key={toy.id} data-for={toy.id} style={{ "--at": i } as React.CSSProperties}>
                <ClickableCard
                  className="toy"
                  data-can={can || undefined}
                  padding={0}
                  variant="transparent"
                  label={can ? label : `${label} Not enough purrs yet.`}
                  onClick={() => onBuy(toy.id)}
                >
                  <span className="nook">
                    <span className={`toy-pic toy-pic-${toy.id}`}><ToyArt id={toy.id} /></span>
                    <span className="toy-side">
                      <span className="toy-rate"><b>+{format(rate)}</b> a second</span>
                      <span className="toy-cost tag" data-can={can || undefined}>
                        <Saved share={save.purrs / cost} />
                        <span>{format(cost)}</span>
                      </span>
                    </span>
                  </span>
                  <span className="ledge">
                    <span className="toy-name">
                      {toy.name}
                      {owned > 0 && <motion.span key={owned} className="toy-count" initial={{ opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, ease }}>×{owned}</motion.span>}
                    </span>
                    <span className="toy-note">{toy.note}</span>
                  </span>
                </ClickableCard>
              </li>
            );
          })}
        </ul>
      </div>
      <AnimatePresence>{save.tucked && <Rail save={save} sliding={sliding} onLearn={onLearn} onBuy={onBuy} onNap={onNap} />}</AnimatePresence>
    </aside>
  );
}
