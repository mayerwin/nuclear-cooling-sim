# Story: making it simple without making it wrong

## Choose the cut

The section plane decides everything. Move the machinery until every step of
the process crosses it, in order, left to right or bottom to top. Real plants
are not laid out like that; say so in the help sheet and move on.

- Put what drives the story at the outer edge or the centre, never hidden
  behind something.
- What sits above what is physics here (hot water rises), so keep real heights
  where gravity does work and squeeze everywhere else.
- Two subjects share one feature in the middle (here the sea inlet) and are
  mirror images. The viewer compares like with like without being told to.

## Remove

Keep a part only if a viewer who asks "what is that?" gets an answer that helps
with the one sentence. Four loops become one. Valves, supports, cable trays and
hand rails stay only where they give scale, and then small and grey.

## Exaggerate

Fat pipes (bore 2 m where the real one is 0.75), few big tubes instead of
thousands, a visible water level, a pump whose wheel can be seen turning. Keep
the direction, the order and the relative speed true.

## The story as a film

A run is a list of **chapters**: a time, a title of two to four words, one
sentence for each side. The sentence says what is happening and why, in words a
14-year-old uses. "Hot water rises, cold water sinks. That alone carries the
heat to the pool."

- **Pace**: the model gives a speed for every moment. Hours in which nothing
  changes pass in a second; the wave and the explosion play in nearly real time.
  Aim for 60 to 120 seconds in all.
- **Camera**: each chapter has a view. It moves on its own until the visitor
  touches it, then it is theirs, and one button gives it back.
- **End**: a verdict card with four plain numbers per side, what really
  happened somewhere like this, and a lesson in one sentence.
- **Let people break it.** Click a pipe, take the safety away. A changed run
  must be a real run of the model, with its chapters written from what happened.

## Colour

One meaning only. Temperature runs deep blue, teal, pale, orange, red, along one
palette in one function, and each circuit is stretched between its own coldest
and hottest water so that the difference shows. Red text means danger and
nothing else.

## Words on the picture

- A label is a name and a state: "Water pool / 34 °C". The state is live.
- Labels keep off each other, off the story and off the screen's edge, and
  disappear when there is no room. That needs a small solver
  (`src/ui/labels.js`), and an automatic check (`tools/check.mjs views`).
- What fails says why, on the picture: a short red tag under it ("engines fail
  to start"), a green one when something mends itself.

## Where to look

A beautiful picture in which everything moves is hard to follow. The owner of
this one said so after watching the first version. What fixed it, in order of
effect:

1. **A chain at the top, not a table.** Five links, the same for both sides:
   electricity, pumps (or gravity), water, fuel, walls. Each hangs on the one
   before it. When one falls the next goes red with "so" between them. On the
   side that wins, the first link falls and nothing follows: "not needed".
   (`src/ui/tape.js`)
2. **A light on one thing.** Each chapter names the spot it speaks of and the
   circuit that matters. The rest is dimmed to a third, arrows run along that
   circuit only. Without the dimming the arrows are more noise.
   (`src/ui/director.js`, `src/render/arrows.js`, the last pass of `stage.js`)
3. **Taking turns.** With two sides, first one is lit and its sentence read,
   then the other, then both. Never two sentences at once.
4. **A tour of the normal day that acts.** Nine short steps: heat, what carries
   it, what it makes, where the rest goes, what stops and what does not. The
   steps about failure borrow a hidden run (`ASIDES` in `scenarios.js`), so the
   viewer sees the pumps stop before any accident starts.
5. **Time slows down when a link falls**, for two seconds, and a line under the
   clock says how fast the hours go by.
6. **Show the product.** A city that is lit while the turbine turns and dark
   when it does not says "electricity" better than a number of megawatts.
7. **The end repeats the chain** with the time at which each link fell, side by
   side, and offers the same accident with the safety switched off.

8. **One side at a time, and the same moment again.** After all of the above it
   was still hard to follow two sides. What settled it was a film: the side that
   struggles alone on the screen, then the clock runs back in sight and the other
   side goes through the same minutes, with a narrator. Events that hit both, and
   the opening and the end, show both. (`src/story/film.js`)

Writing for the voice: one to three short sentences a beat, numbers as words, no
sentence that needs the picture to have a certain layout. The length of the
recording sets the length of the beat, never the other way round. Send only the
words that changed, name each file by a hash of its words, and have a speech
recogniser read every file back.

Then give it to a reviewer who has not seen it, an agent with its own browser
and orders to be hard on it, and ask for the ten things that would make it
clearer. Every one of the ten was worth building.

## Honesty

Write down what is simplified and let anyone read it (`src/ui/panels.js`, help).
Compare every outcome with a published accident or measurement. Include at least
one event the better design loses.
