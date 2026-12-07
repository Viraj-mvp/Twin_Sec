import type { SectorAttackSpec, SectorDomainTelemetry, SectorSeriesPoint } from "@/sectors/types";

export const SMART_CITY_ATTACK_LIBRARY: SectorAttackSpec[] = [
  {
    id: "sc-ntcip-signal-hijack",
    code: "SC-01",
    title: "NTCIP Traffic Signal Phase Hijack",
    basis: "research",
    source: "Urban ITS / NTCIP Security Study",
    targets: ["TSC-CTL", "CORR-A"],
    targetNodeIds: ["plc-3", "cent"],
    mitre: ["T0855", "T0836"],
    summary:
      "Forces conflicting corridor signal phases or permanent all-red lockout across municipal intersections.",
  },
  {
    id: "sc-corridor-dos-lockout",
    code: "SC-02",
    title: "Corridor Telemetry DoS & Signal Lockout",
    basis: "research",
    source: "Smart City V2X / ITS Benchmark",
    targets: ["ITS-SW1", "TSC-CTL"],
    targetNodeIds: ["switch-a", "plc-3"],
    mitre: ["T0814", "T0803"],
    summary:
      "Floods roadside NTCIP controllers, locking 18 arterial intersections for > 15 minutes.",
  },
  {
    id: "sc-vms-sign-defacement",
    code: "SC-03",
    title: "VMS Highway Sign Defacement",
    basis: "real-incident",
    source: "Municipal VMS Advisories",
    targets: ["NOC-RT", "TMC-HMI"],
    targetNodeIds: ["plc-7", "hmi-11"],
    mitre: ["T0856"],
    summary: "Rewrites variable message signs to misdirect emergency & commuter traffic.",
  },
  {
    id: "sc-preemption-spoof",
    code: "SC-04",
    title: "Emergency Vehicle Preemption Spoof",
    basis: "research",
    source: "CV2X / Preemption Threat Lab",
    targets: ["TSC-CTL", "EMS-DIS"],
    targetNodeIds: ["plc-3", "sis"],
    mitre: ["T0855"],
    summary: "Injects forged Opticom/EVP preemption requests to stall ambulance routing.",
  },
  {
    id: "sc-cross-corridor-cascade",
    code: "SC-05",
    title: "Grid + Traffic Cross-Corridor Cascade",
    basis: "research",
    source: "Smart City Interdependency Study",
    targets: ["NOC-RT", "CORR-A", "911-CAD"],
    targetNodeIds: ["plc-7", "cent", "brk"],
    mitre: ["T0879", "T0855"],
    summary:
      "Propagates feeder loss from NOC-RT into unpowered arterial intersections and 911-CAD.",
  },
  {
    id: "sc-ems-avl-replay",
    code: "SC-06",
    title: "EMS AVL Dispatch Replay Deception",
    basis: "research",
    source: "Municipal CAD / AVL Study",
    targets: ["AVL-HIST", "TMC-HMI"],
    targetNodeIds: ["hist", "hmi-11"],
    mitre: ["T0856", "T0872"],
    summary: "Replays nominal green-wave corridor status while arterial congestion spikes.",
  },
];

export function evaluateSmartCitySector(input: {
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

  const spec =
    SMART_CITY_ATTACK_LIBRARY.find((a) => a.id === sectorAttackId) || SMART_CITY_ATTACK_LIBRARY[0];
  const phase = totalTime > 0 ? Math.min(1, Math.max(0, t / totalTime)) : 0;

  const targetIds = spec.targetNodeIds ?? ["plc-3", "plc-7"];
  const allTargetsMitigated =
    targetIds.length > 0 && targetIds.every((id) => isolatedNodes.has(id) || patchedNodes.has(id));

  const isMitigated =
    allTargetsMitigated ||
    ((isolatedNodes.has("plc-3") || patchedNodes.has("plc-3")) &&
      (isolatedNodes.has("plc-7") || patchedNodes.has("plc-7") || isolatedNodes.has("brk")));

  const attackLive = activeIdx >= 0 && t > 0 && !isMitigated;

  const trafHit =
    ((compromisedNodes.has("plc-3") || compromisedNodes.has("cent")) &&
      !isolatedNodes.has("plc-3") &&
      !patchedNodes.has("plc-3")) ||
    (attackLive && spec.id !== "sc-vms-sign-defacement");
  const vmsHit =
    ((compromisedNodes.has("plc-7") || compromisedNodes.has("brk")) &&
      !isolatedNodes.has("plc-7") &&
      !isolatedNodes.has("brk")) ||
    (attackLive && spec.id === "sc-vms-sign-defacement");
  const evpHijacked =
    (compromisedNodes.has("sis") ||
      spec.id === "sc-preemption-spoof" ||
      spec.id === "sc-cross-corridor-cascade") &&
    !isolatedNodes.has("sis") &&
    !patchedNodes.has("sis") &&
    attackLive;

  const factor = attackLive ? Math.max(0.15, phase) * physicsMul : 0;

  let lockoutAdd = 38;
  let conflictAdd = 86;
  let congestionAdd = 72;
  let baseCost = 1.6;

  switch (spec.id) {
    case "sc-ntcip-signal-hijack":
      lockoutAdd = 38;
      conflictAdd = 86;
      congestionAdd = 72;
      baseCost = 1.8;
      break;
    case "sc-corridor-dos-lockout":
      lockoutAdd = 46;
      conflictAdd = 34;
      congestionAdd = 76;
      baseCost = 2.0;
      break;
    case "sc-vms-sign-defacement":
      lockoutAdd = 8;
      conflictAdd = 10;
      congestionAdd = 55;
      baseCost = 0.9;
      break;
    case "sc-preemption-spoof":
      lockoutAdd = 28;
      conflictAdd = 72;
      congestionAdd = 60;
      baseCost = 2.3;
      break;
    case "sc-cross-corridor-cascade":
      lockoutAdd = 44;
      conflictAdd = 66;
      congestionAdd = 75;
      baseCost = 2.9;
      break;
    case "sc-ems-avl-replay":
      lockoutAdd = 16;
      conflictAdd = 40;
      congestionAdd = 62;
      baseCost = 1.4;
      break;
  }

  const lockoutMin = Number((attackLive ? factor * lockoutAdd : 0).toFixed(1));
  const conflictRiskPct = Number(
    (attackLive ? Math.min(100, 2 + factor * conflictAdd) : 2).toFixed(1),
  );
  const congestionPct = Number(
    Math.min(100, 22 + (attackLive ? factor * congestionAdd : 0)).toFixed(0),
  );

  const costM =
    !attackLive && compromisedNodes.size <= 1
      ? Number((0.12 + compromisedNodes.size * 0.05).toFixed(2))
      : Number(
          Math.max(
            0.3,
            baseCost +
              lockoutMin * 0.07 +
              (evpHijacked ? 1.2 : 0) -
              actCount * 0.7 -
              isolatedNodes.size * 0.3,
          ).toFixed(2),
        );

  const series: SectorSeriesPoint[] = [];
  for (let i = 0; i < 24; i++) {
    const stepT = Math.round((i / 23) * Math.max(60, totalTime));
    const p = stepT <= t && attackLive ? (stepT / Math.max(1, t)) * factor : 0;
    series.push({
      tSec: stepT,
      primary: Number((p * lockoutAdd).toFixed(1)),
      secondary: Number(Math.min(100, 22 + p * congestionAdd).toFixed(0)),
      anomalyScore: Number(Math.min(0.98, 0.02 + p * 0.86).toFixed(2)),
    });
  }

  return {
    sector: "smart-city",
    attackId: spec.id,
    attackCode: spec.code,
    attackTitle: spec.title,
    attackSource: spec.source,
    scopingReason: !attackLive
      ? isMitigated
        ? "CORRIDOR CONTAINED → NTCIP SIGNALS RESTORED TO GREEN-WAVE"
        : "PRE-ATTACK STANDBY → CORRIDOR TRAFFIC & GRID NOMINAL"
      : `ACTIVE [${spec.code}] ${spec.title} · LOCKOUT ${lockoutMin} MIN`,
    isMitigated,
    isAttackActive: attackLive,
    costM,
    gauges: [
      { label: "LOCKOUT", unit: "min", value: lockoutMin, min: 0, max: 50, crit: 10 },
      { label: "CONFLICT RISK", unit: "%", value: conflictRiskPct, min: 0, max: 100, crit: 35 },
      {
        label: "CONGESTION",
        unit: "%",
        value: congestionPct,
        min: 0,
        max: 100,
        crit: 70,
        decimals: 0,
      },
    ],
    subKpis: [
      {
        label: "VMS SIGNS",
        value: vmsHit && attackLive ? "DEFACED" : "INTACT",
        alarm: vmsHit && attackLive,
      },
      { label: "EVP PREEMPT", value: evpHijacked ? "HIJACKED" : "ARMED", alarm: evpHijacked },
      {
        label: "NTCIP PHASE",
        value: trafHit && attackLive ? "ALL-RED" : "SYNCED",
        alarm: trafHit && attackLive,
      },
      { label: "CITY IMPACT", value: `$${costM.toFixed(1)}M`, alarm: costM > 3.0 },
    ],
    primarySeriesLabel: "SIGNAL LOCKOUT (min)",
    secondarySeriesLabel: "CORRIDOR CONGESTION (%)",
    series,
  };
}
