import {
  RICSEL21_SCADA_PROFILES,
  TUD_SUBSTATION_TRACES,
  type PowerBenchmarkScenarioId,
  type RicsScenarioProfile,
  type TudScenarioTrace,
} from "./benchmark-data";
import { getPowerAttackById } from "./attack-library";

export interface PowerDatasetScopeInput {
  t: number;
  totalTime: number;
  activeIdx: number;
  compromisedNodes: Set<string>;
  isolatedNodes: Set<string>;
  patchedNodes: Set<string>;
  controllerOverrides?: Record<string, { param: string; value: number }>;
  physicsMul?: number;
  manualScenarioId?: PowerBenchmarkScenarioId | "auto";
  powerAttackId?: string;
}

export interface PowerScopedFrame {
  tSec: number;
  vRmsKv: number;
  iRmsA: number;
  cbClosed: boolean;
  faultActive: boolean;
  iedTrip: boolean;
  viedTrip: boolean;
  iec104Anomaly: number;
}

export interface PowerDatasetScopeResult {
  tudTrace: TudScenarioTrace;
  ricsProfile: RicsScenarioProfile;
  scopingReason: string;
  isMitigated: boolean;
  liveFrames: PowerScopedFrame[];
  currentFrame: PowerScopedFrame;
}

export function scopePowerDatasetFrame(input: PowerDatasetScopeInput): PowerDatasetScopeResult {
  const {
    t,
    totalTime,
    activeIdx,
    compromisedNodes,
    isolatedNodes,
    patchedNodes,
    controllerOverrides = {},
    physicsMul = 1,
    manualScenarioId = "auto",
    powerAttackId,
  } = input;

  const plc3Active =
    compromisedNodes.has("plc-3") && !isolatedNodes.has("plc-3") && !patchedNodes.has("plc-3");
  const plc7Active =
    compromisedNodes.has("plc-7") && !isolatedNodes.has("plc-7") && !patchedNodes.has("plc-7");
  const brkActive =
    compromisedNodes.has("brk") && !isolatedNodes.has("brk") && !patchedNodes.has("brk");
  const sisActive =
    compromisedNodes.has("sis") && !isolatedNodes.has("sis") && !patchedNodes.has("sis");
  const itDmzActive =
    (compromisedNodes.has("ews-04") ||
      compromisedNodes.has("hist") ||
      compromisedNodes.has("switch-a")) &&
    !isolatedNodes.has("ews-04");

  const hasOverride = Object.keys(controllerOverrides).length > 0;
  const attackStarted = activeIdx >= 0 && t > 0;

  let targetTudId = "tud-baseline";
  let targetRicsId = "rics-baseline";
  let scopingReason = "PRE-ATTACK STANDBY → SCOPED TO TUD BASELINE + RICSEL21 BASELINE";
  let isMitigated = false;

  if (manualScenarioId !== "auto") {
    targetTudId = manualScenarioId.startsWith("tud-") ? manualScenarioId : "tud-goose-injection";
    targetRicsId = manualScenarioId.startsWith("rics-")
      ? manualScenarioId
      : "rics-s8-altered-breaker-ioas";
    scopingReason = `MANUAL PIN OVERRIDE → INSPECTING ${manualScenarioId.toUpperCase()}`;
  } else if (!attackStarted) {
    scopingReason = "PRE-ATTACK STANDBY → SCOPED TO TUD BASELINE + RICSEL21 BASELINE";
  } else if (powerAttackId && !plc7Active && !plc3Active && !brkActive && !sisActive) {
    const chosen = getPowerAttackById(powerAttackId);
    targetTudId = chosen.tudScenarioId;
    targetRicsId = chosen.ricsScenarioId;
    scopingReason = `GRAPH-SCOPED [${chosen.code}] ${chosen.title} (${chosen.source})`;
  } else if (plc7Active || brkActive) {
    targetTudId = "tud-goose-injection";
    targetRicsId = "rics-s8-altered-breaker-ioas";
    scopingReason =
      "PLC-7 / BRK-33B COMPROMISED & UNISOLATED → SCOPED TO TUD GOOSE INJECTION + RICSEL21 S8 (BREAKER IOAs)";
  } else if (plc3Active) {
    targetTudId = "tud-sv-injection";
    targetRicsId = "rics-s6-altered-measurements1";
    scopingReason =
      "PLC-3 GOVERNOR COMPROMISED → SCOPED TO TUD SV INJECTION + RICSEL21 S6 (MEASUREMENT TAMPERING)";
  } else if (sisActive) {
    targetTudId = "tud-resource-exhaustion";
    targetRicsId = "rics-s1-dos-drop-all";
    scopingReason =
      "SIS PROTECTION DEGRADED → SCOPED TO TUD RESOURCE EXHAUSTION + RICSEL21 S1 (DoS DROP-ALL)";
  } else if (itDmzActive && isolatedNodes.size === 0 && patchedNodes.size === 0) {
    targetTudId = "tud-reconnaissance";
    targetRicsId = "rics-s5-altered-sequencenumber";
    scopingReason =
      "IT/DMZ RECON ACTIVE → SCOPED TO TUD RECONNAISSANCE + RICSEL21 S5 (SEQUENCE ANOMALY)";
  } else {
    isMitigated = true;
    scopingReason =
      "AIR-GAP / PATCH MITIGATION ACTIVE → RECOVERING TO TUD BASELINE + RICSEL21 BASELINE";
  }

  const tudTrace =
    TUD_SUBSTATION_TRACES.find((tr) => tr.id === targetTudId) || TUD_SUBSTATION_TRACES[0];
  const ricsProfile =
    RICSEL21_SCADA_PROFILES.find((rp) => rp.id === targetRicsId) || RICSEL21_SCADA_PROFILES[0];

  const ratio = totalTime > 0 ? Math.max(0, Math.min(1, t / totalTime)) : 0;
  const maxCursor = Math.max(
    1,
    Math.min(tudTrace.points.length - 1, Math.round(ratio * (tudTrace.points.length - 1))),
  );

  const liveFrames: PowerScopedFrame[] = tudTrace.points.slice(0, maxCursor + 1).map((pt, idx) => {
    const recoveryScale = isMitigated || hasOverride ? 0.15 : Math.min(1.25, physicsMul);
    const baselinePt = TUD_SUBSTATION_TRACES[0]?.points[idx] || pt;
    const vRmsKv = Number(
      (baselinePt.vRmsKv + (pt.vRmsKv - baselinePt.vRmsKv) * recoveryScale).toFixed(2),
    );
    const iRmsA = Number(
      (baselinePt.iRmsA + (pt.iRmsA - baselinePt.iRmsA) * recoveryScale).toFixed(3),
    );
    const cbClosed = isMitigated || hasOverride ? true : pt.cbClosed;
    const iec104Anomaly =
      !attackStarted || isMitigated
        ? 0.02
        : Number(
            Math.min(
              0.98,
              (ricsProfile.id === "rics-baseline" ? 0.05 : 0.72) * Math.min(1.2, 0.4 + ratio * 0.8),
            ).toFixed(2),
          );

    return {
      tSec: pt.tSec,
      vRmsKv,
      iRmsA,
      cbClosed,
      faultActive: pt.faultActive,
      iedTrip: isMitigated ? false : pt.iedTrip,
      viedTrip: isMitigated ? false : pt.viedTrip,
      iec104Anomaly,
    };
  });

  const currentFrame = liveFrames[liveFrames.length - 1] || {
    tSec: 0,
    vRmsKv: 199.19,
    iRmsA: 0.351,
    cbClosed: true,
    faultActive: false,
    iedTrip: false,
    viedTrip: false,
    iec104Anomaly: 0.02,
  };

  return {
    tudTrace,
    ricsProfile,
    scopingReason,
    isMitigated,
    liveFrames,
    currentFrame,
  };
}

export function buildPowerScopedCsv(
  frames: PowerScopedFrame[],
  tudId: string,
  ricsId: string,
): string {
  const header = [
    "t_sec",
    "tud_scenario",
    "rics_scenario",
    "v_rms_kv",
    "i_rms_a",
    "cb1_closed",
    "fault_active",
    "ied_trip",
    "vied_trip",
    "iec104_anomaly",
  ].join(",");

  const rows = frames.map((f) =>
    [
      f.tSec,
      tudId,
      ricsId,
      f.vRmsKv,
      f.iRmsA,
      f.cbClosed ? 1 : 0,
      f.faultActive ? 1 : 0,
      f.iedTrip ? 1 : 0,
      f.viedTrip ? 1 : 0,
      f.iec104Anomaly,
    ].join(","),
  );
  return [header, ...rows].join("\n");
}
