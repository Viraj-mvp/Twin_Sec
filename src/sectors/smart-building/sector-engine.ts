import type { SectorAttackSpec, SectorDomainTelemetry, SectorSeriesPoint } from "@/sectors/types";

export const SMART_BUILDING_ATTACK_LIBRARY: SectorAttackSpec[] = [
  {
    id: "sb-bacnet-chiller-kill",
    code: "SB-01",
    title: "BACnet/IP Chiller Disable & MDF Overheat",
    basis: "research",
    source: "BACnet Security Benchmark",
    targets: ["BMS-HVAC", "MDF-04"],
    targetNodeIds: ["plc-3", "cent"],
    mitre: ["T0855", "T0836"],
    summary:
      "Overrides centrifugal chiller setpoints via unauthenticated BACnet/IP, driving server room thermal drift.",
  },
  {
    id: "sb-badge-always-unlock",
    code: "SB-02",
    title: "Card Reader Always-Unlock (03:14 Breach)",
    basis: "research",
    source: "BMS Physical Access Study",
    targets: ["ACS", "SRV-DR"],
    targetNodeIds: ["plc-7", "brk"],
    mitre: ["T0855", "T0859"],
    summary: "Forces floor badge controllers to ALWAYS-UNLOCK on executive & MDF server zones.",
  },
  {
    id: "sb-niagara-replay",
    code: "SB-03",
    title: "Tridium Niagara 4 Trend Spoof",
    basis: "research",
    source: "Smart Building BMS Study",
    targets: ["FAC-HMI", "BMS-HIST"],
    targetNodeIds: ["hmi-11", "hist"],
    mitre: ["T0856"],
    summary: "Reports nominal 21.5°C room telemetry to facilities while MDF climbs past 32°C.",
  },
  {
    id: "sb-damper-lockout",
    code: "SB-04",
    title: "AHU Smoke-Damper & Airflow Lockout",
    basis: "research",
    source: "ASHRAE BMS Threat Model",
    targets: ["BMS-HVAC", "FIRE-P"],
    targetNodeIds: ["plc-3", "sis"],
    mitre: ["T0837", "T0803"],
    summary: "Closes supply dampers on AHU-04, starving airflow across critical tenant floors.",
  },
  {
    id: "sb-thermal-spoof",
    code: "SB-05",
    title: "VAV Zone Sensor Bias Injection",
    basis: "research",
    source: "HVAC Cyber-Physical Lab",
    targets: ["BMS-HVAC"],
    targetNodeIds: ["plc-3"],
    mitre: ["T0831"],
    summary: "Biases return-air thermistor readings -8°C to disable mechanical cooling.",
  },
  {
    id: "sb-bms-ransomware",
    code: "SB-06",
    title: "Building Management Ransomware Lockout",
    basis: "real-incident",
    source: "Target / Enterprise BMS Breach",
    targets: ["BMS-JUMP", "BMS-HVAC", "ACS"],
    targetNodeIds: ["ews-04", "plc-3", "plc-7"],
    mitre: ["T0814", "T0865"],
    summary:
      "Locks out facilities operator workstations while holding doors and chillers in fault state.",
  },
];

export function evaluateSmartBuildingSector(input: {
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
    SMART_BUILDING_ATTACK_LIBRARY.find((a) => a.id === sectorAttackId) ||
    SMART_BUILDING_ATTACK_LIBRARY[0];
  const phase = totalTime > 0 ? Math.min(1, Math.max(0, t / totalTime)) : 0;

  const targetIds = spec.targetNodeIds ?? ["plc-3", "plc-7"];
  const allTargetsMitigated =
    targetIds.length > 0 && targetIds.every((id) => isolatedNodes.has(id) || patchedNodes.has(id));

  const isMitigated =
    allTargetsMitigated ||
    ((isolatedNodes.has("plc-3") || patchedNodes.has("plc-3")) &&
      (isolatedNodes.has("plc-7") || patchedNodes.has("plc-7") || isolatedNodes.has("brk")));

  const attackLive = activeIdx >= 0 && t > 0 && !isMitigated;

  const hvacHit =
    ((compromisedNodes.has("plc-3") || compromisedNodes.has("cent")) &&
      !isolatedNodes.has("plc-3") &&
      !patchedNodes.has("plc-3")) ||
    (attackLive && spec.id !== "sb-badge-always-unlock");
  const accessHit =
    ((compromisedNodes.has("plc-7") || compromisedNodes.has("brk")) &&
      !isolatedNodes.has("plc-7") &&
      !isolatedNodes.has("brk")) ||
    (attackLive && (spec.id === "sb-badge-always-unlock" || spec.id === "sb-bms-ransomware"));
  const damperLock =
    (compromisedNodes.has("sis") || spec.id === "sb-damper-lockout") &&
    !isolatedNodes.has("sis") &&
    !patchedNodes.has("sis") &&
    attackLive;

  const factor = attackLive ? Math.max(0.15, phase) * physicsMul : 0;

  let tempAdd = 16.5;
  let doorCount = 0;
  let chillerDrop = 3.1;
  let airflowDrop = 4500;
  let baseCost = 1.1;

  switch (spec.id) {
    case "sb-bacnet-chiller-kill":
      tempAdd = 16.5;
      doorCount = 0;
      chillerDrop = 3.1;
      airflowDrop = 4500;
      baseCost = 1.4;
      break;
    case "sb-badge-always-unlock":
      tempAdd = 0.6;
      doorCount = 44;
      chillerDrop = 0.2;
      airflowDrop = 800;
      baseCost = 1.6;
      break;
    case "sb-niagara-replay":
      tempAdd = 12.5;
      doorCount = 4;
      chillerDrop = 2.0;
      airflowDrop = 3200;
      baseCost = 1.3;
      break;
    case "sb-damper-lockout":
      tempAdd = 11.0;
      doorCount = 6;
      chillerDrop = 1.8;
      airflowDrop = 12000;
      baseCost = 1.7;
      break;
    case "sb-thermal-spoof":
      tempAdd = 14.0;
      doorCount = 0;
      chillerDrop = 2.4;
      airflowDrop = 6000;
      baseCost = 1.2;
      break;
    case "sb-bms-ransomware":
      tempAdd = 13.5;
      doorCount = 42;
      chillerDrop = 2.8;
      airflowDrop = 11200;
      baseCost = 2.4;
      break;
  }

  const serverTempC = Number((21.5 + (attackLive ? factor * tempAdd : 0)).toFixed(1));
  const unlockedDoors = Number((attackLive ? Math.round(factor * doorCount) : 0).toFixed(0));
  const chillerPressBar = Number(
    Math.max(1.2, 4.6 - (attackLive ? factor * chillerDrop : 0)).toFixed(2),
  );
  const airflowCfm = Number(
    Math.max(1200, 14500 - (attackLive ? factor * airflowDrop : 0)).toFixed(0),
  );

  const costM =
    !attackLive && compromisedNodes.size <= 1
      ? Number((0.1 + compromisedNodes.size * 0.04).toFixed(2))
      : Number(
          Math.max(
            0.25,
            baseCost +
              (serverTempC > 28 ? 1.5 : 0) +
              unlockedDoors * 0.03 -
              actCount * 0.45 -
              isolatedNodes.size * 0.2,
          ).toFixed(2),
        );

  const series: SectorSeriesPoint[] = [];
  for (let i = 0; i < 24; i++) {
    const stepT = Math.round((i / 23) * Math.max(60, totalTime));
    const p = stepT <= t && attackLive ? (stepT / Math.max(1, t)) * factor : 0;
    series.push({
      tSec: stepT,
      primary: Number((21.5 + p * tempAdd).toFixed(1)),
      secondary: Number(Math.round(p * doorCount).toFixed(0)),
      anomalyScore: Number(Math.min(0.98, 0.02 + p * 0.85).toFixed(2)),
    });
  }

  return {
    sector: "smart-building",
    attackId: spec.id,
    attackCode: spec.code,
    attackTitle: spec.title,
    attackSource: spec.source,
    scopingReason: !attackLive
      ? isMitigated
        ? "BMS CONTAINED → MDF COOLING TO 21.5°C & DOORS SECURED"
        : "PRE-ATTACK STANDBY → MIDTOWN-NORTH BMS NOMINAL"
      : `ACTIVE [${spec.code}] ${spec.title} · DOORS UNLOCKED: ${unlockedDoors}`,
    isMitigated,
    isAttackActive: attackLive,
    costM,
    gauges: [
      { label: "MDF TEMP", unit: "°C", value: serverTempC, min: 18, max: 40, crit: 28.0 },
      {
        label: "UNLOCKED DOORS",
        unit: "#",
        value: unlockedDoors,
        min: 0,
        max: 48,
        crit: 6,
        decimals: 0,
      },
      {
        label: "CHILLER LOOP",
        unit: "bar",
        value: chillerPressBar,
        min: 1,
        max: 6,
        crit: 2.2,
        invert: true,
        decimals: 2,
      },
    ],
    subKpis: [
      { label: "AHU AIRFLOW", value: `${airflowCfm} CFM`, alarm: airflowCfm < 6000 || damperLock },
      {
        label: "ACS BADGE",
        value: accessHit && attackLive ? "ALWAYS-OPEN" : "SECURED",
        alarm: accessHit && attackLive,
      },
      {
        label: spec.id === "sb-niagara-replay" ? "NIAGARA TREND" : "BACNET STATE",
        value:
          spec.id === "sb-niagara-replay" && attackLive
            ? "SPOOFED 21.5°C"
            : hvacHit && attackLive
              ? "OVERRIDDEN"
              : "NOMINAL",
        alarm: hvacHit && attackLive,
      },
      { label: "SLA EXPOSURE", value: `$${costM.toFixed(1)}M`, alarm: costM > 2.0 },
    ],
    primarySeriesLabel: "MDF SERVER TEMP (°C)",
    secondarySeriesLabel: "UNLOCKED DOORS (#)",
    series,
  };
}
