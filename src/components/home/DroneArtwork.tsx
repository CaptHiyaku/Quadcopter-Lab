import { useId } from "react";

interface DroneArtworkProps {
  accentColor?: string;
  animated?: boolean;
  showTelemetryBadges?: boolean;
  className?: string;
}

interface RotorNode {
  id: string;
  cx: number;
  cy: number;
  direction: "cw" | "ccw";
  labelPos: { x: number; y: number };
}

// Konfigurasi motor ArduCopter Quad X (tampak atas, depan menghadap ke atas)
const ROTORS: readonly RotorNode[] = [
  { id: "M1", cx: 344, cy: 102, direction: "ccw", labelPos: { x: 400, y: 74 } },
  { id: "M2", cx: 136, cy: 278, direction: "ccw", labelPos: { x: 80, y: 312 } },
  { id: "M3", cx: 136, cy: 102, direction: "cw", labelPos: { x: 80, y: 74 } },
  { id: "M4", cx: 344, cy: 278, direction: "cw", labelPos: { x: 400, y: 312 } },
];

export function DroneArtwork({
  accentColor = "#38bdf8",
  animated = true,
  showTelemetryBadges = true,
  className = "",
}: DroneArtworkProps) {
  const uid = useId().replace(/:/g, "");
  const glowId = `aerolab-glow-${uid}`;
  const gridId = `aerolab-grid-${uid}`;
  const rotorGradId = `aerolab-rotor-${uid}`;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-slate-800/90 bg-slate-950/90 p-3 shadow-2xl shadow-slate-950/70 ${className}`}
    >
      {/* Cahaya latar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-1/2 h-56 w-72 -translate-x-1/2 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: accentColor }}
      />

      <svg
        viewBox="0 0 480 380"
        role="img"
        aria-label="Ilustrasi teknis quadcopter AeroLab tampak atas dengan arah putar motor ArduCopter Quad X"
        className="relative z-10 h-auto w-full select-none"
      >
        <defs>
          <pattern
            id={gridId}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M24 0H0V24"
              fill="none"
              stroke="#1e293b"
              strokeWidth="0.7"
            />
          </pattern>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={rotorGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.16" />
            <stop offset="70%" stopColor={accentColor} stopOpacity="0.06" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Grid blueprint */}
        <rect x="0" y="0" width="480" height="380" fill={`url(#${gridId})`} />
        <circle cx="240" cy="190" r="145" fill={`url(#${glowId})`} />

        {/* Lingkaran referensi sumbu */}
        <circle
          cx="240"
          cy="190"
          r="136"
          fill="none"
          stroke="#334155"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="240"
          y1="26"
          x2="240"
          y2="354"
          stroke="#1e293b"
          strokeWidth="1"
        />
        <line
          x1="44"
          y1="190"
          x2="436"
          y2="190"
          stroke="#1e293b"
          strokeWidth="1"
        />

        {/* Penunjuk arah depan (NOSE) */}
        <polygon points="240,34 233,48 247,48" fill={accentColor} />
        <text
          x="240"
          y="24"
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="10"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          letterSpacing="2"
        >
          FWD / NOSE
        </text>

        {/* Lengan karbon X-frame */}
        <g strokeLinecap="round">
          <line x1="136" y1="102" x2="344" y2="278" stroke="#0f172a" strokeWidth="19" />
          <line x1="344" y1="102" x2="136" y2="278" stroke="#0f172a" strokeWidth="19" />
          <line x1="136" y1="102" x2="344" y2="278" stroke="#334155" strokeWidth="12" />
          <line x1="344" y1="102" x2="136" y2="278" stroke="#334155" strokeWidth="12" />
          {/* Garis kabel ESC / aksen */}
          <line
            x1="154"
            y1="118"
            x2="326"
            y2="262"
            stroke={accentColor}
            strokeWidth="1.5"
            strokeOpacity="0.6"
          />
          <line
            x1="326"
            y1="118"
            x2="154"
            y2="262"
            stroke={accentColor}
            strokeWidth="1.5"
            strokeOpacity="0.6"
          />
        </g>

        {/* Rotor & Baling-baling */}
        {ROTORS.map((rotor) => {
          const toAngle = rotor.direction === "cw" ? 360 : -360;
          const dur = rotor.direction === "cw" ? "1.35s" : "1.5s";

          return (
            <g key={rotor.id}>
              {/* Cakram hembusan udara */}
              <circle
                cx={rotor.cx}
                cy={rotor.cy}
                r="60"
                fill={`url(#${rotorGradId})`}
              />
              {/* Ring pelindung prop */}
              <circle
                cx={rotor.cx}
                cy={rotor.cy}
                r="58"
                fill="none"
                stroke="#334155"
                strokeWidth="1.2"
                strokeDasharray="6 5"
              />
              <circle
                cx={rotor.cx}
                cy={rotor.cy}
                r="50"
                fill="none"
                stroke={accentColor}
                strokeWidth="1.2"
                strokeOpacity="0.35"
              />

              {/* Baling-baling 2 blade */}
              <g transform={`translate(${rotor.cx} ${rotor.cy})`}>
                <g>
                  {animated && (
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      from="0"
                      to={String(toAngle)}
                      dur={dur}
                      repeatCount="indefinite"
                    />
                  )}
                  <ellipse
                    cx="0"
                    cy="-27"
                    rx="6.2"
                    ry="24"
                    fill="#cbd5e1"
                    fillOpacity="0.82"
                  />
                  <ellipse
                    cx="0"
                    cy="27"
                    rx="6.2"
                    ry="24"
                    fill="#94a3b8"
                    fillOpacity="0.82"
                  />
                </g>
              </g>

              {/* Bell motor */}
              <circle
                cx={rotor.cx}
                cy={rotor.cy}
                r="14"
                fill="#0f172a"
                stroke="#475569"
                strokeWidth="2"
              />
              <circle
                cx={rotor.cx}
                cy={rotor.cy}
                r="7.5"
                fill={accentColor}
                fillOpacity="0.22"
                stroke={accentColor}
                strokeWidth="1.6"
              />
              <circle cx={rotor.cx} cy={rotor.cy} r="2.6" fill="#e2e8f0" />

              {/* Label motor CW/CCW */}
              <text
                x={rotor.labelPos.x}
                y={rotor.labelPos.y}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="11"
                fontWeight="600"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {rotor.id}
              </text>
              <text
                x={rotor.labelPos.x}
                y={rotor.labelPos.y + 13}
                textAnchor="middle"
                fill={accentColor}
                fontSize="9"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {rotor.direction.toUpperCase()}
              </text>
            </g>
          );
        })}

        {/* Pelat tengah / Flight Controller */}
        <g transform="translate(240 190)">
          <rect
            x="-46"
            y="-46"
            width="92"
            height="92"
            rx="20"
            fill="#0f172a"
            stroke="#475569"
            strokeWidth="2"
          />
          <rect
            x="-32"
            y="-32"
            width="64"
            height="64"
            rx="12"
            fill="#1e293b"
            stroke={accentColor}
            strokeWidth="1.4"
            strokeOpacity="0.7"
          />
          {/* Modul GPS / IMU */}
          <circle
            cx="0"
            cy="0"
            r="16"
            fill="#0f172a"
            stroke="#64748b"
            strokeWidth="1.4"
          />
          <path d="M0 -10L4 0H-4L0 -10Z" fill={accentColor} />
          <circle cx="0" cy="4" r="3" fill="#e2e8f0" />
          {/* LED status depan & belakang */}
          <circle cx="-18" cy="-24" r="2.2" fill="#22c55e" />
          <circle cx="18" cy="-24" r="2.2" fill="#22c55e" />
          <circle cx="-18" cy="24" r="2.2" fill="#f43f5e" />
          <circle cx="18" cy="24" r="2.2" fill="#f43f5e" />
        </g>

        {/* Siku bingkai HUD */}
        <g stroke="#334155" strokeWidth="1.5" fill="none">
          <path d="M16 32V16H32" />
          <path d="M464 32V16H448" />
          <path d="M16 348V364H32" />
          <path d="M464 348V364H448" />
        </g>
      </svg>

      {showTelemetryBadges && (
        <div className="relative z-10 mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 px-2 pt-3 font-mono text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>QUAD X · 450 mm</span>
          </div>
          <div className="flex items-center gap-4">
            <span>LOOP 250 Hz</span>
            <span className="text-emerald-400">PID READY</span>
          </div>
        </div>
      )}
    </div>
  );
}