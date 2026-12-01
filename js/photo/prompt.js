/* Builds the instruction sent to the image AI from the build sheet, so the AI picture matches the build. */
"use strict";

// Settings the AI render can place the car in. "photo" keeps the stock picture's own background.
const ENVIRONMENTS = [
  { id: "photo", name: "Studio", text: "" },
  { id: "street-day", name: "City street, day", text: "Move the car to a city street in daylight." },
  { id: "street-night", name: "City street, night", text: "Move the car to a wet town street at night, with streetlights and reflections on the ground." },
  { id: "forest-day", name: "Forest track, day", text: "Move the car to a gravel track through a pine forest in daylight." },
  { id: "forest-night", name: "Forest avenue, night", text: "Move the car to a tree-lined avenue at night, lit by park lamps." }
];

// Extras you can't see in an outside photo (inside, under the car or invisible), so the AI isn't asked to draw them.
// Plates are left out too: the plate line (photoPlateLine) already covers them.
const PHOTO_HIDDEN_EXTRAS = ["Sound system upgrade", "Short shifter", "Dash cam", "Ceramic coating", "Paint protection film",
  "LED ambient interior lighting", "Strut brace", "Limited slip diff", "Uprated anti-roll bars", "Oil catch can", "Oil cooler",
  "Lightweight flywheel", "Uprated clutch", "Space saver spare wheel", "LED number plate bulbs", "LED interior bulbs",
  "Private number plate", "Styled number plates"];
// Left out since Website #349. A separate list, as the wording before then (opts.old) still has them.
const PHOTO_HIDDEN_EXTRAS_349 = ["Loud horn", "Fire extinguisher", "Boost gauge", "Shift lights", "Alloy pedal covers", "Floor mats"];
// Your own photo (Build step 4) keeps its real plates.
const PHOTO_PLATE_DELETES = ["Front plate delete", "Rear plate delete"];
// Visible extras whose catalogue entry has no photo wording.
const PHOTO_EXTRA_TEXT = {
  "Windscreen sun strip": "a dark tinted sun strip across the top of the windscreen",
  "Custom graphic wrap": "a custom printed graphic wrap"
};
// Picture-only wording for extras whose catalogue entry has prices and advice (Website #349).
const PHOTO_EXTRA_TEXT_349 = {
  "Drilled and grooved discs": "drilled and grooved front brake discs",
  "Steel wheels": "a set of plain steel wheels (steelies)"
};

// Your own colour is kept in a part's text as "custom-12ab9f" (the 3D car reads it there); the AI needs the real colour.
const photoColours = t => t.replace(/custom-([0-9a-f]{6})\b/gi, "custom colour #$1");

// The extras' lines. opts.ownPhoto: Build step 4. opts.old: the wording before Website #348-#350, which step 4
// only uses to find pictures saved under it, so don't change what it gives.
function photoExtrasText(items, opts) {
  const { old, ownPhoto } = opts || {};
  if (old) return items.filter(i => !PHOTO_HIDDEN_EXTRAS.includes(i.name))
    .map(i => PHOTO_EXTRA_TEXT[i.name] || i.text || i.name.toLowerCase()).join("; ");
  const hidden = [...PHOTO_HIDDEN_EXTRAS, ...PHOTO_HIDDEN_EXTRAS_349, ...(ownPhoto ? PHOTO_PLATE_DELETES : [])];
  const text = { ...PHOTO_EXTRA_TEXT, ...PHOTO_EXTRA_TEXT_349 };
  return items.filter(i => !hidden.includes(i.name))
    .map(i => photoColours((Object.hasOwn(text, i.name) && text[i.name]) || i.text || i.name.toLowerCase())).join("; ");
}

// How each part should look in a photo. Parts with no visible change (remap, intake) return "".
function photoPartText(id, p, opts) {
  switch (id) {
    case "wheels": return `${p.size}-inch ${p.finish} ${p.style.replace("-", " ")} alloy wheels with low-profile performance tyres`;
    case "drop": return p.air?`on air suspension, aired out so the tyres tuck just under the wheel arches and the body sits very low`:`lowered by about ${p.mm}mm on ${p.springs?"lowering springs":"coilovers"}, so the gap between tyre and wheel arch is much smaller`;
    case "brakes": return `large brake discs with ${p.caliper} six-piston calipers visible through the wheel spokes`;
    case "bodykit": return "a carbon-look front splitter, side skirts and rear diffuser";
    case "widebody": return "bolt-on widebody wheel-arch flares, about 50mm wider on each side, painted to match";
    case "spoiler": return ({ lip: "a small lip spoiler on the boot or roof edge", ducktail: "a ducktail rear spoiler painted to match", "gt-wing": "a large carbon swan-neck GT wing on tall uprights", "roof-ext": "a gloss black roof spoiler extension over the rear window", pedestal: "a body-coloured pedestal wing on two short stands above the boot" })[p.type];
    case "wrap": if(p.paint) return `a full ${p.finish} ${colourName(p.colour).toLowerCase()} respray, factory-quality paint replacing the original colour`; return `a full ${p.finish} ${colourName(p.colour).toLowerCase()} vinyl wrap replacing the paint colour`;
    case "stripes": return `twin ${colourName(p.colour).toLowerCase()} racing stripes running front to back over the bonnet, roof and boot lid, each about 13 cm wide with a 10 cm gap between them`;
    case "tint": return `dark tint on the rear windows only, letting through ${p.vlt}% of light (front windows stay clear, as UK law requires)`;
    case "lights": return "lightly smoked headlight and tail-light lenses";
    case "exhaust": return "a sports exhaust with larger polished tailpipes";
    case "custom": return photoExtrasText(p.items, opts);
    default: return "";
  }
}

function photoParts(mods, opts) {
  return Object.keys(mods || {})
    .sort((a, b) => MODS[a].order - MODS[b].order)
    .map(id => photoPartText(id, mods[id], opts))
    .filter(Boolean);
}

// Same plate as the 3D car (plateLine in js/photo3d.js, loaded on the same page), worded for editing a stock photo.
// Your own photo (Build step 4) keeps its real plate, so it gets no plate line here.
function photoPlateLine(c, opts) {
  if (opts && opts.ownPhoto) return "";
  if (typeof plateLine !== "function") return "Keep the number plates blank.";
  return plateLine(c)
    .replace(/^Keep the (.+?) exactly as shown, reading/, "Show the $1 reading")
    .replace(/^The car has no number plates; do not add any\./, "Remove the number plates; the car has none.");
}

function photoPrompt(c, mods, envId, opts) {
  const env = ENVIRONMENTS.find(e => e.id === envId) || ENVIRONMENTS[0];
  const parts = photoParts(mods, opts), plate = photoPlateLine(c, opts);
  return [
    `Edit this photo of a ${c.make} ${c.model} (${c.gen}), a UK right-hand-drive car.`,
    opts && opts.old
      ? "Keep the car itself exactly the same: same body shape, proportions, badges, grille, lights, camera angle and right-hand drive."
      : "Keep everything about the car the same, including its body shape, proportions, badges, grille and lights, except where a modification listed below changes it. Always keep the same camera angle and right-hand drive.",
    "Apply only these modifications:",
    ...parts.map(t => "- " + t),
    env.text || "Keep the background, lighting and camera angle exactly as they are.",
    "Photorealistic, like a professional car photograph." + (plate ? " " + plate : "") + " Do not add any " + (plate && !/blank|none/.test(plate) ? "other " : "") + "text, logos or watermarks."
  ].join("\n");
}
