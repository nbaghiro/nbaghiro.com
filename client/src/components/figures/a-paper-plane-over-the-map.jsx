import { NARROW, Plate, frame, useNarrow, WIDE } from "./plate";

function Dart({ x, y, angle = 0 }) {
    return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
        <path className="fig-ink" d="M-12 -7 L14 0 L-12 7 L-6 0 Z" />
        <path className="fig-water" d="M-6 0 H14" />
    </g>;
}
function Arrow({ x, y, end, endY = y }) {
    const a = Math.atan2(endY - y, end - x) * 180 / Math.PI;
    return <g><path className="fig-water" d={`M${x} ${y} L${end} ${endY}`} />
        <path className="fig-water" transform={`translate(${end} ${endY}) rotate(${a})`} d="M-6 -3 L0 0 L-6 3" /></g>;
}
function Sheet({ w, h, title, sub, children }) {
    return <svg className="fig" viewBox={frame(w, h)} role="img" aria-label={`${title}. ${sub}`}>
        <Plate w={w} h={h} ground={[{ y: h - 27, amp: 5 }]}>
            <text className="fig-title" x={18} y={30}>{title}</text>
            <text className="fig-note" x={18} y={51}>{sub}</text>
            {children}
        </Plate>
    </svg>;
}
function Card({ x, y, w, title, lines = [], h = 106 }) {
    return <g><rect className="fig-wash" x={x} y={y} width={w} height={h} />
        <rect className="fig-ink" x={x} y={y} width={w} height={h} />
        <text className="fig-title sm" x={x + 14} y={y + 27}>{title}</text>
        {lines.map((t, i) => <text key={t} className="fig-sub" x={x + 14} y={y + 51 + i * 18}>{t}</text>)}
    </g>;
}
function FlightModel() {
    const n = useNarrow(), w = n ? NARROW : WIDE;
    const bw = n ? w - 36 : 236;
    const xs = n ? [18, 18, 18] : [18, 292, 566];
    const ys = n ? [80, 222, 364] : [88, 88, 88];
    return <Sheet w={w} h={n ? 516 : 266} title="From input to movement" sub="One state update, with drawing handled separately">
        <Card x={xs[0]} y={ys[0]} w={bw} title="Read the inputs" lines={["Plane state + input pad", "Map context + wind", "Fixed step: 1/60 second"]} />
        <Card x={xs[1]} y={ys[1]} w={bw} title="Advance the flight" lines={["Update position and height", "Check fields and boundaries", "Return flight events"]} />
        <Card x={xs[2]} y={ys[2]} w={bw} title="Update the interface" lines={["Draw the plane and shadow", "Follow with the camera", "Describe flight events"]} />
        {[0, 1].map(i => n ? <Arrow key={i} x={w/2} y={ys[i]+114} end={w/2} endY={ys[i+1]-8} /> : <Arrow key={i} x={xs[i]+bw+8} y={140} end={xs[i+1]-8} />)}
        <text className="fig-note" x={18} y={n ? 493 : 231}>The model can be exercised without a browser.</text>
    </Sheet>;
}
function FourNotches() {
    const n = useNarrow(), w = n ? NARROW : WIDE;
    const cols = n ? 2 : 4, bw = (w - 36 - (cols - 1)*16)/cols;
    const values = [["Land",230,"0% over a field","12% elsewhere",0.12],["Slow",420,"38% height","",0.38],["Cruise",650,"70% height","",0.7],["Fast",900,"100% height","",1]];
    return <Sheet w={w} h={n ? 541 : 327} title="Four settings on one lever" sub="Target air speed and height change together">
        {values.map(([label,speed,height,note,k],i)=>{
            const x=18+(i%cols)*(bw+16), y=80+Math.floor(i/cols)*214;
            return <g key={label}>
                <rect className="fig-wash" x={x} y={y} width={bw} height={196}/>
                <text className="fig-title sm" x={x+14} y={y+27}>{label}</text>
                <path className="fig-mist" d={`M${x+14} ${y+105} H${x+bw-14}`} />
                <path className="fig-mist dash" d={`M${x+bw/2} ${y+105} V${y+105-Number(k)*52}`} />
                <Dart x={x+bw/2} y={y+105-Number(k)*52}/>
                <text className="fig-sub" x={x+14} y={y+133}>{speed} units/s</text>
                <text className="fig-sub" x={x+14} y={y+154}>{height}</text>
                <text className="fig-note" x={x+14} y={y+174}>{note}</text>
            </g>;
        })}
        <text className="fig-note" x={18} y={n ? 515 : 301}>Separate springs smooth speed and height.</text>
    </Sheet>;
}
function Boundaries() {
    const n=useNarrow(), w=n?NARROW:WIDE, bw=n?w-36:(w-68)/3;
    const labels=[['Over a landing field','Descend, roll, then stop.'],['Over other ground','Hold a low skim and keep flying.'],['Near the open-map boundary','Steer towards the interior.']];
    return <Sheet w={w} h={n?664:289} title="Landing and boundaries" sub="The response depends on the plane’s surroundings">
        {labels.map(([label,note],i)=>{
            const x=n?18:18+i*(bw+16), y=n?80+i*186:80;
            return <g key={label}>
                <rect className="fig-wash" x={x} y={y} width={bw} height={168}/>
                <text className="fig-sub" x={x+12} y={y+25}>{label}</text>
                {i===0 ? <><path className="fig-ink" d={`M${x+24} ${y+116} H${x+bw-24}`} /><path className="fig-water" d={`M${x+28} ${y+57} Q${x+bw/2} ${y+65} ${x+bw-52} ${y+108}`}/><Dart x={x+bw-52} y={y+108} angle={16}/></> : i===1 ? <><path className="fig-mist" d={`M${x+24} ${y+118} Q${x+bw/2} ${y+108} ${x+bw-24} ${y+118}`}/><path className="fig-water" d={`M${x+24} ${y+91} H${x+bw-24}`}/><Dart x={x+bw/2} y={y+91}/></> : <><path className="fig-mist dash" d={`M${x+bw-35} ${y+42} V${y+126}`}/><path className="fig-water" d={`M${x+25} ${y+112} H${x+bw-85} Q${x+bw-45} ${y+112} ${x+bw-55} ${y+76} Q${x+bw-65} ${y+52} ${x+bw-110} ${y+62}`}/><Dart x={x+bw-110} y={y+62} angle={175}/></>}
                <text className="fig-note" x={x+12} y={y+148}>{note}</text>
            </g>;
        })}
    </Sheet>;
}
function Wind() {
    const n=useNarrow(), w=n?NARROW:WIDE;
    return <Sheet w={w} h={n?510:328} title="Wind contributes to ground velocity" sub="Its influence increases with the plane’s height">
        <g transform={`translate(${n?48:45} 85)`}>
            <path className="fig-mist dash" d="M0 130 H205 V50"/>
            <Arrow x={0} y={130} end={205}/>
            <Arrow x={205} y={130} end={205} endY={50}/>
            <Arrow x={0} y={130} end={205} endY={50}/>
            <text className="fig-sub" x={50} y={152}>Air velocity</text>
            <text className="fig-sub" x={72} y={51}>Ground velocity</text>
            <text className="fig-note" x={213} y={83}>Wind</text>
            <text className="fig-note" x={213} y={101}>× lift</text>
            <Dart x={0} y={130}/>
        </g>
        <Card x={n?18:385} y={n?270:85} w={n?w-36:417} h={150} title="Weight the wind by height" lines={["lift = 0.35 + 0.65 × height", "35% at ground level; 100% at full height.", "Wind is excluded during the ground roll."]}/>
        <text className="fig-note" x={18} y={n?460:278}>Vectors are illustrative, not a measured flight.</text>
        <text className="fig-note" x={18} y={n?478:296}>Touchdown also records headwind or tailwind.</text>
    </Sheet>;
}
function CameraLead() {
    const n=useNarrow(), w=n?NARROW:WIDE;
    const rows=[['Plane position','Current state','0 s'],['Camera target','Position + velocity × 0.8','0.8 s'],['Rendering hint','Position + velocity × 1.5','1.5 s']];
    if(n) return <Sheet w={w} h={510} title="Two distances ahead" sub="Both offsets use the plane’s ground velocity">
        {rows.map(([title,sub,t],i)=><g key={title}>
            <Card x={18} y={80+i*126} w={300} h={100} title={title} lines={[sub,t]}/>
            {i<2&&<Arrow x={168} y={187+i*126} end={168} endY={199+i*126}/>}
        </g>)}
        <text className="fig-note" x={18} y={482}>Camera smoothing: 0.7 Hz, critically damped.</text>
    </Sheet>;
    return <Sheet w={w} h={312} title="Looking ahead of the plane" sub="Camera following and rendering preparation use separate targets">
        <path className="fig-ink" d="M65 152 H752"/>
        <Arrow x={718} y={152} end={752}/>
        {[90,410,690].map((x,i)=><g key={x}>
            {i===0?<Dart x={x} y={152}/>:<circle className="fig-water" cx={x} cy={152} r={6}/>}
            <path className="fig-mist" d={`M${x} 166 V187`}/>
            <text className="fig-title sm" textAnchor="middle" x={x} y={114}>{rows[i][2]}</text>
            <text className="fig-sub" textAnchor="middle" x={x} y={211}>{rows[i][0]}</text>
        </g>)}
        <text className="fig-note" x={18} y={267}>The camera springs towards its target at 0.7 Hz. Distances vary with ground speed.</text>
    </Sheet>;
}
export const PLANE_FIGURES = {
    "flight-model": FlightModel,
    "four-notches": FourNotches,
    "nothing-to-fail": Boundaries,
    "into-the-wind": Wind,
    "camera-lead": CameraLead,
};
