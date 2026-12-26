"use client";

import { useMemo, useState } from "react";
import { Accessibility, ArrowRight, Clock, Footprints } from "lucide-react";
import {
  CAMPUS_EDGES,
  CAMPUS_NODES,
  findCampusRoute,
} from "@/lib/wayfinder-data";
import { useAppPreferences } from "./AppPreferences";

export function CampusWayfinderModule() {
  const { theme, t } = useAppPreferences();
  const isDark = theme === "dark";

  const [fromId, setFromId] = useState<string>("entrance");
  const [toId, setToId] = useState<string>("cancer_wing");
  const [wheelchair, setWheelchair] = useState<boolean>(false);

  const route = useMemo(
    () => findCampusRoute(fromId, toId, wheelchair),
    [fromId, toId, wheelchair]
  );

  const nodeMap = useMemo(
    () => new Map(CAMPUS_NODES.map((n) => [n.id, n])),
    []
  );

  const activeEdgeSet = useMemo(() => {
    const s = new Set<string>();
    for (let i = 0; i < route.nodes.length - 1; i++) {
      const a = route.nodes[i].id;
      const b = route.nodes[i + 1].id;
      s.add(`${a}|${b}`);
      s.add(`${b}|${a}`);
    }
    return s;
  }, [route]);

  const activeNodeSet = useMemo(
    () => new Set(route.nodes.map((n) => n.id)),
    [route]
  );

  const palette = isDark
    ? {
        bg: "#131619",
        opdFill: "#1A2528",
        opdStroke: "#2E474C",
        opdText: "#76C7B7",
        groundFill: "#18241F",
        groundStroke: "#284437",
        groundText: "#68D391",
        cancerFill: "#24211A",
        cancerStroke: "#463E2A",
        cancerText: "#F6AD55",
        edgeIdle: "#343940",
        edgeActive: "#4DA89B",
        pillIdleBg: "#1F2327",
        pillIdleText: "#929AA5",
        nodeIdleBg: "#1F2327",
        nodeIdleStroke: "#4A515A",
        nodeIdleText: "#EAECEF",
        labelText: "#EAECEF",
        startFill: "#4DA89B",
        endFill: "#F6AD55",
        midFill: "#68D391",
        activeNodeText: "#0E1917",
      }
    : {
        bg: "#D7E1E5",
        opdFill: "#C7DCE5",
        opdStroke: "#6693A8",
        opdText: "#0D4554",
        groundFill: "#C7E2D5",
        groundStroke: "#58967B",
        groundText: "#114C33",
        cancerFill: "#F0DAB5",
        cancerStroke: "#B88E4A",
        cancerText: "#7A3E0B",
        edgeIdle: "#7D95A3",
        edgeActive: "#0F5666",
        pillIdleBg: "#EDF2F3",
        pillIdleText: "#3C505D",
        nodeIdleBg: "#EDF2F3",
        nodeIdleStroke: "#657E8D",
        nodeIdleText: "#14232C",
        labelText: "#14232C",
        startFill: "#0F5666",
        endFill: "#B35E14",
        midFill: "#1A6B4F",
        activeNodeText: "#F0F5F6",
      };

  return (
    <div className="space-y-6">
      <div className="clinical-card p-6">
        <div className="grid gap-4 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-ink">
              {t.modules.from}
            </label>
            <select
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-full rounded-lg border px-3.5 py-2.5 text-sm font-medium"
            >
              {CAMPUS_NODES.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.shortLabel} ({node.floor})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-ink">
              {t.modules.to}
            </label>
            <select
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-full rounded-lg border px-3.5 py-2.5 text-sm font-medium"
            >
              {CAMPUS_NODES.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.shortLabel} ({node.floor})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4">
            <button
              onClick={() => setWheelchair((w) => !w)}
              aria-pressed={wheelchair}
              className={`btn-press inline-flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors duration-150 ${
                wheelchair
                  ? "border-accent bg-accent text-accent-fg"
                  : "border-line-strong bg-surface text-ink hover:bg-subtle"
              }`}
            >
              <Accessibility className="h-4 w-4" />
              {wheelchair ? t.modules.wheelchairOn : t.modules.wheelchairOff}
            </button>
          </div>
        </div>
      </div>

      <div className="clinical-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>{t.modules.tapMapHint}</span>
          <div className="font-clinical-mono flex items-center gap-4 font-semibold text-ink">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-accent" />
              {route.totalMins} min
            </span>
            <span className="flex items-center gap-1.5">
              <Footprints className="h-3.5 w-3.5 text-accent" />
              {route.totalDistanceMeters} m
            </span>
          </div>
        </div>

        <div
          className="overflow-hidden rounded-xl border border-line p-2"
          style={{ backgroundColor: palette.bg }}
        >
          <svg
            viewBox="0 0 760 360"
            className="h-auto w-full"
            role="img"
            aria-label="Zydus Hospitals campus map"
          >
            <rect
              x="180"
              y="38"
              width="480"
              height="120"
              rx="14"
              fill={palette.opdFill}
              stroke={palette.opdStroke}
              strokeDasharray="6 4"
            />
            <text x="198" y="58" fill={palette.opdText} fontSize="11" fontWeight="700">
              OPD BLOCK A (FLOORS 1–3)
            </text>

            <rect
              x="35"
              y="205"
              width="475"
              height="130"
              rx="14"
              fill={palette.groundFill}
              stroke={palette.groundStroke}
              strokeDasharray="6 4"
            />
            <text x="53" y="225" fill={palette.groundText} fontSize="11" fontWeight="700">
              GROUND FLOOR · ENTRANCE, PHARMACY &amp; LAB
            </text>

            <rect
              x="548"
              y="185"
              width="185"
              height="140"
              rx="14"
              fill={palette.cancerFill}
              stroke={palette.cancerStroke}
              strokeDasharray="6 4"
            />
            <text x="566" y="206" fill={palette.cancerText} fontSize="11" fontWeight="700">
              CANCER WING
            </text>

            {CAMPUS_EDGES.map((edge) => {
              const a = nodeMap.get(edge.from);
              const b = nodeMap.get(edge.to);
              if (!a || !b) return null;
              const isActive = activeEdgeSet.has(`${edge.from}|${edge.to}`);
              const midX = (a.x + b.x) / 2;
              const midY = (a.y + b.y) / 2;
              const mins = wheelchair ? edge.wheelchairMins : edge.walkMins;

              return (
                <g key={`${edge.from}-${edge.to}`}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={isActive ? palette.edgeActive : palette.edgeIdle}
                    strokeWidth={isActive ? 4.5 : 2}
                    strokeDasharray={isActive ? undefined : "4 4"}
                    className={isActive ? "animate-route-dash" : ""}
                    strokeLinecap="round"
                  />
                  <rect
                    x={midX - 18}
                    y={midY - 9}
                    width={36}
                    height={18}
                    rx={9}
                    fill={isActive ? palette.edgeActive : palette.pillIdleBg}
                    stroke={isActive ? palette.edgeActive : palette.edgeIdle}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill={isActive ? palette.activeNodeText : palette.pillIdleText}
                  >
                    {mins}m
                  </text>
                </g>
              );
            })}

            {CAMPUS_NODES.map((node) => {
              const isStart = node.id === fromId;
              const isEnd = node.id === toId;
              const inRoute = activeNodeSet.has(node.id);
              const fill = isStart
                ? palette.startFill
                : isEnd
                ? palette.endFill
                : inRoute
                ? palette.midFill
                : palette.nodeIdleBg;
              const textFill =
                isStart || isEnd || inRoute
                  ? palette.activeNodeText
                  : palette.nodeIdleText;

              return (
                <g
                  key={node.id}
                  onClick={() => setToId(node.id)}
                  className="cursor-pointer"
                >
                  {(isStart || isEnd) && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={24}
                      fill={fill}
                      className="animate-pulse-ring"
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={16}
                    fill={fill}
                    stroke={inRoute ? fill : palette.nodeIdleStroke}
                    strokeWidth={2}
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill={textFill}
                  >
                    {isStart ? "S" : isEnd ? "G" : "●"}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + 32}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill={palette.labelText}
                  >
                    {node.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {route.steps.length > 0 && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {route.steps.map((step, idx) => (
              <div
                key={`${step.from.id}-${step.to.id}`}
                className="flex gap-3 rounded-lg border border-line bg-subtle p-4"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent font-clinical-mono text-xs font-semibold text-accent-fg">
                  {idx + 1}
                </span>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                    {step.from.shortLabel}
                    <ArrowRight className="h-3 w-3 text-accent" />
                    {step.to.shortLabel}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    {step.instruction}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
