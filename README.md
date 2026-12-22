# PoE2 Overlay

Copy an item in Path of Exile 2 with **Ctrl+C** and see right away if it is worth swapping yours.

- Works with any class, with the game in English or Portuguese.
- Shows what changes in your character's **damage** and **survival**.
- Simple by default. In **Item info** you pick what shows up: life, resistances, armour, biggest hit you can take, crit, regeneration and more.
- Takes a **guide build** (`.build` file, link or code) and tells you when an item fits it. The **Compare** tab measures each guide item on your character and shows what to improve first.
- Nothing else to install. The app opens in English; Portuguese is in the language picker at the top of the first screen.

## How to use
1. Download the installer from [Releases](https://github.com/ccbarbosa5/poe2-overlay/releases/latest) and open it. If Windows shows "Windows protected your PC", that is because the app is not digitally signed: click **More info**, then **Run anyway**.
2. Connect your character. The app walks you through three ways: [poe.ninja](https://poe.ninja/account) (sign in on the site with your Path of Exile account, open **POE 2 Characters**, click your character and copy the code), Path of Building 2, or a link or code you already have.
3. In the game, in **borderless windowed** mode, hover an item and press **Ctrl+C**. Prefer another key? Change it in **Settings**.

**Equipped the item you just checked?** Press **Alt+E** in the game (or click **I equipped this** in the app). The next items are compared with it, without saving your character again. Press it once more to undo. You can change the shortcut in **Settings**.

**Leveled up, changed passives or gems?** The shortcut does not cover that: click **Update gear**. If you paste the link to your character's poe.ninja page once, that button opens it directly.

Is the verdict in the way? In **Settings**, click **Move** and drag it wherever you like.

To use another character, click **Change character**. If you use Path of Building (PoE2), you can pick the saved build: the app follows the file.

The app checks for new versions by itself. In **Settings**, the **Update now** button appears when one is ready.

## Limits
- The public list on poe.ninja only shows high-level characters. Below that, connect your account on the site: your character appears on your profile, which starts public and can be changed in the settings there. If you would rather not connect it, use Path of Building.
- The app measures one main skill at a time, or the sum of your minions. Check in **Character** that the right one is selected.
- The build code does not say which Spectre you use. If you have one, pick it in **Character**.
- The guide build does not replace your character: items are always compared with what you wear today.
- The **Compare** tab measures one item at a time, gear only: it does not compare passives or gems. Unique items from the guide are measured with average values.
- It does not price items.
- A stat the engine does not know becomes a warning.

## Privacy
Your character's name comes from the log the game itself writes (`logs/Client.txt`). The app only uses the level-up lines to find the name, on your computer, and keeps nothing else from that file.

Your character stays on your computer. The app reads what you copy to recognise items, and sends it to no one. The internet is only used to open a build link you paste and to check for new versions. It does not read the game's memory and does not click anything. Only if you choose a custom shortcut does the app send **one Ctrl+C to the game per press**, with the game in front, and it stops following the clipboard. Without a custom shortcut it sends no keys at all. The **I equipped this** shortcut only tells the app: nothing goes to the game.

## Development
Requires Node 24 and Path of Building Community (PoE2) installed, which the engine is copied from.

```
npm install
npm run engine
npm test
npm start
npm run dist
```

The math uses [Path of Building Community (PoE2)](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2). See [LICENSES.md](LICENSES.md). This project is not affiliated with Grinding Gear Games.
