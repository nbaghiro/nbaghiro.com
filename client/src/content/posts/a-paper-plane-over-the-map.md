title: Flying a paper plane over Lumischool's map
date: 2026-11-28
about: Lumischool
cover: /img/posts/a-paper-plane-over-the-map-wide.webp
card: /img/posts/a-paper-plane-over-the-map-card.webp
summary: Lumischool's map can be flown as well as read. The flight is a pure model of about 300 lines that never touches the page, one lever instead of three controls, and a camera that aims where the plane is going rather than where it is.

Lumischool draws its lessons on a hand-illustrated country. A child walks it a world at a time, and the worlds open as the term goes on. There is also a paper plane. Press the plane, or press P, and the map becomes something you fly over.

It would have been easy to build that as a camera trick: move the viewport along a path and draw an aeroplane on top. It is not built that way. The flight is a small physical model with its own rules, and almost everything interesting about it comes from decisions that had nothing to do with graphics.

This describes the code as it stands on 28 November 2026.

## The model has no page in it

The flight lives in `engine/motion/plane.ts`, about 300 lines that import geometry types, an input pad and a spring, and nothing else. It cannot see the DOM, the camera or the renderer.

It takes three things each step: a pad of what is held, pressed and tapped; a sky, which is the map as far as that child has drawn it; and a time slice. It returns a list of events. The page turns keys, the touch strip and a gamepad into the pad, and draws whatever the model says afterwards.

![The flight model takes a pad, a sky and one fixed step, and returns events. The page sits outside it.](figure:flight-model)

Keeping it this way was not about purity for its own sake. A model with no page in it can be stepped a thousand times in a test with no browser, and the question "why did it turn there" has one place to look. It also meant the flight could be written and argued about before any of it was drawn.

## One lever, and two springs

The plane has four notches: Land, Slow, Cruise and Fast. Their air speeds are 230, 420, 650 and 900 of the map's own units a second.

The notch is the only control of its own. Height is not flown; it follows the notch, at nothing, 0.38, 0.7 and 1 of the plane's highest. Go faster and it climbs, slow down and it sinks.

![Four notches on one lever, with speed and height both following it.](figure:four-notches)

Both values move on critically damped springs rather than jumping: speed at 0.55 Hz, height at 0.42 Hz, and the roll along the ground at 0.9 Hz. Critically damped means they arrive without overshooting, so the plane settles into a new speed instead of surging past it and coming back.

That is one control doing the work of three, and it is the reason a six-year-old can fly it. There is no throttle to balance against a climb rate. Turning is the only other input, at 1.7 radians a second at full lock, and the lean you see in the drawing is a separate spring again, so the plane banks into a turn and rights itself after.

## Nothing to crash into

The plane can only come down on a landing field: a strip beside a world, 560 units long and 300 across, with a windsock on it. It has to be at the lowest notch and already low.

Anywhere else, at that same notch, it does not land. It drops to a skim at 0.12 of its height and flies on. There is no stall, no crash and no way to put it somewhere it cannot leave.

![Over a field it comes down. Anywhere else it skims and flies on. At the edge of the drawn map it turns back.](figure:nothing-to-fail)

The edge of the map is handled the same way. The plane looks 750 units along its own heading, and if the child's map has not been drawn that far, it turns back towards the middle at a little over its normal rate. It says so, but at most once every five seconds, so a child flying along the boundary is not told the same thing forty times.

The module's own header puts the design plainly: there is no clock, no score, and the stars it catches and the creatures it spots are not counted or kept. That is the same rule as the rest of the product, where nothing is scored and rewards never gate a lesson. It is easier to hold that line in a flying game than it looks, because the moment you add a fail state you need a way to recover from it, and that is a lot of machinery for something a child is doing for fun.

## The wind is a field, not a number

There is a wind over the country. It comes from the west, it is stronger over water than over land, and it turns a little from place to place. The model asks for the wind at a point, not for a global value.

How much the wind moves the plane depends on how high it is flying: it carries at 0.35 at ground level and at the full strength of the field at the top notch. Low and slow, the wind barely matters. High and fast, you can feel yourself being set sideways.

![Landing into the wind touches late and stops short. With the wind behind, it touches early and rolls a long way.](figure:into-the-wind)

This produces the detail I like most in the whole feature, and it is three lines of code. When the plane touches down, the model takes the dot product of the wind and the heading. If it is negative, the plane landed into the wind: slower over the ground, so it touches late on the strip and stops short, and the flight says "down, into the wind: a short, soft landing". With the wind behind, it says "a long roll". Nobody has to teach that. It is simply true, because the wind was already in the model and the landing just read it.

The same wind field moves the clouds, at about a third of its strength, and they wrap around the map's bounds so the sky never empties.

## Two clocks

The plane steps on a fixed loop at 60 steps a second. The camera does not. It eases on elapsed wall-clock time.

Mixing the two is deliberate and the code says why. Fixed steps keep the flight the same whatever the frame rate is doing, and keep a slow frame from teleporting the plane across the map. But a camera that eases in fixed steps judders whenever the display and the step rate disagree. So the physics is capped and the camera is not.

## The camera aims where the plane will be

A camera locked to the plane is uncomfortable to watch, because you are always looking at the thing you have just flown past rather than the thing you are flying towards.

This one aims at a point eight tenths of a second ahead of the plane, using its actual ground velocity, wind included. Then it springs towards that point at 0.7 Hz, critically damped. The result is that the camera leads into turns and settles behind the plane on the straights, and no part of that is scripted.

![The camera springs towards a point ahead of the plane, and the map is drawn further ahead still.](figure:camera-lead)

## Drawing before the camera arrives

Leading the camera creates a second problem. The map paints what is near the camera, and at the top notch the plane covers a lot of ground. Fly fast enough and you arrive somewhere before the map has drawn it.

So the flight exposes one more thing: where the camera will be in a second and a half. The scene takes that as a second camera and draws what will be in view there, at the sharpness it will need, while the flight is still on its way. The ordinary case, where nothing is flying, passes nothing and the scene behaves as before.

## What tells you how high you are

The map is drawn flat, from above. There is no third axis to put the plane on. Height is communicated entirely through two things that are cheap to draw.

The shadow separates from the plane as it climbs and fades as it goes, from about a quarter opacity down. And the plane squashes vertically as it banks, by up to a fifth, which reads as a wing dipping.

The plane itself is drawn two and a half times larger than its own illustration would be at that zoom. That is not realism. The comment in the code says it is so the plane reads as the thing to watch among the worlds, which is the right reason.

## Saying it out loud

The flight talks. Every seven seconds it gives the notch, which world is nearest and whether it is ahead, behind, left or right, and the compass point the wind is coming from.

Both of those are functions in the model, not strings assembled in the view. `bearing` returns one of four words. `windFrom` turns a vector into a compass point, and has to flip it, because a wind blowing east is a west wind. The model knows how to describe itself, which is why the spoken version and the drawn version cannot drift apart.

## One thing filming it showed

I recorded a demo of the flight this week and learned something about the map that is worth writing down.

A long camera move films as a cut. Walking between distant worlds calls the map's own `flyTo`, which eases properly over a cubic. But the destination needs a completely different set of tiles, and nothing is composited while they are prepared. Sampling the recording at 30 frames a second, there was not one intermediate frame: the whole country, and then the island. A small move, such as a wheel step, paints all the way through.

That is a statement about what a screen recording captured on a Mac in Chrome on 28 November 2026, not a measurement of what a child's device does. It is enough to change how the thing is filmed, and it is a reasonable hint about where a frame budget goes during a long jump.

## What this is not

The flight does not teach anything. No lesson is attached to it, nothing a child does up there is recorded against their work, and the stars and creatures are not a collection.

It exists because a map that can only be read is a smaller thing than a map that can be flown over, and because a child who has flown the country has a better sense of where their next world is than one who has only scrolled to it. That is a claim about design intent, not a measured result. Five families are using Lumischool today, and nothing in the log would support a stronger statement than that.
