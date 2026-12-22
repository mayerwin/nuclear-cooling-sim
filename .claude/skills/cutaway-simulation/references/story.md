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
- A table at the top answers the five questions people ask, for both sides in
  the same rows.

## Honesty

Write down what is simplified and let anyone read it (`src/ui/panels.js`, help).
Compare every outcome with a published accident or measurement. Include at least
one event the better design loses.
