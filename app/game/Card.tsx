"use client";

import { Button } from "@astryxdesign/core/Button";
import { Popover } from "@astryxdesign/core/Popover";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { useState, type ReactNode } from "react";
import { boost, format, napCost, NAPS, RIBBONS, shortName, wait, type Save } from "./economy";
import { Art } from "./ToyArt";

/** The tag on his collar. */
const TagIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="4.5" r="2" />
    <circle cx="12" cy="14" r="7.5" />
    <path d="M9 12.8h6M10 16h4" />
  </svg>
);

const RibbonIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m8.5 14-2 7 3-1.3 2.5 2 2.5-2 3 1.3-2-7" />
    <circle cx="12" cy="9" r="6" />
    <circle cx="12" cy="9" r="1.8" fill="currentColor" />
  </svg>
);

interface NameProps {
  save: Save;
  onName: (name: string) => void;
  onClose: () => void;
}

/** His name, and where you change it. */
export function NameTag({ save, onName, onClose }: NameProps) {
  const [open, setOpen] = useState(false);
  const name = save.name.trim();
  const shown = name || "Name him";

  function change(next: boolean) {
    setOpen(next);
    if (!next) onClose();
  }

  return (
    <Popover
      className="card"
      label="His name"
      presentation="adaptive"
      placement={save.tucked ? "start" : "below"}
      width="calc(280 * var(--u))"
      padding={0}
      isOpen={open}
      onOpenChange={change}
      content={
        <div className="card-in">
          <TextInput
            controlClassName="card-name"
            label="His name"
            value={save.name}
            placeholder="Good Boy"
            autoComplete="off"
            hasSpellCheck={false}
            enterKeyHint="done"
            onChange={(v) => onName(shortName(v))}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              // Focus goes back to the button at once, and this same key press would open the card again.
              e.preventDefault();
              change(false);
            }}
          />
        </div>
      }
    >
      <Tooltip content={name ? "Change his name" : "Name him"} placement="start" isEnabled={save.tucked && !open}>
        <button type="button" className="who">
          <span className="who-text who-name" style={{ "--letters": [...shown].length } as React.CSSProperties}>{shown}</span>
          {name && <VisuallyHidden>, change his name</VisuallyHidden>}
          <TagIcon />
        </button>
      </Tooltip>
    </Popover>
  );
}

/** Price labels fill with yellow as you save. A full one can be bought. */
export const Saved = ({ share }: { share: number }) => <span className="saved" style={{ transform: `scaleX(${Math.min(1, share)})` }} />;

interface NapProps {
  save: Save;
  onNap: () => void;
  /** The button it opens from. */
  children: (open: boolean) => ReactNode;
}

/** A nap costs everything you have, so it says so before you agree to it. */
export function Nap({ save, onNap, children }: NapProps) {
  const [open, setOpen] = useState(false);
  const cost = napCost(save) ?? 0;
  const can = save.purrs >= cost;
  const left = can ? null : wait(save, cost);
  return (
    <Popover
      className="card card-night"
      label="Let him nap"
      presentation="adaptive"
      placement={save.tucked ? "start" : "below"}
      width="calc(300 * var(--u))"
      padding={0}
      isOpen={open}
      onOpenChange={setOpen}
      content={
        <div className="card-in card-nap" tabIndex={-1} data-autofocus>
          <h2><Art name="moon" />Let him nap <span>{save.naps + 1} of {NAPS}</span></h2>
          <p>He’ll wake up and pretend you’ve never met. The purrs, the toys and everything your hands have learned will be gone.</p>
          <p>He keeps his name and his ribbons. <b>From then on, every purr counts ×{format(boost(save) * 2)}.</b></p>
          <Button
            className="learn tag night"
            variant="primary"
            size="lg"
            label={`Goodnight. Let him nap for ${format(cost)} purrs`}
            isDisabled={!can}
            // Focus starts here, so holding Enter on the button outside must not run on into a yes.
            onKeyDown={(e) => e.repeat && e.preventDefault()}
            onClick={() => {
              setOpen(false);
              onNap();
            }}
          >
            <Saved share={save.purrs / cost} />
            <span className="learn-name">{can ? "Goodnight" : left ? `Ready in ${left}` : "Not tired yet"}</span>
            <span className="learn-cost">{format(cost)}</span>
          </Button>
        </div>
      }
    >
      {children(open)}
    </Popover>
  );
}

/** Everything he can win, and what he has won so far. */
export function Ribbons({ save }: { save: Save }) {
  const [open, setOpen] = useState(false);
  const tally = `${save.ribbons.length} of ${RIBBONS.length}`;

  return (
    <Popover
      className="card"
      label="His ribbons"
      presentation="adaptive"
      placement={save.tucked ? "start" : "below"}
      alignment="end"
      width="calc(330 * var(--u))"
      padding={0}
      isOpen={open}
      onOpenChange={setOpen}
      content={
        <div className="card-in" tabIndex={-1} data-autofocus>
          <h2>Ribbons <span>{tally}</span></h2>
          <ul>
            {RIBBONS.map((ribbon) => {
              const won = save.ribbons.includes(ribbon.id);
              return (
                <li key={ribbon.id} data-won={won || undefined}>
                  <span className="card-pin">{won && <Art name={`ribbon-${ribbon.id}`} />}</span>
                  <span>
                    <b>{ribbon.name}</b>
                    <span className="card-note">{ribbon.note}</span>
                  </span>
                  <VisuallyHidden>{won ? "Won" : "Not won yet"}</VisuallyHidden>
                </li>
              );
            })}
          </ul>
        </div>
      }
    >
      <Tooltip content={`Ribbons, ${tally}`} placement="start" isEnabled={save.tucked && !open}>
        <button type="button" className="who">
          <VisuallyHidden>Ribbons, </VisuallyHidden>
          <span className="who-text who-tally">{tally}</span>
          <RibbonIcon />
        </button>
      </Tooltip>
    </Popover>
  );
}
