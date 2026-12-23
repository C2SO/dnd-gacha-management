# Easter eggs

**Spoilers.** If you are playing in the campaign, close this file and go poke at things instead.

Twenty-one things are hidden in the show. None of them can change a draw or write to the save file.

## Secret handshakes

| Egg | How to find it |
| --- | --- |
| **Chapel of the Final Furlong** | Type `praise` anywhere outside a text box. All 18 Umas in stained glass, with a candle lit for each one drawn. Tap a saint for a prayer. On phones, pray at five horseshoes instead. |
| **Horseshoe blessings** | Every drawn Uma's card has a faint horseshoe in the corner. Tap it. |
| **Broadcast control** | Press the backtick key. Try `help`, `odds`, `survivors`, `ls`, `cat`, and `sudo rig 5star`. `sound` lists every sound in the show, and `sound fiveStar` plays one. |
| **Light cycles** | On the Summon screen, click the red light trail running across the grid. `cycles` in broadcast control also works, which is handy if the trail will not hold still. |
| **The real terms and conditions** | Up up down down left right left right B A. |
| **The browser console** | Open it. Someone left a note. (This one is free and not part of the count.) |

## Things that look like features

| Egg | How to find it |
| --- | --- |
| **Pity counter and gem shop** | Summon screen, under the pool meter. The first really counts the contender's draws since their last 5★, and really does nothing. Keep clicking it. Everything in the second is for sale and nothing can be bought. |
| **Memorial wall** | Click the "0 survivors last season" counter. This season's contenders are already on it. |
| **Interrupting the announcer** | Click his speech bubble while he is talking. Then do it again. |

## Things that happen to you

| Egg | What sets it off |
| --- | --- |
| **Haru Urara wins** | Draw Haru Urara. The real horse lost all 113 of her races. Not here. |
| **Stampede** | Three or more Umas in one summon. |
| **Natural 1** | A draw that rolls a 1 on a d20 or bigger crashes the broadcast before the card turns, so only while a banner has 20 or more assets left. The draw still counts. |
| **Off air** | Draw the last asset on a banner. |
| **Everyone is here** | Summon every asset on every banner. `everyone` in broadcast control plays it again. |
| **The audience** | Leave it alone for three minutes. They go home after half a minute and stay away for twenty. *Stand by* keeps them out. |
| **After midnight** | Between midnight and 5am local time the sponsors stop trying. |

## Teams with history

Once all of them have been summoned, in any order and by anyone. The card says who each one fights
for. The title also shows in the Ledger above every team that holds one of them, and clicking it there
plays the card again.

| Team | Title |
| --- | --- |
| Senshi and Falin | Dinner is served |
| Geralt and Yennefer | Wind's howling |
| Francis Drake and Golden Hind | Captain aboard |
| Camelot and Altria Pendragon | 'Tis a silly place |
| Portsmouth Adventure, Adventure and Adventure Galley | The Adventure trilogy |
| Merlin and Lady Avalon | Two Merlins |

## Adding more

Names, prayers, pity lines, past seasons and team pairings live in `src/eggs/lore.ts`. A new
full-screen scene needs an entry in the `EggScene` type in `src/eggs/useEggs.ts` and a component
registered in `src/eggs/EggHost.vue`.
