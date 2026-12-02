title: Flying a paper plane over Lumischool's map
date: 2026-11-28
about: Lumischool
category: Engineering
cover: /img/posts/a-paper-plane-over-the-map-wide.webp
card: /img/posts/a-paper-plane-over-the-map-card.webp
summary: How Lumischool's paper plane combines simple controls, spring-based motion, local wind and a camera that looks ahead, with a closer look at the model and rendering code.

I’ve enjoyed building the paper plane in [Lumischool](https://lumischool.ai). The lessons sit within a hand-illustrated country, and flying gives children another way to explore the places on their map. Select the plane or press P to take off.

I wanted the controls to be easy to try and the movement to feel gentle. A four-position lever sets speed and height together. Steering changes the heading, wind carries the plane across the map, and the camera follows a point ahead of it.

Those details are handled by a flight model and a separate interface layer. This article follows how they work together, using the implementation as it stands on 28 November 2026.

## Separating flight state from the interface

The model lives in `engine/motion/plane.ts`. It imports geometry types, an input pad and a spring function. The browser controls and drawing code live separately in `engine/ui/flight.ts`.

Each call to `step` receives the plane’s current state, a `Sky` describing its surroundings, a `Pad` describing input, and a time step. It updates the plane in place and returns events such as a notch change, a boundary turn or a touchdown. This is a browser-independent state update, so tests can advance a flight without opening a page.

The `Sky` supplies the map bounds, open areas, landing fields, sights, stars and a function for querying wind at a position. The interface translates keyboard, touch and gamepad input into the pad, then draws the resulting state and handles the events.

![Input and map context feed the flight step. Updated state drives drawing, while events drive feedback.](figure:flight-model)

This separation gives each problem a clear place to inspect. A turn can be traced through the model; a camera or drawing issue can be investigated in the interface. It also lets the same flight rules run under several input methods.

## Controlling speed and height together

The lever has four positions: Land, Slow, Cruise and Fast. Their target air speeds are 230, 420, 650 and 900 map units per second. Slow, Cruise and Fast target 38%, 70% and 100% of the model’s normal maximum height.

Land targets ground level over a landing field. Elsewhere, it targets a low skim at 12% height, allowing the plane to keep moving. Steering is a separate input, with a maximum turn rate of 1.7 radians per second.

![The four lever positions set target air speed and height. Land descends over a field and skims elsewhere.](figure:four-notches)

Speed and height approach their targets through critically damped springs. The speed spring is set to 0.55 Hz and the height spring to 0.42 Hz. A separate 0.9 Hz spring slows the plane during its ground roll. These settings smooth changes instead of immediately replacing the current values with their targets.

The visible bank uses a simpler smoothing update towards the steering input. As the child releases the turn, the bank returns towards level. Linking speed and height reduces the number of controls to coordinate; whether those controls are comfortable for different ages still needs observation with children.

## Landing and staying within the open map

For a manual landing, the plane must be over a field, at the Land setting, and below 3% height. The field check rotates the plane’s position into the field’s local coordinates, then checks its distance from the centre. The allowed distances are 560 map units along the field and 300 across it, giving a full acceptance area of 1,120 by 600 units.

Once the plane touches down, its phase changes from `air` to `rolling`. The ground-roll spring slows it towards zero. Below a speed of 12, the model marks it as `down` and reports the world where it landed.

![Three situations: descending over a landing field, skimming over other ground, and turning towards the map interior at a boundary.](figure:nothing-to-fail)

The boundary check looks 750 units ahead along the heading. If that point is outside the open part of the child’s map, the model steers towards the map’s centre at 1.2 times the normal maximum turn rate. A cooldown limits repeated boundary messages.

The interface also offers a guided landing. That path preserves the initial velocity as the tangent of a smooth approach, brings the plane towards the selected field, and eases its height down. It is separate from manually steering over a field at the lowest notch.

There is no crash state, timer or score. Stars and sightings can produce feedback during the flight, but they do not become a persistent collection or a requirement for opening lessons. The intention is to make exploring comfortable, including when a child is still learning the controls.

## How wind affects the flight

The map supplies a wind vector for each position. Its main component moves east, corresponding to wind from the west, with gradual variation across the country. Over water, the field is multiplied by 1.25.

The plane’s height determines how much of that vector contributes to its ground velocity. The multiplier is `0.35 + 0.65 × height`, so the wind has less influence near the ground and reaches its full strength at the normal maximum height.

![Air velocity and height-scaled wind combine into ground velocity. At touchdown, the model separately classifies the wind as headwind or tailwind.](figure:into-the-wind)

The calculation is small enough to show directly:

```text
groundVelocity = headingVector × airSpeed
               + windAt(position) × (0.35 + 0.65 × height)
```

That ground velocity moves the plane and supplies the camera’s look-ahead direction. Clouds read the same wind field, moving at 35% of its strength and wrapping around the map bounds.

At touchdown, the model takes the dot product of wind and heading. A negative value identifies a headwind; the interface uses that classification to choose its landing message. The current messages describe a short, soft landing into the wind and a long roll with the wind behind.

The simulation has a narrower behaviour than those messages suggest. Once the plane enters the rolling phase, wind no longer contributes to its velocity and the same braking spring applies. Wind changes the airborne approach, but the code does not apply separate headwind and tailwind braking rules. That is a detail I would want to keep aligned as the feature develops.

## Updating flight and camera at different rates

The flight model advances in fixed steps at 60 steps per second. The loop limits catch-up work after a slow frame, keeping each simulation update small. When frames are delayed, this can leave simulation time behind elapsed time; it does not guarantee identical wall-clock progress under every load.

The camera updates with elapsed frame time. Its smoothing can therefore follow the display’s timing while the flight model keeps a fixed step size. This helps avoid making the camera’s movement depend on the number of simulation updates processed in one frame.

## Looking ahead and preparing the view

The camera aims at the plane’s position plus 0.8 seconds of its current ground velocity. That includes the influence of wind. A critically damped spring at 0.7 Hz moves the camera towards the target.

This leaves more of the view available in the direction of travel. As the heading or wind changes, the target moves with it and the camera follows smoothly.

![The current plane position, camera target 0.8 seconds ahead, and rendering hint 1.5 seconds ahead are separate positions computed from ground velocity.](figure:camera-lead)

The renderer receives a second look-ahead position at 1.5 seconds of ground velocity from the plane. This is a preparation hint for drawing the area the flight is approaching. Both offsets start at the plane’s current position; the 1.5-second hint is not added to the camera’s 0.8-second target.

At high speed, preparing the next area matters because the map draws a limited region around the view. Looking further ahead gives that work a chance to happen before the camera reaches it.

## Showing height on a flat map

Height is part of the flight state even though the map is drawn from above. The interface communicates it through the plane’s position, scale and shadow.

As height increases, the drawing shifts upwards and grows slightly. The shadow moves further away and fades from 0.28 opacity towards 0.14. Banking compresses the plane vertically by up to 22%, giving a visual cue that it is turning.

These cues are inexpensive transformations of the existing artwork. They help distinguish climbing, low flight and turning without requiring a three-dimensional scene.

## Describing the surroundings

While the plane is airborne, the interface periodically announces the current lever setting, the nearest world and its relative direction, and the compass direction the wind comes from. The interval is seven seconds.

The model supplies the `bearing` and `windFrom` helpers. `bearing` describes a destination as ahead, behind, left or right relative to the heading. `windFrom` reverses the wind vector before naming its compass direction, because the vector describes where the air is going and the announcement describes where it comes from.

Using the same flight state for drawing and announcements keeps those descriptions connected. The timing and wording still deserve their own review, particularly when several events happen close together.

## What I noticed while recording

While recording the demo, I noticed that a long map transition appeared as a cut. The navigation path eased towards its destination, but the recording showed the starting view followed by the destination, without the intermediate frames I expected. Shorter movements remained visible throughout.

That observation came from a Mac running Chrome on 28 November 2026. It points to a transition worth profiling, especially where a move requires a different set of map tiles. It does not establish the cause or describe performance on every device.

## Making room to explore

The flight is an optional way to spend time on the map. It has no attached lesson or assessment, and I do not have evidence that flying improves learning or navigation.

I’ve enjoyed working on how the controls, movement and camera fit together. Small changes to a spring or a look-ahead distance are immediately noticeable when flying. For now, the aim is a gentle way to explore the country around the lessons, and an experience families can try and help us improve.
