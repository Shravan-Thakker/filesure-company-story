// Architectural illustration for the cover of the company report.
export function Skyline() {
  return (
    <svg aria-hidden="true" viewBox="0 0 500 245" className="sky">
      <defs>
        <pattern id="glass" width="7" height="9" patternUnits="userSpaceOnUse">
          <path fill="#81c6a8" d="M1 1h4v6H1z" />
        </pattern>
        <pattern id="lines" width="5" height="5" patternUnits="userSpaceOnUse">
          <path stroke="#94d6ad" d="M1 0v5" />
        </pattern>
      </defs>
      <circle cx="329" cy="124" r="95" fill="#346257" />
      <circle cx="329" cy="124" r="79" fill="#719f81" />
      <path fill="#417565" d="M0 210Q60 170 155 156T370 145L500 87V245H0" />
      <g stroke="#90c9a8" fill="none" opacity=".7">
        <path d="M112 86h75m-12-6h42m181 3h70m-33-6h47M85 123h93m-46-6h30M258 44h46M175 58q6-3 11 4 4-7 12-6m12 16q5-4 10 2 4-6 10-4M388 38q5-4 10 2 4-6 10-4" />
      </g>
      {[
        [90, 52],
        [121, 71],
        [147, 93],
        [179, 63],
        [211, 124],
        [248, 89],
        [343, 105],
        [406, 130],
        [451, 151],
        [480, 110],
      ].map(([x = 0, h = 0]) => (
        <g key={x} transform={"translate(" + x + " " + (241 - h) + ")"}>
          <path fill="#245448" d={"M0 0h30v" + h + "H0z"} />
          <rect
            x="3"
            y="5"
            width="24"
            height={h - 5}
            fill="url(#glass)"
            opacity=".55"
          />
        </g>
      ))}
      {[
        [265, 55, 59],
        [351, 96, 46],
        [191, 145, 54],
        [115, 174, 58],
        [412, 162, 79],
      ].map(([x = 0, y = 0, w = 0]) => (
        <g
          key={x}
          transform={"translate(" + x + " " + y + ")"}
          stroke="#a4d6b3"
          strokeWidth=".9"
        >
          <path fill="#153f37" d={"M-25 15 0 0l" + w + " 15v190H-25z"} />
          <path fill="#377860" d="M-24 16 0 2v190h-24z" />
          <g transform="skewY(14)">
            <rect
              x="3"
              y="4"
              width={w - 6}
              height="182"
              stroke="none"
              fill="url(#lines)"
            />
            {Array.from({ length: 16 }, (_, i) => (
              <path
                key={i}
                stroke="#163e35"
                strokeWidth="3"
                d={"M1 " + (i * 12 + 11) + "h" + (w - 2)}
              />
            ))}
          </g>
          {Array.from({ length: 16 }, (_, i) => (
            <path key={i} d={"M-24 " + (i * 12 + 22) + "l24 -13"} />
          ))}
        </g>
      ))}
      <path fill="#173e36" d="M0 245Q100 194 209 226T500 210v35" />
      {Array.from({ length: 26 }, (_, i) => (
        <g
          key={i}
          transform={
            "translate(" +
            (i * 19 + 28) +
            " " +
            (235 - 10 * Math.sin(i) - (i % 3) * 5) +
            ")"
          }
          stroke="#6dab8b"
          fill="#18493d"
        >
          <ellipse cy="-9" rx="12" ry={14 + (i % 4) * 3} />
          <path d="M0-19v36m-6-30 6 6 5-5" />
        </g>
      ))}
    </svg>
  );
}
