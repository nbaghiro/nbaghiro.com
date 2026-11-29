import { NARROW, Plate, frame, useNarrow, WIDE } from "./plate";

/**
 * The figures for the search measurement post. Everything drawn here is a reading taken on
 * 29 November 2026, so the figures include the collection date.
 */

function Yes({ x, y }) {
    return <path className="fig-ink" d={`M${x - 5} ${y} l4 4 l7 -9`} />;
}
function No({ x, y }) {
    return <path className="fig-mist" d={`M${x - 4} ${y - 4} l9 9 M${x + 5} ${y - 4} l-9 9`} />;
}

function Box({ x, y, w, h, title, sub, note }) {
    return (
        <g>
            <rect className="fig-wash" x={x} y={y} width={w} height={h} />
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

/* ---- ten homepages, as they come off the wire ---- */

function HomepageSpread() {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;

    const ROWS = [
        ["canva.com", "26,251", 0, 0],
        ["webflow.com", "15,985", 1, 1],
        ["figma.com", "4,360", 1, 1],
        ["linear.app", "3,982", 1, 0],
        ["shopify.com", "833", 0, 0],
        ["vercel.com", "672", 1, 1],
        ["notion.com", "194", 1, 1],
        ["zapier.com", "135", 1, 1],
        ["stripe.com", "8", 1, 1],
        ["duolingo.com", "0", 1, 0],
    ];

    const left = 14;
    const nameW = narrow ? 96 : 150;
    const head = 56;
    const rowH = 25;
    const h = head + ROWS.length * rowH + 62;
    const bodyW = w - 28 - nameW;
    const barMax = narrow ? bodyW - 112 : bodyW - 190;
    const widest = 26251;
    const scale = (n) => Math.max(1.5, (Number(n.replace(/,/g, "")) / widest) * barMax);
    const colCanon = left + nameW + barMax + (narrow ? 60 : 96);
    const colLd = colCanon + (narrow ? 38 : 70);

    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label="Words in the first response for ten product homepages, from 26,251 at canva.com down to zero at duolingo.com, with whether each carries a canonical link and structured data. Read on 29 November 2026."
        >
            <Plate w={w} h={h} ground={[{ y: h - 24, amp: 6 }]}>
                <text className="fig-title sm" x={left} y={22}>
                    {narrow ? "words before any script runs" : "words in the first response, before any script runs"}
                </text>
                <text className="fig-note" x={colCanon - 14} y={head - 12}>
                    canon.
                </text>
                <text className="fig-note" x={colLd - 10} y={head - 12}>
                    schema
                </text>
                <line className="fig-ink" x1={left} y1={head - 4} x2={w - 14} y2={head - 4} />

                {ROWS.map(([site, words, canon, ld], i) => {
                    const y = head + i * rowH;
                    const mid = y + rowH / 2 + 3;
                    return (
                        <g key={site}>
                            <text className="fig-sub" x={left + 2} y={mid}>
                                {site}
                            </text>
                            <rect
                                className="fig-wash strong"
                                x={left + nameW}
                                y={y + 5}
                                width={scale(words)}
                                height={rowH - 12}
                            />
                            <text
                                className="fig-note"
                                x={left + nameW + scale(words) + 7}
                                y={mid}
                            >
                                {words}
                            </text>
                            {canon ? <Yes x={colCanon} y={mid - 4} /> : <No x={colCanon} y={mid - 4} />}
                            {ld ? <Yes x={colLd} y={mid - 4} /> : <No x={colLd} y={mid - 4} />}
                        </g>
                    );
                })}
                <line
                    className="fig-ink"
                    x1={left}
                    y1={head + ROWS.length * rowH + 2}
                    x2={w - 14}
                    y2={head + ROWS.length * rowH + 2}
                />
                <text className="fig-note" x={left} y={head + ROWS.length * rowH + 22}>
                    one request each, no JavaScript run, 29 November 2026
                </text>
            </Plate>
        </svg>
    );
}

/* ---- the shape of a programmatic estate ---- */

function ProgrammaticScale() {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;
    const h = narrow ? 330 : 244;
    const left = 14;
    const bw = narrow ? w - 28 : 236;
    const gap = narrow ? 12 : 30;
    const top = 60;

    const steps = [
        {
            title: "robots.txt",
            sub: "four sitemap lines",
            note: "two paths contain identifiers",
        },
        {
            title: "61 child sitemaps",
            sub: "2,500 urls in each one sampled",
            note: "~152,500 entries if counts match",
        },
        {
            title: "one page",
            sub: "6,958 words, 261 internal links",
            note: "10 blocks of structured data",
        },
    ];

    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label="Zapier's integration pages: robots.txt lists four sitemaps whose two paths contain identifiers, one index holds 61 child sitemaps with 2,500 urls in each one sampled, and a single page carries 6,958 words, 261 internal links and ten blocks of structured data."
        >
            <Plate w={w} h={h} ground={[{ y: h - 26, amp: 6 }]}>
                <text className="fig-title sm" x={left} y={22}>
                    Zapier’s sampled sitemap structure
                </text>
                <text className="fig-note" x={left} y={40}>
                    {narrow ? "zapier.com, 29 November 2026" : "zapier.com, read on 29 November 2026, two-service pages only"}
                </text>
                {steps.map((s, i) => {
                    const x = narrow ? left : left + i * (bw + gap);
                    const y = narrow ? top + i * 86 : top;
                    return (
                        <g key={s.title}>
                            <Box x={x} y={y} w={bw} h={74} {...s} />
                            {i < steps.length - 1 && (
                                <text
                                    className="fig-note"
                                    x={narrow ? x + bw / 2 : x + bw + gap / 2}
                                    y={narrow ? y + 82 : y + 40}
                                    textAnchor="middle"
                                >
                                    ↓
                                </text>
                            )}
                        </g>
                    );
                })}
                {!narrow && (
                    <text className="fig-note" x={left} y={top + 104}>
                        a second index holds 103 more child sitemaps, for templates alone
                    </text>
                )}
            </Plate>
        </svg>
    );
}

/* ---- two pages that disagree about structured data ---- */

function SchemaDisagreement() {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;
    const colW = narrow ? w - 28 : (w - 28 - 20) / 2;
    const panelH = 176;
    const h = narrow ? 2 * (panelH + 16) + 90 : panelH + 104;
    const top = 52;

    const panel = (x, y, head, words, lines, foot) => (
        <g>
            <rect className="fig-wash" x={x} y={y} width={colW} height={panelH} />
            <rect className="fig-ink" x={x} y={y} width={colW} height={panelH} />
            <text className="fig-title sm" x={x + 12} y={y + 26}>
                {head}
            </text>
            <text className="fig-sub" x={x + 12} y={y + 48}>
                {words}
            </text>
            {lines.map((t, i) => (
                <text key={t} className="fig-note" x={x + 12} y={y + 76 + i * 19}>
                    {t}
                </text>
            ))}
            <text className="fig-note" x={x + 12} y={y + panelH - 14}>
                {foot}
            </text>
        </g>
    );

    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label="A Stripe documentation page carries 25,694 words and no JSON-LD detected. A Zapier integration page carries 6,958 words and ten blocks, including FAQPage and HowTo, types with discontinued Google rich results."
        >
            <Plate w={w} h={h} ground={[{ y: h - 26, amp: 6 }]}>
                <text className="fig-title sm" x={14} y={22}>
                    Structured data in two responses
                </text>
                <text className="fig-note" x={14} y={40}>
                    text in initial HTML; canonical detected
                </text>
                {panel(
                    14,
                    top + 10,
                    "docs.stripe.com",
                    "25,694 words",
                    ["no JSON-LD detected", "75 internal links", "no hreflang"],
                    "sampled on 29 November 2026"
                )}
                {panel(
                    narrow ? 14 : 14 + colW + 20,
                    narrow ? top + 10 + panelH + 16 : top + 10,
                    "zapier.com integration page",
                    "6,958 words",
                    [
                        "10 blocks of structured data",
                        "261 internal links",
                        narrow ? "incl. FAQPage and HowTo" : "including FAQPage and HowTo",
                    ],
                    "Google rich results discontinued"
                )}
            </Plate>
        </svg>
    );
}

/* ---- what the robots files look like ---- */

function RobotsShapes() {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;
    const top = 74;
    const rowH = 30;
    // the plate is sized from the rows and the closing note, not guessed at
    const h = top + 5 * rowH + 44;
    const left = 14;
    const barLeft = left + (narrow ? 86 : 132);
    const barMax = w - barLeft - (narrow ? 70 : 110);
    const cap = 512000;
    const ROWS = [
        ["figma.com", 400545, "9,106 allow lines"],
        ["shopify.com", 12981, ""],
        ["canva.com", 6508, ""],
        ["zapier.com", 2027, ""],
        ["linear.app", 106, "two lines and a sitemap"],
    ];

    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label="Robots.txt sizes against Google's 500 kibibyte cap. Figma's is 400,545 bytes with 9,106 allow lines, Linear's is 106 bytes. Three of ten explicitly name at least one checked token."
        >
            <Plate w={w} h={h} ground={[{ y: h - 24, amp: 6 }]}>
                <text className="fig-title sm" x={left} y={22}>
                    Robots file sizes and Google’s limit
                </text>
                <text className="fig-note" x={left} y={40}>
                    the cap is 500 KiB; content past it is ignored
                </text>
                <line
                    className="fig-mist dash"
                    x1={barLeft + barMax}
                    y1={top - 12}
                    x2={barLeft + barMax}
                    y2={top + ROWS.length * rowH - 6}
                />
                <text
                    className="fig-note"
                    x={barLeft + barMax}
                    y={top - 18}
                    textAnchor="middle"
                >
                    500 KiB
                </text>
                {ROWS.map(([site, bytes, note], i) => {
                    const y = top + i * rowH;
                    const bw = Math.max(1.5, (bytes / cap) * barMax);
                    return (
                        <g key={site}>
                            <text className="fig-sub" x={left} y={y + 12}>
                                {site}
                            </text>
                            <rect
                                className="fig-wash strong"
                                x={barLeft}
                                y={y}
                                width={bw}
                                height={15}
                            />
                            <text className="fig-note" x={barLeft + bw + 7} y={y + 12}>
                                {bytes.toLocaleString()}
                            </text>
                            {/* a long bar has no room after it before the cap line, so its note sits inside */}
                            {note && !narrow && (
                                <text
                                    className="fig-note"
                                    x={bw > barMax * 0.5 ? barLeft + 10 : barLeft + bw + 92}
                                    y={y + 12}
                                >
                                    {note}
                                </text>
                            )}
                        </g>
                    );
                })}
                <text className="fig-note" x={left} y={top + ROWS.length * rowH + 18}>
                    {narrow
                        ? "3 of 10 name a checked token"
                        : "3 of 10 explicitly name at least one of the four checked tokens"}
                </text>
            </Plate>
        </svg>
    );
}

export const SEARCH_FIGURES = {
    "homepage-spread": HomepageSpread,
    "programmatic-scale": ProgrammaticScale,
    "schema-disagreement": SchemaDisagreement,
    "robots-shapes": RobotsShapes,
};
