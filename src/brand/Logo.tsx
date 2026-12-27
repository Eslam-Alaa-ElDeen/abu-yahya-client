import { useId } from 'react'

/* إعادة رسم لوجو Abu-Yahya كـ SVG: الحرف A والناس والمدار والشرارات.
   الجزء الفاتح في الأصل بقى لون النص عشان يبان في الفاتح والغامق، والتدرّج بيمشي مع اللون الأساسي. */
const RING = 'M545 407C440 455 408 510 409 543C411 580 460 588 515 587C700 585 900 500 1010 425C1090 370 1117 335 1117 312C1115 275 1060 262 945 282C1035 270 1080 285 1079 318C1077 350 1030 385 965 418C860 475 690 555 520 559C465 560 442 545 442 520C442 485 490 440 545 407Z'
const PEOPLE = (
  <>
    <circle cx="770" cy="390" r="32" /><circle cx="693" cy="412" r="25" /><circle cx="846" cy="412" r="25" />
    <path d="M708 506C708 455 735 428 769 428C803 428 828 452 829 478C800 495 760 506 708 506Z" />
    <path d="M631 507C631 470 660 441 708 444C697 460 693 480 693 507Z" />
    <path d="M830 443C855 440 872 445 880 453L842 470C840 460 837 452 830 443Z" />
  </>
)

export function LogoMark({ size = 40, sparks = true, title }: { size?: number; sparks?: boolean; title?: string }) {
  const id = useId()
  return (
    <svg className="logo-mark" viewBox={sparks ? '400 118 726 478' : '400 160 726 436'} height={size} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={id + 'r'} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="var(--brand-b)" /><stop offset=".38" stopColor="var(--brand-a)" /><stop offset="1" stopColor="var(--brand-b)" /></linearGradient>
        <linearGradient id={id + 'l'} x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stopColor="var(--brand-a)" /><stop offset="1" stopColor="var(--brand-b)" /></linearGradient>
        <mask id={id + 'm'} maskUnits="userSpaceOnUse" x="380" y="100" width="760" height="520">
          <rect x="380" y="100" width="760" height="520" fill="#fff" />
          <g fill="#000" stroke="#000" strokeWidth="40" strokeLinejoin="round">{PEOPLE}</g>
          <path d={RING} fill="#000" stroke="#000" strokeWidth="24" />
        </mask>
      </defs>
      <g mask={`url(#${id}m)`}>
        <path fill="var(--logo-ink, var(--ink))" d="M485 533L684 192Q697 170 722 170H816Q846 170 860 193L884 234Q862 220 834 234L768 266Q752 274 742 291L592 533Z" />
        <path fill={`url(#${id}l)`} d="M768 267Q802 256 834 234Q866 216 888 240L1071 562H950L796 288Q785 268 768 267Z" />
      </g>
      <g fill="var(--logo-ink, var(--ink))">{PEOPLE}</g>
      <path d={RING} fill={`url(#${id}r)`} />
      {sparks && <path d="M929 139L922 188M1001 168L963 207M1030 235L984 245" stroke="var(--brand-b)" strokeWidth="22" strokeLinecap="round" />}
    </svg>
  )
}

export const Wordmark = () => <span className="wordmark" dir="ltr">Abu-<b>Yahya</b></span>

export const Logo = ({ size = 38 }: { size?: number }) => <span className="logo" dir="ltr"><LogoMark size={size} sparks={false} /><Wordmark /></span>

/* المشهد الكامل بالفقاعات زي الصورة الأصلية (صفحات الدخول) */
export function LogoScene() {
  return (
    <div className="scene" dir="ltr">
      <svg className="scene-bubbles" viewBox="220 120 1120 470" aria-hidden>
        <Bubble x={398} y={274} r={-12} w={146} h={106} tail="br"><circle cx="-34" cy="0" r="10" /><circle cx="0" cy="0" r="10" /><circle cx="34" cy="0" r="10" /></Bubble>
        <Bubble x={303} y={457} r={-15} w={132} h={106} tail="br" accent><path d="M0 32C-52 -2 -34 -34 -14 -30Q-3 -28 0 -16Q3 -28 14 -30C34 -34 52 -2 0 32Z" /></Bubble>
        <Bubble x={1246} y={366} r={12} w={158} h={112} tail="bl"><circle cx="-12" cy="-19" r="17" /><path d="M-43 32Q-43 4 -12 4Q19 4 19 32ZM35-15v26M22-2h26" stroke="#fff" strokeWidth="8" strokeLinecap="round" /></Bubble>
        <Bubble x={1146} y={502} r={14} w={118} h={94} tail="bl"><path d="M-25 18Q-17 10-17-8Q-17-27 0-27Q17-27 17-8Q17 10 25 18ZM-7 24H7Q5 32 0 32Q-5 32-7 24ZM0-34v6" stroke="#fff" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" /></Bubble>
      </svg>
      <LogoMark size={210} title="Abu-Yahya" />
      <Wordmark />
      <svg className="swoosh" viewBox="470 770 590 60" aria-hidden><path d="M472 825C650 770 880 762 1058 809C880 780 650 782 472 825Z" fill="var(--brand-b)" /></svg>
    </div>
  )
}
function Bubble({ x, y, r, w, h, tail, accent, children }: { x: number; y: number; r: number; w: number; h: number; tail: 'br' | 'bl'; accent?: boolean; children: React.ReactNode }) {
  const s = tail === 'br' ? 1 : -1
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <g className={accent ? 'bubble accent' : 'bubble'}><rect x={-w / 2} y={-h / 2} width={w} height={h} rx="30" /><path d={`M${s * 4} ${h / 2 - 4}L${s * 36} ${h / 2 + 22}L${s * 40} ${h / 2 - 8}Z`} strokeLinejoin="round" /></g>
      <g fill="#fff">{children}</g>
    </g>
  )
}

/* غلاف البروفايل: مدارات من روح اللوجو، شكلها ثابت لكل مستخدم */
export function OrbitCover({ seed }: { seed: string }) {
  const n = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  const cx = 150 + (n % 500), tilt = -30 + ((n >> 5) % 22)
  return (
    <svg className="cover" viewBox="0 0 800 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="800" height="200" fill="var(--brand-deep)" />
      <g fill="none" stroke="var(--brand-b)" transform={`rotate(${tilt} ${cx} 100)`}>
        {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx={cx} cy={100} rx={90 + i * 95} ry={26 + i * 30} strokeWidth={i === 1 ? 9 : 1.5} opacity={i === 1 ? 0.95 : 0.5 - i * 0.07} />)}
      </g>
      {[0, 1, 2].map((i) => <circle key={i} cx={(n >> (i * 4)) % 800} cy={24 + ((n >> (i * 3)) % 150)} r={5 + i * 3} fill="var(--brand-b)" />)}
    </svg>
  )
}
