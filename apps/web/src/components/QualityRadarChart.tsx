import { useMemo } from 'react';
import { useT } from '../i18n';

export interface QualityScore {
  overall: number;
  visual: number;
  structure: number;
  responsiveness: number;
  performance: number;
  accessibility: number;
  breakdown: {
    visual: { score: number; issues: string[] };
    structure: { score: number; issues: string[] };
    responsiveness: { score: number; issues: string[] };
    performance: { score: number; issues: string[] };
    accessibility: { score: number; issues: string[] };
  };
}

interface Props {
  score: QualityScore;
  compact?: boolean;
}

const DIMENSIONS = ['visual', 'structure', 'responsiveness', 'performance', 'accessibility'] as const;
const AXIS_COUNT = 5;
const CENTER_ANGLE_OFFSET = -90; // Start from top

function getAxisAngle(index: number): number {
  return CENTER_ANGLE_OFFSET + (index * 360) / AXIS_COUNT;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number): { x: number; y: number } {
  const angleRad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
}

function getScoreColor(score: number): string {
  if (score >= 80) return '#22c55e'; // green
  if (score >= 60) return '#eab308'; // yellow
  return '#ef4444'; // red
}

function getScoreColorClass(score: number): string {
  if (score >= 80) return 'high';
  if (score >= 60) return 'medium';
  return 'low';
}

export function QualityRadarChart({ score, compact = false }: Props) {
  const t = useT();

  // Chart dimensions
  const size = compact ? 200 : 300;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = compact ? 70 : 100;
  const labelRadius = compact ? 85 : 120;

  // Calculate axis points for each dimension
  const axisPoints = useMemo(() => {
    return DIMENSIONS.map((dim, i) => {
      const angle = getAxisAngle(i);
      const value = score[dim] as number;
      const point = polarToCartesian(cx, cy, maxRadius * (value / 100), angle);
      return {
        dim,
        value,
        angle,
        point,
      };
    });
  }, [score, cx, cy, maxRadius]);

  // Create polygon points string
  const polygonPoints = useMemo(() => {
    return axisPoints.map(p => `${p.point.x},${p.point.y}`).join(' ');
  }, [axisPoints]);

  // Grid levels at 25%, 50%, 75%, 100%
  const gridLevels = [25, 50, 75, 100];

  // Get localized dimension labels
  const dimensionLabels: Record<string, string> = {
    visual: t('quality.visual'),
    structure: t('quality.structure'),
    responsiveness: t('quality.responsiveness'),
    performance: t('quality.performance'),
    accessibility: t('quality.accessibility'),
  };

  return (
    <div className={`quality-radar-chart ${compact ? 'compact' : ''}`}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="radar-svg"
        aria-label={t('quality.radarAria')}
      >
        <defs>
          {/* Gradient for the score polygon */}
          <linearGradient id="radar-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Background circles (grid) */}
        {gridLevels.map(level => {
          const radius = maxRadius * (level / 100);
          return (
            <circle
              key={level}
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#e5e7eb"
              strokeWidth="1"
              strokeDasharray={level === 100 ? 'none' : '2,2'}
            />
          );
        })}

        {/* Axis lines */}
        {axisPoints.map((axis, i) => {
          const endPoint = polarToCartesian(cx, cy, maxRadius, axis.angle);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={endPoint.x}
              y2={endPoint.y}
              stroke="#d1d5db"
              strokeWidth="1"
            />
          );
        })}

        {/* Score polygon */}
        <polygon
          points={polygonPoints}
          fill="url(#radar-gradient)"
          stroke="#3b82f6"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Score dots and values */}
        {axisPoints.map((axis, i) => (
          <g key={i} className="axis-point">
            <circle
              cx={axis.point.x}
              cy={axis.point.y}
              r={compact ? 4 : 5}
              fill={getScoreColor(axis.value)}
              stroke="#fff"
              strokeWidth="2"
            />
          </g>
        ))}

        {/* Axis labels */}
        {axisPoints.map((axis, i) => {
          const labelPoint = polarToCartesian(cx, cy, labelRadius, axis.angle);
          const label = dimensionLabels[axis.dim] || axis.dim;

          // Determine text anchor based on position
          let textAnchor: 'start' | 'middle' | 'end' = 'middle';
          if (axis.angle > 0 && axis.angle < 180) {
            textAnchor = 'start';
          } else if (axis.angle > 180 && axis.angle < 360) {
            textAnchor = 'end';
          }

          return (
            <g key={`label-${i}`} className="axis-label">
              <text
                x={labelPoint.x}
                y={labelPoint.y}
                textAnchor={textAnchor}
                dominantBaseline="middle"
                className="dimension-label"
                fontSize={compact ? 9 : 11}
                fill="#6b7280"
              >
                {label}
              </text>
              <text
                x={axis.point.x}
                y={axis.point.y - (compact ? 10 : 14)}
                textAnchor="middle"
                dominantBaseline="middle"
                className={`score-label ${getScoreColorClass(axis.value)}`}
                fontSize={compact ? 10 : 12}
                fontWeight="600"
                fill={getScoreColor(axis.value)}
              >
                {axis.value}
              </text>
            </g>
          );
        })}

        {/* Center circle with overall score */}
        <circle
          cx={cx}
          cy={cy}
          r={compact ? 22 : 30}
          fill="#fff"
          stroke={getScoreColor(score.overall)}
          strokeWidth="3"
        />
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="middle"
          className="overall-score"
          fontSize={compact ? 14 : 18}
          fontWeight="700"
          fill={getScoreColor(score.overall)}
        >
          {score.overall}
        </text>

        {/* Legend */}
        {!compact && (
          <g className="legend" transform={`translate(${size - 60}, ${size - 90})`}>
            <rect x="-8" y="-10" width={size + 8} height={85} fill="#f9fafb" rx="4" />

            <circle cx="5" cy="5" r="4" fill="#22c55e" />
            <text x="15" y="8" fontSize="10" fill="#374151">
              {t('quality.excellent')}
            </text>

            <circle cx="5" cy="25" r="4" fill="#eab308" />
            <text x="15" y="28" fontSize="10" fill="#374151">
              {t('quality.good')}
            </text>

            <circle cx="5" cy="45" r="4" fill="#ef4444" />
            <text x="15" y="48" fontSize="10" fill="#374151">
              {t('quality.needsWork')}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
