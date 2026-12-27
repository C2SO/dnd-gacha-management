# EVEN//ODDS, live from the Thunderdome

A front-end-only Vue 3 app for running a cyberpunk D&D mini-campaign. Contenders are dealt classes,
corporate sponsors supply the assets they fight beside, and the ledger records who drew what,
staged as the broadcast of a blood sport that some seasons nobody survives. No server, no database,
no accounts: the whole session lives in the browser and travels as a single JSON file.

**This season's rule is Even Odds:** a draw is one die with a single face per asset still on the
banner. Every asset is exactly as likely as any other, and rarity is descriptive only. There is
nothing to weight and nothing to configure.

**Live site:** https://c2so.github.io/dnd-gacha-management/

The words used here and in the app are defined in [GLOSSARY.md](GLOSSARY.md).

## What it does

- **Draft**: classes are dealt from a deck. Redrawing burns the class you were holding and deals
  the next one, so a class is never dealt twice and nobody gets to pick, except you: *Set class* puts one on a
  contender by hand and returns what they held to the deck. The deck at the bottom
  shows where every class went. Contenders can be marked dead here, and revived, and each has a
  note for gems, level and wounds.
- **Summon**: pick a contender, a banner and 1 to 5 draws. Each draw rolls a die with one face per
  remaining asset, so a 5★ is no rarer to draw than a 3★. Anything drawn leaves the banner **for
  everyone**. The dice roll and are saved first; then comes the build-up, face-down cards to flip,
  and a splash for each 5★. *Skip* and *Reveal all* are always there. Banner 2 stays locked until
  round 3 and banner 3 until round 5. The grid under the banner's name has a light for every asset
  on it, colored by rarity, and it goes out once that asset is drawn. The one with the glowing border
  is whoever is on stage. Point at any light, or tap it, to call that asset up.
- **Codex**: every asset on file, filterable by sponsor, banner, rarity, role and status. Claimed
  ones are in color. The rest are silhouettes and question marks until somebody draws them.
- **Ledger**: each contender's team as cards, everyone's losses, or the full draw log in order.
  Open a card to jot down its gear, mark it lost, hand it to someone else or return it to its banner. A lost asset stays on its team, grayed out, and
  never goes back to its banner.
- **Session**: set the next round, show or hide the names and rarities of undrawn assets, give
  any asset to anyone without a roll, download all the art before a game, export and import the save
  file, re-import `characters.csv`, rename banners, reset.

It works on phones and desktops. Players can follow along by opening your exported file on their
own device: use *Import session JSON*, or drop the file anywhere on the page. It opens on the teams,
and asks first if it would replace draws already recorded there. What they do in their copy never
touches yours.

There is no pity system, no reroll card, no rarity weighting, and no auto-rolled HP. HP comes from
the CSV. Gems, levels and current HP are not tracked either; that is what the notes are for.

### What players can see

Until an asset is drawn, the show gives away nothing but its silhouette and which banner it is on.
That goes for the Summon stage too, and the Codex filters skip anything they would have to give away.
Each banner's button shows up to three characters already drawn from it, in color, best first.
*Show names and rarities* on the Session screen lifts that for the whole roster, for a table that
has earned it. Stats, sponsor, role and full art still wait for the draw. The setting is saved in
the session file, so players who open your export see what your screen shows.

The lights on the Summon screen are the one exception. They are colored by rarity, so calling up a
silhouette there shows how rare it is, though not who it is.

This hides things on screen, not from anyone determined: the roster is in this repo and in every
save file.

### Standing by

Click **LIVE** in the header when the screen stays up but the table is busy with something else. It
changes to **STAND BY** and the show stops filling silences: the announcer only reacts to what you
do, and nothing appears by itself. It is remembered per browser and is not part of the save.

### Rounds

The *Next round* buttons on the Session screen are the only clock in the show. Move them on after
each fight: they open banners and raise the stakes in what the announcer says. Moving back is fine,
and locking a banner again never touches what was already drawn. Which banner opens when is set by
`BANNER_OPENS` in [`src/data/defaults.ts`](src/data/defaults.ts).

### What the build-up tells you

Nothing, until it is over. There are half a dozen of them and no two in a row are the same: the lights
cut out, the power browns out, it stalls and starts again, a wheel of colors spins down. Which one plays
and how long it takes are picked without looking at what was drawn, in
[`src/utils/suspense.ts`](src/utils/suspense.ts), so there is nothing to read into them.

More often than not it ends by showing its color, and that color is always the best rarity in the summon.
If there is nothing special in there, it says so. The rest of the time it keeps quiet and leaves it to
the cards. Those bluff as well: any card can tremble, glow gold and turn out to be a 3★.

### Sound and motion

All sound is synthesized in the browser: detuned synths, heavy machinery and the odd bell.
The house rules are at the top of [`src/audio/sfx.ts`](src/audio/sfx.ts). The speaker button in the header mutes it and remembers.
The arena is WebGL and scales itself down on slow machines. With *reduce motion* turned on in the
operating system it holds still, and without WebGL2 it falls back to a flat grid. Everything stays
usable either way.

### The announcer

Everything the announcer says lives in [`src/data/announcer.ts`](src/data/announcer.ts), grouped by
what just happened and which round is coming up. Edit it freely; nothing else depends
on the wording.

There are also things hidden in the show. [docs/EASTER_EGGS.md](docs/EASTER_EGGS.md) lists them all,
so players should stay out of it.

### Classes are a deck, not a hat

There are 12 classes and they are dealt, not drawn-and-replaced. Four contenders leave 8 in the
deck; every redraw spends one more. A burned class is gone unless you bring it back; it stays listed
on the Draft screen with a strikethrough so you can see where the deck went. Each class nobody holds
has a button there to burn it or put it back. *Clear classes* shuffles everything back together and
starts the draft over.

### A note on rarity

Rarity never changes a draw's probability. It does still shape what you see overall, because the
banners hold different mixes: banner 1 is 17/9/4 across 3★/4★/5★ while banner 3 is 12/10/8. Drawing
from banner 3 yields more 5★s simply because more of them are in the bowl, not because the die is
tilted. The Summon screen shows the flat per-asset odds and the current mix, with one light per face.


## Character data

`data/characters.csv` is the source of truth. `npm run catalog` (which also runs automatically
before every build) converts it into `src/data/catalog.generated.json`, which the app bundles.

**Two ways to update characters:**

1. **Permanent** — edit `data/characters.csv`, commit, push. The deploy workflow rebuilds the
   catalog and the live site picks up the change. If the CSV has an error the build fails with a
   row-numbered message instead of shipping a broken catalog.
2. **Mid-session** — Session tab → *Import characters CSV*. Applies immediately in that browser,
   no push required. This does not change the repo, so make the same edit in the CSV when you
   want it to stick.

Either way, **existing draws are never cleared**. Characters are matched on the `ID` column:

| Situation | What happens |
| --- | --- |
| ID in both the old and new data | Stats are updated in place; whoever pulled them keeps them |
| ID only in the new CSV | Added to the pool as summonable |
| ID gone, nobody had pulled them | Removed |
| ID gone, but someone already pulled them | Kept and marked **retired** — out of the pool, still in the codex and ledger |

A save carries its own copy of the roster, so a CSV fix that has been deployed does not change
stats in a session that is already running. The Session screen says when the two differ and offers
to update; it never does so by itself, and it will also point out assets you imported yourself.

Because identity is the `ID` column, you can rename a character freely without breaking history.
Changing an `ID`, on the other hand, makes it a different character.

### CSV columns

`ID`, `Name`, `Game`, `Type` (role), `Banner`, and `Rarity` are required. Everything else is
optional and renders only when present.

| Column | Notes |
| --- | --- |
| `ID` | Positive whole number, unique. The stable identity. |
| `Name` | Display name. |
| `Game` | Source franchise — shown in-app as the character's corporate sponsor. |
| `Type` | DPS / Support / Tank — free text, used for filtering. |
| `Banner` | Which banner the asset can be drawn from. |
| `Rarity` | `3`, `4` or `5`. Shown on the card; has no effect on draw probability. |
| `HP`, `HPFormula` | Fixed HP value plus the formula shown beneath it (e.g. `6d8+8`). |
| `AC`, `AttackBonus`, `Speed` | Shown in the stat strip. |
| `AttackKind`, `AttackAbility`, `AttackRange`, `AttackTargets` | Joined into the profile line. |
| `Damage`, `DamageType`, `BonusDamage`, `BonusDamageType` | Damage line. |
| `Saves` | Free-text summary, e.g. `WIS +8 / CHA +7`. |
| `SaveSTR` … `SaveCHA` | Per-ability modifiers for the save row. |
| `SaveProficient` | Proficient abilities, separated by `;`, `/`, `,` or `and`. |
| `Attack`, `BaselineName`, `BaselineText`, `Healing`, `Special`, `CapstoneType`, `CapstoneText` | Ability blocks. Empty ones are hidden. |
| `ImageURL` | Portrait. Fandom and Azur Lane wiki links are fetched at a sensible size automatically. If the image fails to load, a monogram is shown instead. |

Unrecognized columns are ignored (with a note), so extra columns for your own notes are safe.

The importer detects the file's encoding: strict UTF-8 first, falling back to windows-1252, which
is what Excel usually writes. It also repairs the classic double-encoding artifact (`SÃ£o` →
`São`) and reports every cell it touched.

## The save file

*Export session JSON* writes one file containing the catalog, contenders, banners, settings and the
complete ledger, so importing it elsewhere restores the session exactly. The app also autosaves
to `localStorage` after every change; the footer shows the last write. In a browser
where storage is blocked it warns that only exports will persist.

```jsonc
{
  "format": "dnd-gacha-session",
  "version": 3,
  "savedAt": "2026-07-25T21:00:00.000Z",
  "settings": {
    "classes": ["Barbarian", "..."],
    "banners": [{ "id": 1, "name": "Budget Cuts" }]   // name only, nothing to weight
  },
  "catalog": [{ "id": 1, "name": "Rawiyah", "bannerId": 1, "rarity": 3, "...": "..." }],
  "players": [
    { "id": "contender-…", "name": "Contender 1", "className": "Rogue", "note": "600 gems, level 4" },   // optional
    { "id": "contender-…", "name": "Contender 2", "className": "Monk", "fallen": true }   // only present once dead
  ],
  "dealtClasses": ["Rogue", "Monk"],   // dealt, including classes since burned by a redraw
  "round": 3,   // the round coming up, 1 to 5
  "rosterKnown": false,   // true while names and rarities of undrawn assets are showing
  "draws": [
    {
      "seq": 1,
      "unitId": 4,
      "playerId": "contender-…",
      "bannerId": 1,
      "roll": 17,       // face rolled, or 0 for one handed over without a roll
      "poolSize": 30,   // faces on the die, i.e. assets available at the time
      "at": "2026-07-25T21:00:00.000Z",
      "lost": 2,                    // only present once lost: the round it happened in
      "note": "Signature Weapon"    // optional
    }
  ]
}
```

Rarity is not stored on a draw — it is read from the catalog, so re-grading a character in the
CSV updates past ledger entries too.

Older save files still load. A `version: 1` file has its banner thresholds and per-draw rarity
fields dropped; a pre-`version: 3` file has its dealt-class pile reconstructed from whatever the
contenders were holding. A file with no `round` starts at round 1 with every draw intact. Banners
still called by an old default name take the new one, and portrait links listed in `MOVED_ART` in
[`src/data/defaults.ts`](src/data/defaults.ts) take their replacement. Everything else is preserved either way.

## Running it locally

Requires **Node 22.18 or newer** — the catalog build step imports the app's TypeScript parser
directly and relies on Node's built-in type stripping.

```bash
npm install
npm run dev      # http://localhost:5173/dnd-gacha-management/
npm run build    # production build into dist/
npm run preview  # serve the production build
```

## Deploying

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`.
Feature branches deliberately do not publish, so work in review cannot overwrite the live site —
to preview one, run the workflow against it by hand from the Actions tab → *Deploy to GitHub
Pages* → *Run workflow* → pick the branch.

**One-time setup:**

1. **The repository must be public**, unless the account has GitHub Pro/Team/Enterprise — Pages
   for private repositories is a paid feature. *Settings → General → Danger Zone → Change
   visibility.*
2. *Settings → Pages → Build and deployment → Source = **GitHub Actions***.
3. Push, or trigger the workflow manually. The first run takes about a minute.

The site is then served at `https://<user>.github.io/dnd-gacha-management/`.

If you fork this or rename the repo, update `base` in `vite.config.ts` to match the new repo name
or the assets will 404.

## Project layout

```
data/characters.csv            source of truth for assets
scripts/build-catalog.mjs      CSV -> src/data/catalog.generated.json, fails loudly on bad data
src/data/parseCatalog.ts       the parser, shared by the build script and the in-app CSV import
src/data/portraitFocus.ts      where each portrait's face is, so crops and reticles can find it
src/data/announcer.ts          everything the announcer says
src/utils/drawEngine.ts        pure draw logic (one die, one face per asset, no duplicates)
src/composables/useSession.ts  reactive session state + localStorage autosave
src/composables/useImport.ts   opening saves and CSVs, picked or dropped
src/composables/useArtDownload.ts  fetching every asset's art ahead of the show
src/arena/                     the WebGL backdrop: grid, dome, crowd, trails, particles
src/audio/sfx.ts               every sound, synthesized
src/components/                one view per section, plus the summon ceremony and shared cards
src/eggs/                      spoilers
```

New art needs no entry in `portraitFocus.ts`: anything not listed gets a plain top-aligned crop.
