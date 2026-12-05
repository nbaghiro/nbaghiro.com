import { NARROW, WIDE, Plate, frame, useNarrow } from "./plate";

function Box({ x, y, w, title, lines, accent = false }) {
    return (
        <g>
            <rect
                className="fig-wash"
                x={x}
                y={y}
                width={w}
                height={96}
                rx="3"
            />
            <rect
                className={accent ? "fig-water" : "fig-ink"}
                x={x}
                y={y}
                width={w}
                height={96}
                rx="3"
                fill="none"
            />
            <text className="fig-title" x={x + 14} y={y + 26}>
                {title}
            </text>
            {lines.map((line, i) => (
                <text
                    key={line}
                    className="fig-sub"
                    x={x + 14}
                    y={y + 51 + i * 19}
                >
                    {line}
                </text>
            ))}
        </g>
    );
}
function Arrow({ x1, y1, x2, y2, dashed = false }) {
    return (
        <g
            className="fig-water"
            fill="none"
            strokeDasharray={dashed ? "5 5" : undefined}
        >
            <path d={`M${x1} ${y1}L${x2} ${y2}`} />
            <path
                strokeDasharray="none"
                d={
                    x1 === x2
                        ? `M${x2 - 4} ${y2 - 6}l4 6 4-6`
                        : `M${x2 - 6} ${y2 - 4}l6 4-6 4`
                }
            />
        </g>
    );
}
function Canvas({ title, subtitle, w, h, children }) {
    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label={`${title}. ${subtitle}`}
        >
            <Plate w={w} h={h} ground={[{ y: h - 25, amp: 4 }]}>
                <text className="fig-title" x="14" y="28">
                    {title}
                </text>
                <text className="fig-sub" x="14" y="50">
                    {subtitle}
                </text>
                {children}
            </Plate>
        </svg>
    );
}
function Boundaries() {
    const narrow = useNarrow(),
        w = narrow ? NARROW : WIDE;
    const items = [
        [
            "01 · commit intent",
            ["booking change + delivery", "one PostgreSQL transaction"],
        ],
        [
            "02 · claim and send",
            ["save claim; release lock", "then contact the provider"],
        ],
        [
            "03 · record evidence",
            ["check claim before updating", "callbacks can update later"],
        ],
    ];
    return (
        <Canvas
            title="The transaction boundaries"
            subtitle="The network call runs after the claim commits."
            w={w}
            h={narrow ? 490 : 252}
        >
            {items.map(([title, lines], i) => {
                const x = narrow ? 14 : 14 + i * 270,
                    y = narrow ? 78 + i * 126 : 82,
                    bw = narrow ? 308 : 250;
                return (
                    <g key={title}>
                        <Box
                            x={x}
                            y={y}
                            w={bw}
                            title={title}
                            lines={lines}
                            accent={i === 0}
                        />
                        {i < 2 && (
                            <Arrow
                                x1={narrow ? 168 : x + bw}
                                y1={narrow ? y + 96 : y + 48}
                                x2={narrow ? 168 : x + 269}
                                y2={narrow ? y + 120 : y + 48}
                            />
                        )}
                    </g>
                );
            })}
        </Canvas>
    );
}
function Outcomes() {
    const narrow = useNarrow(),
        w = narrow ? NARROW : WIDE;
    const rows = [
        ["accepted", "send response succeeds"],
        ["queued", "known temporary failure"],
        ["ambiguous", "outcome is unconfirmed"],
        ["failed", "rejection or send policy"],
    ];
    return (
        <Canvas
            title="Outcomes after a send attempt"
            subtitle="Each outcome has a different next step."
            w={w}
            h={narrow ? 660 : 510}
        >
            <Box
                x={14}
                y={78}
                w={narrow ? 308 : 240}
                title="sending"
                lines={[
                    "worker owns a persisted claim",
                    "provider request is in flight",
                ]}
            />
            {rows.map(([title, detail], i) => {
                const y = narrow ? 204 + i * 90 : 78 + i * 90,
                    x = narrow ? 44 : 430;
                return (
                    <g key={title}>
                        <path
                            className="fig-mist"
                            fill="none"
                            d={
                                narrow
                                    ? `M28 174V${y + 32}H44`
                                    : `M254 126H340V${y + 32}H430`
                            }
                        />
                        <rect
                            className="fig-wash"
                            x={x}
                            y={y}
                            width={narrow ? 278 : 370}
                            height="68"
                            rx="3"
                        />
                        <text className="fig-title" x={x + 14} y={y + 25}>
                            {title}
                        </text>
                        <text className="fig-sub" x={x + 14} y={y + 49}>
                            {detail}
                        </text>
                    </g>
                );
            })}
            <text className="fig-sub" x="14" y={narrow ? 602 : 463}>
                Email callbacks add later evidence, including delivery.
            </text>
        </Canvas>
    );
}
function Uncertainty() {
    const narrow = useNarrow(),
        w = narrow ? NARROW : WIDE;
    const items = [
        [
            "A · stops before sending",
            ["claim committed", "provider never contacted"],
        ],
        [
            "B · stops after acceptance",
            ["provider accepted the message", "response never saved"],
        ],
    ];
    return (
        <Canvas
            title="Two histories, one saved state"
            subtitle="An expired lease cannot tell them apart."
            w={w}
            h={narrow ? 510 : 342}
        >
            {items.map(([title, lines], i) => (
                <g key={title}>
                    <Box
                        x={narrow ? 14 : 14 + i * 420}
                        y={narrow ? 78 + i * 122 : 82}
                        w={narrow ? 308 : 372}
                        title={title}
                        lines={lines}
                    />
                    {!narrow && (
                        <path
                            className="fig-mist"
                            fill="none"
                            d={`M${200 + i * 420} 178V210H410V230`}
                        />
                    )}
                </g>
            ))}
            {narrow && <Arrow x1={168} y1={296} x2={168} y2={328} />}
            <rect
                className="fig-wash"
                x={narrow ? 14 : 210}
                y={narrow ? 336 : 230}
                width={narrow ? 308 : 400}
                height="98"
                rx="3"
            />
            <text
                className="fig-title"
                x={narrow ? 28 : 228}
                y={narrow ? 363 : 257}
            >
                sending → ambiguous
            </text>
            <text
                className="fig-sub"
                x={narrow ? 28 : 228}
                y={narrow ? 390 : 284}
            >
                The sweep stops automatic retries.
            </text>
            <text
                className="fig-sub"
                x={narrow ? 28 : 228}
                y={narrow ? 412 : 306}
            >
                Either history needs more evidence.
            </text>
        </Canvas>
    );
}
function CallbackRace() {
    const narrow = useNarrow(),
        w = narrow ? NARROW : WIDE;
    const events = [
        ["Worker", "claim A committed; send begins"],
        ["Callback", "delivered saved; claim cleared"],
        ["Worker", "acceptance arrives; claim no longer matches"],
        ["Database", "delivered remains unchanged"],
    ];
    return (
        <Canvas
            title="A callback arrives before the send returns"
            subtitle="The claim check preserves the newer evidence."
            w={w}
            h={narrow ? 530 : 398}
        >
            <path
                className="fig-mist"
                d={`M32 90V${narrow ? 446 : 320}`}
                fill="none"
            />
            {events.map(([actor, detail], i) => {
                const y = 90 + i * (narrow ? 102 : 70);
                return (
                    <g key={`${actor}-${i}`}>
                        <circle className="fig-wash" cx="32" cy={y} r="12" />
                        <circle
                            className="fig-water"
                            cx="32"
                            cy={y}
                            r="12"
                            fill="none"
                        />
                        <text
                            className="fig-sub"
                            x="32"
                            y={y + 4}
                            textAnchor="middle"
                        >
                            {i + 1}
                        </text>
                        <text className="fig-title" x="60" y={y + 5}>
                            {actor}
                        </text>
                        {narrow ? (
                            <>
                                <text className="fig-sub" x="60" y={y + 29}>
                                    {i === 2 ? "acceptance arrives;" : detail}
                                </text>
                                {i === 2 && (
                                    <text className="fig-sub" x="60" y={y + 48}>
                                        claim no longer matches
                                    </text>
                                )}
                            </>
                        ) : (
                            <text className="fig-sub" x="210" y={y + 5}>
                                {detail}
                            </text>
                        )}
                    </g>
                );
            })}
        </Canvas>
    );
}
export const DELIVERY_FIGURES = {
    "delivery-boundaries": Boundaries,
    "delivery-outcomes": Outcomes,
    "delivery-uncertainty": Uncertainty,
    "delivery-callback-race": CallbackRace,
};
