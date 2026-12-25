"use client";

import { useMemo, useState } from "react";
import { Accessibility, ArrowRight, Clock, Footprints } from "lucide-react";
import {
  CAMPUS_EDGES,
  CAMPUS_NODES,
  findCampusRoute,
} from "@/lib/wayfinder-data";

export function CampusWayfinderModule() {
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

  return (
    <div className="space-y-5">
      {/* Simple From / To / Wheelchair Controls */}
      <div className="rounded-2xl border border-[#2E3847] bg-[#1A2029] p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">
              From
            </label>
            <select
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-full rounded-xl border border-[#364152] bg-[#141920] px-3.5 py-2.5 text-sm font-semibold text-white"
            >
              {CAMPUS_NODES.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.shortLabel} ({node.floor})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">
              To
            </label>
            <select
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-full rounded-xl border border-[#364152] bg-[#141920] px-3.5 py-2.5 text-sm font-semibold text-white"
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
              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
                wheelchair
                  ? "border-[#14B8A6] bg-[#0D9488] text-white"
                  : "border-[#364152] bg-[#222A36] text-slate-200 hover:border-[#14B8A6]"
              }`}
            >
              <Accessibility className="h-4 w-4" />
              Wheelchair Route {wheelchair ? "ON" : "OFF"}
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Map */}
      <div className="rounded-3xl border border-[#2E3847] bg-[#1A2029] p-4 shadow-lg sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>Tap any point on the map to go there</span>
          <div className="flex items-center gap-4 font-semibold text-slate-200">
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-[#14B8A6]" />
              {route.totalMins} min
            </span>
            <span className="flex items-center gap-1">
              <Footprints className="h-3.5 w-3.5 text-sky-400" />
              {route.totalDistanceMeters} m
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#26303D] bg-[#141920] p-2">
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
              rx="18"
              fill="#172538"
              stroke="#334E6F"
              strokeDasharray="6 4"
            />
            <text x="198" y="58" fill="#93C5FD" fontSize="11" fontWeight="700">
              OPD BLOCK A (FLOORS 1–3)
            </text>

            <rect
              x="35"
              y="205"
              width="475"
              height="130"
              rx="18"
              fill="#132A29"
              stroke="#1F6F6B"
              strokeDasharray="6 4"
            />
            <text x="53" y="225" fill="#5EEAD4" fontSize="11" fontWeight="700">
              GROUND FLOOR · ENTRANCE, PHARMACY & LAB
            </text>

            <rect
              x="548"
              y="185"
              width="185"
              height="140"
              rx="18"
              fill="#241C38"
              stroke="#5B448F"
              strokeDasharray="6 4"
            />
            <text x="566" y="206" fill="#C4B5FD" fontSize="11" fontWeight="700">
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
                    stroke={isActive ? "#14B8A6" : "#475569"}
                    strokeWidth={isActive ? 5 : 2.5}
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
                    fill={isActive ? "#0D9488" : "#1E2631"}
                    stroke={isActive ? "#14B8A6" : "#475569"}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill={isActive ? "#FFFFFF" : "#CBD5E1"}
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
                ? "#38BDF8"
                : isEnd
                ? "#F59E0B"
                : inRoute
                ? "#14B8A6"
                : "#1E2631";
              const textFill = isStart || isEnd || inRoute ? "#0B1220" : "#E2E8F0";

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
                    stroke={inRoute ? fill : "#64748B"}
                    strokeWidth={2.5}
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="800"
                    fill={textFill}
                  >
                    {isStart ? "S" : isEnd ? "G" : "●"}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + 32}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    fill="#F1F5F9"
                  >
                    {node.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Clean Step List */}
        {route.steps.length > 0 && (
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {route.steps.map((step, idx) => (
              <div
                key={`${step.from.id}-${step.to.id}`}
                className="flex gap-3 rounded-xl border border-[#2E3847] bg-[#141920] p-3.5"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0D9488] text-xs font-bold text-white">
                  {idx + 1}
                </span>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold text-white">
                    {step.from.shortLabel}
                    <ArrowRight className="h-3 w-3 text-[#14B8A6]" />
                    {step.to.shortLabel}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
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
