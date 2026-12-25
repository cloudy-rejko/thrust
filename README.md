# Thrust

**You have powerful weapons, and you are one.** Thrust is a momentum flying game for the browser: a small mining ship in an asteroid field, a laser that cuts rocks open, ore to fly through, and machines that want you gone. The ship keeps its speed, so every turn is a burn against your own motion, and at speed its steel bow breaks rocks and enemies as well as any gun.

![A late wave: the laser at full Overdrive in a gold rock, three Hounds behind the ship, a Blast crushing rocks on the right](shots/wide-hero.jpg)

**Play it: https://cloudy-rejko.github.io/thrust/**

Forty waves, four bosses, one run of about 35 minutes or more. In English and Czech. Plain HTML, Canvas 2D, WebGL and Web Audio, no dependencies, no build step, no image or sound files: ship, rocks, machines, sounds and the original score are all made in code.

## Controls

**Touch** (a 10 inch iPad is the main touch target)

- Left thumb: put it down anywhere and drag. The stick steers, and pushing further out thrusts.
- Right thumb: Laser, Blast and two pickup weapons are round buttons in the lower right corner.
- The Lance is always on the first weapon button (the lower one) as long as you have shots for it.
- The small square button is there when more weapons wait on the rack. It puts the next one on the upper round button, and never fires.
- On the upgrade screen, tap a card to select it and tap it again to take it.
- The Pause button is at the top right. The language, the volume of sound and music and a restart are in its menu.

**PC, mouse and keyboard**

The ship turns to the mouse, the engine pushes along the nose.

| Mouse or key | Action |
|---|---|
| Mouse | The ship turns to the cursor, which stays inside the game while you fly (Esc frees it and pauses). A / D or Left / Right turn it too, until the mouse moves again |
| W, Up or Space | Thrust |
| Left button | Laser |
| Right button, or X | Blast |
| Wheel press, or 1 | Lance |
| 2, 3, 4 | Scatter, Backdraft, Sledge. From the rack too: the weapon comes to the second place and fires |
| Q or C | The first weapon: the Lance, or what stands in for it while it is empty |
| E or V | The second weapon |
| Wheel turn, or F | The next weapon from the rack in the second place |
| P or Esc | Pause menu (controls, language, volume, restart, what this wave wants) |
| L | Next language, while the pause menu is open |
| M | Mute |

All of it can be changed under "Controls" in the pause menu, with up to three keys or buttons for each action. There are two more ready sets: "Thrust on the mouse" (right button thrust, Space Blast) and "Keys only" (arrows or A / D and W, Space laser, X, C, V, F, no mouse). In a window the cursor can leave the game; in full screen (F11) it cannot, as long as there is one monitor.

On the upgrade screen: click a card, or Left / Right to choose and Space or Enter to take it, Down for the patch instead of a card.

## What is in it

| | |
|---|---|
| Campaign | 40 waves in four acts of ten, about 35 minutes or more for a full run |
| Wave types | 39, only the open field comes twice |
| Enemies | 12 kinds, plus 2 minibosses and 4 bosses |
| Boss and miniboss waves | 7: waves 10, 15, 20, 30, 35, 37 and 40 |
| Weapons | Laser and Blast, and 4 to pick up: Lance, Scatter, Backdraft, Sledge |
| Cards | 52, each in four rarities: common, rare, epic, legendary. 10 of them change what a pickup weapon does. 18 have an upgrade step, and 3 of those fork into two ways |
| World | 5760 by 2880 units, wrapping on all sides, about twelve screens at the closest view |
| Game logic | 120 steps a second, whatever the display does |
| Languages | English and Czech, switched in the pause menu at any time |

## The ship and the rocks

<table>
<tr>
<td width="33%" valign="top"><img src="shots/anvil-ship.jpg" width="100%" alt="The Anvil from close by, its blade glowing, six blue edged plates round it"><br><b>The Anvil</b><br>A hammer with an engine. The shield is six iron plates on a rail: count them to know what you have left. The blade glows when it is fast enough to break things.</td>
<td width="33%" valign="top"><img src="shots/rocks.jpg" width="100%" alt="Dark heavy rocks with gold veins, turquoise crystal and rust, and a pale block of iron"><br><b>The rocks</b><br>Dense lumps with gold, crystal or rust in them. The laser heats them until they crack from the inside.</td>
<td width="33%" valign="top"><img src="shots/rock-break.jpg" width="100%" alt="The ship flying through a crystal rock that breaks into pieces around it"><br><b>Ramming</b><br>Hit things fast enough and they break. Hit them too slowly and you bounce, and lose shield.</td>
</tr>
</table>

## Enemies

<table>
<tr>
<td width="33%" valign="top"><img src="shots/hound-pack.jpg" width="100%" alt="Seven red Hounds with steel jaws in a chasing pack"><br><b>Hound</b><br>Fast packs that bite. Keep moving and ram them.</td>
<td width="33%" valign="top"><img src="shots/sentry.jpg" width="100%" alt="A Sentry aiming a dashed red line at the ship"><br><b>Sentry</b><br>A gun platform with a shield on the side that faces you. Get out of the circle, hit it from the side.</td>
<td width="33%" valign="top"><img src="shots/burr.jpg" width="100%" alt="The laser on a glowing Burr next to a gold rock"><br><b>Burr</b><br>A spiked drifter beside the rich rocks. Laser it until it folds up and turns green, then ram it.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="shots/harker.jpg" width="100%" alt="A Harker hearing the ship, the noise arc over the ship almost full"><br><b>Harker</b><br>A dish that hears your engine inside its ring. Coast in silently and ram it, or it calls Hounds.</td>
<td width="33%" valign="top"><img src="shots/bollard.jpg" width="100%" alt="The laser stopped at the blue dome of a Bollard"><br><b>Bollard</b><br>Its dome stops the laser. Fly in and ram the post into something solid.</td>
<td width="33%" valign="top"><img src="shots/limpets.jpg" width="100%" alt="Limpets leaping at the ship over a gold rock"><br><b>Limpet</b><br>They sit on rocks, glow and leap. Up to three hold on, slow you and drain the shield.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="shots/pike.jpg" width="100%" alt="A Pike stuck in a gold rock with green marks around it"><br><b>Pike</b><br>Strikes along a line it draws first. Put a rock in the way: it sticks, and one touch breaks it.</td>
<td width="33%" valign="top"><img src="shots/stiller.jpg" width="100%" alt="The ship inside the grey field of a Stiller, with half its thrust"><br><b>Stiller</b><br>Thrust and laser have half their strength in its field. Arrive fast and ram.</td>
<td width="33%" valign="top"><img src="shots/threader.jpg" width="100%" alt="A green segmented Threader following the path of the ship"><br><b>Threader</b><br>Rides the line you flew, and gains on you. Loop back and hit its side.</td>
</tr>
</table>

Also about: the Magpie, a thief that collects your ore and jumps away with it; the Span, two anchors with a beam between them; and the Courier, an armoured runner that spills its cargo when it is hit in the side.

## Bosses, and a lock

<table>
<tr>
<td width="33%" valign="top"><img src="shots/kiln.jpg" width="100%" alt="The laser in the open port of the round Kiln, two ports already broken"><br><b>The Kiln, wave 10</b><br>An armoured hauler with five ports. Only the open one can be hurt.</td>
<td width="33%" valign="top"><img src="shots/scrambler.jpg" width="100%" alt="The Scrambler firing its red beam past the ship"><br><b>The Scrambler, wave 15</b><br>Eight arms, short hops and a long beam. A hard ram stops the beam.</td>
<td width="33%" valign="top"><img src="shots/cairn.jpg" width="100%" alt="The Cairn in its armour of rocks, about to throw them, the ship in one of the two openings"><br><b>The Cairn, wave 20</b><br>A core that builds armour out of your rocks, then throws it in all directions but two.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="shots/dredger.jpg" width="100%" alt="The ship inside the open hull of the Dredger, breaking a cell"><br><b>The Dredger, wave 30</b><br>Break four engines, then fly through its open hull and hit the six cells.</td>
<td width="33%" valign="top"><img src="shots/outrider.jpg" width="100%" alt="The ship and the red Outrider flying at each other"><br><b>The Outrider, wave 25</b><br>A rival ship that flies by your rules. Where you meet, the faster one wins.</td>
<td width="33%" valign="top"><img src="shots/drum-and-vault.jpg" width="100%" alt="A Drum thrown by the ship, about to hit a Vault"><br><b>Drums and Vaults, wave 12</b><br>Not a boss but a lock: only a Drum rammed into a Vault opens it.</td>
</tr>
</table>

![The Dredger, about 700 units long, about to swallow a rock while the ship cuts one of its engines](shots/wide-dredger.jpg)

*The Dredger to scale. It eats the field in front of it, so attack from behind.*

## Wave 40

![The Old Reef: a long wall of stone with a crust of turquoise crystal and golden knots, the small ship flying beside it](shots/old-reef.jpg)

The last wave is called The Old Reef. It is long, still and full of ore, and nothing on the screen says boss. Mine it, and see what it grew on.

<table>
<tr>
<td width="60%" valign="top"><img src="shots/sleeper-swim.jpg" width="100%" alt="The Sleeper swimming: riveted grey steel plates, brass horns on its head, one joint torn open, the small ship above it"></td>
<td width="40%" valign="top"><img src="shots/sleeper-jaws.jpg" width="100%" alt="The open steel jaws of the Sleeper with a glowing throat, the ship in front of them"></td>
</tr>
</table>

The Sleeper is 3500 units of old steel, five times as long as the Dredger. It swims, it turns after you, it hunts you, and whatever you break on it stays broken to see. The fight has four parts, and each asks for another way of flying. How to end it is yours to find out.

## Weapons

<table>
<tr>
<td width="33%" valign="top"><img src="shots/laser-overdrive.jpg" width="100%" alt="A wide violet to red laser going through two glowing rocks"><br><b>Laser</b><br>The main tool. Cards make it wider, stronger and longer, and change its colour. This is Overdrive at full build-up.</td>
<td width="33%" valign="top"><img src="shots/blast.jpg" width="100%" alt="The violet ring of a Blast around rocks and Hounds"><br><b>Blast</b><br>A shell that explodes outward, then falls back in and crushes what is left.</td>
<td width="33%" valign="top"><img src="shots/lance.jpg" width="100%" alt="A magenta Lance shot breaking a row of rocks open"><br><b>Lance</b><br>One wide shot. Everything on its line is gone, and the ore stays.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="shots/scatter.jpg" width="100%" alt="Yellow Scatter pellets hitting rocks"><br><b>Scatter</b><br>A fan of pellets that reaches about half a screen.</td>
<td width="33%" valign="top"><img src="shots/backdraft.jpg" width="100%" alt="A turquoise flame behind the ship destroying six Hounds"><br><b>Backdraft</b><br>Flame out of the engine: it burns what is behind you and throws you forward.</td>
<td width="33%" valign="top"><img src="shots/sledge.jpg" width="100%" alt="The white shock front of the Sledge, with the ship charging behind it"><br><b>Sledge</b><br>A shock front, then the ship itself is the shot: it charges on and pulverises everything around its path.</td>
</tr>
</table>

Nothing you pick up is thrown away. A new weapon goes to an empty button, or on the rack when both are taken, and a button that runs dry takes the next one by itself. The Lance has the first button for itself: when you pick one up it goes straight back there.

## Cards

After every wave you pick one of three cards, and it lasts for the whole run: flight, ramming, laser, Blast, shield and ore, and cards that turn a pickup weapon into something else.

<table>
<tr>
<td width="50%" valign="top"><img src="shots/trident.jpg" width="100%" alt="Three magenta shots at once, each cutting through a row of rocks"><br><b>Trident</b><br>The Lance grows two forks.</td>
<td width="50%" valign="top"><img src="shots/ring-shot.jpg" width="100%" alt="Yellow pellets flying in all directions from the ship, hitting rocks and Hounds"><br><b>Ring Shot</b><br>The Scatter also fires all round you. No aim needed in a crowd.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="shots/slow-burn.jpg" width="100%" alt="A wide turquoise flame sweeping over rocks behind the ship and leaving ore"><br><b>Slow Burn</b><br>The Backdraft stays lit and sweeps with your tail.</td>
<td width="50%" valign="top"><img src="shots/thunderclap.jpg" width="100%" alt="A white shock ring bursting from the ship at top speed, cracking the rocks around it and destroying two Hounds"><br><b>Thunderclap</b><br>Fly fast enough and a shock ring bursts from the ship.</td>
</tr>
</table>

Some cards go a step deeper later in the run, and three make you choose between two ways, for good. A run has 39 picks and the pool holds more than that, so you never get everything: what you leave out shapes the ship as much as what you take.

A better rarity does the same thing more strongly. Legendary cards are rare, and cannot turn up before act 3.

## Moments

<table>
<tr>
<td width="33%" valign="top"><img src="shots/reef.jpg" width="100%" alt="The ship skimming a wall with turquoise crystals"><br><b>The Reef</b><br>Skim the long walls close and fast, and their crust peels off into your hold.</td>
<td width="33%" valign="top"><img src="shots/powder-chain.jpg" width="100%" alt="A chain of glowing powder rocks, the first one exploding"><br><b>Powder</b><br>Glowing rocks burst after they break, and set each other off.</td>
<td width="33%" valign="top"><img src="shots/burn-line.jpg" width="100%" alt="The ship passing the end of a wall of fire, the rocks behind it cracked and glowing"><br><b>Burn Line</b><br>A wall of fire crosses the field. What it passed is soft and pays double.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="shots/iron-rock.jpg" width="100%" alt="Laser sparks on a pale, angular block of iron"><br><b>Iron</b><br>From wave 21 on some rocks barely mind the laser. Ram them: their ore is worth four times as much.</td>
<td width="33%" valign="top"><img src="shots/card-pick.jpg" width="100%" alt="Three cards after wave 26: a rare Thunderclap, Focus II as a step deeper, and a legendary Long Fuse"><br><b>A pick</b><br>Three cards after a wave. The figures on them are the real ones.</td>
<td width="33%" valign="top"><img src="shots/weapon-rack.jpg" width="100%" alt="The touch buttons with the weapon rack and the small square button above them"><br><b>The rack</b><br>Four pickup weapons, two on the buttons, the rest waiting with their shots.</td>
</tr>
</table>

## How a run goes

![The title screen: THRUST in glowing steel letters over the ship at work](shots/title.jpg)

You start with three ships, one Blast and two Lance shots. Most waves end when you have collected enough ore. Some also want a few machines broken, a swarm counts only Hounds, and a boss wave ends when the boss is gone. The shield comes back on its own. The hull does not.

If none of the three cards after a wave suits you, take a hull patch instead (an extra Blast if the hull is nearly full).

![Wave 38, Stronghold: three Hounds behind the ship, the laser in a gold rock, the dome of a Bollard on the right, the touch buttons and the map](shots/wide-play.jpg)

- **Act 1, Learning the ship:** open fields, a dense thicket, thieves, powder, a swarm, a current that carries you, and the Kiln.
- **Act 2, New machines:** Hush, where the engine gives you away, Drums and Vaults, the Burn Line, a pull that bends your path, the Scrambler and the Cairn.
- **Act 3, Hunters:** Pikes, the Reef, Stillers, the Outrider, a Threader on your tail, and the Dredger.
- **Act 4, Remixes:** the earlier ideas crossed with each other, such as Limpets on the Reef or Pikes ahead of the fire, one huge moving rock called the Mother Lode, and The Old Reef.

Your rams, Blasts and pickup weapons grow stronger with every act, and so do the enemies. The laser grows only with your cards. Breaking things in quick succession builds a chain multiplier.

After wave 40 the run can carry on for score, with the wave types shuffled and a boss or miniboss every tenth wave.

## Run it locally

The game is a folder of static files. Serve the folder with any web server, for example with Python 3:

```
python -m http.server 8000
```

Then open http://localhost:8000/ in a browser. Opening `index.html` straight from disk also works in most browsers.

Add `?start=22` to the address to begin at wave 22 with the cards a pilot might have by then. Such a run keeps no scores.

## For testers: hand over a recording

On the public page the game keeps a recording of your flight in the memory of the page. If you do nothing, it is gone when you reload or close the page. The page never sends it anywhere.

If something went wrong, or you want to show how a run went, choose **Export the recording** before you leave the page: it is in the pause menu, and on the screen after a won or a lost run. On a tablet or a phone the share sheet opens where the browser allows it, so you can mail or save the file right away; otherwise, and on a PC, it lands in your downloads. Then send the file to whoever asked you to test.

The file holds your controls, what happened in the game, when you played, and the kind of device with its screen size and browser. No name and no account.

## How it was made

Thrust is a personal project, designed and built with Claude. Ideas went through rounds of design and critique before they were built, and recordings of real playtests decided what to change afterwards: what could not be read on screen, what nobody used, what was too strong. A bot that flies the ship measures wave lengths and balance in between.

It is plain HTML and JavaScript. The rocks are generated meshes drawn with WebGL, the ship and the enemies are modelled in code, and every sound and all of the music are synthesised while you play.

## Status

Complete from the first wave to the last boss, on PC and iPad, and still being tuned. Balance, sound and feel change from playtest to playtest. Not for sale.
