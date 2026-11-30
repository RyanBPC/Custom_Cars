# Custom Cars design system

**Who it's for:** UK drivers modifying their first or second car (a Golf GTI, a used BMW 440i, a Fiesta).
**What it does:** gets them from "my car" to a build that's fitted in 3D and priced.
**Brief (Ryan, advisor-notes/idea-redesign-premium.md):** dark, premium, like a car-maker's site, with silver buttons and no clutter.

## Colour
| Name | Value | Use |
|---|---|---|
| Tarmac | `#0f1114` | Page background |
| Gunmetal | `#181b1f` | Raised panels: the 3D view, option panels, menus |
| Kerb | `#2b2f35` | Hairlines and dividers |
| Headlamp | `#eef0f2` | Main text |
| Fog | `#9aa1aa` | Secondary text |
| Brushed silver | `#e6e8eb` to `#a9adb3` | Buttons and the active tab only |

Plate yellow (`#f7c600`) stays where it already means something: the UK number-plate input and the new-feature dot.

## Type
One family: **Archivo**, using its width axis.
- **Wide (wdth 118–125, weight 700–800):** page headlines and the logo, set like the badging on a boot lid. This is the site's voice.
- **Normal width (wdth 100, weight 400–600):** everything else.
- Prices and numbers use tabular figures in Archivo, not a monospace font.
- Labels are sentence case at normal letter-spacing (no spaced-out capitals).

Scale (1.25 ratio): 13 · 14 · 16 · 20 · 25 · 31 · 39, plus the hero (40 to 72px) and the car names on Models (38 to 96px).

## Layout
Left-aligned, like a car-maker's site. Headlines sit on the left; supporting text sits to the right of them or underneath.

```
Home
+------------------------------------------------------+
| BUILD YOUR                                           |
| PERFECT CAR.              [ the Golf, big, fading    |
| [Build yours] [Explore]     into the dark page ]     |
|                                                      |
| [1 3 5]  Shift up. Each gear adds a part.            |
| [--N--]  GT wing                   [Build this Golf] |
| [2 4 6]  £7,570 fitted so far                        |
+------------------------------------------------------+

Models
| + Build your own                   [Start from stock]|
| Golf GTI             261 hp  0-62 in 5.9 s  Group 33 |
| [ large photo ]            [ large photo ]           |
| BMW 440i ... then Fiesta ...                         |
```

## Principles
1. **The car is the hero.** Photos and the 3D view get the space; the interface stays quiet around them.
2. **The one bold move is the gear gate on Home, set beside the wide headline type.** Nothing else competes: no gradient text, no scroll effects. The only movement that starts by itself is one run up the gears per page load (about 4 seconds). Any click, key or scroll stops it, and it's off for people who ask for less motion.
3. **Structure carries meaning.** Boxes are only for things you work inside (the 3D view, option panels, menus). Lists of builds are photo tiles on the page, not boxed cards.
4. **Silver means "press this."** It appears only on main buttons and the selected tab.
5. **Plain words.** Buttons say what happens ("Build this", "Next: Your build"), with no arrows or symbols.

## Checked against the usual generated looks
- **Near-black with one accent:** the brief asks for dark with silver, so we follow it. The accent is a metal finish, not a bright colour, and it's only used for things you press.
- **The same rounded card everywhere:** removed. Build lists are photo tiles. The "How it works" steps are a numbered row, which is fine because they really are a sequence.
- **Spaced-out capital labels and monospace labels:** changed to sentence-case Archivo.
- **One word of a headline in another colour, and → on buttons:** removed.

## The gear gate
A build happens one part at a time, so Home lets you shift through one. Neutral is the standard Golf, and each gear fits one more part.
- **Steps:** `SHIFT_BUILD` in `js/data/builds.js`. Each step's text goes through the same parser and prices as the rest of the site, one step at a time, so every gear costs what its label says.
- **Pictures:** `photos/builds/shift/golf-0.jpg` to `golf-6.jpg` are 3D view captures from one fixed angle (43, zoom 0.82, Studio setting, lights off). If you change a step, retake its picture and every one after it. Like all renders of the 3D models, they stay off GitHub; without them, Home shows the normal hero photo and no gear gate.
- **Controls:** real radio buttons, so click, touch, arrow keys and screen readers all work. Keep the headline clear of the GT wing, or gear 4 looks like it does nothing.
- **Build this Golf** opens step 2 of Build with exactly the parts shown.
