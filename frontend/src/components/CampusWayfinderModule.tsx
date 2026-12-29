"use client";

import { useMemo, useState } from "react";
import {
  Accessibility,
  ArrowDownUp,
  ArrowRight,
  Building2,
  Clock,
  Footprints,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  Navigation,
} from "lucide-react";
import {
  CAMPUS_EDGES,
  CAMPUS_NODES,
  findCampusRoute,
} from "@/lib/wayfinder-data";
import { useAppPreferences, type AppLanguage } from "./AppPreferences";

const NODE_LABELS: Record<AppLanguage, Record<string, string>> = {
  en: {
    entrance: "Main Entrance",
    pharmacy: "24×7 Pharmacy",
    nabl_lab: "NABL Lab",
    opd_f1: "OPD A (Fl 1)",
    opd_f2: "OPD A (Fl 2)",
    opd_f3: "OPD A (Fl 3)",
    cancer_wing: "Cancer Wing",
  },
  gu: {
    entrance: "મુખ્ય પ્રવેશદ્વાર",
    pharmacy: "24×7 ફાર્મસી",
    nabl_lab: "NABL લેબ",
    opd_f1: "OPD A (માળ 1)",
    opd_f2: "OPD A (માળ 2)",
    opd_f3: "OPD A (માળ 3)",
    cancer_wing: "કેન્સર વિંગ",
  },
  hi: {
    entrance: "मुख्य प्रवेशद्वार",
    pharmacy: "24×7 फ़ार्मेसी",
    nabl_lab: "NABL लैब",
    opd_f1: "OPD A (मंज़िल 1)",
    opd_f2: "OPD A (मंज़िल 2)",
    opd_f3: "OPD A (मंज़िल 3)",
    cancer_wing: "कैंसर विंग",
  },
};

const WING_LABELS: Record<AppLanguage, { opd: string; ground: string; cancer: string; swipe: string; fit: string; zoom: string; start: string; dest: string; lift: string; routeSummary: string; swap: string; sameLoc: string }> = {
  en: {
    opd: "OPD BLOCK A (FLOORS 1–3)",
    ground: "GROUND FLOOR · ENTRANCE, PHARMACY & LAB",
    cancer: "CANCER WING",
    swipe: "Swipe map left/right to explore",
    fit: "Fit",
    zoom: "Zoom",
    start: "Start",
    dest: "Destination",
    lift: "Elevator",
    routeSummary: "Step-by-Step Directions",
    swap: "Swap",
    sameLoc: "You are already at your selected destination.",
  },
  gu: {
    opd: "OPD બ્લોક A (માળ 1–3)",
    ground: "ગ્રાઉન્ડ ફ્લોર · પ્રવેશ, ફાર્મસી અને લેબ",
    cancer: "કેન્સર વિંગ",
    swipe: "મેપ જોવા ડાબે/જમણે સ્વાઇપ કરો",
    fit: "ફિટ",
    zoom: "ઝૂમ",
    start: "શરૂઆત",
    dest: "ગંતવ્ય",
    lift: "લિફ્ટ",
    routeSummary: "પગલાવાર દિશા-નિર્દેશ",
    swap: "બદલો",
    sameLoc: "તમે પહેલેથી જ પસંદ કરેલા સ્થાન પર છો.",
  },
  hi: {
    opd: "OPD ब्लॉक A (मंज़िल 1–3)",
    ground: "ग्राउंड फ़्लोर · प्रवेश, फ़ार्मेसी और लैब",
    cancer: "कैंसर विंग",
    swipe: "मैप देखने के लिए दाएँ/बाएँ स्वाइप करें",
    fit: "फ़िट",
    zoom: "ज़ूम",
    start: "शुरुआत",
    dest: "मंज़िल",
    lift: "लिफ़्ट",
    routeSummary: "चरण-दर-चरण दिशा-निर्देश",
    swap: "बदलें",
    sameLoc: "आप पहले से ही चुनी हुई जगह पर हैं।",
  },
};

export function CampusWayfinderModule() {
  const { theme, lang, t } = useAppPreferences();
  const isDark = theme === "dark";

  const [fromId, setFromId] = useState<string>("entrance");
  const [toId, setToId] = useState<string>("cancer_wing");
  const [wheelchair, setWheelchair] = useState<boolean>(false);
  const [zoomed, setZoomed] = useState<boolean>(true);

  const nodeLabel = (id: string, fallback: string) =>
    NODE_LABELS[lang]?.[id] || fallback;
  const wl = WING_LABELS[lang];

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
        edgeIdle: "#3A444E",
        edgeActive: "#4DA89B",
        pillIdleBg: "#1F2327",
        pillIdleText: "#B0BCC7",
        nodeIdleBg: "#1F2327",
        nodeIdleStroke: "#53606C",
        nodeIdleText: "#EAECEF",
        labelText: "#EAECEF",
        startFill: "#4DA89B",
        endFill: "#F6AD55",
        midFill: "#68D391",
        activeNodeText: "#0E1917",
      }
    : {
        bg: "#FAFBF7",
        opdFill: "#EAF3E7",
        opdStroke: "#7BA58B",
        opdText: "#153E35",
        groundFill: "#DFF0E4",
        groundStroke: "#689B7E",
        groundText: "#153E35",
        cancerFill: "#F8ECD2",
        cancerStroke: "#C7A466",
        cancerText: "#6F3F0C",
        edgeIdle: "#9AB0A0",
        edgeActive: "#153E35",
        pillIdleBg: "#FFFFFF",
        pillIdleText: "#3F574F",
        nodeIdleBg: "#FFFFFF",
        nodeIdleStroke: "#7B9887",
        nodeIdleText: "#152B25",
        labelText: "#152B25",
        startFill: "#153E35",
        endFill: "#B35E14",
        midFill: "#296251",
        activeNodeText: "#FAFBF7",
      };

  const swapLocations = () => {
    setFromId(toId);
    setToId(fromId);
  };

  return (
    <div className="space-y-5">
      {/* Controls Card */}
      <div className="clinical-card space-y-4 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-ink">
              {t.modules.from}
            </label>
            <select
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-full rounded-lg border px-3 py-2.5 text-sm font-medium"
            >
              {CAMPUS_NODES.map((node) => (
                <option key={node.id} value={node.id}>
                  {nodeLabel(node.id, node.shortLabel)} ({node.floor})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center sm:col-span-1">
            <button
              type="button"
              onClick={swapLocations}
              title={wl.swap}
              aria-label={wl.swap}
              className="btn-press inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink-muted hover:border-accent hover:text-accent"
            >
              <ArrowDownUp className="h-4 w-4" />
            </button>
          </div>

          <div className="sm:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-ink">
              {t.modules.to}
            </label>
            <select
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-full rounded-lg border px-3 py-2.5 text-sm font-medium"
            >
              {CAMPUS_NODES.map((node) => (
                <option key={node.id} value={node.id}>
                  {nodeLabel(node.id, node.shortLabel)} ({node.floor})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="button"
              onClick={() => setWheelchair((w) => !w)}
              aria-pressed={wheelchair}
              className={`btn-press inline-flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors duration-150 sm:text-sm ${
                wheelchair
                  ? "border-accent bg-accent text-accent-fg"
                  : "border-line-strong bg-surface text-ink hover:bg-subtle"
              }`}
            >
              <Accessibility className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {wheelchair ? t.modules.wheelchairOn : t.modules.wheelchairOff}
              </span>
            </button>
          </div>
        </div>

        {/* Thumb-Friendly Quick Destination Chips (Great on Mobile!) */}
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          {CAMPUS_NODES.map((node) => {
            const isStart = node.id === fromId;
            const isEnd = node.id === toId;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setToId(node.id)}
                className={`btn-press rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  isEnd
                    ? "border-accent bg-accent text-accent-fg"
                    : isStart
                    ? "pill-ok"
                    : "border-line bg-subtle text-ink-muted hover:border-accent hover:text-ink"
                }`}
              >
                {isStart ? "S · " : isEnd ? "G · " : ""}
                {nodeLabel(node.id, node.shortLabel)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Scrollable Map Card */}
      <div className="clinical-card p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 font-clinical-mono text-xs font-semibold text-ink sm:text-sm">
            <span className="pill-info inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
              <Clock className="h-3.5 w-3.5" />
              {route.totalMins} min
            </span>
            <span className="pill-ok inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
              <Footprints className="h-3.5 w-3.5" />
              {route.totalDistanceMeters} m
            </span>
            {route.usesLift && (
              <span className="pill-warn inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-sans text-[11px]">
                <Building2 className="h-3 w-3" />
                {wl.lift}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink md:hidden"
          >
            {zoomed ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {zoomed ? wl.fit : wl.zoom}
          </button>
        </div>

        {/* Mobile pan hint */}
        {zoomed && (
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-ink-muted md:hidden">
            <MoveHorizontal className="h-3.5 w-3.5 text-accent" />
            {wl.swipe}
          </p>
        )}

        {/* Map container: horizontally scrollable at full legible size on phones */}
        <div
          className="overflow-x-auto rounded-xl border border-line p-2"
          style={{ backgroundColor: palette.bg, WebkitOverflowScrolling: "touch" }}
        >
          <svg
            viewBox="0 0 760 370"
            className={`h-auto ${zoomed ? "min-w-[660px] w-full md:min-w-0" : "w-full"}`}
            role="img"
            aria-label="CarePlus Hospital campus map"
          >
            {/* OPD Block A */}
            <rect
              x="175"
              y="28"
              width="495"
              height="132"
              rx="14"
              fill={palette.opdFill}
              stroke={palette.opdStroke}
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <text x="192" y="50" fill={palette.opdText} fontSize="11.5" fontWeight="700">
              {wl.opd}
            </text>

            {/* Ground Floor */}
            <rect
              x="25"
              y="200"
              width="490"
              height="148"
              rx="14"
              fill={palette.groundFill}
              stroke={palette.groundStroke}
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <text x="42" y="222" fill={palette.groundText} fontSize="11.5" fontWeight="700">
              {wl.ground}
            </text>

            {/* Cancer Wing */}
            <rect
              x="545"
              y="185"
              width="192"
              height="160"
              rx="14"
              fill={palette.cancerFill}
              stroke={palette.cancerStroke}
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <text x="562" y="208" fill={palette.cancerText} fontSize="11.5" fontWeight="700">
              {wl.cancer}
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
                    stroke={isActive ? palette.edgeActive : palette.edgeIdle}
                    strokeWidth={isActive ? 5 : 2.2}
                    strokeDasharray={isActive ? undefined : "5 5"}
                    className={isActive ? "animate-route-dash" : ""}
                    strokeLinecap="round"
                  />
                  <rect
                    x={midX - 20}
                    y={midY - 10}
                    width={40}
                    height={20}
                    rx={10}
                    fill={isActive ? palette.edgeActive : palette.pillIdleBg}
                    stroke={isActive ? palette.edgeActive : palette.edgeIdle}
                    strokeWidth="1.2"
                  />
                  <text
                    x={midX}
                    y={midY + 4}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    fill={isActive ? palette.activeNodeText : palette.pillIdleText}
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
                      r={26}
                      fill={fill}
                      className="animate-pulse-ring"
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={18}
                    fill={fill}
                    stroke={inRoute ? fill : palette.nodeIdleStroke}
                    strokeWidth={2.2}
                  />
                  <text
                    x={node.x}
                    y={node.y + 4.5}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="800"
                    fill={textFill}
                  >
                    {isStart ? "S" : isEnd ? "G" : "●"}
                  </text>
                  <rect
                    x={node.x - 52}
                    y={node.y + 22}
                    width={104}
                    height={20}
                    rx={6}
                    fill={palette.pillIdleBg}
                    stroke={palette.edgeIdle}
                    strokeWidth="0.9"
                    opacity="0.94"
                  />
                  <text
                    x={node.x}
                    y={node.y + 36}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill={palette.labelText}
                  >
                    {nodeLabel(node.id, node.shortLabel)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] font-medium text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold"
              style={{ backgroundColor: palette.startFill, color: palette.activeNodeText }}
            >
              S
            </span>
            {wl.start}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold"
              style={{ backgroundColor: palette.endFill, color: palette.activeNodeText }}
            >
              G
            </span>
            {wl.dest}
          </span>
          <span className="hidden sm:inline">{t.modules.tapMapHint}</span>
        </div>

        {/* Mobile-First Step-by-Step Vertical Route Guide */}
        <div className="mt-5 border-t border-line pt-5">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
            <Navigation className="h-3.5 w-3.5" />
            {wl.routeSummary}
          </h4>

          {route.steps.length === 0 ? (
            <p className="pill-ok rounded-lg px-4 py-3 text-xs font-medium">
              {wl.sameLoc}
            </p>
          ) : (
            <div className="space-y-3">
              {route.steps.map((step, idx) => (
                <div
                  key={`${step.from.id}-${step.to.id}`}
                  className="flex gap-3 rounded-xl border border-line bg-subtle p-3.5 sm:p-4"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent font-clinical-mono text-xs font-bold text-accent-fg">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-ink sm:text-sm">
                        <span>{nodeLabel(step.from.id, step.from.shortLabel)}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span>{nodeLabel(step.to.id, step.to.shortLabel)}</span>
                      </p>
                      <span className="font-clinical-mono text-[11px] font-semibold text-accent">
                        {step.mins}m · {step.distanceMeters}m
                      </span>
                    </div>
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
    </div>
  );
}
