# Good Boy

A small game about scratching one particular cat. Scratch him for purrs, spend them on better techniques and on toys that purr up more while you're away, then let him nap and start again with every purr worth double.

```bash
npm run dev     # play it at http://localhost:3000
npm test        # the rules: prices, naps, time away, broken saves
npm run lint
npm run build
```

| Where | What |
| --- | --- |
| `app/game/economy.ts` | Every rule and price, with no UI in it. Change the balance here. |
| `app/game/Game.tsx` | The loop, scratching, saving, and what the bench says. |
| `app/game/cat.ts`, `fur.ts` | The cat, drawn on canvas with his fur on the GPU. |
| `app/game/Shop.tsx`, `Rail.tsx`, `Card.tsx` | The cabinet, open and folded, and the cards that open from it. |
| `app/game/sound.ts` | All sound, synthesised. |
| `art/draw.mjs` | Draws everything in `public/art`. Edit it, then run `node art/draw.mjs`. |

The save lives in the browser's `localStorage` under `good-boy`. Delete that key to start from nothing.
