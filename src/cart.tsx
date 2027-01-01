import './anim.css'
/** A shopping cart that drops in, slaps the floor and throws out what the shop can do. */
export const Cart = ({ chips }: { chips: string[] }) => <div className="stage" aria-hidden>
  <div className="chips">{chips.map((c, i) => <span key={c} style={{ ['--i' as string]: i }}>{c}</span>)}</div>
  <div className="cart"><svg viewBox="0 0 220 180">
    <defs><linearGradient id="cg" x1="0" x2="1" y2="1"><stop stopColor="#5CFFB0" /><stop offset=".55" stopColor="#12A15E" /><stop offset="1" stopColor="#FFC857" /></linearGradient></defs>
    <g className="goods"><rect x="70" y="28" width="42" height="52" rx="8" fill="#FF6B6B" /><rect x="108" y="14" width="34" height="66" rx="10" fill="#7C6CFF" /><circle cx="160" cy="58" r="24" fill="#FFC857" /></g>
    <path d="M8 22h30l28 100h108l30-68H50" fill="none" stroke="url(#cg)" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M52 62h138l-20 48H66z" fill="url(#cg)" opacity=".9" />
    <circle cx="82" cy="154" r="15" fill="#EAF5EE" /><circle cx="160" cy="154" r="15" fill="#EAF5EE" />
  </svg></div>
  <i className="ring" /><i className="ring two" /><b className="slap">SLAP!</b>
</div>
