/** The O on the chart's last line: you zoom through its hole into the opening (tailwind.css, "Prelude"). */
const O = { x: 186, y: 303, r: 10, w: 3.6 };
const HOLE = `M${O.x} ${O.y - O.r + O.w}a${O.r - O.w} ${O.r - O.w} 0 1 1 0 ${2 * (O.r - O.w)}a${O.r - O.w} ${O.r - O.w} 0 1 1 0 ${-2 * (O.r - O.w)}Z`;

/**
 * B's prelude: an optician's eye chart whose lines spell the shop's name, over the opening. Scrolling brings the
 * small lines into focus, then zooms through the O. Decorative and CSS only: without scroll-driven animations or
 * under reduced motion it is never shown.
 */
export default function EyeChart({ cue, lang }: { cue: string; lang?: string }) {
  return (
    <div className="b-chart" aria-hidden="true">
      <svg viewBox="0 0 400 380" lang={lang}>
        <g className="zoom">
          <path className="dark" fillRule="evenodd" d={`M-4000-4000H4400V4380H-4000Z${HOLE}`} />
          <g className="ink">
            <g textAnchor="middle">
              <text x="200" y="120" fontSize="110">
                K
              </text>
              <text x="200" y="200" fontSize="60" letterSpacing="18">
                Y R
              </text>
              <g className="soft">
                <text x="200" y="262" fontSize="38" letterSpacing="12">
                  I L L
                </text>
                <circle cx={O.x} cy={O.y} r={O.r - O.w / 2} fill="none" stroke="currentColor" strokeWidth={O.w} />
                <text x="216" y="312" fontSize="26">
                  U
                </text>
                <text className="sub" x="200" y="350" fontSize="12" letterSpacing="7">
                  EYECARE
                </text>
              </g>
            </g>
            {/* Snellen distances in metres, as printed in a chart's margin. */}
            <g className="sub" fontSize="9">
              <text x="64" y="120">
                6/60
              </text>
              <text x="64" y="200">
                6/24
              </text>
              <text x="64" y="262">
                6/12
              </text>
              <text x="64" y="312">
                6/6
              </text>
            </g>
          </g>
        </g>
      </svg>
      <p className="cue">{cue}</p>
    </div>
  );
}
