# Thrust

A momentum flying game for the browser. You pilot a small mining ship through an asteroid field, cut rocks apart with a laser and fly through the ore to scoop it up. The ship keeps its speed, so every turn is a burn against your own momentum, and at speed the ship itself is a weapon: ramming breaks rocks and enemies. Each wave has an ore quota, a cast of enemies and its own character; between waves you pick upgrades that stay for the whole run. It plays with arrow keys on a PC and with a touch stick on a tablet.

**Play it: https://cloudy-rejko.github.io/thrust/**

Plain HTML, Canvas 2D, WebGL and Web Audio. No dependencies, no build step, no image or sound files: the models, rocks, sounds and music are all made in code.

![Title screen](shots/readme-title.jpg)

![An upgraded laser cutting a gold-veined rock, ore spilling out](shots/readme-laser.jpg)

![A Blast going off in a cluster of rocks and Hounds](shots/readme-blast.jpg)

![The Lance firing through a line of rocks](shots/readme-lance.jpg)

![Lasering the open port of the Kiln](shots/readme-kiln.jpg)

![A Gate Run wave: Hounds, a Sentry, a Burr and a Span beam](shots/readme-play.jpg)

![The upgrade pick between waves](shots/readme-cards.jpg)

## How to play

Laser the rocks, fly through the ore to collect it, and fill the wave's quota. Your shield takes the knocks and comes back on its own; the hull does not mend by itself. You have three ships per run.

**Touch** (a 10 inch iPad is the main touch target)

- Left thumb: put it down anywhere and drag. The stick steers, and pushing further out thrusts.
- Right thumb: Laser, Blast and the third weapon are buttons in the lower right corner.
- On the upgrade screen, tap a card to select it and tap it again to take it.

**Keyboard**

| Key | Action |
|---|---|
| Left / Right (or A / D) | Turn |
| Up (or W) | Thrust |
| Space | Laser |
| X | Blast |
| C | Lance or Scatter |
| P or Esc | Pause menu (volume, restart) |
| M | Mute |

On the upgrade screen: Left / Right to choose, Space to take a card, Down to take the patch instead.

## What is in it

**Weapons**
- Mining laser: the main tool and weapon. Its upgrades also change its colour.
- Blast: a shell that explodes outward and then collapses back in. Limited, more come from pickups.
- Lance: one wide shot that pulverises everything in its line. Each run starts with two.
- Scatter: a wide burst that reaches about half a screen.
- Lance and Scatter share the third slot; you carry whichever you picked up last.
- Ramming: hit things fast enough and they break. Hit them too slowly and you bounce and lose shield.

**Enemies**
- Hound: fast packs that bite. Keep moving and ram them.
- Sentry: a gun platform whose shield faces you. Hit it from the side.
- Burr: a spiked drifter that guards rich rocks. Laser it until it turns green, then ram it.
- Magpie: a thief that collects your ore and runs. Catch it.
- Span: two anchors with a beam between them. Do not cross the beam; ram an anchor to cut it.
- Courier: an armoured runner on a marked line. Laser or ram it in the side for its cargo.
- Kiln: a huge armoured hauler. Only its open port can be hurt, by laser or by ramming.
- Furnace: a larger Kiln with five ports.

**Waves**
- A run is 20 waves. Breaking the Furnace at wave 20 wins it, with a bonus for every ship left, and then the run carries on for score.
- Waves 1 to 10 come in a fixed order, each bringing in something new; after that the types are shuffled, with a Kiln or the Furnace every fifth wave.
- Wave types: open field, Thicket (dense, Burrs on the rich rocks), Heist (rich veins, high quota, thieves), Swarm (few rocks, many Hounds, cleared by destroying them), Nest (Sentries dug in together), Gate Run (Span beams across the lanes), The Kiln and The Furnace.
- A chain multiplier rewards breaking things in quick succession.

**Upgrades**
- After every second wave you pick one of three cards, or skip them for a hull patch (an extra Blast if the hull is already full). Each card shows its effect in numbers.
- 18 cards across flight (Retro Brake, Keel), ramming (Spearhead, Breaker, Shockwave, Ram Dividend), laser (Focus, Hot Lens, Pierce, Overdrive, Capacitor), Blast (Wide Bloom, Deep Magazine), shield (Fast Cells, Thick Shield, Close Shave) and ore (Wide Scoop, Ore Weld).

## Run it locally

The game is a folder of static files. Serve the folder with any web server, for example with Python 3:

```
python -m http.server 8000
```

Then open http://localhost:8000/ in a browser. Opening `index.html` straight from disk also works in most browsers.

## How it was made

Thrust is a personal project, built by one person together with Claude. The ship, the enemies, the weapon looks and most of the sounds were chosen in a blind contest between three Claude models: each designed every item from the same written brief, and the picks were made without knowing which model made what.

## Status

A playable demo, still being tuned. The full 20-wave run works on PC and iPad; balance, sound and feel are changing from playtest to playtest. Not for sale.
