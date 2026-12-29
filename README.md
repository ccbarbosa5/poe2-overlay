<p align="center"><a href="https://github.com/ccbarbosa5/poe2-overlay/releases/latest"><img src="docs/images/banner.webp" alt="PoE2 Overlay: hover an item, press Ctrl+C and see if it beats what you wear" width="100%"></a></p>

<p align="center">
  <a href="https://github.com/ccbarbosa5/poe2-overlay/releases/latest"><img src="https://img.shields.io/github/v/release/ccbarbosa5/poe2-overlay?style=for-the-badge&labelColor=14110c&color=7a2411&label=version" alt="Latest version"></a>
  <img src="https://img.shields.io/badge/status-beta-c9a04e?style=for-the-badge&labelColor=14110c" alt="Status: beta">
  <img src="https://img.shields.io/badge/Windows-x64-8f7040?style=for-the-badge&labelColor=14110c&color=8f7040" alt="Windows x64">
  <img src="https://img.shields.io/badge/Path%20of%20Exile%202-any%20class-8f7040?style=for-the-badge&labelColor=14110c&color=8f7040" alt="Path of Exile 2, any class">
  <img src="https://img.shields.io/badge/items%20in-English%20%7C%20Portuguese-8f7040?style=for-the-badge&labelColor=14110c&color=8f7040" alt="Items in English or Portuguese">
</p>

<h3 align="center"><a href="https://github.com/ccbarbosa5/poe2-overlay/releases/latest">Download for Windows</a></h3>

<p align="center"><a href="#get-started">Get started</a> · <a href="#what-you-get">What you get</a> · <a href="#good-to-know">Good to know</a> · <a href="#privacy">Privacy</a> · <a href="#development">Development</a></p>

> **Beta:** the app is still being tested, and some results may be wrong. If something looks off, [tell us](https://github.com/ccbarbosa5/poe2-overlay/issues/new?template=problem.yml).

Is this item better than mine? PoE2 Overlay answers over the game, using **your** character: what you gain or lose in damage and survival, and what to watch out for.

<table>
  <tr>
    <td width="33%" valign="top"><img src="docs/images/verdict-good.webp" alt="Verdict: replace ring 2, more damage and survival"></td>
    <td width="33%" valign="top"><img src="docs/images/verdict-mixed.webp" alt="Verdict: only if you fix your resistances"></td>
    <td width="33%" valign="top"><img src="docs/images/verdict-bad.webp" alt="Verdict: keep your helmet"></td>
  </tr>
  <tr>
    <td align="center"><b>Swap it</b></td>
    <td align="center"><b>It depends</b></td>
    <td align="center"><b>Keep yours</b></td>
  </tr>
</table>

## Get started

1. **Install.** Download the installer from [Releases](https://github.com/ccbarbosa5/poe2-overlay/releases/latest) and open it. You don't need anything else, not even Path of Building.
2. **Connect your character.** The app walks you through it: [poe.ninja](https://poe.ninja/account), a build saved in Path of Building 2, or a link or code you already have.
3. **Play.** With the game in **borderless windowed** mode, hover an item and press <kbd>Ctrl</kbd>+<kbd>C</kbd>.

> [!NOTE]
> Windows may show "Windows protected your PC" because the app is not digitally signed. Click **More info**, then **Run anyway**.

Equipped the item? Press <kbd>Alt</kbd>+<kbd>E</kbd> and the next ones are compared with it. Press it again to undo.

## What you get

### See what to improve first
Add a guide build and the **Compare** tab measures each of its items on your character, one at a time, from the biggest gain down. Click a piece to see both items side by side.

<img src="docs/images/compare.webp" alt="Compare tab: guide items ranked by what they improve" width="100%">

### Your character at a glance
Your name, class, damage and survival, plus the last items you checked.

<img src="docs/images/home.webp" alt="Home screen with the character and recent items" width="100%">

### As simple or as detailed as you like
Start with the decision alone, or turn on resistances, biggest hit you can take, crit, recovery and more.

<img src="docs/images/item-info.webp" alt="Item info tab: choose what the verdict shows" width="100%">

### Know what to improve first
The **Ask** tab is an optional chat about your build. The AI (Claude) sees your character and has the app measure what you ask about, instead of guessing numbers. It needs your own [Anthropic API key](https://platform.claude.com/keys/api-keys), and you pay Anthropic for what you use: the tab shows an estimate and lets you pick a cheaper model.

The **Compare** tab adds common item stats to your character, one at a time, and ranks what helps your damage and your survival the most. Problems come first (resistances below 75%, missing attributes), and Spirit goals are exact: how much you need for one more minion and what it gives. When an item you copy has something from the list, the verdict says so.

### Your guide build, always at hand
Paste a link or code, or open a `.build` file. The verdict tells you when an item you find fits it.

The **Guide** tab also shows the guide's skills, with the level each one unlocks at, the supports you have and the ones still missing, and its passive tree over yours: what you already took, the next points in order, and your points the guide doesn't use. The **Runes** view lists what goes in the slots of each guide item, when the guide says it, and which ones you already have. Missing gems are measured on your character and numbered, so you know which one to get first. When the guide file or link says where it came from, **Open original build** opens that page in your browser.

**Find one like it in the Market:** click a guide item and the app lists what to search for in the game's own Market: the stats that help your character the most first, each with a minimum a little under the guide's and a button to copy its name. The list can stay over the game while you search.

**Loot filter** makes a filter for the game: the newest [NeverSink](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) filter, at the strictness you pick, with the guide's uniques and bases you still lack highlighted. It is saved as a separate file and never changes your other filters.

Keep up to 5 guides, such as the campaign and endgame variations of the same build, and change between them with one click. When a guide's file or link changes, the app updates it and shows which pieces are different.

<img src="docs/images/guide.webp" alt="Guide build shown as an inventory" width="100%">

<sub>Pictures taken from the app with a made-up character.</sub>

## Good to know

<details>
<summary><b>Keeping your character up to date</b></summary>

- **Swapped an item:** press <kbd>Alt</kbd>+<kbd>E</kbd> in the game, or click **I equipped this** in the app.
- **Leveled up, changed passives or gems:** click **Update gear**, refresh your character on poe.ninja and press its copy button. The app picks up the code by itself. Copy the link to your character page once, and that button opens it directly.
- **Path of Building (PoE2) users:** pick your saved build and the app follows the file.
- **Another character:** click **Change character**.

</details>

<details>
<summary><b>Connecting through poe.ninja</b></summary>

Sign in on [poe.ninja](https://poe.ninja/account) with your Path of Exile account, open **POE 2 Characters**, click your character and copy the code. The app picks it up by itself. You sign in on the website; the app never sees your password.

The public list there only shows high-level characters, but your own profile shows yours at any level. It starts public, and you can change that in the site's settings.

</details>

<details>
<summary><b>Shortcuts, position and updates</b></summary>

All in **Settings**: pick another key to check items, change the **I equipped this** shortcut, or click **Move** and drag the verdict wherever you like. **Alt+Q** closes the verdict right away, and **Time on screen** can keep it there until you close it. The app looks for new versions by itself, and **Update now** appears when one is ready.

</details>

<details>
<summary><b>Limits</b></summary>

- The app measures one main skill at a time, or the sum of your minions. Check in **Character** that the right one is selected.
- The build code does not say which Spectre you use. If you have one, pick it in **Character**.
- The guide build does not replace your character: items are always compared with what you wear today.
- The **Compare** tab measures one item at a time, gear only: it does not compare passives or gems. Unique items from the guide are measured with average values.
- It does not price items.
- A stat the engine does not know becomes a warning.

</details>

## Found a problem?

Open **Settings**. The app checks itself and shows what is working. Click **Copy report**, then paste it in a [new issue](https://github.com/ccbarbosa5/poe2-overlay/issues/new?template=problem.yml) or send it to whoever is helping you. It has your items and what the app did, without your character's name, your account or your folders.

## Have an idea?

[Suggest it here](https://github.com/ccbarbosa5/poe2-overlay/issues/new?template=suggestion.yml). Any language is fine. You can also browse [ideas from other players](https://github.com/ccbarbosa5/poe2-overlay/issues?q=is%3Aissue+label%3Aenhancement) and add a 👍 to the ones you want.

## Privacy

- **Stays on your computer.** Your character and the items you copy are not sent to anyone, unless you turn on the chat.
- **Online only when needed:** to open a build link you paste, to check for new versions, and to download NeverSink's filter when you ask for a loot filter.
- **The chat is off until you add a key.** Then your questions, the character's items, gems, passives and numbers and, when a question needs them, your guide and the last items you copied go to Anthropic, the company behind the AI. The character's name doesn't. Your key stays on this PC, encrypted by Windows, and is only sent to Anthropic.
- **Hands off the game.** It doesn't read the game's memory or click anything.
- **Problem reports are yours to send.** The app keeps a small diary of what it did on your PC. It goes nowhere unless you copy the report and paste it yourself.

<details>
<summary><b>The details: keys, clipboard and game log</b></summary>

Your character's name comes from the log the game itself writes (`logs/Client.txt`). The app only uses the level-up lines to find the name, on your computer, and keeps nothing else from that file.

Your character stays on your computer. The app reads the clipboard once each time you copy by hand, and never on its own: when you press Ctrl+C or click the Market's copy button with the game in front, or, while the connect or update screen is open and waiting for your code, when you press Ctrl+C or click the site's copy button. What you copy in other programs is not read, and nothing is sent to anyone. To know that you pressed the keys, the app checks only Ctrl, C and the left mouse button; a click in the game only counts if a text is copied right after it. If the game runs as administrator, Windows hides its keys, so the app asks Windows whether the game itself wrote the text. The internet is only used to open a build link you paste, to check for new versions, and to download NeverSink's filter when you ask for a loot filter. It does not read the game's memory and does not click anything. Only if you choose a custom shortcut does the app send **one Ctrl+C to the game per press** and read the clipboard once, with the game in front. Without a custom shortcut it sends no keys at all. The **I equipped this** shortcut only tells the app: nothing goes to the game.

</details>

## Development

Requires Node 24 and [Path of Building Community (PoE2)](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) installed, which the engine is copied from.

```
npm install
npm run engine
npm test
npm start
```

`npm run dist` builds the installer, and `npm run screenshots` takes the pictures on this page again. The [design notes](docs/design.md) explain how the parts fit together.

## Credits

The math is done by Path of Building Community (PoE2), and the Portuguese item data is based on Exiled Exchange 2. The loot filter is based on NeverSink's. All licenses are in [LICENSES.md](LICENSES.md).

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
