import { NARROW, Plate, frame, useNarrow, WIDE } from "./plate";

/**
 * The figures for the paper plane post, in the language plate.jsx sets: hairline boxes over a
 * water wash, the page's own two typefaces, no other colour. The plane is drawn as the same
 * small dart in every figure, so the eye carries it from one to the next.
 */

function Box({ x, y, w, h, title, sub, note, quiet }) {
    return (
        <g>
            {!quiet && <rect className="fig-wash" x={x} y={y} width={w} height={h} />}
            <rect className="fig-ink" x={x} y={y} width={w} height={h} />
            {title && (
                <text className="fig-title sm" x={x + 12} y={y + 24}>
                    {title}
                </text>
            )}
            {sub && (
                <text className="fig-sub" x={x + 12} y={y + 43}>
                    {sub}
                </text>
            )}
            {note && (
                <text className="fig-note" x={x + 12} y={y + 60}>
                    {note}
                </text>
            )}
        </g>
    );
}

function Arrow({ x1, y1, x2, y2, dash }) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const back = 7;
    const side = 3.2;
    const cls = dash ? "fig-mist dash" : "fig-mist";
    return (
        <g>
            <line className={cls} x1={x1} y1={y1} x2={x2} y2={y2} />
            <path
                className="fig-mist"
                d={`M${x2} ${y2} L${x2 - ux * back - uy * side} ${y2 - uy * back + ux * side} M${x2} ${y2} L${x2 - ux * back + uy * side} ${y2 - uy * back - ux * side}`}
            />
        </g>
    );
}

/** The plane, pointing along `deg`, drawn at the same size wherever it appears. */
function Dart({ x, y, deg = 0, k = 1 }) {
    return (
        <g transform={`translate(${x} ${y}) rotate(${deg}) scale(${k})`}>
            <path className="fig-ink" d="M-9 -6 L11 0 L-9 6 L-5 0 Z" />
            <path className="fig-mist" d="M-9 6 L-5 0" />
        </g>
    );
}

/* ---- what the model is given, and what it hands back ---- */

function FlightModel() {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;
    const inputs = [
        { title: "Pad", sub: "held, pressed, tapped", note: "keys, touch strip, gamepad" },
        { title: "Sky", sub: "bounds, fields, sights", note: "stars, and the wind at a point" },
        { title: "dt", sub: "one fixed step", note: "sixty a second" },
    ];
    const events = ["notch", "caught", "spotted", "turned", "touch", "landed"];

    // three boxes of bh with gap between them have to clear the plate's foot, which is why the
    // height is worked out from them rather than chosen
    const bw = narrow ? w - 28 : 196;
    const bh = 74;
    const gap = 14;
    const left = 14;
    const top = 16;
    const stack = 3 * bh + 2 * gap;
    const stepX = narrow ? left : left + bw + gap + 54;
    const stepY = narrow ? top + stack + 22 : top + bh + gap;
    const outX = narrow ? left : stepX + 206 + 54;
    const h = narrow ? stepY + bh + 24 + 3 * 20 + 34 : top + stack + 44;

    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label="The flight model takes a pad of held and pressed directions, a sky of bounds, fields, sights, stars and wind, and one fixed step. It returns a list of events. The page is outside it."
        >
            <Plate w={w} h={h} ground={[{ y: h - 34, amp: 7 }]}>
                {inputs.map((b, i) => (
                    <Box
                        key={b.title}
                        x={left}
                        y={top + i * (bh + gap)}
                        w={bw}
                        h={bh}
                        {...b}
                    />
                ))}
                <Box
                    x={stepX}
                    y={stepY}
                    w={narrow ? w - 28 : 206}
                    h={bh}
                    title="step()"
                    sub="316 lines, no page in it"
                    note="pure, and tested on its own"
                />
                <g>
                    <text className="fig-note" x={outX} y={narrow ? stepY + bh + 26 : stepY - 12}>
                        it hands back events
                    </text>
                    {events.map((e, i) => (
                        <text
                            key={e}
                            className="fig-sub"
                            x={outX + (narrow ? (i % 2) * 140 : 0)}
                            y={
                                (narrow ? stepY + bh + 46 : stepY + 8) +
                                (narrow ? Math.floor(i / 2) : i) * 20
                            }
                        >
                            {e}
                        </text>
                    ))}
                </g>
                {!narrow && (
                    <>
                        {[0, 1, 2].map((i) => (
                            <Arrow
                                key={i}
                                x1={left + bw + 8}
                                y1={top + i * (bh + gap) + bh / 2}
                                x2={stepX - 8}
                                y2={stepY + 26 + i * 11}
                            />
                        ))}
                        <Arrow
                            x1={stepX + 214}
                            y1={stepY + 38}
                            x2={outX - 10}
                            y2={stepY + 38}
                        />
                    </>
                )}
            </Plate>
        </svg>
    );
}

/* ---- the lever, and the two things that follow it ---- */

function FourNotches() {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;
    const h = narrow ? 300 : 260;

    const notches = [
        { name: "Land", speed: 230, height: 0 },
        { name: "Slow", speed: 420, height: 0.38 },
        { name: "Cruise", speed: 650, height: 0.7 },
        { name: "Fast", speed: 900, height: 1 },
    ];
    const left = 30;
    const right = w - 30;
    const span = right - left;
    const barY = narrow ? 230 : 196;
    const topY = 56;
    const atX = (i) => left + (span / 3) * i;

    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label="Four notches on one lever. Land, Slow, Cruise and Fast carry air speeds of 230, 420, 650 and 900 world units a second, and heights of nothing, 0.38, 0.7 and 1. Both follow the notch on their own spring."
        >
            <Plate w={w} h={h} ground={[{ y: h - 30, amp: 6 }]}>
                <text className="fig-title sm" x={left} y={24}>
                    one lever, four notches
                </text>
                <text className="fig-note" x={left} y={42}>
                    speed and height both follow it, each on its own spring
                </text>

                <path
                    className="fig-mist dash"
                    d={notches
                        .map(
                            (n, i) =>
                                `${i ? "L" : "M"}${atX(i)} ${barY - 20 - n.height * (barY - topY - 46)}`
                        )
                        .join(" ")}
                />
                {notches.map((n, i) => {
                    const y = barY - 20 - n.height * (barY - topY - 46);
                    return (
                        <g key={n.name}>
                            <line
                                className="fig-mist"
                                x1={atX(i)}
                                y1={barY}
                                x2={atX(i)}
                                y2={y}
                            />
                            <Dart x={atX(i)} y={y} deg={-6} k={n.height === 0 ? 0.8 : 1} />
                            <text
                                className="fig-sub"
                                x={atX(i)}
                                y={y - 18}
                                textAnchor="middle"
                            >
                                {n.height === 0 ? "on the ground" : `${n.height}`}
                            </text>
                        </g>
                    );
                })}

                <line className="fig-ink" x1={left} y1={barY} x2={right} y2={barY} />
                {notches.map((n, i) => (
                    <g key={n.name}>
                        <line
                            className="fig-ink"
                            x1={atX(i)}
                            y1={barY - 6}
                            x2={atX(i)}
                            y2={barY + 6}
                        />
                        <text
                            className="fig-title sm"
                            x={atX(i)}
                            y={barY + 28}
                            textAnchor="middle"
                        >
                            {n.name}
                        </text>
                        <text
                            className="fig-note"
                            x={atX(i)}
                            y={barY + 46}
                            textAnchor="middle"
                        >
                            {n.speed} a second
                        </text>
                    </g>
                ))}
            </Plate>
        </svg>
    );
}

/* ---- the three things that can happen, none of which is a failure ---- */

function NothingToFail() {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;
    const panelW = narrow ? w - 28 : (w - 28 - 32) / 3;
    const panelH = 148;
    const h = narrow ? 3 * (panelH + 16) + 54 : panelH + 72;
    const top = 46;
    const at = (i) =>
        narrow
            ? { x: 14, y: top + i * (panelH + 16) }
            : { x: 14 + i * (panelW + 16), y: top };

    const panels = [
        {
            title: "over a field, lever down",
            note: "it touches, rolls, and stops",
        },
        {
            title: "anywhere else, lever down",
            note: "it skims low and flies on",
        },
        {
            title: "at the edge of the drawn map",
            note: "it turns back by itself",
        },
    ];

    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label="Three outcomes. Over a landing field with the lever at its lowest the plane comes down. Anywhere else at that notch it skims and flies on. Within 750 units of paper the map has not drawn, it turns back towards the middle."
        >
            <Plate w={w} h={h} ground={[{ y: h - 26, amp: 6 }]}>
                <text className="fig-title sm" x={14} y={24}>
                    nothing to crash into, and nothing to fail
                </text>
                {panels.map((p, i) => {
                    const { x, y } = at(i);
                    const midY = y + 92;
                    return (
                        <g key={p.title}>
                            <rect
                                className="fig-wash"
                                x={x}
                                y={y}
                                width={panelW}
                                height={panelH}
                            />
                            <rect
                                className="fig-ink"
                                x={x}
                                y={y}
                                width={panelW}
                                height={panelH}
                            />
                            <text className="fig-sub" x={x + 12} y={y + 24}>
                                {p.title}
                            </text>

                            {i === 0 && (
                                <>
                                    <line
                                        className="fig-ink"
                                        x1={x + 18}
                                        y1={midY + 22}
                                        x2={x + panelW - 18}
                                        y2={midY + 22}
                                    />
                                    <path
                                        className="fig-mist dash"
                                        d={`M${x + 22} ${midY - 22} Q ${x + panelW / 2} ${midY + 6} ${x + panelW - 40} ${midY + 20}`}
                                    />
                                    <Dart x={x + panelW - 40} y={midY + 16} deg={6} />
                                </>
                            )}
                            {i === 1 && (
                                <>
                                    <path
                                        className="fig-mist"
                                        d={`M${x + 16} ${midY + 26} q ${panelW / 4} 6 ${panelW / 2} 0 t ${panelW / 2} 0`}
                                    />
                                    <path
                                        className="fig-mist dash"
                                        d={`M${x + 20} ${midY - 6} Q ${x + panelW / 2} ${midY + 16} ${x + panelW - 20} ${midY - 6}`}
                                    />
                                    <Dart x={x + panelW / 2} y={midY + 9} deg={0} />
                                </>
                            )}
                            {i === 2 && (
                                <>
                                    <line
                                        className="fig-ink"
                                        x1={x + panelW - 38}
                                        y1={y + 36}
                                        x2={x + panelW - 38}
                                        y2={y + panelH - 16}
                                    />
                                    <text
                                        className="fig-note"
                                        x={x + panelW - 44}
                                        y={y + 52}
                                        textAnchor="end"
                                    >
                                        not drawn
                                    </text>
                                    <path
                                        className="fig-mist dash"
                                        d={`M${x + 20} ${midY + 20} Q ${x + panelW - 54} ${midY + 16} ${x + panelW - 58} ${midY - 18}`}
                                    />
                                    <Dart x={x + panelW - 58} y={midY - 18} deg={-96} />
                                </>
                            )}

                            <text className="fig-note" x={x + 12} y={y + panelH - 14}>
                                {p.note}
                            </text>
                        </g>
                    );
                })}
            </Plate>
        </svg>
    );
}

/* ---- where the camera looks, and where the map is drawn ---- */

function CameraLead() {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;
    const h = narrow ? 250 : 215;
    const y = narrow ? 130 : 118;
    const left = 40;
    const right = w - 40;
    const planeX = left + (right - left) * 0.2;
    const camX = left + (right - left) * 0.08;
    const leadX = left + (right - left) * 0.47;
    const drawX = left + (right - left) * 0.84;

    const mark = (x, label, sub, up) => (
        <g>
            <line
                className="fig-mist"
                x1={x}
                y1={up ? y - 14 : y + 14}
                x2={x}
                y2={up ? y - 40 : y + 40}
            />
            <text
                className="fig-sub"
                x={x}
                y={up ? y - 48 : y + 58}
                textAnchor="middle"
            >
                {label}
            </text>
            <text
                className="fig-note"
                x={x}
                y={up ? y - 32 : y + 76}
                textAnchor="middle"
            >
                {sub}
            </text>
        </g>
    );

    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label="The camera does not sit on the plane. It springs towards a point eight tenths of a second ahead of it, and the map is drawn for where the camera will be a second and a half further on."
        >
            <Plate w={w} h={h} ground={[{ y: h - 24, amp: 6 }]}>
                <text className="fig-title sm" x={14} y={24}>
                    the camera aims where the plane will be
                </text>
                <line className="fig-ink" x1={left} y1={y} x2={right} y2={y} />
                <Arrow x1={right - 70} y1={y} x2={right - 10} y2={y} />

                <circle className="fig-ink" cx={camX} cy={y} r={5} fill="none" />
                {mark(camX, "camera", "spring, 0.7 Hz", false)}

                <Dart x={planeX} y={y} deg={0} />
                {mark(planeX, "plane", "where it is now", true)}

                <circle className="fig-mist" cx={leadX} cy={y} r={4} fill="none" />
                {mark(leadX, "what it aims at", "0.8 s ahead", false)}

                <circle className="fig-mist" cx={drawX} cy={y} r={4} fill="none" />
                {mark(drawX, "drawn already", "1.5 s ahead", true)}

                <Arrow x1={camX + 10} y1={y - 10} x2={leadX - 8} y2={y - 10} dash />
            </Plate>
        </svg>
    );
}

/* ---- the wind, and the two ways a landing goes ---- */

function IntoTheWind() {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;
    const panelW = narrow ? w - 28 : (w - 28 - 20) / 2;
    const panelH = 150;
    const h = narrow ? 2 * (panelH + 16) + 66 : panelH + 82;
    const top = 74;

    const strip = (x, y, label, note, into) => {
        const runway = { x: x + 22, y: y + panelH - 44, w: panelW - 44 };
        const touch = into ? runway.x + runway.w * 0.62 : runway.x + runway.w * 0.2;
        return (
            <g>
                <rect className="fig-wash" x={x} y={y} width={panelW} height={panelH} />
                <rect className="fig-ink" x={x} y={y} width={panelW} height={panelH} />
                <text className="fig-sub" x={x + 12} y={y + 24}>
                    {label}
                </text>
                {[0, 1, 2].map((i) => (
                    <g key={i}>
                        <Arrow
                            x1={into ? x + panelW - 24 : x + 24}
                            y1={y + 42 + i * 13}
                            x2={into ? x + panelW - 74 : x + 74}
                            y2={y + 42 + i * 13}
                        />
                    </g>
                ))}
                <line
                    className="fig-ink"
                    x1={runway.x}
                    y1={runway.y}
                    x2={runway.x + runway.w}
                    y2={runway.y}
                />
                <path
                    className="fig-mist dash"
                    d={`M${runway.x + 6} ${runway.y - 34} Q ${(runway.x + touch) / 2 + 20} ${runway.y - 20} ${touch} ${runway.y - 6}`}
                />
                <Dart x={touch} y={runway.y - 6} deg={4} />
                <line
                    className="fig-mist"
                    x1={touch}
                    y1={runway.y + 4}
                    x2={runway.x + runway.w - 6}
                    y2={runway.y + 4}
                />
                <text className="fig-note" x={x + 12} y={y + panelH - 14}>
                    {note}
                </text>
            </g>
        );
    };

    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label="The wind blows from the west and is stronger over the sea. Landing into it the plane is slower over the ground, so it touches late and stops short. With the wind behind, it touches early and rolls a long way."
        >
            <Plate w={w} h={h} ground={[{ y: h - 26, amp: 6 }]}>
                <text className="fig-title sm" x={14} y={24}>
                    the wind is a field, not a number
                </text>
                <text className="fig-note" x={14} y={42}>
                    from the west, and stronger over the sea
                </text>
                <text className="fig-note" x={14} y={58}>
                    {narrow
                        ? "it carries more the higher you fly"
                        : "it carries the plane more the higher it flies"}
                </text>
                {strip(14, top, "into the wind", "a short, soft landing", true)}
                {strip(
                    narrow ? 14 : 14 + panelW + 20,
                    narrow ? top + panelH + 16 : top,
                    "with the wind behind",
                    "a long roll",
                    false
                )}
            </Plate>
        </svg>
    );
}

export const PLANE_FIGURES = {
    "flight-model": FlightModel,
    "four-notches": FourNotches,
    "nothing-to-fail": NothingToFail,
    "camera-lead": CameraLead,
    "into-the-wind": IntoTheWind,
};
