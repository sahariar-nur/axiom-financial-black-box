// An exploded ledger block. Decorative only, independent of verification state.
export function LedgerBlock() {
  const face = "M8 53 107 5Q112 3 117 5L216 53Q222 56 216 59L117 107Q112 109 107 107L8 59Q2 56 8 53Z";
  return <svg className="block-art" viewBox="0 0 224 210" aria-hidden="true">
    <defs>
      <linearGradient id="edge">
        <stop stopColor="#91a8a3"/><stop offset=".08" stopColor="#526764"/><stop offset=".4" stopColor="#152724"/><stop offset=".5" stopColor="#7a9290"/><stop offset=".52" stopColor="#334845"/><stop offset=".9" stopColor="#0a1514"/><stop offset="1" stopColor="#76918a"/>
      </linearGradient>
      <linearGradient id="lid" x2="1" y2="1">
        <stop stopColor="#8ca29e"/><stop offset=".36" stopColor="#425955"/><stop offset=".7" stopColor="#213330"/><stop offset="1" stopColor="#142622"/>
      </linearGradient>
      <linearGradient id="glass" x2="1" y2=".4">
        <stop stopColor="#d0fff0"/><stop offset=".36" stopColor="#52edb9"/><stop offset=".6" stopColor="#079269"/><stop offset="1" stopColor="#a2ffda"/>
      </linearGradient>
      <g id="slab" strokeWidth=".8">
        <path d="M5 56v15q0 2 4 4l98 48q5 2 10 0l98-48q4-2 4-4V56Z" stroke="#8fa9a1" fill="url(#edge)"/>
        <path d={face} fill="url(#lid)" stroke="#d6ece4"/>
        <path d={face} transform="translate(11 5.5) scale(.9)" fill="none" stroke="#cde5de" opacity=".35"/>
      </g>
    </defs>
    <use href="#slab" y="80"/>
    <path d={face} transform="translate(0 72)" fill="#3ffdc1" opacity=".24"/>
    {[0,1,2].map(i=><path key={i} d={face} transform={"translate(0 "+(52+i*6)+")"} stroke="#a1ffdf" fill="url(#glass)" opacity={0.94-i*.19}/>)}
    <use href="#slab" y="29"/>
    <path d={face} transform="translate(0 24)" fill="none" stroke="#8affa8"/>
    <use href="#slab"/>
    <g transform="matrix(1 .48 -1 .48 112 27)" fill="none" stroke="#d5f6eb">
      <path d="M0 30h60M0 39h60M8 30a22 22 0 0 1 40-13M52 32a22 22 0 0 1-39 13" strokeWidth="4" transform="rotate(-27 30 30)"/>
    </g>
    {[0,1,2].map(i=><circle key={i} cx={21+i*6} cy={72+i*3} r="1.5" fill="#8dffd4"/>)}
  </svg>;
}
