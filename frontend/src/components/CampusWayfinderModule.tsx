"use client";

import { useMemo, useState } from "react";
import {
  Accessibility,
  ArrowRight,
  Clock,
  Compass,
  Footprints,
  MapPin,
  Navigation,
  Route,
} from "lucide-react";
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

  const handleSwap = () => {
    setFromId(toId);
    setToId(fromId);
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F2942]">
              Interactive Campus & Floor Wayfinder
            </h2>
            <p className="text-xs text-slate-500">
              Step-by-step navigation across Zydus Hospitals, S.G. Highway Main Campus & Cancer Hospital Wing.
            </p>
          </div>
          <button
            onClick={() => setWheelchair((w) => !w)}
            aria-pressed={wheelchair}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition sm:text-sm ${
              wheelchair
                ? "border-[#0D9488] bg-[#0D9488] text-white shadow-sm"
                : "border-slate-300 bg-slate-50 text-[#0F2942] hover:border-[#0D9488]"
            }`}
          >
            <Accessibility className="h-4 w-4" />
            Wheelchair-Accessible Route: {wheelchair ? "ON" : "OFF"}
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Starting Landmark
            </label>
            <select
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-[#0F2942]"
            >
              {CAMPUS_NODES.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.label} ({node.floor})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center md:col-span-2">
            <button
              onClick={handleSwap}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-xs font-semibold text-[#0F2942] transition hover:bg-slate-200"
            >
              <Route className="h-4 w-4 text-[#0D9488]" />
              Swap
            </button>
          </div>

          <div className="md:col-span-5">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Destination
            </label>
            <select
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-[#0F2942]"
            >
              {CAMPUS_NODES.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.label} ({node.floor})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Interactive SVG Map + Step Instructions */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Visual Campus Schematic */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F2942]">
              <Compass className="h-4 w-4 text-[#0D9488]" />
              Campus Schematic Map (Click any landmark to set destination)
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0F2942]" /> Start
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0D9488]" /> Active Route
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Goal
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-100 bg-gradient-to-br from-slate-50 via-white to-teal-50/30 p-2">
            <svg
              viewBox="0 0 760 360"
              className="h-auto w-full"
              role="img"
              aria-label="Zydus Hospitals Ahmedabad interactive campus floor map"
            >
              {/* Building Zones */}
              <rect
                x="180"
                y="38"
                width="480"
                height="120"
                rx="18"
                fill="#EFF6FF"
                stroke="#BFDBFE"
                strokeDasharray="6 4"
              />
              <text
                x="198"
                y="58"
                fill="#1E3A8A"
                fontSize="11"
                fontWeight="700"
              >
                OPD BLOCK A (FLOORS 1–3 · ELEVATOR BANK A)
              </text>

              <rect
                x="35"
                y="205"
                width="475"
                height="130"
                rx="18"
                fill="#F0FDFA"
                stroke="#99F6E4"
                strokeDasharray="6 4"
              />
              <text
                x="53"
                y="225"
                fill="#0F766E"
                fontSize="11"
                fontWeight="700"
              >
                GROUND FLOOR · S.G. HIGHWAY ATRIUM, PHARMACY & NABL LAB
              </text>

              <rect
                x="548"
                y="185"
                width="185"
                height="140"
                rx="18"
                fill="#F5F3FF"
                stroke="#DDD6FE"
                strokeDasharray="6 4"
              />
              <text
                x="566"
                y="206"
                fill="#5B21B6"
                fontSize="11"
                fontWeight="700"
              >
                CANCER HOSPITAL WING
              </text>

              {/* Edges */}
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
                      stroke={isActive ? "#0D9488" : "#CBD5E1"}
                      strokeWidth={isActive ? 5 : 2.5}
                      strokeDasharray={
                        isActive ? (wheelchair ? "10 5" : "none") : "4 4"
                      }
                      strokeLinecap="round"
                    />
                    <rect
                      x={midX - 18}
                      y={midY - 9}
                      width={36}
                      height={18}
                      rx={9}
                      fill={isActive ? "#0D9488" : "#FFFFFF"}
                      stroke={isActive ? "#0D9488" : "#CBD5E1"}
                    />
                    <text
                      x={midX}
                      y={midY + 3.5}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill={isActive ? "#FFFFFF" : "#64748B"}
                    >
                      {mins}m
                    </text>
                  </g>
                );
              })}

              {/* Nodes */}
              {CAMPUS_NODES.map((node) => {
                const isStart = node.id === fromId;
                const isEnd = node.id === toId;
                const inRoute = activeNodeSet.has(node.id);
                const fill = isStart
                  ? "#0F2942"
                  : isEnd
                  ? "#D97706"
                  : inRoute
                  ? "#0D9488"
                  : "#FFFFFF";
                const textFill = isStart || isEnd || inRoute ? "#FFFFFF" : "#0F2942";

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
                        opacity={0.18}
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
                      fill="#0F2942"
                    >
                      {node.shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Route Summary Strip */}
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-500">
                <Clock className="h-3.5 w-3.5 text-[#0D9488]" /> Est. Time
              </p>
              <p className="mt-1 text-lg font-extrabold text-[#0F2942]">
                {route.totalMins} mins
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-500">
                <Footprints className="h-3.5 w-3.5 text-sky-600" /> Distance
              </p>
              <p className="mt-1 text-lg font-extrabold text-[#0F2942]">
                {route.totalDistanceMeters} m
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-500">
                <Accessibility className="h-3.5 w-3.5 text-teal-600" /> Access Mode
              </p>
              <p className="mt-1 text-sm font-extrabold text-[#0F2942]">
                {wheelchair ? "Lift & Ramp" : route.usesLift ? "Stairs / Lift" : "Flat Corridor"}
              </p>
            </div>
          </div>
        </div>

        {/* Step-by-step Guidance */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <Navigation className="h-5 w-5 text-[#0D9488]" />
            <div>
              <h3 className="text-base font-bold text-[#0F2942]">
                Step-by-Step Directions
              </h3>
              <p className="text-xs text-slate-500">
                {wheelchair
                  ? "Step-free wide corridors & voice-assisted lifts enabled"
                  : "Fastest standard walking route"}
              </p>
            </div>
          </div>

          {route.steps.length === 0 ? (
            <div className="rounded-xl bg-teal-50 p-5 text-sm text-[#0F2942]">
              You are already at <strong>{route.nodes[0]?.label}</strong>! Choose another landmark to get directions.
            </div>
          ) : (
            <ol className="space-y-3">
              {route.steps.map((step, idx) => (
                <li
                  key={`${step.from.id}-${step.to.id}`}
                  className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0F2942] text-xs font-bold text-white">
                    {idx + 1}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#0F2942]">
                      <span>{step.from.shortLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#0D9488]" />
                      <span>{step.to.shortLabel}</span>
                      <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                        {step.mins}m · {step.distanceMeters}m
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {step.instruction}
                    </p>
                    {step.hasLift && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                        <Accessibility className="h-3 w-3" /> Elevator Bank Available
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}

          {/* Destination Details */}
          {nodeMap.get(toId) && (
            <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50/60 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0D9488]">
                <MapPin className="h-3.5 w-3.5" /> Destination Info
              </p>
              <p className="mt-1 text-sm font-bold text-[#0F2942]">
                {nodeMap.get(toId)!.label}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {nodeMap.get(toId)!.description}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {nodeMap.get(toId)!.facilities.map((fac) => (
                  <span
                    key={fac}
                    className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#0F2942] ring-1 ring-teal-200"
                  >
                    {fac}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
