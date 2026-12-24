import { useId, useMemo, useRef, useState, type MouseEvent } from "react";
import type { StepMetrics, StepResponsePoint } from "../../types";

interface StepResponseChartProps {
  trace: StepResponsePoint[];
  metrics: StepMetrics;
  comparisonTrace?: StepResponsePoint[];
  comparisonMetrics?: StepMetrics;
  title?: string;
  subtitle?: string;
  primaryLabel?: string;
  comparisonLabel?: string;
  accentColor?: string;
  height?: number;
  showMetrics?: boolean;
  className?: string;
}

const CHART_WIDTH = 640;
const PAD = { top: 20, right: 20, bottom: 32, left: 46 };

function getStabilityBadge(metrics: StepMetrics): {
  label: string;
  className: string;
} {
  if (metrics.oscillationScore >= 45 || metrics.overshootPct > 25) {
    return {
      label: "Osilasi Tinggi",
      className: "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30",
    };
  }
  if (metrics.overshootPct > 12 || metrics.oscillationScore >= 25) {
    return {
      label: "Agak Agresif",
      className: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30",
    };
  }
  if (metrics.riseTimeMs >= 900) {
    return {
      label: "Respons Lambat",
      className: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30",
    };
  }
  if (metrics.steadyStateError > 0.08) {
    return {
      label: "Error Statis",
      className: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30",
    };
  }
  return {
    label: "Stabil & Teredam",
    className: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30",
  };
}

function interpolateValue(trace: StepResponsePoint[], timeS: number): number {
  if (trace.length === 0) return 0;
  if (timeS <= trace[0].timeS) return trace[0].response;
  const last = trace[trace.length - 1];
  if (timeS >= last.timeS) return last.response;

  for (let i = 1; i < trace.length; i++) {
    const prev = trace[i - 1];
    const curr = trace[i];
    if (timeS <= curr.timeS) {
      const span = curr.timeS - prev.timeS;
      if (span <= 0) return curr.response;
      const ratio = (timeS - prev.timeS) / span;
      return prev.response + (curr.response - prev.response) * ratio;
    }
  }
  return last.response;
}

function formatDelta(
  current: number,
  previous: number,
  unit: string,
  decimals: number,
): { text: string; className: string } | null {
  const diff = current - previous;
  const threshold = decimals >= 3 ? 0.0005 : 0.1;
  if (Math.abs(diff) < threshold) {
    return { text: "≈ tetap", className: "text-slate-500" };
  }
  // Untuk kelima metrik step response, nilai lebih kecil berarti performa lebih baik
  const improved = diff < 0;
  const sign = diff > 0 ? "+" : "";
  return {
    text: `${sign}${diff.toFixed(decimals)}${unit}`,
    className: improved ? "text-emerald-400" : "text-rose-400",
  };
}

export function StepResponseChart({
  trace,
  metrics,
  comparisonTrace,
  comparisonMetrics,
  title = "Grafik Step Response",
  subtitle,
  primaryLabel,
  comparisonLabel = "Sebelum Tune",
  accentColor = "#38bdf8",
  height = 240,
  showMetrics = true,
  className = "",
}: StepResponseChartProps) {
  const uid = useId().replace(/:/g, "");
  const areaGradId = `step-area-${uid}`;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const hasComparison =
    comparisonTrace !== undefined && comparisonTrace.length > 1;
  const activePrimaryLabel =
    primaryLabel ?? (hasComparison ? "Sesudah Tune" : "Respons PID");

  const geometry = useMemo(() => {
    const plotW = CHART_WIDTH - PAD.left - PAD.right;
    const plotH = height - PAD.top - PAD.bottom;

    const maxTime = Math.max(
      trace[trace.length - 1]?.timeS ?? 1,
      comparisonTrace?.[comparisonTrace.length - 1]?.timeS ?? 0,
      0.1,
    );
    const setpoint = trace[0]?.setpoint ?? 1;

    let minY = Math.min(0, setpoint * -0.05);
    let maxY = Math.max(setpoint * 1.25, 1.2);

    for (const pt of trace) {
      if (pt.response < minY) minY = pt.response;
      if (pt.response > maxY) maxY = pt.response;
    }
    if (comparisonTrace) {
      for (const pt of comparisonTrace) {
        if (pt.response < minY) minY = pt.response;
        if (pt.response > maxY) maxY = pt.response;
      }
    }

    const spanY = Math.max(0.2, maxY - minY);
    const yMin = minY - spanY * 0.06;
    const yMax = maxY + spanY * 0.08;
    const ySpan = yMax - yMin;

    const toX = (t: number) => PAD.left + (t / maxTime) * plotW;
    const toY = (v: number) => PAD.top + ((yMax - v) / ySpan) * plotH;

    const toPath = (points: StepResponsePoint[]) =>
      points
        .map(
          (pt, idx) =>
            `${idx === 0 ? "M" : "L"}${toX(pt.timeS).toFixed(2)},${toY(pt.response).toFixed(2)}`,
        )
        .join(" ");

    const primaryPath = trace.length > 1 ? toPath(trace) : "";
    const comparisonPath =
      comparisonTrace && comparisonTrace.length > 1
        ? toPath(comparisonTrace)
        : "";

    const primaryAreaPath =
      trace.length > 1
        ? `${primaryPath} L${toX(trace[trace.length - 1].timeS).toFixed(2)},${toY(0).toFixed(2)} L${toX(trace[0].timeS).toFixed(2)},${toY(0).toFixed(2)} Z`
        : "";

    const yTickCount = 5;
    const yTicks = Array.from({ length: yTickCount }, (_, i) => {
      const value = yMin + (i / (yTickCount - 1)) * ySpan;
      return { value, y: toY(value) };
    });

    const xTickCount = 5;
    const xTicks = Array.from({ length: xTickCount }, (_, i) => {
      const timeS = (i / (xTickCount - 1)) * maxTime;
      return { timeS, x: toX(timeS) };
    });

    return {
      plotW,
      plotH,
      maxTime,
      setpoint,
      yMin,
      yMax,
      toX,
      toY,
      primaryPath,
      primaryAreaPath,
      comparisonPath,
      yTicks,
      xTicks,
    };
  }, [trace, comparisonTrace, height]);

  const handleMouseMove = (event: MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || trace.length < 2) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = CHART_WIDTH / rect.width;
    const svgX = (event.clientX - rect.left) * scaleX;
    const clampedX = Math.min(
      PAD.left + geometry.plotW,
      Math.max(PAD.left, svgX),
    );
    const ratio = (clampedX - PAD.left) / geometry.plotW;
    const targetTime = ratio * geometry.maxTime;

    let closest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < trace.length; i++) {
      const dist = Math.abs(trace[i].timeS - targetTime);
      if (dist < bestDist) {
        bestDist = dist;
        closest = i;
      }
    }
    setHoverIdx(closest);
  };

  const hovered = hoverIdx !== null ? trace[hoverIdx] : null;
  const hoveredComparison =
    hovered && hasComparison && comparisonTrace
      ? interpolateValue(comparisonTrace, hovered.timeS)
      : null;

  const badge = getStabilityBadge(metrics);
  const bandTop = geometry.toY(geometry.setpoint * 1.02);
  const bandBottom = geometry.toY(geometry.setpoint * 0.98);
  const setpointY = geometry.toY(geometry.setpoint);

  const metricCards = [
    {
      label: "Rise Time",
      value: `${metrics.riseTimeMs.toFixed(0)}`,
      unit: "ms",
      delta: comparisonMetrics
        ? formatDelta(metrics.riseTimeMs, comparisonMetrics.riseTimeMs, "ms", 0)
        : null,
    },
    {
      label: "Overshoot",
      value: `${metrics.overshootPct.toFixed(1)}`,
      unit: "%",
      delta: comparisonMetrics
        ? formatDelta(
            metrics.overshootPct,
            comparisonMetrics.overshootPct,
            "%",
            1,
          )
        : null,
    },
    {
      label: "Settling ±2%",
      value: `${metrics.settlingTimeMs.toFixed(0)}`,
      unit: "ms",
      delta: comparisonMetrics
        ? formatDelta(
            metrics.settlingTimeMs,
            comparisonMetrics.settlingTimeMs,
            "ms",
            0,
          )
        : null,
    },
    {
      label: "SS Error",
      value: `${metrics.steadyStateError.toFixed(3)}`,
      unit: "",
      delta: comparisonMetrics
        ? formatDelta(
            metrics.steadyStateError,
            comparisonMetrics.steadyStateError,
            "",
            3,
          )
        : null,
    },
    {
      label: "Skor Osilasi",
      value: `${metrics.oscillationScore.toFixed(0)}`,
      unit: "/100",
      delta: comparisonMetrics
        ? formatDelta(
            metrics.oscillationScore,
            comparisonMetrics.oscillationScore,
            "",
            0,
          )
        : null,
    },
  ];

  return (
    <div
      className={`rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5 ${className}`}
    >
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0.5 w-3.5 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              {activePrimaryLabel}
            </span>
            {hasComparison && (
              <span className="inline-flex items-center gap-1.5 text-amber-300/90">
                <span className="h-0 w-3.5 border-t-2 border-dashed border-amber-400/80" />
                {comparisonLabel}
              </span>
            )}
            <span className="hidden items-center gap-1.5 text-slate-400 sm:inline-flex">
              <span className="h-0 w-3.5 border-t border-dashed border-emerald-400/70" />
              Setpoint
            </span>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${badge.className}`}
          >
            {badge.label}
          </span>
        </div>
      </div>

      {/* Area Grafik SVG */}
      {trace.length < 2 ? (
        <div className="flex h-52 items-center justify-center rounded-xl border border-slate-800 bg-slate-950 text-xs text-slate-500">
          Data step response belum tersedia.
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl border border-slate-800/80 bg-slate-950 p-2">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${CHART_WIDTH} ${height}`}
            role="img"
            aria-label={`${title} — overshoot ${metrics.overshootPct.toFixed(1)}%, settling time ${metrics.settlingTimeMs.toFixed(0)} ms`}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverIdx(null)}
            className="h-auto w-full cursor-crosshair select-none"
          >
            <defs>
              <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accentColor} stopOpacity="0.22" />
                <stop offset="100%" stopColor={accentColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Grid horizontal & label sumbu Y */}
            {geometry.yTicks.map((tick, idx) => (
              <g key={`y-${idx}`}>
                <line
                  x1={PAD.left}
                  y1={tick.y}
                  x2={CHART_WIDTH - PAD.right}
                  y2={tick.y}
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 8}
                  y={tick.y + 3.5}
                  textAnchor="end"
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {tick.value.toFixed(2)}
                </text>
              </g>
            ))}

            {/* Grid vertikal & label waktu */}
            {geometry.xTicks.map((tick, idx) => (
              <g key={`x-${idx}`}>
                <line
                  x1={tick.x}
                  y1={PAD.top}
                  x2={tick.x}
                  y2={height - PAD.bottom}
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                <text
                  x={tick.x}
                  y={height - 10}
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {tick.timeS.toFixed(1)}s
                </text>
              </g>
            ))}

            {/* Band settling ±2% */}
            <rect
              x={PAD.left}
              y={Math.min(bandTop, bandBottom)}
              width={geometry.plotW}
              height={Math.max(2, Math.abs(bandBottom - bandTop))}
              fill="#10b981"
              fillOpacity="0.1"
            />

            {/* Garis setpoint */}
            <line
              x1={PAD.left}
              y1={setpointY}
              x2={CHART_WIDTH - PAD.right}
              y2={setpointY}
              stroke="#34d399"
              strokeWidth="1.2"
              strokeDasharray="5 4"
              strokeOpacity="0.75"
            />

            {/* Area fill hanya saat grafik tunggal agar perbandingan tetap bersih */}
            {!hasComparison && geometry.primaryAreaPath && (
              <path d={geometry.primaryAreaPath} fill={`url(#${areaGradId})`} />
            )}

            {/* Kurva pembanding (before tune) */}
            {hasComparison && geometry.comparisonPath && (
              <path
                d={geometry.comparisonPath}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
                strokeDasharray="6 4"
                strokeOpacity="0.85"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Kurva utama */}
            {geometry.primaryPath && (
              <path
                d={geometry.primaryPath}
                fill="none"
                stroke={accentColor}
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Crosshair interaktif */}
            {hovered && (
              <g>
                <line
                  x1={geometry.toX(hovered.timeS)}
                  y1={PAD.top}
                  x2={geometry.toX(hovered.timeS)}
                  y2={height - PAD.bottom}
                  stroke="#475569"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {hoveredComparison !== null && (
                  <circle
                    cx={geometry.toX(hovered.timeS)}
                    cy={geometry.toY(hoveredComparison)}
                    r="4"
                    fill="#0f172a"
                    stroke="#f59e0b"
                    strokeWidth="2"
                  />
                )}
                <circle
                  cx={geometry.toX(hovered.timeS)}
                  cy={geometry.toY(hovered.response)}
                  r="4.5"
                  fill="#0f172a"
                  stroke={accentColor}
                  strokeWidth="2.2"
                />
              </g>
            )}
          </svg>

          {/* Bar pembacaan hover */}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 px-2 pt-2 font-mono text-[11px] text-slate-400">
            {hovered ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  t = <strong className="text-slate-200">{hovered.timeS.toFixed(3)}s</strong>
                </span>
                <span>
                  SP = <strong className="text-emerald-300">{hovered.setpoint.toFixed(2)}</strong>
                </span>
                <span>
                  {activePrimaryLabel} ={" "}
                  <strong style={{ color: accentColor }}>
                    {hovered.response.toFixed(3)}
                  </strong>
                </span>
                {hoveredComparison !== null && (
                  <span>
                    {comparisonLabel} ={" "}
                    <strong className="text-amber-300">
                      {hoveredComparison.toFixed(3)}
                    </strong>
                  </span>
                )}
                <span>
                  err ={" "}
                  <strong className="text-slate-200">{hovered.error.toFixed(3)}</strong>
                </span>
              </div>
            ) : (
              <span>Arahkan kursor ke grafik untuk melihat nilai presisi tiap titik waktu.</span>
            )}
          </div>
        </div>
      )}

      {/* Ringkasan Metrik */}
      {showMetrics && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {metricCards.map((card) => (
            <div
              key={card.label}
              className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5"
            >
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-100">
                {card.value}
                {card.unit && (
                  <span className="ml-0.5 text-[11px] font-normal text-slate-500">
                    {card.unit}
                  </span>
                )}
              </p>
              {card.delta && (
                <p className={`mt-0.5 font-mono text-[10px] ${card.delta.className}`}>
                  {card.delta.text}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}