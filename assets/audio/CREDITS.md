# Audio credits

`sea-waves.mp3`: the surf under the whole scene. Apart from the
narrator (below) it is the only recording in the app; every other sound is
synthesised in `src/audio.js`.

- **Source**: the `sounds-for-focus` npm package, `audio/nature/waves.mp3`
  (https://github.com/planetabhi/sounds-for-focus), itself a curated catalogue
  after Moodist (https://moodist.mvze.net/).
- **Licence**: MIT. The package ships the audio and is MIT licensed; a copy of
  that licence is beside this file (`LICENSE-sounds-for-focus.txt`).
- **What was changed**: thirty-four seconds cut out of the ninety-nine second
  original, then softened to sound like surf a few hundred metres away: the two
  channels evened, the boom below 130 Hz and the spray above 1.8 kHz rolled
  off, the swing between quiet and loud halved, single splashes limited, and
  re-encoded at 32 kHz:

  ```
  ffmpeg -i cut.mp3 -af "pan=stereo|c0=1.82*c0|c1=c1,highpass=f=130,lowpass=f=1800,compand=attacks=0.2:decays=0.7:points=-90/-90|-60/-46|-40/-34|-20/-25|0/-16:soft-knee=6:delay=0.2,alimiter=limit=0.11:attack=3:release=80:level=false,volume=6dB" -ar 32000 -c:a libmp3lame -q:a 6 sea-waves.mp3
  ```
- **Looping**: the join is crossfaded in the browser, on the decoded samples
  (`Sound._loadSea` in `src/audio.js`).

`voice/*.mp3`: the narrator, a synthetic voice. Google Cloud Text-to-Speech, Chirp 3 HD,
`en-GB-Chirp3-HD-Zephyr`, recorded by `tools/narrate.mjs` from the words in
`src/story/narration.js`. It is nobody's real voice.
