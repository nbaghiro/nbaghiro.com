import { Plate, frame, useNarrow, WIDE, NARROW } from "./plate";

function Diagram({
    title,
    subtitle,
    rows,
    columns = 2,
    numbered = false,
    label,
}) {
    const narrow = useNarrow();
    const w = narrow ? NARROW : WIDE;
    const cols = narrow || numbered ? 1 : columns;
    const gap = 16;
    const cardW = (w - 28 - gap * (cols - 1)) / cols;
    const cardH = numbered && !narrow ? 98 : 132;
    const yFor = (i) => 70 + i * (cardH + gap);
    const h = 78 + Math.ceil(rows.length / cols) * (cardH + gap) + 26;
    return (
        <svg
            className="fig"
            viewBox={frame(w, h)}
            role="img"
            aria-label={label}
        >
            <Plate w={w} h={h} ground={[{ y: h - 23, amp: 4 }]}>
                <text className="fig-title sm" x="14" y="25">
                    {title}
                </text>
                <text className="fig-note" x="14" y="47">
                    {subtitle}
                </text>
                {rows.map(([heading, a, b, c], i) => {
                    const x = 14 + (i % cols) * (cardW + gap);
                    if (numbered && !narrow)
                        return (
                            <g key={heading}>
                                <line
                                    className="fig-mist"
                                    x1="35"
                                    y1={yFor(i)}
                                    x2="35"
                                    y2={
                                        yFor(i) +
                                        cardH +
                                        (i < rows.length - 1 ? gap : 0)
                                    }
                                />
                                <circle
                                    cx="35"
                                    cy={yFor(i) + 25}
                                    r="17"
                                    fill="#e8edeb"
                                    stroke="#4e7872"
                                />
                                <text
                                    className="fig-note"
                                    x="35"
                                    y={yFor(i) + 29}
                                    textAnchor="middle"
                                >
                                    {i + 1}
                                </text>
                                <rect
                                    className="fig-wash"
                                    x="70"
                                    y={yFor(i)}
                                    width={w - 84}
                                    height={cardH}
                                    rx="4"
                                />
                                <text
                                    className="fig-note"
                                    x="87"
                                    y={yFor(i) + 25}
                                >
                                    {heading}
                                </text>
                                <text
                                    className="fig-title sm"
                                    x="87"
                                    y={yFor(i) + 55}
                                >
                                    {a}
                                </text>
                                <line
                                    className="fig-mist"
                                    x1="337"
                                    y1={yFor(i) + 19}
                                    x2="337"
                                    y2={yFor(i) + 78}
                                />
                                <text
                                    className="fig-sub"
                                    x="358"
                                    y={yFor(i) + 37}
                                >
                                    {b}
                                </text>
                                <text
                                    className="fig-note"
                                    x="358"
                                    y={yFor(i) + 63}
                                >
                                    {c}
                                </text>
                            </g>
                        );
                    const y = 70 + Math.floor(i / cols) * (cardH + gap);
                    return (
                        <g key={heading}>
                            <rect
                                className="fig-wash"
                                x={x}
                                y={y}
                                width={cardW}
                                height={cardH}
                                rx="4"
                            />
                            <path
                                className="fig-ink"
                                d={`M${x} ${y + 4} V${y} H${x + cardW} V${y + 4}`}
                            />
                            <text className="fig-note" x={x + 14} y={y + 22}>
                                {numbered ? `0${i + 1} / ` : ""}
                                {heading}
                            </text>
                            <text
                                className="fig-title sm"
                                x={x + 14}
                                y={y + 51}
                            >
                                {a}
                            </text>
                            <text className="fig-sub" x={x + 14} y={y + 78}>
                                {b}
                            </text>
                            <text className="fig-note" x={x + 14} y={y + 103}>
                                {c}
                            </text>
                        </g>
                    );
                })}
            </Plate>
        </svg>
    );
}
function CustomerMap() {
    return (
        <Diagram
            title="The work each product emphasises"
            subtitle="Overlapping groups · November 2026"
            label="Five overlapping legal AI customer and workflow groups, not a ranking."
            rows={[
                [
                    "PLAINTIFF CASEWORK",
                    "Eve · EvenUp · Supio",
                    "Intake, records and case preparation",
                    "Plaintiff lawyers and case teams",
                ],
                [
                    "BROAD LEGAL WORK",
                    "Harvey · Legora",
                    "Research, review and drafting",
                    "Law firms and in-house departments",
                ],
                [
                    "COMMERCIAL CONTRACTS",
                    "Ivo · Spellbook",
                    "Review, editing and company preferences",
                    "Contracts teams and transactional lawyers",
                ],
                [
                    "LEGAL RESEARCH",
                    "CoCounsel · Lexis Protégé",
                    "Analysis connected to legal sources",
                    "Research across practices and matters",
                ],
                [
                    "LITIGATION EVIDENCE",
                    "Everlaw",
                    "Discovery, fact finding and case narratives",
                    "Litigation and investigation teams",
                ],
                [
                    "READING THIS MAP",
                    "Emphasis can change",
                    "Several products span multiple groups",
                    "Placement does not imply exclusivity",
                ],
            ]}
        />
    );
}
function CasePath() {
    return (
        <Diagram
            title="Following one plaintiff matter"
            subtitle="Illustrative stages · procedures vary by firm"
            numbered
            label="Enquiry, assessment, evidence gathering, drafting, lawyer review and ongoing matter records form an illustrative plaintiff workflow."
            rows={[
                [
                    "ENQUIRY",
                    "Receive the account",
                    "Intake staff gather initial information",
                    "Who is involved? What happened?",
                ],
                [
                    "ASSESSMENT",
                    "Identify the next questions",
                    "A lawyer assesses the potential matter",
                    "What needs further investigation?",
                ],
                [
                    "EVIDENCE",
                    "Assemble the record",
                    "The team gathers and checks documents",
                    "Which information is still missing?",
                ],
                [
                    "PREPARATION",
                    "Draft from the facts",
                    "Prepare a chronology or other work",
                    "Can each statement be traced?",
                ],
                [
                    "REVIEW",
                    "Check and decide",
                    "A lawyer reviews the work and next steps",
                    "What is ready to use or send?",
                ],
                [
                    "CONTINUITY",
                    "Keep the matter current",
                    "New records and decisions stay attached",
                    "What does the next colleague need?",
                ],
            ]}
        />
    );
}
function BuyerEconomics() {
    return (
        <Diagram
            title="Different reasons to invest"
            subtitle="Measures to examine in a customer evaluation"
            label="Plaintiff firms value preparation and case capacity, in-house teams value contract turnaround, and commercial firms value review quality and reusable expertise."
            rows={[
                [
                    "PLAINTIFF FIRM",
                    "Case preparation",
                    "Time and cost before a possible recovery",
                    "Measure effort, capacity and waiting time",
                ],
                [
                    "IN-HOUSE TEAM",
                    "Contract turnaround",
                    "Business teams wait for agreements",
                    "Measure queue time and rework",
                ],
                [
                    "COMMERCIAL FIRM",
                    "Consistent delivery",
                    "Expertise shared across teams and matters",
                    "Measure review effort and repeat usage",
                ],
                [
                    "PRICING CONTEXT",
                    "Benefits depend on fees",
                    "Hourly and fixed-fee incentives differ",
                    "Check how saved capacity is used",
                ],
            ]}
        />
    );
}
function EvidenceChain() {
    return (
        <Diagram
            title="From a collection to reviewed work"
            subtitle="Illustrative retrieval and review process"
            numbered
            label="Documents are retrieved, analysed with sources and reviewed by a person. Retrieval can miss relevant material, so citations do not establish completeness."
            rows={[
                [
                    "COLLECTION",
                    "Matter documents",
                    "Documents are organised and accessible",
                    "Permissions determine what can be used",
                ],
                [
                    "RETRIEVAL",
                    "Relevant candidates",
                    "Search selects material for the question",
                    "Relevant material can still be missed",
                ],
                [
                    "ANALYSIS",
                    "Answer with sources",
                    "The system prepares supported findings",
                    "A citation provides a place to inspect",
                ],
                [
                    "REVIEW",
                    "Check the work",
                    "A person checks facts and missing context",
                    "Save the findings with their support",
                ],
            ]}
        />
    );
}
function AdoptionEvidence() {
    return (
        <Diagram
            title="Understanding adoption evidence"
            subtitle="Each signal answers a different question"
            numbered
            label="A customer agreement, repeated usage, measured task outcomes and retention provide different evidence of adoption. This is not a vendor ranking."
            rows={[
                [
                    "CUSTOMER AGREEMENT",
                    "An organisation commits",
                    "Who bought it, and for which teams?",
                    "A purchase does not show regular use",
                ],
                [
                    "RECURRING USE",
                    "People return to it",
                    "Which roles and tasks use it each week?",
                    "Activity alone does not establish quality",
                ],
                [
                    "TASK OUTCOMES",
                    "Work changes",
                    "What happened to time and review effort?",
                    "The measurement method matters",
                ],
                [
                    "RETENTION",
                    "Value continues",
                    "Does the customer renew or expand?",
                    "Comparable public data is limited",
                ],
            ]}
        />
    );
}
export const LEGAL_AI_FIGURES = {
    "legal-customer-map": CustomerMap,
    "legal-case-path": CasePath,
    "legal-buyer-economics": BuyerEconomics,
    "legal-evidence-chain": EvidenceChain,
    "legal-adoption-evidence": AdoptionEvidence,
};
