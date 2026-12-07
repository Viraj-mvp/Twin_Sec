import type { SectorAttackSpec, SectorDomainTelemetry, SectorSeriesPoint } from "@/sectors/types";

export const MANUFACTURING_ATTACK_LIBRARY: SectorAttackSpec[] = [
  {
    id: "mfg-vision-poisoning",
    code: "MF-01",
    title: "Cognex Vision Classifier Swap (MISFIRE)",
    basis: "research",
    source: "Smart Factory Vision QA Study",
    targets: ["VIS-CTL", "REJECT"],
    targetNodeIds: ["plc-3", "brk"],
    mitre: ["T0831", "T0856"],
    summary:
      "Swaps defect classifier weights mid-shift so cracked castings pass inspection onto outbound pallets.",
  },
  {
    id: "mfg-robot-torque-drift",
    code: "MF-02",
    title: "FANUC Assembly Torque Pattern Drift",
    basis: "research",
    source: "Robotic Cell Integrity Benchmark",
    targets: ["PLC-LINE", "ROBOT-4"],
    targetNodeIds: ["plc-7", "cent"],
    mitre: ["T0836", "T0855"],
    summary: "Walks robotic fastener torque out of spec while cycle time remains normal.",
  },
  {
    id: "mfg-profinet-spoof",
    code: "MF-03",
    title: "PROFINET I/O Conveyor Speed Spoof",
    basis: "research",
    source: "PROFINET Security Profile",
    targets: ["PLC-LINE", "PN-SW1"],
    targetNodeIds: ["plc-7", "switch-a"],
    mitre: ["T0831"],
    summary: "Desynchronizes conveyor encoder speed against robotic pick-and-place timing.",
  },
  {
    id: "mfg-safety-curtain",
    code: "MF-04",
    title: "Safety Light-Curtain & E-Stop Bypass",
    basis: "research",
    source: "PILZ Safety Relay Study",
    targets: ["SAFE-L", "ROBOT-4"],
    targetNodeIds: ["sis", "cent"],
    mitre: ["T0837"],
    summary: "Forces safety relay SAFE-L bypass during high-speed robotic cell operation.",
  },
  {
    id: "mfg-mes-ransomware",
    code: "MF-05",
    title: "MES-to-PLC Production Line Halt",
    basis: "real-incident",
    source: "Industrial Ransomware Benchmarks",
    targets: ["MES-DEV", "PLC-LINE"],
    targetNodeIds: ["ews-04", "plc-7"],
    mitre: ["T0814", "T0803"],
    summary: "Encrypts recipe server and stalls Line-A assembly cells.",
  },
  {
    id: "mfg-stuxnet-drive-freq",
    code: "MF-06",
    title: "VFD Spindle Frequency Manipulation",
    basis: "real-incident",
    source: "Stuxnet-Class VFD Resonance",
    targets: ["PLC-LINE", "ROBOT-4"],
    targetNodeIds: ["plc-7", "cent"],
    mitre: ["T0839", "T0828"],
    summary:
      "Oscillates motor drive frequencies beyond mechanical tolerance while HMI shows nominal.",
  },
];

export function evaluateManufacturingSector(input: {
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
    MANUFACTURING_ATTACK_LIBRARY.find((a) => a.id === sectorAttackId) ||
    MANUFACTURING_ATTACK_LIBRARY[0];
  const phase = totalTime > 0 ? Math.min(1, Math.max(0, t / totalTime)) : 0;

  const targetIds = spec.targetNodeIds ?? ["plc-3", "plc-7"];
  const allTargetsMitigated =
    targetIds.length > 0 && targetIds.every((id) => isolatedNodes.has(id) || patchedNodes.has(id));

  const visHit =
    ((compromisedNodes.has("plc-3") || compromisedNodes.has("cent")) &&
      !isolatedNodes.has("plc-3") &&
      !patchedNodes.has("plc-3")) ||
    spec.id === "mfg-vision-poisoning";
  const lineHit =
    ((compromisedNodes.has("plc-7") || compromisedNodes.has("brk")) &&
      !isolatedNodes.has("plc-7") &&
      !isolatedNodes.has("brk")) ||
    spec.id !== "mfg-vision-poisoning";
  const isMitigated =
    allTargetsMitigated ||
    ((isolatedNodes.has("plc-3") || patchedNodes.has("plc-3")) &&
      (isolatedNodes.has("plc-7") || patchedNodes.has("plc-7") || isolatedNodes.has("brk")));

  const attackLive = activeIdx >= 0 && t > 0 && !isMitigated;
  const safetyBypassed =
    (compromisedNodes.has("sis") || spec.id === "mfg-safety-curtain") &&
    !isolatedNodes.has("sis") &&
    !patchedNodes.has("sis") &&
    attackLive;
  const factor = attackLive ? Math.max(0.15, phase) * physicsMul : 0;

  let defectAdd = 8.6;
  let torqueAdd = 1.8;
  let conveyorDelta = 8;
  let cycleDelta = -12;
  let baseCost = 2.4;

  switch (spec.id) {
    case "mfg-vision-poisoning":
      defectAdd = 9.4;
      torqueAdd = 1.2;
      conveyorDelta = 4;
      cycleDelta = -8;
      baseCost = 2.8;
      break;
    case "mfg-robot-torque-drift":
      defectAdd = 3.2;
      torqueAdd = 15.2;
      conveyorDelta = 6;
      cycleDelta = -5;
      baseCost = 3.1;
      break;
    case "mfg-profinet-spoof":
      defectAdd = 4.4;
      torqueAdd = 6.8;
      conveyorDelta = 68;
      cycleDelta = -115;
      baseCost = 2.9;
      break;
    case "mfg-safety-curtain":
      defectAdd = 2.6;
      torqueAdd = 5.5;
      conveyorDelta = 42;
      cycleDelta = -70;
      baseCost = 3.6;
      break;
    case "mfg-mes-ransomware":
      defectAdd = -0.4;
      torqueAdd = -0.5;
      conveyorDelta = -120;
      cycleDelta = 579;
      baseCost = 6.4;
      break;
    case "mfg-stuxnet-drive-freq":
      defectAdd = 4.8;
      torqueAdd = 11.5;
      conveyorDelta = 45;
      cycleDelta = -85;
      baseCost = 3.9;
      break;
  }

  const defectRatePct = Number(
    Math.max(0, 0.4 + (visHit || attackLive ? factor * defectAdd : 0)).toFixed(2),
  );
  const torqueDriftNm = Number(
    Math.max(0, 0.5 + (lineHit || attackLive ? factor * torqueAdd : 0)).toFixed(1),
  );
  const conveyorRpm = Number(
    Math.max(0, 120 + (attackLive ? factor * conveyorDelta : 0)).toFixed(0),
  );
  const cycleTimeMs = Number(
    Math.max(220, 420 + (attackLive ? factor * cycleDelta : 0)).toFixed(0),
  );

  const costM =
    !attackLive && compromisedNodes.size <= 1
      ? Number((0.15 + compromisedNodes.size * 0.05).toFixed(2))
      : Number(
          Math.max(
            0.35,
            baseCost +
              defectRatePct * 0.48 +
              torqueDriftNm * 0.14 +
              (safetyBypassed ? 1.8 : 0) -
              actCount * 0.9 -
              isolatedNodes.size * 0.35,
          ).toFixed(2),
        );

  const series: SectorSeriesPoint[] = [];
  for (let i = 0; i < 24; i++) {
    const stepT = Math.round((i / 23) * Math.max(60, totalTime));
    const p = stepT <= t && attackLive ? (stepT / Math.max(1, t)) * factor : 0;
    const freqWave =
      spec.id === "mfg-stuxnet-drive-freq" && p > 0 ? Math.sin(i * 1.4) * 2.4 * p : 0;
    series.push({
      tSec: stepT,
      primary: Number(Math.max(0, 0.4 + p * defectAdd).toFixed(2)),
      secondary: Number(Math.max(0, 0.5 + p * torqueAdd + freqWave).toFixed(1)),
      anomalyScore: Number(Math.min(0.98, 0.02 + p * 0.88).toFixed(2)),
    });
  }

  return {
    sector: "manufacturing",
    attackId: spec.id,
    attackCode: spec.code,
    attackTitle: spec.title,
    attackSource: spec.source,
    scopingReason: !attackLive
      ? isMitigated
        ? "LINE-A CONTAINED → DEFECT ESCAPE RETURNING TO 0.4%"
        : "PRE-ATTACK STANDBY → SMART FACTORY LINE-A NOMINAL"
      : `ACTIVE [${spec.code}] ${spec.title} · SAFE-L ${safetyBypassed ? "BYPASSED" : "ARMED"}`,
    isMitigated,
    isAttackActive: attackLive,
    costM,
    gauges: [
      { label: "DEFECT ESCAPE", unit: "%", value: defectRatePct, min: 0, max: 12, crit: 2.5 },
      { label: "TORQUE DRIFT", unit: "Nm", value: torqueDriftNm, min: 0, max: 20, crit: 6.0 },
      { label: "CONVEYOR", unit: "rpm", value: conveyorRpm, min: 0, max: 200, crit: 155 },
    ],
    subKpis: [
      {
        label: "CYCLE TIME",
        value: spec.id === "mfg-mes-ransomware" && attackLive ? "HALTED" : `${cycleTimeMs} ms`,
        alarm: cycleTimeMs < 360 || (spec.id === "mfg-mes-ransomware" && attackLive),
      },
      {
        label: "SAFE-L CURTAIN",
        value: safetyBypassed ? "BYPASSED" : "ARMED",
        alarm: safetyBypassed,
      },
      {
        label: "REJECT GATE",
        value: visHit && attackLive && spec.id === "mfg-vision-poisoning" ? "BLINDED" : "ACTIVE",
        alarm: visHit && attackLive && spec.id === "mfg-vision-poisoning",
      },
      { label: "RECALL COST", value: `$${costM.toFixed(1)}M`, alarm: costM > 3.5 },
    ],
    primarySeriesLabel: "DEFECT ESCAPE (%)",
    secondarySeriesLabel: "TORQUE DRIFT (Nm)",
    series,
  };
}
