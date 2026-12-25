export interface CampusNode {
  id: string;
  label: string;
  shortLabel: string;
  floor: string;
  building: string;
  x: number; // SVG 0-760
  y: number; // SVG 0-360
  description: string;
  color: string;
  facilities: string[];
}

export interface CampusEdge {
  from: string;
  to: string;
  distanceMeters: number;
  walkMins: number;
  wheelchairMins: number;
  standardInstruction: string;
  wheelchairInstruction: string;
  hasLift?: boolean;
}

export const CAMPUS_NODES: CampusNode[] = [
  {
    id: "entrance",
    label: "Main Entrance (S.G. Highway)",
    shortLabel: "Main Entrance",
    floor: "Ground Floor",
    building: "Main Atrium",
    x: 90,
    y: 265,
    description: "Drop-off porch, Help Desk, Wheelchair Bay & Token Kiosks.",
    color: "#0F2942",
    facilities: ["Wheelchair Assistance", "Self-Check-in Kiosk", "Valet & Ambulance Bay"],
  },
  {
    id: "pharmacy",
    label: "24x7 Pharmacy",
    shortLabel: "24x7 Pharmacy",
    floor: "Ground Floor",
    building: "Main Atrium East",
    x: 245,
    y: 295,
    description: "Round-the-clock prescription desk, OTC & discharge meds counter.",
    color: "#0D9488",
    facilities: ["24x7 Open", "Express Token Pickup", "Digital E-Rx Sync"],
  },
  {
    id: "nabl_lab",
    label: "NABL Diagnostic Lab",
    shortLabel: "NABL Lab",
    floor: "Ground Floor",
    building: "Diagnostics Wing",
    x: 410,
    y: 245,
    description: "Fasting Blood Collection, Pathology, Ultrasound & X-Ray suites.",
    color: "#0284C7",
    facilities: ["Fasting Lounge", "Priority Senior Counter", "Digital Report SMS"],
  },
  {
    id: "opd_f1",
    label: "OPD Block A — Floor 1",
    shortLabel: "OPD A (Fl 1)",
    floor: "1st Floor",
    building: "OPD Block A",
    x: 255,
    y: 135,
    description: "Gastroenterology, Orthopedics, ECG & 2D Echo Cardiac Diagnostics.",
    color: "#0F2942",
    facilities: ["Rooms 104–114", "ECG & 2D Echo Bay", "Waiting Lounge A1"],
  },
  {
    id: "opd_f2",
    label: "OPD Block A — Floor 2",
    shortLabel: "OPD A (Fl 2)",
    floor: "2nd Floor",
    building: "OPD Block A",
    x: 430,
    y: 95,
    description: "Cardiac Sciences (Dr. Sameer Dani & team) & Dexa Bone Scan.",
    color: "#0F2942",
    facilities: ["Rooms 201–208", "Heart Care Lounge", "Nurse Triage Desk"],
  },
  {
    id: "opd_f3",
    label: "OPD Block A — Floor 3",
    shortLabel: "OPD A (Fl 3)",
    floor: "3rd Floor",
    building: "OPD Block A",
    x: 590,
    y: 95,
    description: "Neurology, Neuro-rehabilitation & Specialist Consultation Suites.",
    color: "#0F2942",
    facilities: ["Rooms 301–308", "Quiet Seating Zone", "Wheelchair Restrooms"],
  },
  {
    id: "cancer_wing",
    label: "Zydus Cancer Hospital Wing",
    shortLabel: "Cancer Wing",
    floor: "Floors 1–2 (Skybridge)",
    building: "Zydus Cancer Hospital",
    x: 645,
    y: 250,
    description: "Dedicated Oncology OPD, Radiation Oncology & Day-Care Infusion.",
    color: "#7C3AED",
    facilities: ["Covered AC Skybridge", "Dedicated Oncology Elevators", "Patient Counseling Desk"],
  },
];

export const CAMPUS_EDGES: CampusEdge[] = [
  {
    from: "entrance",
    to: "pharmacy",
    distanceMeters: 60,
    walkMins: 1,
    wheelchairMins: 2,
    standardInstruction: "Walk straight past the Central Reception Desk and turn right toward the glass-front 24x7 Pharmacy.",
    wheelchairInstruction: "Use the flat tiled Main Atrium corridor (no thresholds) to the wide automatic doors at 24x7 Pharmacy.",
  },
  {
    from: "entrance",
    to: "opd_f1",
    distanceMeters: 95,
    walkMins: 2.5,
    wheelchairMins: 3.5,
    standardInstruction: "Head north past the Token Kiosk and take the Atrium Escalator/Stairs to OPD Block A — Floor 1.",
    wheelchairInstruction: "Proceed straight 40m to Elevator Bank A (wide bariatric lift) and ascend directly to Floor 1.",
    hasLift: true,
  },
  {
    from: "pharmacy",
    to: "nabl_lab",
    distanceMeters: 75,
    walkMins: 1.5,
    wheelchairMins: 2.5,
    standardInstruction: "Continue east along the Ground Floor Teal Spine Corridor directly into NABL Diagnostic Lab reception.",
    wheelchairInstruction: "Follow the wide step-free Ground Floor corridor with handrail signage straight to NABL Lab Priority Desk.",
  },
  {
    from: "opd_f1",
    to: "nabl_lab",
    distanceMeters: 85,
    walkMins: 2,
    wheelchairMins: 3,
    standardInstruction: "Take the central OPD stairs down to Ground Floor; NABL Diagnostic Lab is immediately to your left.",
    wheelchairInstruction: "Take Elevator Bank A down to Ground Floor (G); roll 25m straight to NABL Lab automatic doors.",
    hasLift: true,
  },
  {
    from: "opd_f1",
    to: "opd_f2",
    distanceMeters: 45,
    walkMins: 1.5,
    wheelchairMins: 2,
    standardInstruction: "Take Elevator Bank A or the adjacent staircase up one level to Floor 2 (Cardiac Sciences).",
    wheelchairInstruction: "Use Elevator Bank A (voice-announced floors) directly to Floor 2 — exit left into Cardiac Lounge.",
    hasLift: true,
  },
  {
    from: "opd_f2",
    to: "opd_f3",
    distanceMeters: 45,
    walkMins: 1.5,
    wheelchairMins: 2,
    standardInstruction: "Go up one floor via Elevator Bank A or central stairwell to Floor 3 (Neurology Wing).",
    wheelchairInstruction: "Use Elevator Bank A straight to Floor 3; tactile flooring leads directly to the Neurology desk.",
    hasLift: true,
  },
  {
    from: "nabl_lab",
    to: "cancer_wing",
    distanceMeters: 130,
    walkMins: 3,
    wheelchairMins: 4.5,
    standardInstruction: "Follow purple wayfinding arrows east through the covered Courtyard Connector to Zydus Cancer Hospital Wing.",
    wheelchairInstruction: "Take the smooth sloped AC Ramp Corridor beside the Courtyard straight into Zydus Cancer Hospital Lobby.",
  },
  {
    from: "opd_f2",
    to: "cancer_wing",
    distanceMeters: 110,
    walkMins: 2.5,
    wheelchairMins: 4,
    standardInstruction: "Walk east across the climate-controlled 2nd Floor Skybridge linking directly into the Cancer Hospital Wing.",
    wheelchairInstruction: "Roll across the level AC Skybridge (2.5m wide, zero-step) directly to the Cancer Hospital Wing Elevator Lobby.",
    hasLift: true,
  },
  {
    from: "opd_f3",
    to: "cancer_wing",
    distanceMeters: 140,
    walkMins: 3.5,
    wheelchairMins: 5,
    standardInstruction: "Take Elevator Bank B down to Floor 2 and cross the covered Skybridge to Zydus Cancer Hospital Wing.",
    wheelchairInstruction: "Use wide Elevator Bank B to Floor 2 and glide across the level Skybridge into Zydus Cancer Hospital.",
    hasLift: true,
  },
];

export interface RouteStep {
  from: CampusNode;
  to: CampusNode;
  instruction: string;
  distanceMeters: number;
  mins: number;
  hasLift: boolean;
}

export interface ComputedCampusRoute {
  nodes: CampusNode[];
  steps: RouteStep[];
  totalDistanceMeters: number;
  totalMins: number;
  usesLift: boolean;
}

export function findCampusRoute(
  startId: string,
  endId: string,
  wheelchair: boolean
): ComputedCampusRoute {
  const nodeMap = new Map(CAMPUS_NODES.map((n) => [n.id, n]));
  if (startId === endId) {
    const node = nodeMap.get(startId)!;
    return { nodes: [node], steps: [], totalDistanceMeters: 0, totalMins: 0, usesLift: false };
  }

  // Build undirected adjacency list
  const adj = new Map<string, Array<{ neighbor: string; edge: CampusEdge; reversed: boolean }>>();
  for (const node of CAMPUS_NODES) adj.set(node.id, []);
  for (const edge of CAMPUS_EDGES) {
    adj.get(edge.from)?.push({ neighbor: edge.to, edge, reversed: false });
    adj.get(edge.to)?.push({ neighbor: edge.from, edge, reversed: true });
  }

  // Dijkstra shortest path by walking/wheelchair time
  const dist = new Map<string, number>();
  const prev = new Map<string, { id: string; edge: CampusEdge; reversed: boolean }>();
  const visited = new Set<string>();
  for (const n of CAMPUS_NODES) dist.set(n.id, Infinity);
  dist.set(startId, 0);

  while (visited.size < CAMPUS_NODES.length) {
    let curr: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < best) {
        best = d;
        curr = id;
      }
    }
    if (!curr || curr === endId) break;
    visited.add(curr);

    for (const { neighbor, edge, reversed } of adj.get(curr) || []) {
      const weight = wheelchair ? edge.wheelchairMins : edge.walkMins;
      const alt = best + weight;
      if (alt < (dist.get(neighbor) ?? Infinity)) {
        dist.set(neighbor, alt);
        prev.set(neighbor, { id: curr, edge, reversed });
      }
    }
  }

  const pathNodes: CampusNode[] = [];
  const steps: RouteStep[] = [];
  let cursor = endId;
  while (cursor !== startId) {
    const info = prev.get(cursor);
    if (!info) break;
    const fromNode = nodeMap.get(info.id)!;
    const toNode = nodeMap.get(cursor)!;
    pathNodes.unshift(toNode);

    const baseText = wheelchair ? info.edge.wheelchairInstruction : info.edge.standardInstruction;
    const instruction = info.reversed
      ? `From ${fromNode.shortLabel}, head back via the connected corridor${info.edge.hasLift ? " / lift" : ""} to reach ${toNode.label}.`
      : baseText;

    steps.unshift({
      from: fromNode,
      to: toNode,
      instruction,
      distanceMeters: info.edge.distanceMeters,
      mins: wheelchair ? info.edge.wheelchairMins : info.edge.walkMins,
      hasLift: Boolean(info.edge.hasLift),
    });
    cursor = info.id;
  }
  pathNodes.unshift(nodeMap.get(startId)!);

  const totalDistanceMeters = steps.reduce((acc, s) => acc + s.distanceMeters, 0);
  const totalMins = Math.round(steps.reduce((acc, s) => acc + s.mins, 0) * 10) / 10;
  const usesLift = steps.some((s) => s.hasLift);

  return { nodes: pathNodes, steps, totalDistanceMeters, totalMins, usesLift };
}
