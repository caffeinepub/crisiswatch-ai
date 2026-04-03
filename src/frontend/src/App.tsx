import {
  Activity,
  AlertTriangle,
  BarChart2,
  Bell,
  ChevronDown,
  Clock,
  Droplets,
  Flame,
  Globe,
  LogOut,
  Map as MapIcon,
  MoreHorizontal,
  RefreshCw,
  Search,
  Settings,
  Shield,
  TrendingUp,
  Wind,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type Alert,
  type DisasterEvent,
  DisasterStatus,
  DisasterType,
  type HistoricalDataPoint,
  type PredictionModel,
  PredictionStatus,
  type RiskAssessment,
  Severity,
  Variant_resolved_active,
} from "./backend";
import { useActor } from "./hooks/useActor";

// ---------------------------------------------------------------------------
// Types & helpers
// ---------------------------------------------------------------------------

type TabId = "dashboard" | "riskmap" | "alerts" | "historical" | "predictions";
type HistoricalPeriod = "30days" | "6months" | "1year";
type HistoricalData = Record<string, HistoricalDataPoint[]>;

function formatTimeAgo(timestamp: bigint): string {
  const ms = Number(timestamp) / 1_000_000;
  const diff = Date.now() - ms;
  if (diff < 0) return "just now";
  const s = Math.floor(diff / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d}d ago`;
  if (h > 0) return `${h}h ago`;
  if (m > 0) return `${m}m ago`;
  return `${s}s ago`;
}

function getSeverityColor(s: Severity): string {
  switch (s) {
    case Severity.severe:
      return "#FF4D4F";
    case Severity.high:
      return "#FFB020";
    case Severity.medium:
      return "#F7D154";
    case Severity.low:
      return "#2ED3B7";
    default:
      return "#9AA8BA";
  }
}

function getSeverityBg(s: Severity): string {
  switch (s) {
    case Severity.severe:
      return "rgba(255,77,79,0.15)";
    case Severity.high:
      return "rgba(255,176,32,0.15)";
    case Severity.medium:
      return "rgba(247,209,84,0.15)";
    case Severity.low:
      return "rgba(46,211,183,0.15)";
    default:
      return "rgba(154,168,186,0.1)";
  }
}

function getDisasterIcon(t: DisasterType): string {
  switch (t) {
    case DisasterType.earthquake:
      return "🌋";
    case DisasterType.flood:
      return "💧";
    case DisasterType.hurricane:
      return "🌀";
    case DisasterType.wildfire:
      return "🔥";
    case DisasterType.tornado:
      return "🌪️";
    default:
      return "⚠️";
  }
}

function getDisasterColor(t: DisasterType): string {
  switch (t) {
    case DisasterType.earthquake:
      return "#FFB020";
    case DisasterType.flood:
      return "#3BA7FF";
    case DisasterType.hurricane:
      return "#2ED3B7";
    case DisasterType.wildfire:
      return "#FF6B35";
    case DisasterType.tornado:
      return "#C084FC";
    default:
      return "#9AA8BA";
  }
}

function latLngToSVG(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng + 180) / 360) * 1000;
  const y = ((90 - lat) / 180) * 500;
  return { x, y };
}

function arcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const x1 = cx + r * Math.cos(toRad(startDeg));
  const y1 = cy + r * Math.sin(toRad(startDeg));
  const x2 = cx + r * Math.cos(toRad(endDeg));
  const y2 = cy + r * Math.sin(toRad(endDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

// ---------------------------------------------------------------------------
// Sample / fallback data (so app looks great on first load)
// ---------------------------------------------------------------------------

const SAMPLE_ALERTS: Alert[] = [
  {
    id: BigInt(1),
    status: Variant_resolved_active.active,
    title: "M7.2 Earthquake – Pacific Ring",
    country: "Japan",
    description: "Major seismic event near coastal region",
    disasterType: DisasterType.earthquake,
    timestamp: BigInt(Date.now() - 2 * 3600000) * BigInt(1_000_000),
    severity: Severity.severe,
    location: "Honshu Coast",
  },
  {
    id: BigInt(2),
    status: Variant_resolved_active.active,
    title: "Category 4 Hurricane – Gulf",
    country: "USA",
    description: "Hurricane moving towards Florida coast",
    disasterType: DisasterType.hurricane,
    timestamp: BigInt(Date.now() - 5 * 3600000) * BigInt(1_000_000),
    severity: Severity.severe,
    location: "Gulf of Mexico",
  },
  {
    id: BigInt(3),
    status: Variant_resolved_active.active,
    title: "Flash Flood Warning – Bangladesh",
    country: "Bangladesh",
    description: "Rapid flooding in low-lying areas",
    disasterType: DisasterType.flood,
    timestamp: BigInt(Date.now() - 8 * 3600000) * BigInt(1_000_000),
    severity: Severity.high,
    location: "Dhaka Region",
  },
  {
    id: BigInt(4),
    status: Variant_resolved_active.active,
    title: "Wildfire Outbreak – California",
    country: "USA",
    description: "Multiple fire fronts spreading rapidly",
    disasterType: DisasterType.wildfire,
    timestamp: BigInt(Date.now() - 12 * 3600000) * BigInt(1_000_000),
    severity: Severity.high,
    location: "Los Angeles County",
  },
  {
    id: BigInt(5),
    status: Variant_resolved_active.active,
    title: "Tornado Watch – Oklahoma",
    country: "USA",
    description: "Tornado conditions developing in the region",
    disasterType: DisasterType.tornado,
    timestamp: BigInt(Date.now() - 20 * 3600000) * BigInt(1_000_000),
    severity: Severity.medium,
    location: "Oklahoma City Metro",
  },
  {
    id: BigInt(6),
    status: Variant_resolved_active.active,
    title: "Coastal Flooding – Philippines",
    country: "Philippines",
    description: "Storm surge expected in coastal provinces",
    disasterType: DisasterType.flood,
    timestamp: BigInt(Date.now() - 30 * 3600000) * BigInt(1_000_000),
    severity: Severity.medium,
    location: "Cebu Province",
  },
];

const SAMPLE_EVENTS: DisasterEvent[] = [
  {
    id: BigInt(1),
    status: DisasterStatus.active,
    latitude: 35.6762,
    longitude: 139.6503,
    country: "Japan",
    description: "M7.2 Earthquake near Tokyo metropolitan area",
    disasterType: DisasterType.earthquake,
    timestamp: BigInt(Date.now() - 2 * 3600000) * BigInt(1_000_000),
    severity: Severity.severe,
    location: "Tokyo",
    magnitude: 7.2,
  },
  {
    id: BigInt(2),
    status: DisasterStatus.active,
    latitude: 25.7617,
    longitude: -80.1918,
    country: "USA",
    description: "Cat 4 Hurricane approaching Florida coast",
    disasterType: DisasterType.hurricane,
    timestamp: BigInt(Date.now() - 5 * 3600000) * BigInt(1_000_000),
    severity: Severity.severe,
    location: "Miami",
    magnitude: 4.0,
  },
  {
    id: BigInt(3),
    status: DisasterStatus.active,
    latitude: 23.8103,
    longitude: 90.4125,
    country: "Bangladesh",
    description: "Severe flash flooding in coastal regions",
    disasterType: DisasterType.flood,
    timestamp: BigInt(Date.now() - 8 * 3600000) * BigInt(1_000_000),
    severity: Severity.high,
    location: "Dhaka",
    magnitude: 3.1,
  },
  {
    id: BigInt(4),
    status: DisasterStatus.active,
    latitude: 34.0522,
    longitude: -118.2437,
    country: "USA",
    description: "Wildfire driven by strong Santa Ana winds",
    disasterType: DisasterType.wildfire,
    timestamp: BigInt(Date.now() - 12 * 3600000) * BigInt(1_000_000),
    severity: Severity.high,
    location: "Los Angeles",
    magnitude: 2.8,
  },
  {
    id: BigInt(5),
    status: DisasterStatus.monitoring,
    latitude: 35.4676,
    longitude: -97.5164,
    country: "USA",
    description: "Tornado outbreak conditions in central plains",
    disasterType: DisasterType.tornado,
    timestamp: BigInt(Date.now() - 20 * 3600000) * BigInt(1_000_000),
    severity: Severity.medium,
    location: "Oklahoma City",
    magnitude: 2.2,
  },
  {
    id: BigInt(6),
    status: DisasterStatus.active,
    latitude: 10.3157,
    longitude: 123.8854,
    country: "Philippines",
    description: "Tropical storm causing flash floods",
    disasterType: DisasterType.flood,
    timestamp: BigInt(Date.now() - 30 * 3600000) * BigInt(1_000_000),
    severity: Severity.medium,
    location: "Cebu",
    magnitude: 2.5,
  },
  {
    id: BigInt(7),
    status: DisasterStatus.monitoring,
    latitude: -33.8688,
    longitude: 151.2093,
    country: "Australia",
    description: "Bushfire emergency in New South Wales",
    disasterType: DisasterType.wildfire,
    timestamp: BigInt(Date.now() - 48 * 3600000) * BigInt(1_000_000),
    severity: Severity.high,
    location: "Sydney Region",
    magnitude: 3.0,
  },
  {
    id: BigInt(8),
    status: DisasterStatus.active,
    latitude: 37.7749,
    longitude: -122.4194,
    country: "USA",
    description: "Seismic swarm detected along fault line",
    disasterType: DisasterType.earthquake,
    timestamp: BigInt(Date.now() - 6 * 3600000) * BigInt(1_000_000),
    severity: Severity.medium,
    location: "San Francisco",
    magnitude: 5.1,
  },
  {
    id: BigInt(9),
    status: DisasterStatus.monitoring,
    latitude: 19.4326,
    longitude: -99.1332,
    country: "Mexico",
    description: "Volcanic activity increasing at Popocatepetl",
    disasterType: DisasterType.earthquake,
    timestamp: BigInt(Date.now() - 72 * 3600000) * BigInt(1_000_000),
    severity: Severity.medium,
    location: "Mexico City",
    magnitude: 4.3,
  },
  {
    id: BigInt(10),
    status: DisasterStatus.active,
    latitude: 51.5074,
    longitude: -0.1278,
    country: "UK",
    description: "Severe flooding due to storm system",
    disasterType: DisasterType.flood,
    timestamp: BigInt(Date.now() - 18 * 3600000) * BigInt(1_000_000),
    severity: Severity.medium,
    location: "London",
    magnitude: 1.8,
  },
];

const SAMPLE_RISK: RiskAssessment = {
  hurricaneRisk: 72,
  tornadoRisk: 45,
  earthquakeRisk: 68,
  lastUpdated: BigInt(Date.now()) * BigInt(1_000_000),
  floodRisk: 55,
  wildfireRisk: 61,
  riskLevel: Severity.high,
  globalRiskScore: 7.2,
};

function makeHistoricalPoints(
  type: DisasterType,
  n = 12,
): HistoricalDataPoint[] {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const base: Record<string, number> = {
    [DisasterType.earthquake]: 22,
    [DisasterType.flood]: 18,
    [DisasterType.hurricane]: 8,
    [DisasterType.wildfire]: 14,
    [DisasterType.tornado]: 10,
  };
  return months.slice(0, n).map((m, i) => ({
    period: m,
    value: Math.max(
      0,
      (base[type] ?? 10) + Math.round((Math.random() - 0.45) * 12 + i * 0.3),
    ),
    disasterType: type,
    timestamp:
      BigInt(Date.now() - (n - i) * 30 * 24 * 3600000) * BigInt(1_000_000),
  }));
}

const SAMPLE_HISTORICAL: HistoricalData = {
  [DisasterType.earthquake]: makeHistoricalPoints(DisasterType.earthquake),
  [DisasterType.flood]: makeHistoricalPoints(DisasterType.flood),
  [DisasterType.hurricane]: makeHistoricalPoints(DisasterType.hurricane),
  [DisasterType.wildfire]: makeHistoricalPoints(DisasterType.wildfire),
};

const SAMPLE_MODELS: PredictionModel[] = [
  {
    id: BigInt(1),
    name: "SeismoNet v3.2",
    status: PredictionStatus.running,
    predictedEvents: BigInt(14),
    disasterType: DisasterType.earthquake,
    lastRun: BigInt(Date.now() - 1800000) * BigInt(1_000_000),
    accuracy: 87.4,
  },
  {
    id: BigInt(2),
    name: "FloodCast AI",
    status: PredictionStatus.running,
    predictedEvents: BigInt(9),
    disasterType: DisasterType.flood,
    lastRun: BigInt(Date.now() - 3600000) * BigInt(1_000_000),
    accuracy: 82.1,
  },
  {
    id: BigInt(3),
    name: "HurricaneTrack ML",
    status: PredictionStatus.idle,
    predictedEvents: BigInt(3),
    disasterType: DisasterType.hurricane,
    lastRun: BigInt(Date.now() - 7200000) * BigInt(1_000_000),
    accuracy: 91.7,
  },
  {
    id: BigInt(4),
    name: "WildfireRisk Pro",
    status: PredictionStatus.running,
    predictedEvents: BigInt(21),
    disasterType: DisasterType.wildfire,
    lastRun: BigInt(Date.now() - 900000) * BigInt(1_000_000),
    accuracy: 78.9,
  },
  {
    id: BigInt(5),
    name: "TornadoAlert v2",
    status: PredictionStatus.error,
    predictedEvents: BigInt(0),
    disasterType: DisasterType.tornado,
    lastRun: BigInt(Date.now() - 86400000) * BigInt(1_000_000),
    accuracy: 71.3,
  },
  {
    id: BigInt(6),
    name: "GlobalRisk Index",
    status: PredictionStatus.idle,
    predictedEvents: BigInt(47),
    disasterType: DisasterType.earthquake,
    lastRun: BigInt(Date.now() - 14400000) * BigInt(1_000_000),
    accuracy: 84.6,
  },
];

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function SkeletonCard({ height = 200 }: { height?: number }) {
  return (
    <div
      className="rounded-xl skeleton-pulse"
      style={{
        height,
        background: "#141F2C",
        border: "1px solid #263241",
        borderRadius: 12,
      }}
    />
  );
}

interface CardBoxProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
}

function CardBox({
  children,
  className = "",
  style,
  title,
  subtitle,
  action,
}: CardBoxProps) {
  return (
    <div
      className={`flex flex-col ${className}`}
      style={{
        background: "#141F2C",
        border: "1px solid #263241",
        borderRadius: 12,
        boxShadow: "0 4px 24px rgba(0,0,0,0.35)",
        ...style,
      }}
    >
      {(title || action) && (
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <div>
            {title && (
              <h3
                style={{
                  color: "#E6EEF8",
                  fontSize: 15,
                  fontWeight: 600,
                  margin: 0,
                }}
              >
                {title}
              </h3>
            )}
            {subtitle && (
              <p
                style={{
                  color: "#9AA8BA",
                  fontSize: 12,
                  margin: 0,
                  marginTop: 2,
                }}
              >
                {subtitle}
              </p>
            )}
          </div>
          {action || (
            <button
              type="button"
              style={{
                color: "#6F8096",
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 4,
              }}
            >
              <MoreHorizontal size={16} />
            </button>
          )}
        </div>
      )}
      <div className="flex-1">{children}</div>
    </div>
  );
}

function SeverityPill({ severity }: { severity: Severity }) {
  const label = severity.charAt(0).toUpperCase() + severity.slice(1);
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 10px",
        borderRadius: 20,
        fontSize: 11,
        fontWeight: 600,
        color: getSeverityColor(severity),
        background: getSeverityBg(severity),
        border: `1px solid ${getSeverityColor(severity)}40`,
        letterSpacing: "0.02em",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
  );
}

function DisasterTypePill({ type }: { type: DisasterType }) {
  const label = type.charAt(0).toUpperCase() + type.slice(1);
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "2px 8px",
        borderRadius: 6,
        fontSize: 11,
        fontWeight: 500,
        color: getDisasterColor(type),
        background: `${getDisasterColor(type)}18`,
        border: `1px solid ${getDisasterColor(type)}30`,
      }}
    >
      <span style={{ fontSize: 12 }}>{getDisasterIcon(type)}</span> {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// World Map Component
// ---------------------------------------------------------------------------

interface WorldMapProps {
  events: DisasterEvent[];
  height?: number;
  filterType?: DisasterType | null;
}

function WorldMap({ events, height = 320, filterType = null }: WorldMapProps) {
  const filteredEvents = filterType
    ? events.filter((e) => e.disasterType === filterType)
    : events;

  const continents = [
    {
      name: "North America",
      points:
        "130,60 200,55 240,80 250,110 235,140 220,150 200,170 175,190 150,195 125,180 105,160 95,130 95,100 110,75",
    },
    {
      name: "South America",
      points:
        "200,200 235,195 255,205 270,240 265,285 255,315 235,340 215,345 195,325 185,295 185,265 192,235 198,215",
    },
    {
      name: "Europe",
      points:
        "440,55 480,50 515,55 530,70 530,95 510,110 490,120 465,115 445,95 440,75",
    },
    {
      name: "Africa",
      points:
        "455,130 525,120 550,145 555,185 545,240 530,285 510,325 485,340 460,325 445,290 440,240 445,190 448,155",
    },
    {
      name: "Asia",
      points:
        "510,50 600,42 700,40 780,50 825,80 830,115 810,150 780,175 730,195 670,200 620,190 575,165 540,145 515,110 505,80",
    },
    {
      name: "Australia",
      points:
        "700,285 760,275 800,285 810,320 800,355 770,370 730,365 700,345 685,320 690,300",
    },
    {
      name: "Greenland",
      points: "225,15 270,10 295,25 290,50 265,60 235,55 215,40",
    },
  ];

  return (
    <div
      style={{
        background: "#0D1929",
        borderRadius: 8,
        overflow: "hidden",
        position: "relative",
      }}
    >
      <svg
        viewBox="0 0 1000 500"
        style={{ width: "100%", height, display: "block" }}
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Global risk map showing disaster event locations"
      >
        {/* Ocean background */}
        <rect width="1000" height="500" fill="#0D1929" />

        {/* Grid lines */}
        {[0, 100, 200, 300, 400, 500].map((y) => (
          <line
            key={`hl-${y}`}
            x1="0"
            y1={y}
            x2="1000"
            y2={y}
            stroke="#1A2740"
            strokeWidth="0.5"
          />
        ))}
        {[0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000].map((x) => (
          <line
            key={`vl-${x}`}
            x1={x}
            y1="0"
            x2={x}
            y2="500"
            stroke="#1A2740"
            strokeWidth="0.5"
          />
        ))}

        {/* Continents */}
        {continents.map((c) => (
          <polygon
            key={c.name}
            points={c.points}
            fill="#1A2D42"
            stroke="#2A3F5A"
            strokeWidth="1.5"
          />
        ))}

        {/* Event dots */}
        {filteredEvents.map((event, i) => {
          const { x, y } = latLngToSVG(event.latitude, event.longitude);
          const color = getDisasterColor(event.disasterType);
          const isActive = event.status === DisasterStatus.active;
          return (
            <g key={`event-${event.id}-${i}`}>
              {isActive && (
                <circle
                  cx={x}
                  cy={y}
                  r="14"
                  fill={`${color}18`}
                  stroke={`${color}40`}
                  strokeWidth="1"
                  className="event-dot-pulse"
                />
              )}
              <circle
                cx={x}
                cy={y}
                r="6"
                fill={color}
                stroke={`${color}80`}
                strokeWidth="2"
                style={{ filter: `drop-shadow(0 0 4px ${color})` }}
              />
              <text
                x={x}
                y={y - 10}
                textAnchor="middle"
                fontSize="10"
                fill="rgba(255,255,255,0.7)"
              >
                {getDisasterIcon(event.disasterType)}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div
        style={{
          position: "absolute",
          bottom: 8,
          left: 8,
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        {[
          { type: DisasterType.earthquake, label: "Earthquake" },
          { type: DisasterType.flood, label: "Flood" },
          { type: DisasterType.hurricane, label: "Hurricane" },
          { type: DisasterType.wildfire, label: "Wildfire" },
          { type: DisasterType.tornado, label: "Tornado" },
        ].map(({ type, label }) => (
          <div
            key={type}
            style={{ display: "flex", alignItems: "center", gap: 4 }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: getDisasterColor(type),
                boxShadow: `0 0 4px ${getDisasterColor(type)}`,
              }}
            />
            <span style={{ fontSize: 10, color: "#9AA8BA" }}>{label}</span>
          </div>
        ))}
      </div>

      {/* Zoom controls */}
      <div
        style={{
          position: "absolute",
          top: 8,
          right: 8,
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        {["+", "−"].map((btn) => (
          <button
            type="button"
            key={btn}
            style={{
              width: 28,
              height: 28,
              background: "#141F2C",
              border: "1px solid #263241",
              borderRadius: 6,
              color: "#9AA8BA",
              fontSize: 16,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              lineHeight: 1,
            }}
          >
            {btn}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Risk Gauge
// ---------------------------------------------------------------------------

function RiskGauge({ score, level }: { score: number; level: Severity }) {
  const cx = 100;
  const cy = 105;
  const r = 78;
  // Needle: score 0 → 180°, score 10 → 0°
  const needleAngle = 180 - (score / 10) * 180;
  const needleRad = (needleAngle * Math.PI) / 180;
  const needleLen = 60;
  const nx = cx + needleLen * Math.cos(needleRad);
  const ny = cy - needleLen * Math.sin(needleRad);
  const levelColor = getSeverityColor(level);

  return (
    <svg
      viewBox="0 0 200 125"
      role="img"
      aria-label="Risk level gauge"
      style={{
        width: "100%",
        maxWidth: 260,
        display: "block",
        margin: "0 auto",
      }}
    >
      {/* Background arc (full semicircle) */}
      <path
        d={arcPath(cx, cy, r, 180, 360)}
        fill="none"
        stroke="#1E2D40"
        strokeWidth="18"
        strokeLinecap="round"
      />
      {/* Green segment: 0-4 → 180° to 252° */}
      <path
        d={arcPath(cx, cy, r, 180, 252)}
        fill="none"
        stroke="#2ED3B7"
        strokeWidth="16"
        strokeLinecap="butt"
      />
      {/* Yellow: 4-6 → 252° to 288° */}
      <path
        d={arcPath(cx, cy, r, 252, 288)}
        fill="none"
        stroke="#F7D154"
        strokeWidth="16"
        strokeLinecap="butt"
      />
      {/* Orange: 6-8 → 288° to 324° */}
      <path
        d={arcPath(cx, cy, r, 288, 324)}
        fill="none"
        stroke="#FFB020"
        strokeWidth="16"
        strokeLinecap="butt"
      />
      {/* Red: 8-10 → 324° to 360° */}
      <path
        d={arcPath(cx, cy, r, 324, 360)}
        fill="none"
        stroke="#FF4D4F"
        strokeWidth="16"
        strokeLinecap="round"
      />

      {/* Needle */}
      <line
        x1={cx}
        y1={cy}
        x2={nx}
        y2={ny}
        stroke="#E6EEF8"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r="5" fill="#E6EEF8" />
      <circle cx={cx} cy={cy} r="2.5" fill="#0D1929" />

      {/* Score text */}
      <text
        x={cx}
        y={cy - 10}
        textAnchor="middle"
        fontSize="22"
        fontWeight="700"
        fill="#E6EEF8"
      >
        {score.toFixed(1)}
      </text>
      <text
        x={cx}
        y={cy + 8}
        textAnchor="middle"
        fontSize="11"
        fontWeight="500"
        fill={levelColor}
      >
        {level.toUpperCase()}
      </text>
      <text x={cx} y={cy + 22} textAnchor="middle" fontSize="9" fill="#9AA8BA">
        Global Risk Score
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Chart tooltip
// ---------------------------------------------------------------------------

const DarkTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number; color: string }[];
  label?: string;
}) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div
      style={{
        background: "#1A2840",
        border: "1px solid #263241",
        borderRadius: 8,
        padding: "8px 12px",
        fontSize: 12,
        color: "#E6EEF8",
      }}
    >
      <p style={{ color: "#9AA8BA", marginBottom: 4 }}>{label}</p>
      {payload.map((p) => (
        <p key={`tp-${p.color}`} style={{ color: p.color, margin: 0 }}>
          {p.value} events
        </p>
      ))}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Dashboard Tab
// ---------------------------------------------------------------------------

interface DashboardProps {
  alerts: Alert[];
  events: DisasterEvent[];
  risk: RiskAssessment | null;
  historicalData: HistoricalData;
  models: PredictionModel[];
  onResolveAlert: (id: bigint) => void;
  resolving: bigint | null;
}

function DashboardView({
  alerts,
  events,
  risk,
  historicalData,
  models,
  onResolveAlert,
  resolving,
}: DashboardProps) {
  const recentEvents = events.slice(0, 8);
  const activeAlerts = alerts
    .filter((a) => a.status === Variant_resolved_active.active)
    .slice(0, 6);
  const riskData = risk ?? SAMPLE_RISK;

  const earthquakeData = (
    historicalData[DisasterType.earthquake] ??
    SAMPLE_HISTORICAL[DisasterType.earthquake]
  ).map((d) => ({ name: d.period, value: d.value }));
  const floodData = (
    historicalData[DisasterType.flood] ?? SAMPLE_HISTORICAL[DisasterType.flood]
  ).map((d) => ({ name: d.period, value: d.value }));
  const hurricaneData = (
    historicalData[DisasterType.hurricane] ??
    SAMPLE_HISTORICAL[DisasterType.hurricane]
  ).map((d) => ({ name: d.period, value: d.value }));
  const wildfireData = (
    historicalData[DisasterType.wildfire] ??
    SAMPLE_HISTORICAL[DisasterType.wildfire]
  ).map((d) => ({ name: d.period, value: d.value }));

  return (
    <div
      style={{
        padding: "16px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      {/* Row 1: 3-column grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "30% 1fr 30%",
          gap: 16,
          alignItems: "start",
        }}
      >
        {/* Active Alerts */}
        <CardBox
          title="Active Alerts"
          subtitle={`${activeAlerts.length} active incidents`}
          action={
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span
                style={{
                  fontSize: 11,
                  color: "#FF4D4F",
                  fontWeight: 600,
                  padding: "2px 8px",
                  background: "rgba(255,77,79,0.12)",
                  borderRadius: 20,
                  border: "1px solid rgba(255,77,79,0.3)",
                }}
              >
                {
                  activeAlerts.filter((a) => a.severity === Severity.severe)
                    .length
                }{" "}
                SEVERE
              </span>
            </div>
          }
          data-ocid="alerts.card"
        >
          <div
            className="scrollbar-dark"
            style={{ overflowY: "auto", maxHeight: 360 }}
          >
            {activeAlerts.length === 0 ? (
              <div
                data-ocid="alerts.empty_state"
                style={{
                  padding: "32px 16px",
                  textAlign: "center",
                  color: "#9AA8BA",
                  fontSize: 13,
                }}
              >
                <AlertTriangle
                  size={24}
                  style={{ margin: "0 auto 8px", opacity: 0.4 }}
                />
                No active alerts
              </div>
            ) : (
              activeAlerts.map((alert, idx) => (
                <div
                  key={String(alert.id)}
                  data-ocid={`alerts.item.${idx + 1}`}
                  style={{
                    padding: "10px 16px",
                    borderBottom: "1px solid #1E2D40",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    transition: "background 0.15s",
                  }}
                  className="hover:bg-[#1A2840] group"
                >
                  <span style={{ fontSize: 18, flexShrink: 0 }}>
                    {getDisasterIcon(alert.disasterType)}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        color: "#E6EEF8",
                        fontWeight: 500,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {alert.title}
                    </div>
                    <div
                      style={{ fontSize: 11, color: "#9AA8BA", marginTop: 2 }}
                    >
                      {alert.location} · {formatTimeAgo(alert.timestamp)}
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                      gap: 6,
                      flexShrink: 0,
                    }}
                  >
                    <SeverityPill severity={alert.severity} />
                    <button
                      type="button"
                      data-ocid={`alerts.secondary_button.${idx + 1}`}
                      onClick={() => onResolveAlert(alert.id)}
                      disabled={resolving === alert.id}
                      style={{
                        fontSize: 10,
                        padding: "2px 8px",
                        borderRadius: 4,
                        background: "rgba(25,211,197,0.08)",
                        border: "1px solid rgba(25,211,197,0.25)",
                        color: "#19D3C5",
                        cursor: "pointer",
                        opacity: resolving === alert.id ? 0.5 : 1,
                      }}
                    >
                      {resolving === alert.id ? "..." : "Resolve"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardBox>

        {/* World Map */}
        <CardBox
          title="Real-time Global Risk Map"
          subtitle={`${events.length} active events tracked`}
        >
          <div style={{ padding: "4px 12px 12px" }}>
            <WorldMap events={events} height={340} />
          </div>
        </CardBox>

        {/* Right column: Gauge + Breakdown */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <CardBox title="Current Risk Level" data-ocid="risk.card">
            <div style={{ padding: "4px 12px 16px" }}>
              <RiskGauge
                score={riskData.globalRiskScore}
                level={riskData.riskLevel}
              />
              <div style={{ textAlign: "center", marginTop: 8 }}>
                <span style={{ fontSize: 11, color: "#9AA8BA" }}>
                  Last updated: {formatTimeAgo(riskData.lastUpdated)}
                </span>
              </div>
            </div>
          </CardBox>

          <CardBox title="Risk Breakdown" data-ocid="risk.breakdown.card">
            <div
              style={{
                padding: "4px 16px 16px",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              {[
                {
                  label: "Earthquake",
                  value: riskData.earthquakeRisk,
                  color: "#FFB020",
                  icon: "🌋",
                },
                {
                  label: "Flood",
                  value: riskData.floodRisk,
                  color: "#3BA7FF",
                  icon: "💧",
                },
                {
                  label: "Hurricane",
                  value: riskData.hurricaneRisk,
                  color: "#2ED3B7",
                  icon: "🌀",
                },
                {
                  label: "Wildfire",
                  value: riskData.wildfireRisk,
                  color: "#FF6B35",
                  icon: "🔥",
                },
              ].map(({ label, value, color, icon }) => (
                <div key={label}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ fontSize: 12, color: "#9AA8BA" }}>
                      {icon} {label}
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 600, color }}>
                      {value.toFixed(0)}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: 6,
                      background: "#1E2D40",
                      borderRadius: 3,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${Math.min(value, 100)}%`,
                        background: color,
                        borderRadius: 3,
                        boxShadow: `0 0 6px ${color}80`,
                        transition: "width 0.8s ease",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardBox>
        </div>
      </div>

      {/* Row 2: Charts */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1.6fr 1fr",
          gap: 16,
        }}
      >
        {/* Seismic Activity */}
        <CardBox
          title="Seismic Activity"
          subtitle="Earthquake frequency – 12 months"
        >
          <div style={{ padding: "4px 8px 12px" }}>
            <ResponsiveContainer width="100%" height={160}>
              <LineChart
                data={earthquakeData}
                margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2D40" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#6F8096", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#6F8096", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<DarkTooltip />} />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#FFB020"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: "#FFB020" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardBox>

        {/* Floods + Hurricanes */}
        <CardBox
          title="Historical Trends"
          action={
            <div style={{ display: "flex", gap: 4 }}>
              {["30D", "6M", "1Y"].map((p) => (
                <button
                  type="button"
                  key={p}
                  style={{
                    fontSize: 10,
                    padding: "3px 8px",
                    borderRadius: 20,
                    border: "1px solid #263241",
                    background: p === "1Y" ? "#263241" : "transparent",
                    color: p === "1Y" ? "#E6EEF8" : "#6F8096",
                    cursor: "pointer",
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          }
        >
          <div
            style={{
              padding: "4px 8px 12px",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8,
            }}
          >
            <div>
              <p
                style={{
                  fontSize: 11,
                  color: "#3BA7FF",
                  fontWeight: 600,
                  padding: "0 8px",
                  margin: "0 0 4px",
                }}
              >
                💧 Floods
              </p>
              <ResponsiveContainer width="100%" height={130}>
                <LineChart
                  data={floodData}
                  margin={{ top: 5, right: 5, left: -30, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2D40" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#6F8096", fontSize: 9 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#6F8096", fontSize: 9 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DarkTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#3BA7FF"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div>
              <p
                style={{
                  fontSize: 11,
                  color: "#2ED3B7",
                  fontWeight: 600,
                  padding: "0 8px",
                  margin: "0 0 4px",
                }}
              >
                🌀 Hurricanes
              </p>
              <ResponsiveContainer width="100%" height={130}>
                <LineChart
                  data={hurricaneData}
                  margin={{ top: 5, right: 5, left: -30, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2D40" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#6F8096", fontSize: 9 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#6F8096", fontSize: 9 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DarkTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#2ED3B7"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </CardBox>

        {/* Live Feed + Wildfire */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Live Event Feed */}
          <CardBox title="" action={null} style={{ flex: 1 }}>
            <div style={{ padding: "12px 16px 4px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <h3
                    style={{
                      color: "#E6EEF8",
                      fontSize: 14,
                      fontWeight: 600,
                      margin: 0,
                    }}
                  >
                    Event Feed
                  </h3>
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      fontSize: 10,
                      fontWeight: 700,
                      color: "#2ED3B7",
                      background: "rgba(46,211,183,0.1)",
                      padding: "2px 6px",
                      borderRadius: 20,
                      border: "1px solid rgba(46,211,183,0.3)",
                    }}
                  >
                    <span
                      className="pulse-dot"
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: "50%",
                        background: "#2ED3B7",
                        display: "inline-block",
                      }}
                    />
                    LIVE
                  </span>
                </div>
              </div>
            </div>
            <div
              className="scrollbar-dark"
              style={{
                overflowY: "auto",
                maxHeight: 240,
                padding: "0 8px 8px",
              }}
            >
              {recentEvents.map((event, i) => (
                <div
                  key={String(event.id)}
                  data-ocid={`feed.item.${i + 1}`}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 8,
                    padding: "8px",
                    borderBottom: "1px solid #1A2840",
                  }}
                >
                  <span style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }}>
                    {getDisasterIcon(event.disasterType)}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 12,
                        color: "#E6EEF8",
                        fontWeight: 500,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {event.location}, {event.country}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: "#9AA8BA",
                        marginTop: 1,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {event.description.slice(0, 40)}
                      {event.description.length > 40 ? "…" : ""}
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        color: "#6F8096",
                        marginTop: 2,
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <Clock size={9} />
                      {formatTimeAgo(event.timestamp)}
                    </div>
                  </div>
                  <div
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: getSeverityColor(event.severity),
                      flexShrink: 0,
                      marginTop: 6,
                    }}
                  />
                </div>
              ))}
            </div>
          </CardBox>

          {/* Wildfire Burned Area */}
          <CardBox title="Wildfire Activity" subtitle="Burned area trend">
            <div style={{ padding: "4px 8px 12px" }}>
              <ResponsiveContainer width="100%" height={130}>
                <LineChart
                  data={wildfireData}
                  margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2D40" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#6F8096", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#6F8096", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DarkTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#FF6B35"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, fill: "#FF6B35" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardBox>
        </div>
      </div>

      {/* Row 3: Models + Recent Events */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {/* Prediction Models */}
        <CardBox
          title="Prediction Models"
          subtitle={`${models.length} active models`}
        >
          <div style={{ overflowX: "auto" }} className="scrollbar-dark">
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 13,
              }}
            >
              <thead>
                <tr style={{ borderBottom: "1px solid #1E2D40" }}>
                  {[
                    "Model",
                    "Type",
                    "Accuracy",
                    "Predicted",
                    "Status",
                    "Last Run",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "8px 12px",
                        textAlign: "left",
                        fontSize: 11,
                        fontWeight: 500,
                        color: "#6F8096",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {models.map((m, idx) => {
                  const statusColor =
                    m.status === PredictionStatus.running
                      ? "#19D3C5"
                      : m.status === PredictionStatus.error
                        ? "#FF4D4F"
                        : "#6F8096";
                  return (
                    <tr
                      key={String(m.id)}
                      data-ocid={`models.row.${idx + 1}`}
                      style={{ borderBottom: "1px solid #1A2840" }}
                      className="hover:bg-[#1A2840]"
                    >
                      <td
                        style={{
                          padding: "10px 12px",
                          color: "#E6EEF8",
                          fontWeight: 500,
                        }}
                      >
                        {m.name}
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <DisasterTypePill type={m.disasterType} />
                      </td>
                      <td
                        style={{
                          padding: "10px 12px",
                          color:
                            m.accuracy > 85
                              ? "#2ED3B7"
                              : m.accuracy > 75
                                ? "#F7D154"
                                : "#FFB020",
                          fontWeight: 600,
                        }}
                      >
                        {m.accuracy.toFixed(1)}%
                      </td>
                      <td style={{ padding: "10px 12px", color: "#9AA8BA" }}>
                        {String(m.predictedEvents)}
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <span
                          style={{
                            fontSize: 11,
                            padding: "2px 8px",
                            borderRadius: 20,
                            background: `${statusColor}15`,
                            color: statusColor,
                            border: `1px solid ${statusColor}30`,
                            fontWeight: 500,
                          }}
                        >
                          {m.status === PredictionStatus.running && (
                            <span
                              className="pulse-dot"
                              style={{
                                display: "inline-block",
                                width: 5,
                                height: 5,
                                borderRadius: "50%",
                                background: statusColor,
                                marginRight: 4,
                                verticalAlign: "middle",
                              }}
                            />
                          )}
                          {m.status}
                        </span>
                      </td>
                      <td
                        style={{
                          padding: "10px 12px",
                          color: "#6F8096",
                          fontSize: 12,
                        }}
                      >
                        {formatTimeAgo(m.lastRun)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {models.length === 0 && (
              <div
                data-ocid="models.empty_state"
                style={{
                  padding: "32px",
                  textAlign: "center",
                  color: "#6F8096",
                  fontSize: 13,
                }}
              >
                No models available
              </div>
            )}
          </div>
        </CardBox>

        {/* Recent Significant Events */}
        <CardBox
          title="Recent Significant Events"
          subtitle={`${events.length} total events`}
          action={
            <button
              type="button"
              data-ocid="events.secondary_button"
              style={{
                fontSize: 11,
                color: "#19D3C5",
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
            >
              Show All →
            </button>
          }
        >
          <div
            className="scrollbar-dark"
            style={{ overflowY: "auto", maxHeight: 340 }}
          >
            {events.slice(0, 8).map((event, idx) => (
              <div
                key={String(event.id)}
                data-ocid={`events.item.${idx + 1}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 16px",
                  borderBottom: "1px solid #1A2840",
                  borderLeft: `3px solid ${getSeverityColor(event.severity)}`,
                }}
                className="hover:bg-[#1A2840]"
              >
                <span style={{ fontSize: 20 }}>
                  {getDisasterIcon(event.disasterType)}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13,
                      color: "#E6EEF8",
                      fontWeight: 500,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {event.description.slice(0, 45)}
                    {event.description.length > 45 ? "…" : ""}
                  </div>
                  <div style={{ fontSize: 11, color: "#9AA8BA", marginTop: 2 }}>
                    {event.location}, {event.country}
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: getSeverityColor(event.severity),
                    }}
                  >
                    M{event.magnitude.toFixed(1)}
                  </div>
                  <div style={{ fontSize: 10, color: "#6F8096" }}>
                    {formatTimeAgo(event.timestamp)}
                  </div>
                </div>
              </div>
            ))}
            {events.length === 0 && (
              <div
                data-ocid="events.empty_state"
                style={{
                  padding: "32px",
                  textAlign: "center",
                  color: "#6F8096",
                }}
              >
                No events recorded
              </div>
            )}
          </div>
        </CardBox>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Risk Map Tab
// ---------------------------------------------------------------------------

function RiskMapView({ events }: { events: DisasterEvent[] }) {
  const [filterType, setFilterType] = useState<DisasterType | null>(null);
  const types = [
    DisasterType.earthquake,
    DisasterType.flood,
    DisasterType.hurricane,
    DisasterType.wildfire,
    DisasterType.tornado,
  ];

  return (
    <div
      style={{
        padding: "16px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <button
          type="button"
          data-ocid="riskmap.tab"
          onClick={() => setFilterType(null)}
          style={{
            padding: "6px 16px",
            borderRadius: 20,
            fontSize: 12,
            fontWeight: 500,
            cursor: "pointer",
            background: filterType === null ? "#19D3C5" : "transparent",
            color: filterType === null ? "#0B1220" : "#9AA8BA",
            border: `1px solid ${filterType === null ? "#19D3C5" : "#263241"}`,
          }}
        >
          All Types
        </button>
        {types.map((t) => (
          <button
            type="button"
            key={t}
            data-ocid={`riskmap.${t}.tab`}
            onClick={() => setFilterType(filterType === t ? null : t)}
            style={{
              padding: "6px 16px",
              borderRadius: 20,
              fontSize: 12,
              fontWeight: 500,
              cursor: "pointer",
              background:
                filterType === t ? getDisasterColor(t) : "transparent",
              color: filterType === t ? "#0B1220" : "#9AA8BA",
              border: `1px solid ${filterType === t ? getDisasterColor(t) : "#263241"}`,
            }}
          >
            {getDisasterIcon(t)} {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      <CardBox
        title="Global Risk Map"
        subtitle={`Showing ${filterType ? filterType : "all"} events`}
      >
        <div style={{ padding: "0 12px 12px" }}>
          <WorldMap events={events} height={520} filterType={filterType} />
        </div>
      </CardBox>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          gap: 12,
        }}
      >
        {types.map((t) => {
          const count = events.filter((e) => e.disasterType === t).length;
          const activeCount = events.filter(
            (e) => e.disasterType === t && e.status === DisasterStatus.active,
          ).length;
          return (
            <CardBox key={t}>
              <div style={{ padding: "12px 16px", textAlign: "center" }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>
                  {getDisasterIcon(t)}
                </div>
                <div
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    color: getDisasterColor(t),
                  }}
                >
                  {count}
                </div>
                <div style={{ fontSize: 12, color: "#9AA8BA", marginTop: 2 }}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: activeCount > 0 ? "#FF4D4F" : "#6F8096",
                    marginTop: 4,
                  }}
                >
                  {activeCount} active
                </div>
              </div>
            </CardBox>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Alerts Tab
// ---------------------------------------------------------------------------

function AlertsView({
  alerts,
  onResolve,
  resolving,
}: {
  alerts: Alert[];
  onResolve: (id: bigint) => void;
  resolving: bigint | null;
}) {
  const [severityFilter, setSeverityFilter] = useState<Severity | null>(null);
  const filtered = severityFilter
    ? alerts.filter((a) => a.severity === severityFilter)
    : alerts;

  return (
    <div
      style={{
        padding: "16px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: 12, color: "#9AA8BA" }}>Filter:</span>
        {[
          null,
          Severity.severe,
          Severity.high,
          Severity.medium,
          Severity.low,
        ].map((s) => (
          <button
            type="button"
            key={String(s)}
            data-ocid={`alerts.filter.${s ?? "all"}.tab`}
            onClick={() => setSeverityFilter(s)}
            style={{
              padding: "4px 14px",
              borderRadius: 20,
              fontSize: 12,
              fontWeight: 500,
              cursor: "pointer",
              background:
                severityFilter === s
                  ? s
                    ? getSeverityColor(s)
                    : "#19D3C5"
                  : "transparent",
              color: severityFilter === s ? "#0B1220" : "#9AA8BA",
              border: `1px solid ${severityFilter === s ? (s ? getSeverityColor(s) : "#19D3C5") : "#263241"}`,
            }}
          >
            {s ? s.charAt(0).toUpperCase() + s.slice(1) : "All"}
          </button>
        ))}
        <span style={{ marginLeft: "auto", fontSize: 12, color: "#9AA8BA" }}>
          {filtered.length} alerts
        </span>
      </div>

      <CardBox title="All Alerts">
        <div style={{ overflowX: "auto" }} className="scrollbar-dark">
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
          >
            <thead>
              <tr style={{ borderBottom: "1px solid #1E2D40" }}>
                {[
                  "Status",
                  "Type",
                  "Title",
                  "Location",
                  "Country",
                  "Severity",
                  "Time",
                  "Action",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "10px 14px",
                      textAlign: "left",
                      fontSize: 11,
                      fontWeight: 500,
                      color: "#6F8096",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((alert, idx) => (
                <tr
                  key={String(alert.id)}
                  data-ocid={`alerts.row.${idx + 1}`}
                  style={{ borderBottom: "1px solid #1A2840" }}
                  className="hover:bg-[#1A2840]"
                >
                  <td style={{ padding: "10px 14px" }}>
                    <span
                      style={{
                        fontSize: 10,
                        padding: "2px 8px",
                        borderRadius: 20,
                        fontWeight: 600,
                        background:
                          alert.status === Variant_resolved_active.active
                            ? "rgba(255,77,79,0.12)"
                            : "rgba(46,211,183,0.1)",
                        color:
                          alert.status === Variant_resolved_active.active
                            ? "#FF4D4F"
                            : "#2ED3B7",
                        border: `1px solid ${alert.status === Variant_resolved_active.active ? "rgba(255,77,79,0.3)" : "rgba(46,211,183,0.3)"}`,
                      }}
                    >
                      {alert.status === Variant_resolved_active.active
                        ? "● Active"
                        : "✓ Resolved"}
                    </span>
                  </td>
                  <td style={{ padding: "10px 14px" }}>
                    <DisasterTypePill type={alert.disasterType} />
                  </td>
                  <td
                    style={{
                      padding: "10px 14px",
                      color: "#E6EEF8",
                      fontWeight: 500,
                      maxWidth: 220,
                    }}
                  >
                    <div
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {alert.title}
                    </div>
                  </td>
                  <td style={{ padding: "10px 14px", color: "#9AA8BA" }}>
                    {alert.location}
                  </td>
                  <td style={{ padding: "10px 14px", color: "#9AA8BA" }}>
                    {alert.country}
                  </td>
                  <td style={{ padding: "10px 14px" }}>
                    <SeverityPill severity={alert.severity} />
                  </td>
                  <td
                    style={{
                      padding: "10px 14px",
                      color: "#6F8096",
                      fontSize: 12,
                    }}
                  >
                    {formatTimeAgo(alert.timestamp)}
                  </td>
                  <td style={{ padding: "10px 14px" }}>
                    {alert.status === Variant_resolved_active.active && (
                      <button
                        type="button"
                        data-ocid={`alerts.secondary_button.${idx + 1}`}
                        onClick={() => onResolve(alert.id)}
                        disabled={resolving === alert.id}
                        style={{
                          fontSize: 11,
                          padding: "4px 12px",
                          borderRadius: 6,
                          background: "rgba(25,211,197,0.08)",
                          border: "1px solid rgba(25,211,197,0.3)",
                          color: "#19D3C5",
                          cursor: "pointer",
                          opacity: resolving === alert.id ? 0.5 : 1,
                        }}
                      >
                        {resolving === alert.id ? "Resolving…" : "Resolve"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div
              data-ocid="alerts.empty_state"
              style={{
                padding: "48px",
                textAlign: "center",
                color: "#6F8096",
                fontSize: 13,
              }}
            >
              <AlertTriangle
                size={32}
                style={{ margin: "0 auto 12px", opacity: 0.3 }}
              />
              No alerts matching filter
            </div>
          )}
        </div>
      </CardBox>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Historical Tab
// ---------------------------------------------------------------------------

function HistoricalView({
  historicalData,
}: { historicalData: HistoricalData }) {
  const [period, setPeriod] = useState<HistoricalPeriod>("1year");

  const charts: {
    type: DisasterType;
    label: string;
    color: string;
    icon: string;
  }[] = [
    {
      type: DisasterType.earthquake,
      label: "Seismic Activity",
      color: "#FFB020",
      icon: "🌋",
    },
    {
      type: DisasterType.flood,
      label: "Flood Events",
      color: "#3BA7FF",
      icon: "💧",
    },
    {
      type: DisasterType.hurricane,
      label: "Hurricane Intensity",
      color: "#2ED3B7",
      icon: "🌀",
    },
    {
      type: DisasterType.wildfire,
      label: "Wildfire Spread",
      color: "#FF6B35",
      icon: "🔥",
    },
  ];

  return (
    <div
      style={{
        padding: "16px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <TrendingUp size={16} style={{ color: "#19D3C5" }} />
        <span style={{ fontSize: 14, fontWeight: 600, color: "#E6EEF8" }}>
          Historical Data Analysis
        </span>
        <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          {(["30days", "6months", "1year"] as HistoricalPeriod[]).map((p) => (
            <button
              type="button"
              key={p}
              data-ocid={`historical.${p}.tab`}
              onClick={() => setPeriod(p)}
              style={{
                padding: "5px 14px",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 500,
                cursor: "pointer",
                background: period === p ? "#19D3C5" : "transparent",
                color: period === p ? "#0B1220" : "#9AA8BA",
                border: `1px solid ${period === p ? "#19D3C5" : "#263241"}`,
                transition: "all 0.15s",
              }}
            >
              {p === "30days"
                ? "30 Days"
                : p === "6months"
                  ? "6 Months"
                  : "1 Year"}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {charts.map(({ type, label, color, icon }) => {
          const data = (historicalData[type] ?? SAMPLE_HISTORICAL[type]).map(
            (d) => ({ name: d.period, value: d.value }),
          );
          return (
            <CardBox
              key={type}
              title={`${icon} ${label}`}
              subtitle={`${period === "30days" ? "Last 30 days" : period === "6months" ? "Last 6 months" : "Last 12 months"}  · ${data.reduce((a, d) => a + d.value, 0)} total events`}
            >
              <div style={{ padding: "4px 12px 16px" }}>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart
                    data={data}
                    margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2D40" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#6F8096", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "#6F8096", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<DarkTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke={color}
                      strokeWidth={2.5}
                      dot={{ fill: color, r: 3 }}
                      activeDot={{ r: 5, fill: color }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardBox>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Predictions Tab
// ---------------------------------------------------------------------------

function PredictionsView({ models }: { models: PredictionModel[] }) {
  const running = models.filter((m) => m.status === PredictionStatus.running);
  const idle = models.filter((m) => m.status === PredictionStatus.idle);
  const errored = models.filter((m) => m.status === PredictionStatus.error);
  const totalPredicted = models.reduce(
    (s, m) => s + Number(m.predictedEvents),
    0,
  );
  const avgAccuracy = models.length
    ? models.reduce((s, m) => s + m.accuracy, 0) / models.length
    : 0;

  return (
    <div
      style={{
        padding: "16px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      {/* Stats */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 12,
        }}
      >
        {[
          {
            label: "Active Models",
            value: running.length,
            color: "#19D3C5",
            icon: <Activity size={18} />,
          },
          {
            label: "Avg Accuracy",
            value: `${avgAccuracy.toFixed(1)}%`,
            color: "#2ED3B7",
            icon: <TrendingUp size={18} />,
          },
          {
            label: "Total Predicted",
            value: totalPredicted,
            color: "#22B8FF",
            icon: <Globe size={18} />,
          },
          {
            label: "Error State",
            value: errored.length,
            color: errored.length > 0 ? "#FF4D4F" : "#6F8096",
            icon: <AlertTriangle size={18} />,
          },
        ].map(({ label, value, color, icon }) => (
          <CardBox key={label}>
            <div style={{ padding: "16px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span style={{ color }}>{icon}</span>
                <span style={{ fontSize: 12, color: "#9AA8BA" }}>{label}</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, color }}>
                {String(value)}
              </div>
            </div>
          </CardBox>
        ))}
      </div>

      <CardBox
        title="Prediction Models"
        subtitle={`${models.length} registered models · ${running.length} running · ${idle.length} idle · ${errored.length} errors`}
      >
        <div style={{ overflowX: "auto" }} className="scrollbar-dark">
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
          >
            <thead>
              <tr style={{ borderBottom: "1px solid #1E2D40" }}>
                {[
                  "Model Name",
                  "Disaster Type",
                  "Accuracy",
                  "Predicted Events",
                  "Status",
                  "Last Run",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "10px 16px",
                      textAlign: "left",
                      fontSize: 11,
                      fontWeight: 600,
                      color: "#6F8096",
                      whiteSpace: "nowrap",
                      letterSpacing: "0.05em",
                      textTransform: "uppercase",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {models.map((m, idx) => {
                const statusColor =
                  m.status === PredictionStatus.running
                    ? "#19D3C5"
                    : m.status === PredictionStatus.error
                      ? "#FF4D4F"
                      : "#6F8096";
                return (
                  <tr
                    key={String(m.id)}
                    data-ocid={`predictions.row.${idx + 1}`}
                    style={{ borderBottom: "1px solid #1A2840" }}
                    className="hover:bg-[#1A2840] transition-colors"
                  >
                    <td style={{ padding: "12px 16px" }}>
                      <div
                        style={{
                          fontSize: 14,
                          color: "#E6EEF8",
                          fontWeight: 600,
                        }}
                      >
                        {m.name}
                      </div>
                      <div
                        style={{ fontSize: 11, color: "#6F8096", marginTop: 2 }}
                      >
                        ID: {String(m.id)}
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <DisasterTypePill type={m.disasterType} />
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            flex: 1,
                            height: 6,
                            background: "#1E2D40",
                            borderRadius: 3,
                            minWidth: 60,
                          }}
                        >
                          <div
                            style={{
                              height: "100%",
                              width: `${m.accuracy}%`,
                              background:
                                m.accuracy > 85
                                  ? "#2ED3B7"
                                  : m.accuracy > 75
                                    ? "#F7D154"
                                    : "#FFB020",
                              borderRadius: 3,
                            }}
                          />
                        </div>
                        <span
                          style={{
                            color:
                              m.accuracy > 85
                                ? "#2ED3B7"
                                : m.accuracy > 75
                                  ? "#F7D154"
                                  : "#FFB020",
                            fontWeight: 600,
                            fontSize: 13,
                          }}
                        >
                          {m.accuracy.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td
                      style={{
                        padding: "12px 16px",
                        color: "#E6EEF8",
                        fontWeight: 600,
                        fontSize: 16,
                      }}
                    >
                      {String(m.predictedEvents)}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <span
                        style={{
                          fontSize: 12,
                          padding: "4px 12px",
                          borderRadius: 20,
                          background: `${statusColor}15`,
                          color: statusColor,
                          border: `1px solid ${statusColor}30`,
                          fontWeight: 500,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        {m.status === PredictionStatus.running && (
                          <span
                            className="pulse-dot"
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: "50%",
                              background: statusColor,
                              display: "inline-block",
                            }}
                          />
                        )}
                        {m.status.charAt(0).toUpperCase() + m.status.slice(1)}
                      </span>
                    </td>
                    <td
                      style={{
                        padding: "12px 16px",
                        color: "#6F8096",
                        fontSize: 12,
                      }}
                    >
                      {formatTimeAgo(m.lastRun)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {models.length === 0 && (
            <div
              data-ocid="predictions.empty_state"
              style={{ padding: "48px", textAlign: "center", color: "#6F8096" }}
            >
              No models registered
            </div>
          )}
        </div>
      </CardBox>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main App
// ---------------------------------------------------------------------------

export default function App() {
  const { actor, isFetching } = useActor();

  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [alerts, setAlerts] = useState<Alert[]>(SAMPLE_ALERTS);
  const [events, setEvents] = useState<DisasterEvent[]>(SAMPLE_EVENTS);
  const [risk, setRisk] = useState<RiskAssessment | null>(SAMPLE_RISK);
  const [historicalData, setHistoricalData] =
    useState<HistoricalData>(SAMPLE_HISTORICAL);
  const [models, setModels] = useState<PredictionModel[]>(SAMPLE_MODELS);
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState<bigint | null>(null);
  const [searchValue, setSearchValue] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!actor) return;
    setLoading(true);
    try {
      const [
        fetchedAlerts,
        fetchedEvents,
        fetchedRisk,
        fetchedModels,
        eqData,
        floodData,
        hurricaneData,
        wildfireData,
      ] = await Promise.all([
        actor.getAlerts(),
        actor.getAllEvents(),
        actor.getRiskAssessment(),
        actor.getPredictionModels(),
        actor.getHistoricalData(DisasterType.earthquake, "1year"),
        actor.getHistoricalData(DisasterType.flood, "1year"),
        actor.getHistoricalData(DisasterType.hurricane, "1year"),
        actor.getHistoricalData(DisasterType.wildfire, "1year"),
      ]);

      if (fetchedAlerts.length > 0) setAlerts(fetchedAlerts);
      if (fetchedEvents.length > 0) setEvents(fetchedEvents);
      if (fetchedRisk !== null) setRisk(fetchedRisk);
      if (fetchedModels.length > 0) setModels(fetchedModels);

      const newHistorical: HistoricalData = {};
      if (eqData.length > 0) newHistorical[DisasterType.earthquake] = eqData;
      if (floodData.length > 0) newHistorical[DisasterType.flood] = floodData;
      if (hurricaneData.length > 0)
        newHistorical[DisasterType.hurricane] = hurricaneData;
      if (wildfireData.length > 0)
        newHistorical[DisasterType.wildfire] = wildfireData;
      if (Object.keys(newHistorical).length > 0)
        setHistoricalData((prev) => ({ ...prev, ...newHistorical }));
    } catch (err) {
      console.error("Failed to load data:", err);
    } finally {
      setLoading(false);
    }
  }, [actor]);

  useEffect(() => {
    if (actor && !isFetching) {
      loadData();
    }
  }, [actor, isFetching, loadData]);

  const handleResolveAlert = useCallback(
    async (id: bigint) => {
      if (!actor) return;
      setResolving(id);
      try {
        await actor.resolveAlert(id);
        setAlerts((prev) =>
          prev.map((a) =>
            a.id === id
              ? { ...a, status: Variant_resolved_active.resolved }
              : a,
          ),
        );
      } catch (err) {
        console.error("Failed to resolve alert:", err);
      } finally {
        setResolving(null);
      }
    },
    [actor],
  );

  const activeAlertCount = alerts.filter(
    (a) => a.status === Variant_resolved_active.active,
  ).length;

  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "dashboard", label: "Dashboard", icon: <Activity size={16} /> },
    { id: "riskmap", label: "Risk Map", icon: <MapIcon size={16} /> },
    { id: "alerts", label: "Alerts", icon: <AlertTriangle size={16} /> },
    { id: "historical", label: "Historical", icon: <BarChart2 size={16} /> },
    { id: "predictions", label: "Predictions", icon: <TrendingUp size={16} /> },
  ];

  const sidebarIcons: { id: TabId; icon: React.ReactNode }[] = [
    { id: "dashboard", icon: <Activity size={20} /> },
    { id: "riskmap", icon: <MapIcon size={20} /> },
    { id: "alerts", icon: <AlertTriangle size={20} /> },
    { id: "historical", icon: <BarChart2 size={20} /> },
    { id: "predictions", icon: <TrendingUp size={20} /> },
  ];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        overflow: "hidden",
      }}
    >
      {/* ── Header ── */}
      <header
        data-ocid="app.section"
        style={{
          height: 60,
          background: "#121D2A",
          borderBottom: "1px solid #1E2D40",
          display: "flex",
          alignItems: "center",
          padding: "0 16px",
          gap: 0,
          flexShrink: 0,
          zIndex: 50,
          boxShadow: "0 2px 12px rgba(0,0,0,0.4)",
        }}
      >
        {/* Brand */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            width: 56,
            marginRight: 16,
          }}
        >
          <Shield size={22} style={{ color: "#19D3C5", flexShrink: 0 }} />
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            marginRight: 24,
          }}
        >
          <span
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: "#19D3C5",
              letterSpacing: "0.08em",
              whiteSpace: "nowrap",
            }}
          >
            CRISISWATCH AI
          </span>
        </div>

        {/* Nav tabs */}
        <nav
          style={{
            display: "flex",
            alignItems: "center",
            gap: 2,
            flex: 1,
            overflowX: "auto",
          }}
        >
          {navItems.map(({ id, label, icon }) => (
            <button
              type="button"
              key={id}
              data-ocid={`nav.${id}.link`}
              onClick={() => setActiveTab(id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "0 14px",
                height: 60,
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 500,
                color: activeTab === id ? "#19D3C5" : "#9AA8BA",
                borderBottom:
                  activeTab === id
                    ? "2px solid #19D3C5"
                    : "2px solid transparent",
                transition: "color 0.15s",
                whiteSpace: "nowrap",
              }}
            >
              {icon} {label}
            </button>
          ))}
        </nav>

        {/* Right side */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            flexShrink: 0,
          }}
        >
          {/* Search */}
          <div style={{ position: "relative" }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#6F8096",
                pointerEvents: "none",
              }}
            />
            <input
              data-ocid="nav.search_input"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Search events…"
              style={{
                background: "#0D1520",
                border: "1px solid #263241",
                borderRadius: 20,
                padding: "6px 12px 6px 30px",
                color: "#E6EEF8",
                fontSize: 12,
                outline: "none",
                width: 180,
              }}
            />
          </div>

          {/* Refresh */}
          <button
            type="button"
            data-ocid="nav.refresh.button"
            onClick={loadData}
            disabled={loading || isFetching}
            title="Refresh data"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: loading ? "#19D3C5" : "#6F8096",
              padding: 4,
              display: "flex",
              alignItems: "center",
            }}
          >
            <RefreshCw
              size={15}
              style={{
                animation: loading ? "spin 1s linear infinite" : "none",
              }}
            />
          </button>

          {/* Bell */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              data-ocid="nav.notifications.button"
              onClick={() => setNotifOpen((o) => !o)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "#9AA8BA",
                padding: 4,
                display: "flex",
                alignItems: "center",
              }}
            >
              <Bell size={18} />
              {activeAlertCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -2,
                    right: -2,
                    width: 16,
                    height: 16,
                    borderRadius: "50%",
                    background: "#FF3B30",
                    color: "#fff",
                    fontSize: 9,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {activeAlertCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div
                data-ocid="nav.notifications.popover"
                style={{
                  position: "absolute",
                  top: 36,
                  right: 0,
                  width: 300,
                  background: "#141F2C",
                  border: "1px solid #263241",
                  borderRadius: 10,
                  boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
                  zIndex: 100,
                }}
              >
                <div
                  style={{
                    padding: "12px 16px",
                    borderBottom: "1px solid #263241",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#E6EEF8",
                  }}
                >
                  Notifications
                </div>
                {alerts
                  .filter((a) => a.status === Variant_resolved_active.active)
                  .slice(0, 5)
                  .map((a) => (
                    <div
                      key={String(a.id)}
                      style={{
                        padding: "10px 16px",
                        borderBottom: "1px solid #1A2840",
                        display: "flex",
                        gap: 10,
                      }}
                    >
                      <span style={{ fontSize: 16 }}>
                        {getDisasterIcon(a.disasterType)}
                      </span>
                      <div>
                        <div
                          style={{
                            fontSize: 12,
                            color: "#E6EEF8",
                            fontWeight: 500,
                          }}
                        >
                          {a.title}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "#6F8096",
                            marginTop: 2,
                          }}
                        >
                          {formatTimeAgo(a.timestamp)}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* User */}
          <div
            data-ocid="nav.user.button"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer",
              padding: "4px 8px",
              borderRadius: 8,
              border: "1px solid #263241",
            }}
          >
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #19D3C5, #22B8FF)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                fontWeight: 700,
                color: "#0B1220",
              }}
            >
              A
            </div>
            <div style={{ lineHeight: 1.2 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#E6EEF8" }}>
                Admin
              </div>
              <div style={{ fontSize: 10, color: "#9AA8BA" }}>
                System Administrator
              </div>
            </div>
            <ChevronDown size={12} style={{ color: "#6F8096" }} />
          </div>
        </div>
      </header>

      {/* ── Body (sidebar + content) ── */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {/* Sidebar */}
        <aside
          style={{
            width: 56,
            background: "#0D1520",
            borderRight: "1px solid #1E2D40",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "12px 0",
            gap: 4,
            flexShrink: 0,
            zIndex: 40,
          }}
        >
          {sidebarIcons.map(({ id, icon }) => (
            <button
              type="button"
              key={id}
              data-ocid={`sidebar.${id}.button`}
              onClick={() => setActiveTab(id)}
              title={id.charAt(0).toUpperCase() + id.slice(1)}
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background:
                  activeTab === id ? "rgba(25,211,197,0.15)" : "transparent",
                color: activeTab === id ? "#19D3C5" : "#6F8096",
                transition: "all 0.15s",
                boxShadow:
                  activeTab === id ? "0 0 8px rgba(25,211,197,0.2)" : "none",
              }}
            >
              {icon}
            </button>
          ))}

          <div style={{ flex: 1 }} />

          <button
            type="button"
            data-ocid="sidebar.settings.button"
            title="Settings"
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              color: "#6F8096",
            }}
          >
            <Settings size={18} />
          </button>
          <button
            type="button"
            data-ocid="sidebar.logout.button"
            title="Logout"
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              color: "#6F8096",
              marginBottom: 4,
            }}
          >
            <LogOut size={18} />
          </button>
        </aside>

        {/* Main content */}
        <main
          className="scrollbar-dark"
          style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}
        >
          {/* Loading overlay skeleton */}
          {loading && (
            <div
              data-ocid="app.loading_state"
              style={{
                padding: "16px 20px",
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "30% 1fr 30%",
                  gap: 16,
                }}
              >
                <SkeletonCard height={380} />
                <SkeletonCard height={380} />
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 16 }}
                >
                  <SkeletonCard height={180} />
                  <SkeletonCard height={180} />
                </div>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1.6fr 1fr",
                  gap: 16,
                }}
              >
                <SkeletonCard height={200} />
                <SkeletonCard height={200} />
                <SkeletonCard height={200} />
              </div>
            </div>
          )}

          {!loading && (
            <>
              {activeTab === "dashboard" && (
                <DashboardView
                  alerts={alerts}
                  events={events}
                  risk={risk}
                  historicalData={historicalData}
                  models={models}
                  onResolveAlert={handleResolveAlert}
                  resolving={resolving}
                />
              )}
              {activeTab === "riskmap" && <RiskMapView events={events} />}
              {activeTab === "alerts" && (
                <AlertsView
                  alerts={alerts}
                  onResolve={handleResolveAlert}
                  resolving={resolving}
                />
              )}
              {activeTab === "historical" && (
                <HistoricalView historicalData={historicalData} />
              )}
              {activeTab === "predictions" && (
                <PredictionsView models={models} />
              )}
            </>
          )}

          {/* Footer */}
          <footer
            style={{
              borderTop: "1px solid #1E2D40",
              padding: "12px 20px",
              display: "flex",
              alignItems: "center",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                color: "#9AA8BA",
              }}
            >
              <span
                className="pulse-dot"
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "#2ED3B7",
                  display: "inline-block",
                }}
              />
              Systems Nominal
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                color: "#9AA8BA",
              }}
            >
              <span
                className="pulse-dot"
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "#22B8FF",
                  display: "inline-block",
                  animationDelay: "0.5s",
                }}
              />
              Live Data Feed
            </div>
            <div style={{ marginLeft: "auto", fontSize: 11, color: "#6F8096" }}>
              © {new Date().getFullYear()} Built with love using{" "}
              <a
                href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(typeof window !== "undefined" ? window.location.hostname : "")}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#19D3C5", textDecoration: "none" }}
              >
                caffeine.ai
              </a>
            </div>
          </footer>
        </main>
      </div>

      {/* Keyframe for spin animation inline */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
