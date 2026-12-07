import type { SectorAttackSpec, SectorDomainTelemetry, SectorSeriesPoint } from "@/sectors/types";

export const OIL_GAS_ATTACK_LIBRARY: SectorAttackSpec[] = [
  {
    id: "og-trisis-sis-bypass",
    code: "OG-01",
    title: "SIS SIL-3 Safety Logic Bypass (TRISIS)",
    basis: "real-incident",
    source: "Triton / TRISIS (2017 Petrochemical)",
    targets: ["SIS-OG", "TWR T-A"],
    targetNodeIds: ["sis", "cent"],
    mitre: ["T0837", "T0839"],
    summary:
      "Disarms HIMA/Triconex SIL-3 overpressure trip interlocks while compressor discharge pressure climbs.",
  },
  {
    id: "og-antisurge-bypass",
    code: "OG-02",
    title: "Compressor Anti-Surge Margin Collapse",
    basis: "research",
    source: "DeltaV Compressor Control",
    targets: ["PLC-COMP", "TWR T-A"],
    targetNodeIds: ["plc-3", "cent"],
    mitre: ["T0836", "T0855"],
    summary:
      "Narrows anti-surge recycle margin, driving compressor surge cycles and tower overpressure toward 1,050 psi.",
  },
  {
    id: "og-flare-throttle",
    code: "OG-03",
    title: "Flare Header Valve Throttling",
    basis: "research",
    source: "Refinery Relief Modeling",
    targets: ["PLC-VLV", "FLARE"],
    targetNodeIds: ["plc-7", "brk"],
    mitre: ["T0855", "T0879"],
    summary:
      "Throttles flare relief header while overhead vapor accumulates, triggering reportable flaring and vessel stress.",
  },
  {
    id: "og-deltav-replay",
    code: "OG-04",
    title: "DeltaV Operator Console Replay",
    basis: "research",
    source: "CISS / Refinery HMI Study",
    targets: ["OPS-CENTUM", "REF-HIST"],
    targetNodeIds: ["hmi-11", "hist"],
    mitre: ["T0856"],
    summary: "Masks rising Tower T-A pressure behind frozen nominal HMI trends.",
  },
  {
    id: "og-pipeline-spoof",
    code: "OG-05",
    title: "HART / Fieldbus Pressure Spoof",
    basis: "research",
    source: "OTCAD Petroleum",
    targets: ["PLC-COMP", "PLC-VLV"],
    targetNodeIds: ["plc-3", "plc-7"],
    mitre: ["T0831"],
    summary: "Injects false low-pressure HART readings so controllers over-drive discharge head.",
  },
  {
    id: "og-colonial-it-ot",
    code: "OG-06",
    title: "IT-to-OT Billing & Dispatch Halt",
    basis: "real-incident",
    source: "Colonial Pipeline (2021)",
    targets: ["ENG-DELTAV", "REF-HIST", "FLARE"],
    targetNodeIds: ["ews-04", "hist", "brk"],
    mitre: ["T0865", "T0814"],
    summary:
      "Controlled simulation of IT/OT boundary compromise forcing precautionary unit depressurization.",
  },
];

export function evaluateOilGasSector(input: {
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
    OIL_GAS_ATTACK_LIBRARY.find((a) => a.id === sectorAttackId) || OIL_GAS_ATTACK_LIBRARY[0];
  const phase = totalTime > 0 ? Math.min(1, Math.max(0, t / totalTime)) : 0;

  const targetIds = spec.targetNodeIds ?? ["plc-3", "plc-7"];
  const allTargetsMitigated =
    targetIds.length > 0 && targetIds.every((id) => isolatedNodes.has(id) || patchedNodes.has(id));

  const compHit =
    (compromisedNodes.has("plc-3") || compromisedNodes.has("cent")) &&
    !isolatedNodes.has("plc-3") &&
    !patchedNodes.has("plc-3");
  const flareHit =
    ((compromisedNodes.has("plc-7") || compromisedNodes.has("brk")) &&
      !isolatedNodes.has("plc-7") &&
      !isolatedNodes.has("brk")) ||
    spec.id === "og-flare-throttle" ||
    spec.id === "og-colonial-it-ot";
  const sisDisarmed =
    (compromisedNodes.has("sis") || spec.id === "og-trisis-sis-bypass") &&
    !isolatedNodes.has("sis") &&
    !patchedNodes.has("sis") &&
    activeIdx >= 0 &&
    t > 0 &&
    !allTargetsMitigated;

  const isMitigated =
    allTargetsMitigated ||
    ((isolatedNodes.has("plc-3") || patchedNodes.has("plc-3")) &&
      (isolatedNodes.has("plc-7") || patchedNodes.has("plc-7") || isolatedNodes.has("brk")));

  const attackLive = activeIdx >= 0 && t > 0 && !isMitigated;
  const factor = attackLive ? Math.max(0.15, phase) * physicsMul : 0;

  let psiDelta = 245;
  let surgeDrop = 21;
  let flareAdd = 42;
  let tempAdd = 48;
  let baseCost = 6.8;

  switch (spec.id) {
    case "og-trisis-sis-bypass":
      psiDelta = 255;
      surgeDrop = 19;
      flareAdd = 38;
      tempAdd = 52;
      baseCost = 8.4;
      break;
    case "og-antisurge-bypass":
      psiDelta = 195;
      surgeDrop = 24;
      flareAdd = 32;
      tempAdd = 39;
      baseCost = 6.9;
      break;
    case "og-flare-throttle":
      psiDelta = 165;
      surgeDrop = 12;
      flareAdd = 78;
      tempAdd = 44;
      baseCost = 6.2;
      break;
    case "og-deltav-replay":
      psiDelta = 155;
      surgeDrop = 14;
      flareAdd = 18;
      tempAdd = 34;
      baseCost = 5.4;
      break;
    case "og-pipeline-spoof":
      psiDelta = 215;
      surgeDrop = 16;
      flareAdd = 46;
      tempAdd = 55;
      baseCost = 7.1;
      break;
    case "og-colonial-it-ot":
      psiDelta = -160;
      surgeDrop = -8;
      flareAdd = 82;
      tempAdd = -26;
      baseCost = 8.9;
      break;
  }

  const towerPsi = Number((820 + (compHit || attackLive ? factor * psiDelta : 0)).toFixed(1));
  const surgeMarginPct = Number(
    Math.min(40, Math.max(4, 28 - (compHit || attackLive ? factor * surgeDrop : 0))).toFixed(1),
  );
  const flareFlowMscfd = Number((12 + (flareHit && attackLive ? factor * flareAdd : 0)).toFixed(1));
  const vaporTempC = Number((184 + (attackLive ? factor * tempAdd : 0)).toFixed(1));

  const costM =
    !attackLive && compromisedNodes.size <= 1
      ? Number((0.2 + compromisedNodes.size * 0.08).toFixed(2))
      : Number(
          Math.max(
            0.5,
            baseCost +
              (towerPsi > 1000 ? 3.8 : 0) +
              (sisDisarmed ? 2.9 : 0) -
              actCount * 1.4 -
              isolatedNodes.size * 0.6,
          ).toFixed(2),
        );

  const series: SectorSeriesPoint[] = [];
  for (let i = 0; i < 24; i++) {
    const stepT = Math.round((i / 23) * Math.max(60, totalTime));
    const p = stepT <= t && attackLive ? (stepT / Math.max(1, t)) * factor : 0;
    const wave = spec.id === "og-antisurge-bypass" && p > 0 ? Math.sin(i * 1.1) * 18 * p : 0;
    series.push({
      tSec: stepT,
      primary: Number((820 + p * psiDelta + wave).toFixed(1)),
      secondary: Number(Math.min(40, Math.max(4, 28 - p * surgeDrop)).toFixed(1)),
      anomalyScore: Number(
        Math.min(0.98, 0.03 + p * (spec.id === "og-deltav-replay" ? 0.92 : 0.85)).toFixed(2),
      ),
    });
  }

  return {
    sector: "oil-gas",
    attackId: spec.id,
    attackCode: spec.code,
    attackTitle: spec.title,
    attackSource: spec.source,
    scopingReason: !attackLive
      ? isMitigated
        ? "AIR-GAP / PATCH ACTIVE → TOWER T-A RECOVERING TO 820 PSI"
        : "PRE-ATTACK STANDBY → REFINERY DELTA-12 NOMINAL (820 PSI)"
      : `ACTIVE [${spec.code}] ${spec.title} · SIS-OG ${sisDisarmed ? "DISARMED" : "ARMED"}`,
    isMitigated,
    isAttackActive: attackLive,
    costM,
    gauges: [
      { label: "TOWER T-A", unit: "psi", value: towerPsi, min: 600, max: 1150, crit: 1000 },
      {
        label: "SURGE MARGIN",
        unit: "%",
        value: surgeMarginPct,
        min: 0,
        max: 40,
        crit: 10,
        invert: true,
      },
      { label: "FLARE FLOW", unit: "MSCFD", value: flareFlowMscfd, min: 0, max: 100, crit: 45 },
    ],
    subKpis: [
      { label: "VAPOR TEMP", value: `${vaporTempC}°C`, alarm: vaporTempC >= 215 },
      { label: "SIS-OG SIL3", value: sisDisarmed ? "DISARMED" : "ARMED", alarm: sisDisarmed },
      {
        label: spec.id === "og-deltav-replay" ? "HMI TREND" : "FLARE HEADER",
        value:
          spec.id === "og-deltav-replay" && attackLive
            ? "REPLAY FROZEN"
            : flareHit && attackLive
              ? "THROTTLED"
              : "NOMINAL",
        alarm: (spec.id === "og-deltav-replay" || flareHit) && attackLive,
      },
      { label: "UNIT COST", value: `$${costM.toFixed(1)}M`, alarm: costM > 5 },
    ],
    primarySeriesLabel: "TOWER PRESSURE (psi)",
    secondarySeriesLabel: "SURGE MARGIN (%)",
    series,
  };
}
