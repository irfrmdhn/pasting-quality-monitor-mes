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
  pastaType?: PastaType;
  plateType?: string;
  subtitle?: string;
  target?: number | null;
  lsl?: number | null;
  usl?: number | null;
  points: SpcPoint[];
  variant?: 'standard' | 'wide' | 'compact';
  onSelectPoint?: (point: SpcPoint) => void;
}

export const SpcChart: React.FC<SpcChartProps> = ({
  title = 'Grafik Berat Produk (SPC Control Chart)',
  unit = 'g',
  decimals = 1,
  pastaType = 'Positive',
  plateType = '-',
  subtitle,
  target = null,
  lsl = null,
  usl = null,
  points,
  variant = 'standard',
  onSelectPoint,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const isWide = variant === 'wide';
  const isCompact = variant === 'compact';

  const hasTarget = target !== null && target !== undefined && Number.isFinite(target);
  const hasLsl = lsl !== null && lsl !== undefined && Number.isFinite(lsl);
  const hasUsl = usl !== null && usl !== undefined && Number.isFinite(usl);

  const values = points.map((p) => p.value);
  const boundValues = [
    ...(hasLsl ? [lsl as number] : []),
    ...(hasTarget ? [target as number] : []),
    ...(hasUsl ? [usl as number] : []),
  ];
  const allValues = [...values, ...boundValues];
  const rawMin = allValues.length > 0 ? Math.min(...allValues) : 0;
  const rawMax = allValues.length > 0 ? Math.max(...allValues) : 10;
  const dataMin = values.length > 0 ? Math.min(...values) : rawMin;
  const dataMax = values.length > 0 ? Math.max(...values) : rawMax;

  let yMin: number;
  let yMax: number;
  let yMid: number;

  if (decimals >= 2) {
    const span = Math.max(0.1, rawMax - rawMin);
    const pad = Math.max(0.05, span * 0.25);
    const minVal = rawMin - pad;
    const maxVal = rawMax + pad;
    yMin = Math.floor(minVal * 20) / 20;
    yMax = Math.ceil(maxVal * 20) / 20;
    if (rawMin >= 0 && yMin < 0) yMin = 0;
    yMid = Number(((yMin + yMax) / 2).toFixed(decimals));
  } else if (decimals === 1 && hasTarget && hasLsl && hasUsl) {
    const minVal = Math.min((lsl as number) - 6, dataMin - 2);
    const maxVal = Math.max((usl as number) + 2, dataMax + 2);
    yMin = Math.floor(minVal);
    yMax = Math.ceil(maxVal);
    yMid = Math.round((yMin + yMax) / 2);
  } else {
    const span = Math.max(2, rawMax - rawMin);
    const pad = Math.max(1, Math.ceil(span * 0.2));
    yMin = Math.floor(rawMin - pad);
    if (rawMin >= 0 && yMin < 0) yMin = 0;
    yMax = Math.ceil(rawMax + pad);
    if (yMax <= yMin) yMax = yMin + 2;
    yMid = decimals === 0 ? Math.round((yMin + yMax) / 2) : Number(((yMin + yMax) / 2).toFixed(decimals));
  }

  const svgWidth = isWide ? 1060 : isCompact ? 460 : 680;
  const svgHeight = isWide ? 172 : isCompact ? 150 : 240;
  const chartTop = isWide ? 20 : isCompact ? 18 : 28;
  const chartBottom = isWide ? 142 : isCompact ? 122 : 202;
  const chartLeft = isWide ? 48 : isCompact ? 42 : 52;
  const chartRight = isWide ? 1044 : isCompact ? 448 : 664;
  const padLeft = isWide ? 74 : isCompact ? 56 : 70;
  const padRight = isWide ? 912 : isCompact ? 386 : 532;
  const xLabelY = isWide ? 161 : isCompact ? 140 : 224;
  const axisLabelX = isWide ? 40 : isCompact ? 36 : 44;

  const toY = (val: number): number => {
    const ratio = (val - yMin) / Math.max(0.0001, yMax - yMin);
    return chartBottom - ratio * (chartBottom - chartTop);
  };

  const toX = (idx: number, total: number): number => {
    if (total <= 1) return (padLeft + padRight) / 2;
    return padLeft + (idx / (total - 1)) * (padRight - padLeft);
  };

  const yUsl = hasUsl ? toY(usl as number) : null;
  const yTarget = hasTarget ? toY(target as number) : null;
  const yLsl = hasLsl ? toY(lsl as number) : null;

  const coords = points.map((pt, idx) => ({
    ...pt,
    x: toX(idx, points.length),
    y: toY(pt.value),
  }));

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const hoveredPoint = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const formatVal = (v: number): string =>
    decimals === 0 ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : v.toFixed(decimals);
  const formatAxisLabel = (v: number): string =>
    decimals >= 2 ? v.toFixed(decimals) : decimals === 0 ? String(Math.round(v)) : String(v);

  const gridYs = [0, 1, 2, 3, 4].map(
    (step) => chartTop + (step / 4) * (chartBottom - chartTop)
  );
  const yMidCoord = (chartTop + chartBottom) / 2;
  const maxXLabels = isWide ? 12 : isCompact ? 5 : 7;

  const defaultSpecParts = [
    `Type Pasta: ${pastaType}`,
    `Type Plate: ${plateType}`,
    ...(hasTarget ? [`Target: ${formatVal(target as number)} ${unit}`] : []),
    ...(hasLsl ? [`LSL: ${formatVal(lsl as number)} ${unit}`] : []),
    ...(hasUsl ? [`USL: ${formatVal(usl as number)} ${unit}`] : []),
  ];
  const headerSubtitle = subtitle || defaultSpecParts.join(' • ');

  const uslPrefix = hasLsl ? 'USL' : 'Maks';
  const lslPrefix = hasUsl ? 'LSL' : 'Min';

  return (
    <section
      className={`bg-surface border border-border rounded flex flex-col justify-between min-w-0 h-full ${
        isWide ? 'px-4 py-2.5 gap-1.5' : isCompact ? 'p-3 gap-2' : 'p-3.5 gap-3'
      }`}
    >
      <header
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-border ${
          isWide ? 'pb-1.5' : isCompact ? 'pb-1.5' : 'pb-2'
        }`}
      >
        <div className={isWide ? 'flex flex-wrap items-baseline gap-x-3 gap-y-0.5' : ''}>
          <h2
            className={`font-headline font-semibold text-text-primary ${
              isWide
                ? 'text-[14px] leading-[20px]'
                : isCompact
                ? 'text-[13px] leading-[18px]'
                : 'text-[16px] leading-[24px]'
            }`}
          >
            {title}
          </h2>
          <p
            className={`font-body text-text-secondary tabular-nums ${
              isWide
                ? 'text-[12px] leading-[16px]'
                : isCompact
                ? 'text-[11px] leading-[15px]'
                : 'text-[13px] leading-[18px]'
            }`}
          >
            {headerSubtitle}
          </p>
        </div>
        <div className={`flex items-center shrink-0 ${isCompact ? 'gap-2.5' : 'gap-4'}`}>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-accent inline-block" />
            <span
              className={`font-label font-medium text-text-secondary ${
                isCompact ? 'text-[11px] leading-[14px]' : 'text-[12px] leading-[16px]'
              }`}
            >
              Aktual
            </span>
          </span>
          {hasTarget && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-success inline-block" />
              <span
                className={`font-label font-medium text-text-secondary ${
                  isCompact ? 'text-[11px] leading-[14px]' : 'text-[12px] leading-[16px]'
                }`}
              >
                Target
              </span>
            </span>
          )}
          {(hasUsl || hasLsl) && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-danger inline-block" />
              <span
                className={`font-label font-medium text-text-secondary ${
                  isCompact ? 'text-[11px] leading-[14px]' : 'text-[12px] leading-[16px]'
                }`}
              >
                {hasUsl && hasLsl ? 'USL / LSL' : 'Batas Spec'}
              </span>
            </span>
          )}
        </div>
      </header>

      <div className="w-full relative">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className={`w-full h-auto select-none block ${
            isWide ? '' : isCompact ? 'max-h-[158px]' : 'max-h-[260px]'
          }`}
          role="img"
          aria-label={`${title} terhadap batas spesifikasi`}
        >
          {/* Horizontal grid lines */}
          {gridYs.map((yLine) => (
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

          {/* USL / Max Line */}
          {yUsl !== null && (
            <>
              <line
                x1={chartLeft}
                y1={yUsl}
                x2={chartRight}
                y2={yUsl}
                stroke="#D94343"
                strokeWidth={isCompact ? '1.25' : '1.5'}
                strokeDasharray="5,4"
              />
              <text
                x={chartRight}
                y={Math.max(12, yUsl - 4)}
                textAnchor="end"
                fill="#9E2323"
                fontSize={isCompact ? '10' : '11'}
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
              >
                {uslPrefix}: {formatVal(usl as number)} {unit}
              </text>
            </>
          )}

          {/* Target Line */}
          {yTarget !== null && (
            <>
              <line
                x1={chartLeft}
                y1={yTarget}
                x2={chartRight}
                y2={yTarget}
                stroke="#168653"
                strokeWidth={isCompact ? '1.25' : '1.5'}
                strokeDasharray="4,4"
              />
              <text
                x={chartRight}
                y={yTarget - 4}
                textAnchor="end"
                fill="#0E5A37"
                fontSize={isCompact ? '10' : '11'}
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
              >
                Target: {formatVal(target as number)} {unit}
              </text>
            </>
          )}

          {/* LSL / Min Line */}
          {yLsl !== null && (
            <>
              <line
                x1={chartLeft}
                y1={yLsl}
                x2={chartRight}
                y2={yLsl}
                stroke="#D94343"
                strokeWidth={isCompact ? '1.25' : '1.5'}
                strokeDasharray="5,4"
              />
              <text
                x={chartRight}
                y={Math.min(chartBottom - 4, yLsl + (isCompact ? 11 : 13))}
                textAnchor="end"
                fill="#9E2323"
                fontSize={isCompact ? '10' : '11'}
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
              >
                {lslPrefix}: {formatVal(lsl as number)} {unit}
              </text>
            </>
          )}

          {/* Y Axis Labels */}
          <text
            x={axisLabelX}
            y={chartTop + 4}
            textAnchor="end"
            fill="#687687"
            fontSize={isCompact ? '10' : '11.5'}
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatAxisLabel(yMax)}
          </text>
          <text
            x={axisLabelX}
            y={yMidCoord + 4}
            textAnchor="end"
            fill="#687687"
            fontSize={isCompact ? '10' : '11.5'}
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatAxisLabel(yMid)}
          </text>
          <text
            x={axisLabelX}
            y={chartBottom + 4}
            textAnchor="end"
            fill="#687687"
            fontSize={isCompact ? '10' : '11.5'}
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatAxisLabel(yMin)}
          </text>

          {/* Data Polyline */}
          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke="#2764A5"
              strokeWidth={isCompact ? '2' : '2.5'}
              points={polylinePoints}
            />
          )}

          {/* Data Points */}
          {coords.map((pt, idx) => {
            const isNg = pt.result === 'NG';
            const isHovered = hoveredIdx === idx;
            const labelStep = coords.length > maxXLabels ? Math.ceil(coords.length / maxXLabels) : 1;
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
                  r={isHovered ? (isCompact ? 5 : 6) : isNg ? (isCompact ? 4.2 : 5) : isCompact ? 3.5 : 4}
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
                    y={xLabelY}
                    fill="#687687"
                    fontSize={isCompact ? '10' : '11.5'}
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
                hoveredPoint.x > chartRight - 170 ? hoveredPoint.x - 156 : hoveredPoint.x + 10
              }, ${Math.max(4, Math.min(chartBottom - 44, hoveredPoint.y - 22))})`}
              className="pointer-events-none"
            >
              <rect
                width="146"
                height="44"
                rx="4"
                fill="#17283B"
                stroke="#2764A5"
                strokeWidth="1"
              />
              <text
                x="9"
                y="16"
                fill="#9BADC5"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {hoveredPoint.time} • {hoveredPoint.result}
              </text>
              <text
                x="9"
                y="33"
                fill="#FFFFFF"
                fontSize="11.5"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
              >
                {formatVal(hoveredPoint.value)} {unit}
                {hasTarget
                  ? ` (${hoveredPoint.value - (target as number) >= 0 ? '+' : ''}${(
                      hoveredPoint.value - (target as number)
                    ).toFixed(decimals)})`
                  : ''}
              </text>
            </g>
          )}
        </svg>
      </div>
    </section>
  );
};
