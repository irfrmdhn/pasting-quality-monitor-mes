import React, { useState } from 'react';
import { InspectionRecord, InspectionResult, PastaType } from '../types/qc';

interface SpcPoint {
  id: string;
  time: string;
  value: number;
  result: InspectionResult;
  record?: InspectionRecord;
}

interface SpcChartProps {
  title?: string;
  unit?: string;
  decimals?: number;
  pastaType: PastaType;
  plateType: string;
  target: number;
  lsl: number;
  usl: number;
  points: SpcPoint[];
  onSelectPoint?: (point: SpcPoint) => void;
}

export const SpcChart: React.FC<SpcChartProps> = ({
  title = 'Grafik Berat Produk (SPC Control Chart)',
  unit = 'g',
  decimals = 1,
  pastaType,
  plateType,
  target,
  lsl,
  usl,
  points,
  onSelectPoint,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const values = points.map((p) => p.value);
  const dataMin = values.length > 0 ? Math.min(...values) : lsl;
  const dataMax = values.length > 0 ? Math.max(...values) : usl;

  let yMin: number;
  let yMax: number;
  let yMid: number;

  if (decimals >= 2) {
    const span = Math.max(0.1, usl - lsl);
    const pad = Math.max(0.05, span * 0.25);
    const minVal = Math.min(lsl - pad, dataMin - pad * 0.4);
    const maxVal = Math.max(usl + pad, dataMax + pad * 0.4);
    yMin = Math.floor(minVal * 20) / 20;
    yMax = Math.ceil(maxVal * 20) / 20;
    yMid = Number(((yMin + yMax) / 2).toFixed(decimals));
  } else {
    const minVal = Math.min(lsl - 6, dataMin - 2);
    const maxVal = Math.max(usl + 2, dataMax + 2);
    yMin = Math.floor(minVal);
    yMax = Math.ceil(maxVal);
    yMid = Math.round((yMin + yMax) / 2);
  }

  const chartTop = 30;
  const chartBottom = 210;
  const chartLeft = 56;
  const chartRight = 744;

  const toY = (val: number): number => {
    const ratio = (val - yMin) / Math.max(0.0001, yMax - yMin);
    return chartBottom - ratio * (chartBottom - chartTop);
  };

  const toX = (idx: number, total: number): number => {
    if (total <= 1) return (chartLeft + 630) / 2;
    const padLeft = 80;
    const padRight = 630;
    return padLeft + (idx / (total - 1)) * (padRight - padLeft);
  };

  const yUsl = toY(usl);
  const yTarget = toY(target);
  const yLsl = toY(lsl);

  const coords = points.map((pt, idx) => ({
    ...pt,
    x: toX(idx, points.length),
    y: toY(pt.value),
  }));

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const hoveredPoint = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const formatAxisLabel = (v: number): string =>
    decimals >= 2 ? v.toFixed(decimals) : String(v);

  return (
    <section className="bg-surface border border-border rounded p-4 flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div>
          <h2 className="font-headline text-[16px] leading-[24px] font-semibold text-text-primary">
            {title}
          </h2>
          <p className="font-body text-[13px] leading-[18px] text-text-secondary tabular-nums">
            Type Pasta: {pastaType} • Type Plate: {plateType} • Target: {target.toFixed(decimals)} {unit} • LSL: {lsl.toFixed(decimals)} {unit} • USL: {usl.toFixed(decimals)} {unit}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-accent inline-block" />
            <span className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Aktual
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-success inline-block" />
            <span className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Target
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-danger inline-block" />
            <span className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              USL / LSL
            </span>
          </span>
        </div>
      </header>

      <div className="w-full overflow-x-auto relative">
        <svg
          viewBox="0 0 760 250"
          className="w-full min-w-[540px] h-60 select-none"
          role="img"
          aria-label={`${title} terhadap USL, Target, dan LSL`}
        >
          {/* Horizontal grid lines */}
          {[30, 75, 120, 165, 210].map((yLine) => (
            <line
              key={yLine}
              x1={chartLeft}
              y1={yLine}
              x2={chartRight}
              y2={yLine}
              stroke="#DCE2E8"
              strokeWidth="1"
            />
          ))}

          {/* USL Line */}
          <line
            x1={chartLeft}
            y1={yUsl}
            x2={chartRight}
            y2={yUsl}
            stroke="#D94343"
            strokeWidth="1.5"
            strokeDasharray="5,4"
          />
          <text
            x={chartRight}
            y={Math.max(16, yUsl - 5)}
            textAnchor="end"
            fill="#9E2323"
            fontSize="10.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            USL: {usl.toFixed(decimals)} {unit}
          </text>

          {/* Target Line */}
          <line
            x1={chartLeft}
            y1={yTarget}
            x2={chartRight}
            y2={yTarget}
            stroke="#168653"
            strokeWidth="1.5"
            strokeDasharray="4,4"
          />
          <text
            x={chartRight}
            y={yTarget - 5}
            textAnchor="end"
            fill="#0E5A37"
            fontSize="10.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            Target: {target.toFixed(decimals)} {unit}
          </text>

          {/* LSL Line */}
          <line
            x1={chartLeft}
            y1={yLsl}
            x2={chartRight}
            y2={yLsl}
            stroke="#D94343"
            strokeWidth="1.5"
            strokeDasharray="5,4"
          />
          <text
            x={chartRight}
            y={Math.min(206, yLsl + 14)}
            textAnchor="end"
            fill="#9E2323"
            fontSize="10.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            LSL: {lsl.toFixed(decimals)} {unit}
          </text>

          {/* Y Axis Labels */}
          <text
            x="48"
            y="34"
            textAnchor="end"
            fill="#687687"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatAxisLabel(yMax)}
          </text>
          <text
            x="48"
            y="124"
            textAnchor="end"
            fill="#687687"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatAxisLabel(yMid)}
          </text>
          <text
            x="48"
            y="214"
            textAnchor="end"
            fill="#687687"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatAxisLabel(yMin)}
          </text>

          {/* Data Polyline */}
          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke="#2764A5"
              strokeWidth="2.5"
              points={polylinePoints}
            />
          )}

          {/* Data Points */}
          {coords.map((pt, idx) => {
            const isNg = pt.result === 'NG';
            const isHovered = hoveredIdx === idx;
            const labelStep = coords.length > 12 ? Math.ceil(coords.length / 8) : 1;
            const showXLabel = idx % labelStep === 0 || idx === coords.length - 1;
            return (
              <g key={pt.id}>
                {isHovered && (
                  <line
                    x1={pt.x}
                    y1={chartTop}
                    x2={pt.x}
                    y2={chartBottom}
                    stroke="#9BADC5"
                    strokeWidth="1"
                    strokeDasharray="2,2"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : isNg ? 5 : 4}
                  fill={isNg ? '#D94343' : '#2764A5'}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                  className="cursor-pointer transition-all duration-100"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onSelectPoint && onSelectPoint(pt)}
                />
                {showXLabel && (
                  <text
                    x={pt.x}
                    y="232"
                    fill="#687687"
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                    textAnchor="middle"
                  >
                    {pt.time}
                  </text>
                )}
              </g>
            );
          })}

          {/* Interactive SVG Tooltip */}
          {hoveredPoint && (
            <g
              transform={`translate(${
                hoveredPoint.x > 565 ? hoveredPoint.x - 164 : hoveredPoint.x + 12
              }, ${Math.max(12, Math.min(168, hoveredPoint.y - 26))})`}
              className="pointer-events-none"
            >
              <rect
                width="152"
                height="48"
                rx="4"
                fill="#17283B"
                stroke="#2764A5"
                strokeWidth="1"
              />
              <text
                x="10"
                y="18"
                fill="#9BADC5"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {hoveredPoint.time} • {hoveredPoint.result}
              </text>
              <text
                x="10"
                y="36"
                fill="#FFFFFF"
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
              >
                {hoveredPoint.value.toFixed(decimals)} {unit} (
                {hoveredPoint.value - target >= 0 ? '+' : ''}
                {(hoveredPoint.value - target).toFixed(decimals)})
              </text>
            </g>
          )}
        </svg>
      </div>
    </section>
  );
};
