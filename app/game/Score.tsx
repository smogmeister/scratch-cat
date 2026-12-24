import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { AnimatePresence, motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { whole } from "./economy";

const millions = new Intl.NumberFormat("en-US", { notation: "compact", minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** Widths in em. Digits all get the same slot, so the number holds still however fast it climbs. */
const DIGIT = 0.5;
const MARK = 0.2;
const TITLE = 3.4;
const isMark = (char: string) => char === "," || char === ".";

const swap = { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -24 }, transition: { duration: 0.28, ease: [0.23, 1, 0.32, 1] } } as const;

/** Names come in every width, so each one is measured to fill the wall. Off the page, because on it the size depends on the answer. */
function Name({ name }: { name: string }) {
  const line = useRef<HTMLParagraphElement>(null);
  const [em, setEm] = useState(TITLE);
  useLayoutEffect(() => {
    const pen = document.createElement("canvas").getContext("2d")!;
    const fit = () => {
      if (!line.current) return;
      pen.font = `900 100px ${getComputedStyle(line.current).fontFamily}`;
      setEm(Math.max(1.5, pen.measureText(name).width / 100));
    };
    fit();
    void document.fonts.ready.then(fit);
  }, [name]);
  return (
    <motion.p ref={line} aria-hidden className="score" style={{ "--em": em } as React.CSSProperties} {...swap}>
      {name}
    </motion.p>
  );
}

/** What is painted on the wall behind him: a title until the first scratch or while you name him, otherwise the count. */
export function Score({ purrs, title, name }: { purrs: number; title: string | null; name: string }) {
  const text = (purrs >= 1_000_000 ? millions : whole).format(purrs);
  const unit = purrs === 1 ? "purr" : "purrs";
  const width = [...text].reduce((sum, char) => sum + (isMark(char) ? MARK : DIGIT), 0);
  return (
    <AnimatePresence initial={false}>
      {title ? (
        <Name key="name" name={title} />
      ) : (
        <motion.p key="count" className="score" data-point={purrs >= 1_000_000 || undefined} style={{ "--em": Math.max(1.5, width) } as React.CSSProperties} {...swap}>
          <VisuallyHidden>{`${text} ${unit}`}</VisuallyHidden>
          <span className="score-number" aria-hidden>
            {[...text].map((char, i) => (
              <span key={text.length - i} style={{ width: `${isMark(char) ? MARK : DIGIT}em` }}>{char}</span>
            ))}
            <span className="score-unit"><span>{name && <span className="score-who">{name}’s </span>}{unit}</span></span>
          </span>
        </motion.p>
      )}
    </AnimatePresence>
  );
}
