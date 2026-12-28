# When the power fails

Two nuclear stations stand on the same coast, cut open so you can see inside.
One cools its fuel with pumps and needs electricity to do it. The other needs
only gravity, water and air. Pick an accident and watch which one holds.

**[Open it in your browser](https://mayerwin.github.io/nuclear-cooling-sim/)**

![The left station loses its roof while the right one steams quietly](assets/share.jpg)

- **A guided film, told by a narrator.** You watch the station with pumps, then the
  clock runs back and the other one goes through the same moment. Take the camera
  whenever you like: the story waits.
- **Ten stories**, from a normal day to Fukushima, Three Mile Island, Chernobyl and
  everything at once. Each covers three days in about two minutes, and shows you
  where to look: a chain of causes at the top, a light on what matters.
- **Break it yourself.** Take the hammer and hit a pipe, the reactor building, the
  engines, the batteries or the power line, or switch the passive safety off. The rest
  of the accident is worked out again.
- **In English and French**, words and narrator. The page follows your browser; Settings
  changes it.
- **It is honest.** The passive station fails too, when its pool cracks, its
  building opens or its safety is switched off. What is calculated and what is
  simplified is written in the help sheet.

## How it works

There is no video and no scripted animation. Even the guided film is only a camera
and a clock. A model of both stations (heat,
water, steam, pressure, melting, hydrogen) plays the whole accident in under a
tenth of a second, and the picture is drawn from its numbers.

- The buildings and machines are modelled in **Blender**, and their light is
  baked there with Cycles in separate layers, so the lamps can fail and the melt
  can glow.
- The water, steam and air move through **one flow field per station**, solved
  once from the same drawing as the steel and scaled by the model's flow.
- The great wave is a **shallow water calculation** over the real ground.
- Smoke, fire, steam and the breaking dome were **simulated in Blender** and are
  played back under the scene's own light.

It is plain JavaScript, WebGL 2 and [three.js](https://threejs.org), with no
build step.

## Run it

```
node tools/serve.mjs . 8099
```

Then open http://localhost:8099/.

## Make another one

The method is written down as a skill for coding agents, and reads just as well
for people: [.claude/skills/cutaway-simulation](.claude/skills/cutaway-simulation/SKILL.md).
A dam, a ship, a brewery or a heart can be done the same way.

## Credits

Surface scans and sky by [Poly Haven](https://polyhaven.com) (CC0). Type is
Barlow (OFL). The narrator is a synthetic voice from Google Cloud. The surf is from
sounds-for-focus (MIT), see [the audio credits](assets/audio/CREDITS.md). three.js is MIT. Everything else is
under the [licence](LICENSE) of this repository.
