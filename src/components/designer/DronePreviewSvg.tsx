import { useId, useMemo } from "react";
import type { DroneDesign, FrameMaterial } from "../../types";

interface DronePreviewSvgProps {
  design: DroneDesign;
  animated?: boolean;
  showDimensions?: boolean;
  className?: string;
}

interface MotorPlacement {
  id: string;
  x: number;
  y: number;
  direction: "cw" | "ccw";
}

const CX = 220;
const CY = 180;
const ARM_PX = 108;

const MATERIAL_COLORS: Record<FrameMaterial, { arm: string; stroke: string; label: string }> = {
  "carbon-fiber": { arm: "#334155", stroke: "#475569", label: "Carbon Fiber" },
  aluminum: { arm: "#94a3b8", stroke: "#cbd5e1", label: "Aluminium" },
  fiberglass: { arm: "#475569", stroke: "#64748b", label: "Fiberglass" },
  "3d-printed-pla": { arm: "#64748b", stroke: "#94a3b8", label: "3D PLA" },
  "nylon-composite": { arm: "#3f3f46", stroke: "#71717a", label: "Nylon" },
};

function computeMotorLayout(design: DroneDesign): MotorPlacement[] {
  const motorCount = Math.max(4, Math.round(design.motorCount || 4));

  if (motorCount >= 6) {
    // Hexa-X: 6 motor merata mengelilingi pusat, hidung menghadap di antara motor depan
    const anglesDeg = [-30, 30, 90, 150, 210, 270];
    return anglesDeg.map((deg, idx) => {
      const rad = (deg * Math.PI) / 180;
      return {
        id: `M${idx + 1}`,
        x: CX + Math.cos(rad) * ARM_PX,
        y: CY + Math.sin(rad) * ARM_PX,
        direction: idx % 2 === 0 ? "ccw" : "cw",
      };
    });
  }

  // Konfigurasi Quad (4 motor) mengikuti arah putar ArduCopter Quad X
  if (design.frameType === "deadcat") {
    return [
      { id: "M1", x: CX + 98, y: CY - 62, direction: "ccw" },
      { id: "M2", x: CX - 72, y: CY + 82, direction: "ccw" },
      { id: "M3", x: CX - 98, y: CY - 62, direction: "cw" },
      { id: "M4", x: CX + 72, y: CY + 82, direction: "cw" },
    ];
  }

  if (design.frameType === "h-frame") {
    return [
      { id: "M1", x: CX + 76, y: CY - 84, direction: "ccw" },
      { id: "M2", x: CX - 76, y: CY + 84, direction: "ccw" },
      { id: "M3", x: CX - 76, y: CY - 84, direction: "cw" },
      { id: "M4", x: CX + 76, y: CY + 84, direction: "cw" },
    ];
  }

  const offset = ARM_PX * Math.SQRT1_2;
  return [
    { id: "M1", x: CX + offset, y: CY - offset, direction: "ccw" },
    { id: "M2", x: CX - offset, y: CY + offset, direction: "ccw" },
    { id: "M3", x: CX - offset, y: CY - offset, direction: "cw" },
    { id: "M4", x: CX + offset, y: CY + offset, direction: "cw" },
  ];
}

export function DronePreviewSvg({
  design,
  animated = true,
  showDimensions = true,
  className = "",
}: DronePreviewSvgProps) {
  const uid = useId().replace(/:/g, "");
  const gridId = `prev-grid-${uid}`;
  const rotorGradId = `prev-rotor-${uid}`;

  const material = MATERIAL_COLORS[design.frameMaterial];
  const motors = useMemo(() => computeMotorLayout(design), [design.motorCount, design.frameType]);

  const motorCount = Math.max(4, Math.round(design.motorCount || 4));
  const wheelbaseMm = Math.max(60, design.wheelbaseMm);
  const propDiameterMm = design.propeller.diameterIn * 25.4;
  const motorSpacingMm = wheelbaseMm * Math.sin(Math.PI / motorCount);
  const hasCollision = propDiameterMm >= motorSpacingMm;
  const tightClearance = !hasCollision && propDiameterMm > motorSpacingMm * 0.94;

  // Prop disk diskalakan konsisten terhadap wheelbase di SVG
  const rawPropRadiusPx = (propDiameterMm * ARM_PX) / wheelbaseMm;
  const propRadiusPx = Math.min(76, Math.max(16, rawPropRadiusPx));
  const bladeAngles = useMemo(() => {
    const count = design.propeller.blades;
    return Array.from({ length: count }, (_, idx) => (idx * 360) / count);
  }, [design.propeller.blades]);

  const propRingColor = hasCollision
    ? "#f43f5e"
    : tightClearance
      ? "#f59e0b"
      : design.accentColor;

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-950/90 p-3 ${className}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 px-1 text-[11px]">
        <span className="font-mono uppercase tracking-[0.14em] text-slate-400">
          Blueprint Top-Down · {motorCount === 6 ? "Hexa" : "Quad"}
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 font-medium ${
            hasCollision
              ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
              : tightClearance
                ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                : "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
          }`}
        >
          {hasCollision
            ? "Prop Bertabrakan"
            : tightClearance
              ? "Clearance Tipis"
              : "Clearance Aman"}
        </span>
      </div>

      <svg
        viewBox="0 0 440 360"
        role="img"
        aria-label={`Pratinjau desain ${design.frameType} wheelbase ${design.wheelbaseMm} milimeter dengan ${motorCount} motor`}
        className="h-auto w-full select-none rounded-xl border border-slate-800/70 bg-slate-950"
      >
        <defs>
          <pattern
            id={gridId}
            width="22"
            height="22"
            patternUnits="userSpaceOnUse"
          >
            <path d="M22 0H0V22" fill="none" stroke="#1e293b" strokeWidth="0.7" />
          </pattern>
          <radialGradient id={rotorGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={propRingColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={propRingColor} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="440" height="360" fill={`url(#${gridId})`} />

        {/* Sumbu bantu */}
        <line x1={CX} y1="18" x2={CX} y2="342" stroke="#1e293b" strokeWidth="1" />
        <line x1="26" y1={CY} x2="414" y2={CY} stroke="#1e293b" strokeWidth="1" />

        {/* Lingkaran wheelbase */}
        {showDimensions && (
          <circle
            cx={CX}
            cy={CY}
            r={ARM_PX}
            fill="none"
            stroke="#334155"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
        )}

        {/* Indikator arah depan */}
        <polygon points={`${CX},28 ${CX - 6},40 ${CX + 6},40`} fill={design.accentColor} />
        <text
          x={CX}
          y="20"
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="9.5"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          letterSpacing="1.8"
        >
          NOSE
        </text>

        {/* Struktur rangka sesuai FrameType */}
        <g strokeLinecap="round" strokeLinejoin="round">
          {design.frameType === "h-frame" && motorCount === 4 ? (
            <>
              {/* Boom samping kiri & kanan */}
              <line x1={CX - 76} y1={CY - 84} x2={CX - 76} y2={CY + 84} stroke="#0f172a" strokeWidth="18" />
              <line x1={CX + 76} y1={CY - 84} x2={CX + 76} y2={CY + 84} stroke="#0f172a" strokeWidth="18" />
              <line x1={CX - 76} y1={CY - 84} x2={CX - 76} y2={CY + 84} stroke={material.arm} strokeWidth="11" />
              <line x1={CX + 76} y1={CY - 84} x2={CX + 76} y2={CY + 84} stroke={material.arm} strokeWidth="11" />
              {/* Crossbar tengah */}
              <line x1={CX - 76} y1={CY} x2={CX + 76} y2={CY} stroke="#0f172a" strokeWidth="22" />
              <line x1={CX - 76} y1={CY} x2={CX + 76} y2={CY} stroke={material.arm} strokeWidth="14" />
              {/* Aksen */}
              <line
                x1={CX - 76}
                y1={CY - 68}
                x2={CX - 76}
                y2={CY + 68}
                stroke={design.accentColor}
                strokeWidth="1.4"
                strokeOpacity="0.6"
              />
              <line
                x1={CX + 76}
                y1={CY - 68}
                x2={CX + 76}
                y2={CY + 68}
                stroke={design.accentColor}
                strokeWidth="1.4"
                strokeOpacity="0.6"
              />
            </>
          ) : (
            motors.map((motor) => (
              <g key={`arm-${motor.id}`}>
                <line x1={CX} y1={CY} x2={motor.x} y2={motor.y} stroke="#0f172a" strokeWidth="18" />
                <line x1={CX} y1={CY} x2={motor.x} y2={motor.y} stroke={material.arm} strokeWidth="11" />
                <line
                  x1={CX}
                  y1={CY}
                  x2={motor.x}
                  y2={motor.y}
                  stroke={design.accentColor}
                  strokeWidth="1.4"
                  strokeOpacity="0.65"
                />
              </g>
            ))
          )}
        </g>

        {/* Pelindung cinewhoop */}
        {design.frameType === "cinewhoop" &&
          motors.map((motor) => (
            <circle
              key={`duct-${motor.id}`}
              cx={motor.x}
              cy={motor.y}
              r={propRadiusPx + 6}
              fill="none"
              stroke={material.stroke}
              strokeWidth="4.5"
              strokeOpacity="0.7"
            />
          ))}

        {/* Rotor, propeller & label */}
        {motors.map((motor) => {
          const toAngle = motor.direction === "cw" ? 360 : -360;
          const dur = motor.direction === "cw" ? "1.6s" : "1.8s";
          const bladeLen = propRadiusPx * 0.92;
          const bladeWidth = Math.max(3.2, Math.min(6.8, propRadiusPx * 0.14));

          return (
            <g key={motor.id}>
              <circle
                cx={motor.x}
                cy={motor.y}
                r={propRadiusPx}
                fill={`url(#${rotorGradId})`}
              />
              <circle
                cx={motor.x}
                cy={motor.y}
                r={propRadiusPx}
                fill="none"
                stroke={propRingColor}
                strokeWidth={hasCollision ? "2" : "1.2"}
                strokeDasharray={hasCollision ? "4 3" : "5 5"}
                strokeOpacity={hasCollision ? "0.95" : "0.65"}
              />

              <g transform={`translate(${motor.x} ${motor.y})`}>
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
                  {bladeAngles.map((angle) => (
                    <ellipse
                      key={angle}
                      cx="0"
                      cy={-bladeLen * 0.52}
                      rx={bladeWidth}
                      ry={bladeLen * 0.46}
                      transform={`rotate(${angle})`}
                      fill="#cbd5e1"
                      fillOpacity="0.8"
                    />
                  ))}
                </g>
              </g>

              <circle
                cx={motor.x}
                cy={motor.y}
                r="12"
                fill="#0f172a"
                stroke={material.stroke}
                strokeWidth="1.8"
              />
              <circle
                cx={motor.x}
                cy={motor.y}
                r="6"
                fill={design.accentColor}
                fillOpacity="0.24"
                stroke={design.accentColor}
                strokeWidth="1.4"
              />
              <circle cx={motor.x} cy={motor.y} r="2.2" fill="#f8fafc" />

              <text
                x={motor.x}
                y={motor.y + (motor.y < CY ? -propRadiusPx - 6 : propRadiusPx + 13)}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="9"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {motor.id} · {motor.direction.toUpperCase()}
              </text>
            </g>
          );
        })}

        {/* Pelat tengah / Flight Controller */}
        <g transform={`translate(${CX} ${CY})`}>
          {design.frameType === "h-frame" ? (
            <rect
              x="-28"
              y="-50"
              width="56"
              height="100"
              rx="14"
              fill="#0f172a"
              stroke={material.stroke}
              strokeWidth="2"
            />
          ) : (
            <rect
              x="-34"
              y="-34"
              width="68"
              height="68"
              rx="14"
              fill="#0f172a"
              stroke={material.stroke}
              strokeWidth="2"
            />
          )}
          <rect
            x="-20"
            y="-20"
            width="40"
            height="40"
            rx="9"
            fill="#1e293b"
            stroke={design.accentColor}
            strokeWidth="1.2"
            strokeOpacity="0.8"
          />
          <path d="M0 -11L5 3H-5L0 -11Z" fill={design.accentColor} />
          <circle cx="0" cy="7" r="2.4" fill="#f8fafc" />
          {/* Penanda payload bila ada */}
          {design.payloadWeightG > 0 && (
            <rect
              x="-10"
              y="26"
              width="20"
              height="10"
              rx="3"
              fill="#f59e0b"
              fillOpacity="0.25"
              stroke="#f59e0b"
              strokeWidth="1"
            />
          )}
        </g>

        {/* Anotasi dimensi bawah */}
        {showDimensions && (
          <g fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="10" fill="#94a3b8">
            <text x="14" y="346">
              WB {design.wheelbaseMm}mm · {material.label}
            </text>
            <text x="426" y="346" textAnchor="end">
              {design.propeller.diameterIn}&quot;×{design.propeller.pitchIn} ({design.propeller.blades}B)
            </text>
          </g>
        )}
      </svg>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[11px] text-slate-400">
        <span>
          Jarak antar motor: <strong className="text-slate-200">{Math.round(motorSpacingMm)} mm</strong>
        </span>
        <span>
          Prop Ø: <strong className="text-slate-200">{Math.round(propDiameterMm)} mm</strong>
        </span>
        <span>
          Sisa clearance:{" "}
          <strong
            className={
              hasCollision
                ? "text-rose-400"
                : tightClearance
                  ? "text-amber-300"
                  : "text-emerald-400"
            }
          >
            {Math.round(motorSpacingMm - propDiameterMm)} mm
          </strong>
        </span>
      </div>
    </div>
  );
}