/**
 * dynamic-graph-builder.ts
 *
 * Scalable, sector-unique & attack-responsive graph architecture engine.
 * - No two sectors share the same node IDs, labels, or topology structure.
 * - Active sector attacks and historical attacks dynamically inject/rewire
 *   ingress, deception, safety-bypass, or fieldbus nodes & edges.
 * - Purdue-ring auto-layout solver scales to any number of nodes/factors.
 */

import type { Decision, Edge, Event, Node, SectorId } from "@/data/scenarios";

/**
 * Maps canonical topology IDs to sector-unique node IDs so no two sectors
 * share the same node IDs.
 */
export const SECTOR_NODE_ID_MAP: Record<SectorId, Record<string, string>> = {
  power: {
    "ews-04": "pwr-eng",
    hist: "pwr-ems-hist",
    "hmi-11": "pwr-scada",
    "switch-a": "pwr-iec-sw",
    "plc-3": "pwr-gov-rtu",
    "plc-7": "pwr-avr-rtu",
    sis: "pwr-sel-rel",
    cent: "pwr-gen-u1",
    brk: "pwr-bkr-52",
  },
  water: {
    "ews-04": "wat-scada-eng",
    hist: "wat-lab-hist",
    "hmi-11": "wat-ops-hmi",
    "switch-a": "wat-mod-sw",
    "plc-3": "wat-cl2-plc",
    "plc-7": "wat-flw-plc",
    sis: "wat-wq-sis",
    cent: "wat-clr-bas",
    brk: "wat-res-v1",
  },
  "oil-gas": {
    "ews-04": "og-deltav-eng",
    hist: "og-ref-hist",
    "hmi-11": "og-centum-hmi",
    "switch-a": "og-ot-sw",
    "plc-3": "og-comp-ctl",
    "plc-7": "og-vlv-ctl",
    sis: "og-hima-sis",
    cent: "og-twr-ta",
    brk: "og-flare-hdr",
  },
  manufacturing: {
    "ews-04": "mfg-mes-dev",
    hist: "mfg-qa-db",
    "hmi-11": "mfg-line-hmi",
    "switch-a": "mfg-pn-sw",
    "plc-3": "mfg-vis-ctl",
    "plc-7": "mfg-line-ctl",
    sis: "mfg-safe-l",
    cent: "mfg-robot-4",
    brk: "mfg-reject",
  },
  port: {
    "ews-04": "pt-web-gw",
    hist: "pt-edi-hist",
    "hmi-11": "pt-yard-ctl",
    "switch-a": "pt-ot-sw",
    "plc-3": "pt-tos-api",
    "plc-7": "pt-crane-4",
    sis: "pt-reefer",
    cent: "pt-berth-7",
    brk: "pt-hazmat",
  },
  "smart-building": {
    "ews-04": "sb-jump-host",
    hist: "sb-bac-hist",
    "hmi-11": "sb-fac-hmi",
    "switch-a": "sb-bac-sw",
    "plc-3": "sb-hvac-ctl",
    "plc-7": "sb-acs-ctl",
    sis: "sb-fire-pnl",
    cent: "sb-mdf-04",
    brk: "sb-srv-door",
  },
  "smart-city": {
    "ews-04": "sc-its-eng",
    hist: "sc-avl-hist",
    "hmi-11": "sc-tmc-hmi",
    "switch-a": "sc-its-sw",
    "plc-3": "sc-tsc-ctl",
    "plc-7": "sc-noc-rt",
    sis: "sc-ems-dis",
    cent: "sc-corr-a",
    brk: "sc-911-cad",
  },
};

/** Reverse lookup: sector-specific node ID -> canonical ID */
export const SECTOR_ID_TO_CANONICAL: Record<string, string> = Object.fromEntries(
  Object.values(SECTOR_NODE_ID_MAP).flatMap((m) =>
    Object.entries(m).map(([canonical, sectorSpecific]) => [sectorSpecific, canonical]),
  ),
);

/**
 * Checks whether a Set of node IDs contains either the canonical ID or its
 * sector-specific equivalent.
 */
export function hasNodeOrAlias(set: Set<string>, canonicalId: string): boolean {
  if (set.has(canonicalId)) return true;
  for (const map of Object.values(SECTOR_NODE_ID_MAP)) {
    const mapped = map[canonicalId];
    if (mapped && set.has(mapped)) return true;
  }
  return false;
}

/** Extra sector-authentic nodes so each sector has a distinct architecture & node count */
const SECTOR_EXTRA_NODES: Record<SectorId, Node[]> = {
  power: [
    {
      id: "pwr-pmu-wan",
      label: "PMU-WAN",
      kind: "Synchrophasor PDC",
      x: 22,
      y: 80,
      ring: 1,
      vendor: "SEL-3373",
      firmware: "v3.1",
      exposure: "OT/L2",
      affects: ["Phase angle", "ROCOF stream"],
    },
    {
      id: "pwr-xfmr-tie",
      label: "XFMR-330",
      kind: "330kV Step-Up Tx",
      x: 94,
      y: 50,
      ring: 4,
      vendor: "SIEMENS HV",
      firmware: "v1.4",
      exposure: "OT/GRID",
      affects: ["Transmission tie", "14 MW bus"],
    },
  ],
  water: [
    {
      id: "wat-raw-in",
      label: "RAW-INTAKE",
      kind: "River Intake Screen",
      x: 42,
      y: 82,
      ring: 2,
      vendor: "XYLEM",
      firmware: "v2.0",
      exposure: "OT/L1",
      affects: ["Raw turbidity", "Intake flow"],
    },
  ],
  "oil-gas": [
    {
      id: "og-esd-vlv",
      label: "ESD-XV01",
      kind: "Emergency Block Valve",
      x: 94,
      y: 52,
      ring: 4,
      vendor: "FISHER SIL-3",
      firmware: "v2.2",
      exposure: "OT/SIS",
      affects: ["Tower isolation", "Emergency blowdown"],
    },
  ],
  manufacturing: [
    {
      id: "mfg-cnc-cell",
      label: "CNC-CELL7",
      kind: "5-Axis Machining Cell",
      x: 68,
      y: 84,
      ring: 3,
      vendor: "FANUC 31i",
      firmware: "v4.1",
      exposure: "OT/L1",
      affects: ["Spindle RPM", "Dimensional tolerance"],
    },
    {
      id: "mfg-estop",
      label: "E-STOP-L1",
      kind: "Hardwire E-Stop Loop",
      x: 92,
      y: 84,
      ring: 4,
      vendor: "PILZ PNOZ",
      firmware: "v1.8",
      exposure: "OT/SIS",
      affects: ["Cell interlock", "Light curtain"],
    },
  ],
  port: [
    {
      id: "pt-agv-fleet",
      label: "AGV-YARD",
      kind: "Autonomous Straddle",
      x: 72,
      y: 82,
      ring: 3,
      vendor: "KONECRANES",
      firmware: "v5.2",
      exposure: "OT/L1",
      affects: ["Quay-to-stack", "Container dwell"],
    },
  ],
  "smart-building": [
    {
      id: "sb-chiller-b",
      label: "CHILLER-B",
      kind: "Centrifugal Chiller",
      x: 68,
      y: 20,
      ring: 3,
      vendor: "YORK YK",
      firmware: "v3.4",
      exposure: "OT/L1",
      affects: ["Chilled water loop", "MDF cooling"],
    },
  ],
  "smart-city": [
    {
      id: "sc-vms-net",
      label: "VMS-SIGN12",
      kind: "Highway VMS Matrix",
      x: 68,
      y: 18,
      ring: 3,
      vendor: "DAKTRONICS",
      firmware: "v4.0",
      exposure: "OT/L2",
      affects: ["Arterial routing", "Commuter advisories"],
    },
  ],
};

/** Distinct per-sector edge architectures (using canonical IDs before sector remapping) */
const SECTOR_TOPOLOGY_EDGES: Record<SectorId, Edge[]> = {
  power: [
    { from: "ews-04", to: "hist" },
    { from: "hist", to: "hmi-11" },
    { from: "pwr-pmu-wan", to: "hist" },
    { from: "hmi-11", to: "switch-a" },
    { from: "ews-04", to: "sis" },
    { from: "switch-a", to: "plc-3" },
    { from: "switch-a", to: "plc-7" },
    { from: "switch-a", to: "sis" },
    { from: "plc-3", to: "cent" },
    { from: "plc-7", to: "cent" },
    { from: "sis", to: "brk" },
    { from: "cent", to: "brk" },
    { from: "brk", to: "pwr-xfmr-tie" },
  ],
  water: [
    { from: "ews-04", to: "hist" },
    { from: "hist", to: "hmi-11" },
    { from: "hmi-11", to: "switch-a" },
    { from: "wat-raw-in", to: "plc-3" },
    { from: "switch-a", to: "plc-3" },
    { from: "switch-a", to: "plc-7" },
    { from: "plc-3", to: "cent" },
    { from: "plc-7", to: "cent" },
    { from: "cent", to: "sis" },
    { from: "sis", to: "brk" },
    { from: "plc-7", to: "brk" },
  ],
  "oil-gas": [
    { from: "ews-04", to: "hist" },
    { from: "hist", to: "hmi-11" },
    { from: "ews-04", to: "sis" },
    { from: "hmi-11", to: "switch-a" },
    { from: "switch-a", to: "plc-3" },
    { from: "switch-a", to: "plc-7" },
    { from: "plc-3", to: "cent" },
    { from: "plc-7", to: "brk" },
    { from: "cent", to: "brk" },
    { from: "sis", to: "cent" },
    { from: "sis", to: "og-esd-vlv" },
    { from: "brk", to: "og-esd-vlv" },
  ],
  manufacturing: [
    { from: "ews-04", to: "hist" },
    { from: "ews-04", to: "hmi-11" },
    { from: "hmi-11", to: "switch-a" },
    { from: "switch-a", to: "plc-3" },
    { from: "switch-a", to: "plc-7" },
    { from: "switch-a", to: "mfg-cnc-cell" },
    { from: "plc-3", to: "brk" },
    { from: "plc-7", to: "cent" },
    { from: "mfg-cnc-cell", to: "cent" },
    { from: "sis", to: "cent" },
    { from: "sis", to: "mfg-estop" },
  ],
  port: [
    { from: "ews-04", to: "hist" },
    { from: "ews-04", to: "plc-3" },
    { from: "hist", to: "hmi-11" },
    { from: "hmi-11", to: "switch-a" },
    { from: "switch-a", to: "plc-7" },
    { from: "switch-a", to: "sis" },
    { from: "switch-a", to: "pt-agv-fleet" },
    { from: "plc-3", to: "cent" },
    { from: "plc-3", to: "brk" },
    { from: "plc-7", to: "cent" },
    { from: "pt-agv-fleet", to: "cent" },
  ],
  "smart-building": [
    { from: "ews-04", to: "hist" },
    { from: "hist", to: "hmi-11" },
    { from: "hmi-11", to: "switch-a" },
    { from: "switch-a", to: "plc-3" },
    { from: "switch-a", to: "plc-7" },
    { from: "switch-a", to: "sb-chiller-b" },
    { from: "sb-chiller-b", to: "cent" },
    { from: "plc-3", to: "cent" },
    { from: "plc-7", to: "brk" },
    { from: "sis", to: "cent" },
    { from: "sis", to: "brk" },
  ],
  "smart-city": [
    { from: "ews-04", to: "hist" },
    { from: "hist", to: "hmi-11" },
    { from: "hmi-11", to: "switch-a" },
    { from: "switch-a", to: "plc-3" },
    { from: "switch-a", to: "plc-7" },
    { from: "switch-a", to: "sc-vms-net" },
    { from: "plc-3", to: "cent" },
    { from: "plc-7", to: "sis" },
    { from: "plc-7", to: "brk" },
    { from: "sis", to: "cent" },
    { from: "sis", to: "brk" },
  ],
};

interface AttackMutationSpec {
  extraNodes: Node[];
  extraEdges: Array<{ from: string; to: string }>;
}

function getAttackMutation(sector: SectorId, attackId?: string): AttackMutationSpec {
  if (!attackId) return { extraNodes: [], extraEdges: [] };
  const id = attackId.toLowerCase();

  // 1. Ransomware / IT-to-OT / Remote Portal Compromise
  if (
    id.includes("ransomware") ||
    id.includes("it-ot") ||
    id.includes("colonial") ||
    id.includes("oldsmar") ||
    id.includes("notpetya") ||
    id.includes("manifest")
  ) {
    return {
      extraNodes: [
        {
          id: `${sector}-ext-c2`,
          label: "IT-ERP-GW",
          kind: "External IT/VPN Pivot",
          x: 6,
          y: 16,
          ring: 0,
          vendor: "ADVERSARY-C2",
          firmware: "TLS/RDP",
          exposure: "IT/EXT",
          affects: ["Lateral pivot", "Batch halt"],
        },
      ],
      extraEdges: [
        { from: `${sector}-ext-c2`, to: "ews-04" },
        { from: `${sector}-ext-c2`, to: "hist" },
        { from: "ews-04", to: "plc-7" },
      ],
    };
  }

  // 2. Historian / HMI Replay & Telemetry Deception
  if (
    id.includes("replay") ||
    id.includes("spoof") ||
    id.includes("ais") ||
    id.includes("aurora") ||
    id.includes("cl2-spoof")
  ) {
    return {
      extraNodes: [
        {
          id: `${sector}-spoof-tap`,
          label: "REPLAY-TAP",
          kind: "MITM Telemetry Spoofer",
          x: 34,
          y: 14,
          ring: 1,
          vendor: "SPOOF-PROXY",
          firmware: "v0.9",
          exposure: "OT/MITM",
          affects: ["Frozen HMI trends", "Sensor bias"],
        },
      ],
      extraEdges: [
        { from: "hist", to: `${sector}-spoof-tap` },
        { from: `${sector}-spoof-tap`, to: "hmi-11" },
        { from: `${sector}-spoof-tap`, to: "plc-3" },
      ],
    };
  }

  // 3. Safety / SIS / Interlock Bypass
  if (
    id.includes("trisis") ||
    id.includes("safety") ||
    id.includes("damper") ||
    id.includes("reefer") ||
    id.includes("preemption")
  ) {
    return {
      extraNodes: [
        {
          id: `${sector}-sis-prog`,
          label: "SIS-PROG",
          kind: "Rogue Safety Programmer",
          x: 56,
          y: 86,
          ring: 3,
          vendor: "TRICON/HIMA",
          firmware: "KEYSWITCH",
          exposure: "OT/SIS",
          affects: ["SIL trip disarm", "Interlock bypass"],
        },
      ],
      extraEdges: [
        { from: "ews-04", to: `${sector}-sis-prog` },
        { from: `${sector}-sis-prog`, to: "sis" },
        { from: "sis", to: "cent" },
      ],
    };
  }

  // 4. Direct Protocol / DoS / Fieldbus / Drive Resonance
  return {
    extraNodes: [
      {
        id: `${sector}-field-inj`,
        label: "PROTO-INJ",
        kind: "OT Protocol Injector",
        x: 48,
        y: 16,
        ring: 2,
        vendor: "IEC/MODBUS/PN",
        firmware: "FRAME-GEN",
        exposure: "OT/L2",
        affects: ["Direct PLC write", "Bus saturation"],
      },
    ],
    extraEdges: [
      { from: "switch-a", to: `${sector}-field-inj` },
      { from: `${sector}-field-inj`, to: "plc-3" },
      { from: `${sector}-field-inj`, to: "plc-7" },
    ],
  };
}

/**
 * Scalable Purdue-ring auto-layout solver.
 * Automatically spaces nodes across X by ring and evenly distributes Y within each ring
 * so adding any number of extra factor/attack nodes scales cleanly without overlaps.
 */
export function layoutDynamicTopology(
  nodes: Node[],
  edges: Edge[],
): { nodes: Node[]; edges: Edge[] } {
  const byRing = new Map<number, Node[]>();
  for (const n of nodes) {
    const r = Math.max(0, Math.round(n.ring));
    const list = byRing.get(r) ?? [];
    list.push({ ...n });
    byRing.set(r, list);
  }

  const rings = Array.from(byRing.keys()).sort((a, b) => a - b);
  const maxRing = Math.max(1, rings[rings.length - 1] ?? 4);
  const positioned = new Map<string, Node>();

  // Parent lookup for barycenter ordering to reduce edge crossings
  const parentsOf = new Map<string, string[]>();
  for (const e of edges) {
    const arr = parentsOf.get(e.to) ?? [];
    arr.push(e.from);
    parentsOf.set(e.to, arr);
  }

  for (const r of rings) {
    const group = byRing.get(r) ?? [];
    group.sort((a, b) => {
      const pa = parentsOf.get(a.id) ?? [];
      const pb = parentsOf.get(b.id) ?? [];
      const avgA =
        pa.length > 0
          ? pa.reduce((acc, pid) => acc + (positioned.get(pid)?.y ?? a.y), 0) / pa.length
          : a.y;
      const avgB =
        pb.length > 0
          ? pb.reduce((acc, pid) => acc + (positioned.get(pid)?.y ?? b.y), 0) / pb.length
          : b.y;
      return avgA - avgB;
    });

    const x = Math.round(8 + (r / maxRing) * 84);
    const count = group.length;
    group.forEach((node, idx) => {
      const y = count === 1 ? 50 : Math.round(14 + (idx / (count - 1)) * 72);
      positioned.set(node.id, { ...node, x, y });
    });
  }

  const validIds = new Set(positioned.keys());
  const cleanEdges = edges.filter((e) => validIds.has(e.from) && validIds.has(e.to));
  return {
    nodes: nodes.map((n) => positioned.get(n.id) ?? n),
    edges: cleanEdges,
  };
}

/**
 * Builds a complete, sector-unique, attack-responsive graph and remaps
 * all node IDs, edges, and event references so no two sectors share node IDs.
 */
export function buildDynamicSectorGraph(input: {
  sector: SectorId;
  baseNodes: readonly Node[] | Node[];
  baseEvents: readonly Event[] | Event[];
  baseDecisions: readonly Decision[] | Decision[];
  sectorAttackId?: string;
  historicalAttackId?: string;
  extraFactorNodes?: readonly Node[] | Node[];
  extraFactorEdges?: readonly Edge[] | Edge[];
}): {
  nodes: Node[];
  edges: Edge[];
  events: Event[];
  decisions: Decision[];
} {
  const {
    sector,
    baseNodes,
    baseEvents,
    baseDecisions,
    sectorAttackId,
    historicalAttackId,
    extraFactorNodes = [],
    extraFactorEdges = [],
  } = input;

  const idMap = SECTOR_NODE_ID_MAP[sector];
  const mapId = (id: string) => idMap[id] ?? id;

  const activeAttack = historicalAttackId || sectorAttackId;
  const mutation = getAttackMutation(sector, activeAttack);
  const sectorExtras = SECTOR_EXTRA_NODES[sector] ?? [];
  const sectorEdges = SECTOR_TOPOLOGY_EDGES[sector] ?? [];

  const combinedNodes: Node[] = [
    ...baseNodes,
    ...sectorExtras,
    ...mutation.extraNodes,
    ...extraFactorNodes,
  ].map((n) => ({
    ...n,
    id: mapId(n.id),
  }));

  // Deduplicate edges after remapping
  const edgeKeys = new Set<string>();
  const combinedEdges: Edge[] = [];
  for (const e of [...sectorEdges, ...mutation.extraEdges, ...extraFactorEdges]) {
    const from = mapId(e.from);
    const to = mapId(e.to);
    const key = `${from}->${to}`;
    if (!edgeKeys.has(key)) {
      edgeKeys.add(key);
      combinedEdges.push({ from, to });
    }
  }

  const laidOut = layoutDynamicTopology(combinedNodes, combinedEdges);

  const events = baseEvents.map((ev) => ({
    ...ev,
    node: mapId(ev.node),
  }));

  const decisions = baseDecisions.map((d) => ({
    ...d,
    options: d.options.map((o) => ({ ...o })),
  }));

  return {
    nodes: laidOut.nodes,
    edges: laidOut.edges,
    events,
    decisions,
  };
}
