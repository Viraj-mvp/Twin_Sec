import type { SectorAttackSpec, SectorDomainTelemetry, SectorSeriesPoint } from "@/sectors/types";

export const PORT_ATTACK_LIBRARY: SectorAttackSpec[] = [
  {
    id: "port-tos-manifest-rewrite",
    code: "PT-01",
    title: "TOS Manifest & Yard Slot Rewrite (NotPetya)",
    basis: "real-incident",
    source: "Maersk / Terminal Ops Benchmarks",
    targets: ["TOS-API", "BERTH-7"],
    targetNodeIds: ["plc-3", "cent"],
    mitre: ["T0831", "T0856"],
    summary:
      "Rewrites EDIFACT/TOS container destinations, misrouting reefers onto dry stacks and stalling gate dispatch.",
  },
  {
    id: "port-crane-trolley-hijack",
    code: "PT-02",
    title: "STS Crane PLC Trolley Sway Manipulation",
    basis: "research",
    source: "Maritime Crane ICS Study",
    targets: ["CRANE-4", "BERTH-7"],
    targetNodeIds: ["plc-7", "cent"],
    mitre: ["T0855", "T0836"],
    summary: "Injects oscillatory spreader-trolley commands during vessel unloading.",
  },
  {
    id: "port-reefer-temp-spoof",
    code: "PT-03",
    title: "Reefer Power Cut & Telemetry Spoof",
    basis: "research",
    source: "Cold-Chain Port Security",
    targets: ["REEFER", "TOS-API"],
    targetNodeIds: ["sis", "plc-3"],
    mitre: ["T0831", "T0879"],
    summary: "Shuts down refrigerated container bays while reporting -18°C nominal.",
  },
  {
    id: "port-ais-vessel-spoof",
    code: "PT-04",
    title: "AIS / Berth Scheduling Spoofing",
    basis: "research",
    source: "Maritime Cyber Range",
    targets: ["EDI-HIST", "TOS-API"],
    targetNodeIds: ["hist", "plc-3"],
    mitre: ["T0856"],
    summary: "Injects phantom berth arrivals to trigger yard congestion and crane collisions.",
  },
  {
    id: "port-berth-dos-lockout",
    code: "PT-05",
    title: "Terminal Gate & Crane DoS Lockout",
    basis: "research",
    source: "Port OT Availability Study",
    targets: ["PORT-SW1", "CRANE-4"],
    targetNodeIds: ["switch-a", "plc-7"],
    mitre: ["T0814", "T0803"],
    summary: "Floods OT switch VLANs, locking STS cranes and backing up 180+ TEU trucks.",
  },
  {
    id: "port-hazmat-misroute",
    code: "PT-06",
    title: "Hazmat Container Tracking Tamper",
    basis: "research",
    source: "ISPS / Port DFIR",
    targets: ["TOS-API", "HAZMAT"],
    targetNodeIds: ["plc-3", "brk"],
    mitre: ["T0872", "T0856"],
    summary: "Alters hazmat placard logs in TOS and historian to conceal unsafe stacking.",
  },
];

export function evaluatePortSector(input: {
  t: number;
  totalTime: number;
  activeIdx: number;
  compromisedNodes: Set<string>;
  isolatedNodes: Set<string>;
  patchedNodes: Set<string>;
  physicsMul: number;
  actCount: number;
  sectorAttackId?: string;
}): SectorDomainTelemetry {
  const {
    t,
    totalTime,
    activeIdx,
    compromisedNodes,
    isolatedNodes,
    patchedNodes,
    physicsMul,
    actCount,
    sectorAttackId,
  } = input;

  const spec = PORT_ATTACK_LIBRARY.find((a) => a.id === sectorAttackId) || PORT_ATTACK_LIBRARY[0];
  const phase = totalTime > 0 ? Math.min(1, Math.max(0, t / totalTime)) : 0;

  const targetIds = spec.targetNodeIds ?? ["plc-3", "plc-7"];
  const allTargetsMitigated =
    targetIds.length > 0 && targetIds.every((id) => isolatedNodes.has(id) || patchedNodes.has(id));

  const isMitigated =
    allTargetsMitigated ||
    ((isolatedNodes.has("plc-3") || patchedNodes.has("plc-3")) &&
      (isolatedNodes.has("plc-7") || patchedNodes.has("plc-7") || isolatedNodes.has("brk")));

  const attackLive = activeIdx >= 0 && t > 0 && !isMitigated;

  const tosHit =
    ((compromisedNodes.has("plc-3") || compromisedNodes.has("cent")) &&
      !isolatedNodes.has("plc-3") &&
      !patchedNodes.has("plc-3")) ||
    (attackLive &&
      (spec.id === "port-tos-manifest-rewrite" ||
        spec.id === "port-hazmat-misroute" ||
        spec.id === "port-ais-vessel-spoof"));
  const craneHit =
    ((compromisedNodes.has("plc-7") || compromisedNodes.has("brk")) &&
      !isolatedNodes.has("plc-7") &&
      !isolatedNodes.has("brk")) ||
    (attackLive &&
      (spec.id === "port-crane-trolley-hijack" || spec.id === "port-berth-dos-lockout"));
  const reeferCut =
    (compromisedNodes.has("sis") || spec.id === "port-reefer-temp-spoof") &&
    !isolatedNodes.has("sis") &&
    !patchedNodes.has("sis") &&
    attackLive;

  const factor = attackLive ? Math.max(0.15, phase) * physicsMul : 0;

  let teuAdd = 168;
  let swayAdd = 1.4;
  let tempAdd = 2.5;
  let manifestDrop = 52;
  let baseCost = 3.2;

  switch (spec.id) {
    case "port-tos-manifest-rewrite":
      teuAdd = 168;
      swayAdd = 1.2;
      tempAdd = 2.5;
      manifestDrop = 52;
      baseCost = 3.8;
      break;
    case "port-crane-trolley-hijack":
      teuAdd = 75;
      swayAdd = 9.4;
      tempAdd = 0.8;
      manifestDrop = 14;
      baseCost = 3.5;
      break;
    case "port-reefer-temp-spoof":
      teuAdd = 32;
      swayAdd = 0.6;
      tempAdd = 16.5;
      manifestDrop = 22;
      baseCost = 4.6;
      break;
    case "port-ais-vessel-spoof":
      teuAdd = 142;
      swayAdd = 4.5;
      tempAdd = 1.5;
      manifestDrop = 34;
      baseCost = 3.4;
      break;
    case "port-berth-dos-lockout":
      teuAdd = 192;
      swayAdd = 0.0;
      tempAdd = 4.2;
      manifestDrop = 18;
      baseCost = 5.1;
      break;
    case "port-hazmat-misroute":
      teuAdd = 90;
      swayAdd = 1.0;
      tempAdd = 1.2;
      manifestDrop = 65;
      baseCost = 5.4;
      break;
  }

  const yardTeu = Number((12 + (attackLive ? factor * teuAdd : 0)).toFixed(0));
  const craneSwayDeg = Number((0.8 + (attackLive ? factor * swayAdd : 0)).toFixed(1));
  const reeferTempC = Number((-18.0 + (attackLive ? factor * tempAdd : 0)).toFixed(1));
  const manifestIntegrity = Number(
    Math.max(30, 100 - (attackLive || tosHit ? factor * manifestDrop : 0)).toFixed(0),
  );

  const costM =
    !attackLive && compromisedNodes.size <= 1
      ? Number((0.18 + compromisedNodes.size * 0.06).toFixed(2))
      : Number(
          Math.max(
            0.4,
            baseCost +
              yardTeu * 0.025 +
              (reeferCut ? 2.4 : 0) -
              actCount * 1.0 -
              isolatedNodes.size * 0.4,
          ).toFixed(2),
        );

  const series: SectorSeriesPoint[] = [];
  for (let i = 0; i < 24; i++) {
    const stepT = Math.round((i / 23) * Math.max(60, totalTime));
    const p = stepT <= t && attackLive ? (stepT / Math.max(1, t)) * factor : 0;
    series.push({
      tSec: stepT,
      primary: Number((12 + p * teuAdd).toFixed(0)),
      secondary: Number((-18 + p * tempAdd).toFixed(1)),
      anomalyScore: Number(Math.min(0.98, 0.03 + p * 0.85).toFixed(2)),
    });
  }

  return {
    sector: "port",
    attackId: spec.id,
    attackCode: spec.code,
    attackTitle: spec.title,
    attackSource: spec.source,
    scopingReason: !attackLive
      ? isMitigated
        ? "BERTH 7-14 CONTAINED → YARD QUEUE DRAINING TO 12 TEU"
        : "PRE-ATTACK STANDBY → PORT BERTH 7-14 NOMINAL"
      : `ACTIVE [${spec.code}] ${spec.title} · MANIFEST ${manifestIntegrity}%`,
    isMitigated,
    isAttackActive: attackLive,
    costM,
    gauges: [
      { label: "YARD QUEUE", unit: "TEU", value: yardTeu, min: 0, max: 210, crit: 60, decimals: 0 },
      { label: "CRANE SWAY", unit: "°", value: craneSwayDeg, min: 0, max: 12, crit: 5.0 },
      { label: "REEFER TEMP", unit: "°C", value: reeferTempC, min: -22, max: 5, crit: -10.0 },
    ],
    subKpis: [
      { label: "MANIFEST OK", value: `${manifestIntegrity}%`, alarm: manifestIntegrity < 85 },
      { label: "REEFER BAY", value: reeferCut ? "POWER CUT" : "POWERED", alarm: reeferCut },
      {
        label: "CRANE-4 STS",
        value:
          spec.id === "port-berth-dos-lockout" && attackLive
            ? "LOCKED OUT"
            : craneHit && attackLive
              ? "SWAY FAULT"
              : "NOMINAL",
        alarm: craneHit && attackLive,
      },
      { label: "DEMURRAGE", value: `$${costM.toFixed(1)}M`, alarm: costM > 4.5 },
    ],
    primarySeriesLabel: "YARD BACKLOG (TEU)",
    secondarySeriesLabel: "REEFER TEMP (°C)",
    series,
  };
}
