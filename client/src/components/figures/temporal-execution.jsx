import { Plate, frame, useNarrow, WIDE, NARROW } from "./plate";

const ink = "#274d48",
    muted = "#718681",
    pale = "#dce7e1",
    accent = "#ae8866";
function Text({ x, y, children, small = false, fill = ink, anchor = "start" }) {
    return (
        <text
            x={x}
            y={y}
            fill={fill}
            textAnchor={anchor}
            style={{ fontSize: small ? 12 : 15, fontFamily: "inherit" }}
        >
            {children}
        </text>
    );
}
function Line({ x1, y1, x2, y2, dashed = false, color = muted }) {
    return (
        <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={color}
            strokeWidth="1.2"
            strokeDasharray={dashed ? "4 5" : undefined}
        />
    );
}
function Shell({ title, subtitle, h, w, children, label }) {
    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label={label || title}
        >
            <Plate w={w} h={h} ground={[{ y: h - 24, amp: 3 }]}>
                <text className="fig-title sm" x="14" y="27">
                    {title}
                </text>
                <Text x={14} y={49} small fill={muted}>
                    {subtitle}
                </Text>
                {children}
            </Plate>
        </svg>
    );
}
function Box({ x, y, w, title, lines, tint = false }) {
    return (
        <g>
            <rect
                x={x}
                y={y}
                width={w}
                height="92"
                rx="5"
                fill={tint ? pale : "#f1f3ef"}
                stroke="#b9c9c2"
            />
            <Text x={x + 15} y={y + 25}>
                {title}
            </Text>
            {lines.map((s, i) => (
                <Text key={s} x={x + 15} y={y + 48 + i * 17} small fill={muted}>
                    {s}
                </Text>
            ))}
        </g>
    );
}
function System() {
    const n = useNarrow(),
        w = n ? NARROW : WIDE;
    const nodes = [
        [
            "Public workflow API",
            "creates the application record",
            "starts execution by stable ID",
        ],
        [
            "Temporal service",
            "execution history + task queue",
            "records progress for recovery",
        ],
        [
            "FlowMaestro worker",
            "graph scheduler or agent loop",
            "Activities call outside services",
        ],
        [
            "Application projection",
            "database status + Redis events",
            "feeds the product interface",
        ],
    ];
    return (
        <Shell
            w={w}
            h={n ? 574 : 382}
            title="From a request to durable execution"
            subtitle="Runtime history and product state have separate roles"
        >
            {nodes.map(([title, ...lines], i) => {
                const x = n ? 20 : (i % 2) * 406 + 14,
                    y = n ? 80 + i * 114 : 85 + Math.floor(i / 2) * 136;
                return (
                    <g key={title}>
                        {n && i > 0 && (
                            <Line x1={40} y1={y - 22} x2={40} y2={y} />
                        )}
                        <Box
                            x={x}
                            y={y}
                            w={n ? 296 : 378}
                            title={`${i + 1}. ${title}`}
                            lines={lines}
                            tint={i === 1}
                        />
                    </g>
                );
            })}
            {!n && (
                <>
                    <Line x1={392} y1={131} x2={420} y2={131} />
                    <Line x1={609} y1={177} x2={609} y2={201} />
                    <Line x1={609} y1={201} x2={203} y2={201} />
                    <Line x1={203} y1={201} x2={203} y2={221} />
                    <Line x1={392} y1={267} x2={420} y2={267} />
                    <Text x={14} y={344} small fill={muted}>
                        Database creation and Temporal start are separate writes
                        in the inspected API path.
                    </Text>
                </>
            )}
        </Shell>
    );
}
function Batch() {
    const n = useNarrow(),
        w = n ? NARROW : WIDE,
        left = n ? 48 : 112,
        end = w - 25,
        span = end - left;
    const barrier = left + span * 0.68;
    return (
        <Shell
            w={w}
            h={352}
            title="A batch finishes before the next starts"
            subtitle="Illustrative timing · C depends on A, not B"
        >
            {[110, 173, 236].map((y, i) => (
                <g key={y}>
                    <Text x={n ? 15 : 35} y={y + 5}>
                        {["A", "B", "C"][i]}
                    </Text>
                    <Line x1={left} y1={y} x2={end} y2={y} color="#cbd6d0" />
                </g>
            ))}
            <rect
                x={left}
                y={98}
                width={span * 0.22}
                height="24"
                rx="4"
                fill={ink}
            />
            <rect
                x={left}
                y={161}
                width={span * 0.68}
                height="24"
                rx="4"
                fill={ink}
            />
            <rect
                x={barrier}
                y={224}
                width={span * 0.28}
                height="24"
                rx="4"
                fill={accent}
            />
            <Line x1={barrier} y1={76} x2={barrier} y2={265} dashed />
            <Line
                x1={left + span * 0.22}
                y1={124}
                x2={barrier}
                y2={124}
                dashed
            />
            <Text x={left + span * 0.25} y={146} small fill={muted}>
                C waits
            </Text>
            <Text x={left} y={290} small>
                Same context snapshot for A and B.
            </Text>
            <Text x={left} y={310} small fill={muted}>
                Outputs are applied after Promise.all.
            </Text>
        </Shell>
    );
}
function Retry() {
    const n = useNarrow(),
        w = n ? NARROW : WIDE;
    const events = [
        ["Request sent", "Activity attempt 1", ink],
        ["Ticket created", "external effect succeeds", ink],
        ["Worker stops", "completion not recorded", accent],
        ["Request retried", "same logical operation", ink],
    ];
    return (
        <Shell
            w={w}
            h={n ? 470 : 323}
            title="The acknowledgement gap"
            subtitle="Recovery must account for an uncertain external result"
        >
            {events.map(([a, b, c], i) => {
                const x = n ? 34 : 45 + i * 203,
                    y = n ? 95 + i * 76 : 117;
                return (
                    <g key={a}>
                        {i < 3 && (
                            <Line
                                x1={x}
                                y1={y}
                                x2={n ? x : x + 203}
                                y2={n ? y + 76 : y}
                                color="#b5c7bf"
                            />
                        )}
                        <circle cx={x} cy={y} r="7" fill={c} />
                        <Text x={n ? 56 : x - 13} y={n ? y - 2 : y + 35}>
                            {a}
                        </Text>
                        <Text
                            x={n ? 56 : x - 13}
                            y={n ? y + 19 : y + 57}
                            small
                            fill={muted}
                        >
                            {b}
                        </Text>
                    </g>
                );
            })}
            <rect
                x="14"
                y={n ? 390 : 220}
                width={w - 28}
                height="49"
                rx="4"
                fill={pale}
            />
            <Text x={28} y={n ? 411 : 241} small>
                Use one identity across attempts.
            </Text>
            <Text x={28} y={n ? 428 : 258} small fill={muted}>
                A retry is not a new intended operation.
            </Text>
        </Shell>
    );
}
function Review() {
    const n = useNarrow(),
        w = n ? NARROW : WIDE;
    const stages = [
        [
            "Node requests review",
            "The batch finishes before",
            "the result is processed.",
        ],
        [
            "Workflow waits",
            "condition watches pending",
            "review or cancellation.",
        ],
        [
            "Response continues work",
            "The current handler accepts",
            "a response while pending.",
        ],
    ];
    return (
        <Shell
            w={w}
            h={n ? 515 : 336}
            title="A review is part of execution state"
            subtitle="Current implementation · one pending review slot"
        >
            {stages.map(([title, ...lines], i) => (
                <g key={title}>
                    {i > 0 && (
                        <Line
                            x1={n ? 35 : 14 + i * 270 - 18}
                            y1={n ? 84 + i * 111 - 19 : 133}
                            x2={n ? 35 : 14 + i * 270}
                            y2={n ? 84 + i * 111 : 133}
                        />
                    )}
                    <Box
                        x={n ? 14 : 14 + i * 270}
                        y={n ? 84 + i * 111 : 87}
                        w={n ? 308 : 252}
                        title={title}
                        lines={lines}
                        tint={i === 1}
                    />
                </g>
            ))}
            <Text x={14} y={n ? 440 : 231} small>
                Next: request IDs, deduplication and an inbox.
            </Text>
            <Text x={14} y={n ? 461 : 252} small fill={muted}>
                Early responses need somewhere to wait too.
            </Text>
            {!n && (
                <Text x={14} y={278} small fill={muted}>
                    The current condition does not apply the review payload’s
                    timeout.
                </Text>
            )}
        </Shell>
    );
}
function History() {
    const n = useNarrow(),
        w = n ? NARROW : WIDE;
    return (
        <Shell
            w={w}
            h={n ? 478 : 350}
            title="One Workflow ID, successive Runs"
            subtitle="Agent loop · Continue-As-New at 50-iteration boundaries"
        >
            <Box
                x={14}
                y={86}
                w={n ? 308 : 330}
                title="Run A · accumulated history"
                lines={[
                    "Model calls, tool results and waits",
                    "Selected state prepared for transfer",
                ]}
            />
            <Box
                x={n ? 14 : 475}
                y={n ? 248 : 86}
                w={n ? 308 : 330}
                title="Run B · fresh history"
                lines={[
                    "Same application execution and thread",
                    "Conversation and counters passed in",
                ]}
                tint
            />
            {Array.from({ length: 13 }, (_, i) => (
                <rect
                    key={i}
                    x={28 + i * (n ? 21 : 23)}
                    y={158}
                    width="12"
                    height="6"
                    fill={i % 3 ? muted : ink}
                />
            ))}
            {n ? (
                <>
                    <Line x1={35} y1={178} x2={35} y2={248} />
                    <Text x={52} y={210} small>
                        Explicit continuation arguments
                    </Text>
                    <Text x={52} y={229} small fill={muted}>
                        New Run ID
                    </Text>
                </>
            ) : (
                <>
                    <Line x1={344} y1={132} x2={475} y2={132} />
                    <Text x={409} y={114} small anchor="middle">
                        carry state
                    </Text>
                    <Text x={409} y={155} small anchor="middle" fill={muted}>
                        new Run ID
                    </Text>
                </>
            )}
            <Text x={14} y={n ? 387 : 236} small>
                Local variables do not transfer automatically.
            </Text>
            <Text x={14} y={n ? 408 : 258} small fill={muted}>
                Audit queued input and flags at the boundary.
            </Text>
            <Text x={14} y={n ? 434 : 289} small fill={muted}>
                Model context and runtime history are separate.
            </Text>
        </Shell>
    );
}
function Frameworks() {
    const n = useNarrow(),
        w = n ? NARROW : WIDE;
    const rows = [
        [
            "FlowMaestro + Temporal",
            "Our graph and agent policy",
            "Temporal history + worker Activities",
        ],
        [
            "LangGraph",
            "Graph state and agent control",
            "Checkpoints + configured persistence",
        ],
        [
            "Pydantic AI",
            "Agent, model and tool abstractions",
            "Durability through an integrated runtime",
        ],
        [
            "Restate",
            "Services, objects and Workflows",
            "Journaled operations + keyed state",
        ],
        [
            "Inngest",
            "Event-triggered functions",
            "Recorded steps + durable coordination",
        ],
        [
            "DBOS",
            "Workflow library in the application",
            "Workflow and step state in PostgreSQL",
        ],
    ];
    return (
        <Shell
            w={w}
            h={n ? 709 : 466}
            title="Different parts of the execution stack"
            subtitle="Architecture comparison · not a performance ranking"
        >
            {!n && (
                <>
                    <Text x={270} y={87} small fill={muted}>
                        APPLICATION MODEL
                    </Text>
                    <Text x={541} y={87} small fill={muted}>
                        RECOVERY FOUNDATION
                    </Text>
                </>
            )}
            {rows.map(([name, model, runtime], i) => {
                const y = n ? 85 + i * 97 : 119 + i * 49;
                return (
                    <g key={name}>
                        <Line
                            x1={14}
                            y1={y + (n ? 76 : 29)}
                            x2={w - 14}
                            y2={y + (n ? 76 : 29)}
                            color="#c4d1c9"
                        />
                        <Text x={14} y={y}>
                            {name}
                        </Text>
                        <Text
                            x={n ? 14 : 270}
                            y={n ? y + 24 : y}
                            small
                            fill={muted}
                        >
                            {model}
                        </Text>
                        <Text
                            x={n ? 14 : 541}
                            y={n ? y + 45 : y}
                            small
                            fill={muted}
                        >
                            {runtime}
                        </Text>
                    </g>
                );
            })}
            {!n && (
                <Text x={14} y={430} small fill={muted}>
                    Agent abstractions and durable runtimes can be combined
                    rather than selected as substitutes.
                </Text>
            )}
        </Shell>
    );
}
export const TEMPORAL_FIGURES = {
    "temporal-system": System,
    "temporal-batch": Batch,
    "temporal-retry": Retry,
    "temporal-review": Review,
    "temporal-history": History,
    "temporal-frameworks": Frameworks,
};
