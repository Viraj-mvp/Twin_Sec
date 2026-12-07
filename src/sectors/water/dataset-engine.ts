import { getWaterAttackById, type WaterAttackSpec } from "./attack-library";
import { formatWaterAttackCsv, type WaterThreeTruthsState } from "./attack-primitives";
import { buildWaterAttackCsvSeries, evaluateWaterSectorPhysics } from "./physics";

export interface WaterDatasetScopeInput {
  t: number;
  totalTime: number;
  activeIdx: number;
  compromisedNodes: Set<string>;
  isolatedNodes: Set<string>;
  patchedNodes: Set<string>;
  controllerOverrides?: Record<string, { param: string; value: number }>;
  physicsMul?: number;
  haiBaseline: {
    chlorinePpm: number;
    pressureBar: number;
  };
  waterAttackId?: string;
}

export interface WaterDatasetScopeResult {
  spec: WaterAttackSpec;
  scopingReason: string;
  isMitigated: boolean;
  waterTruths: WaterThreeTruthsState;
  haiAlignedCsv: string;
}

/**
 * Dynamically scopes the Water HAI 23.05 + 14-attack library from live graph state
 * and user actions (isolate, patch, override, or explicit attack selection).
 */
export function scopeWaterDatasetFrame(input: WaterDatasetScopeInput): WaterDatasetScopeResult {
  const {
    t,
    totalTime,
    activeIdx,
    compromisedNodes,
    isolatedNodes,
    patchedNodes,
    controllerOverrides = {},
    physicsMul = 1,
    haiBaseline,
    waterAttackId,
  } = input;

  const plc3Hit =
    compromisedNodes.has("plc-3") && !isolatedNodes.has("plc-3") && !patchedNodes.has("plc-3");
  const plc7Hit =
    compromisedNodes.has("plc-7") && !isolatedNodes.has("plc-7") && !patchedNodes.has("plc-7");
  const sisHit =
    compromisedNodes.has("sis") && !isolatedNodes.has("sis") && !patchedNodes.has("sis");
  const remoteHit =
    (compromisedNodes.has("ews-04") || compromisedNodes.has("hmi-11")) &&
    !isolatedNodes.has("ews-04");

  let resolvedAttackId = waterAttackId;
  let scopingReason = "PRE-ATTACK STANDBY → HAI 23.05 P3 NOMINAL BASELINE";

  if (!resolvedAttackId) {
    if (activeIdx < 0 || t <= 0) {
      resolvedAttackId = "water-oldsmar-remote";
    } else if (sisHit && (plc3Hit || plc7Hit)) {
      resolvedAttackId = "water-swat-multistage-cascade";
      scopingReason = "SIS + L1 COMPROMISED → SCOPED TO MULTI-STAGE CASCADE (P1→P4)";
    } else if (plc7Hit) {
      resolvedAttackId = "water-swat-pump-stress";
      scopingReason = "PLC-7 / PUMP COMPROMISED → SCOPED TO SWaT PUMP DRY-RUN STRESS";
    } else if (plc3Hit) {
      resolvedAttackId = "water-ciss-chem-dosing";
      scopingReason = "PLC-3 DOSING COMPROMISED → SCOPED TO CISS CHEMICAL DOSING DRIFT";
    } else if (remoteHit) {
      resolvedAttackId = "water-oldsmar-remote";
      scopingReason = "EWS-04 / HMI REMOTE ACCESS → SCOPED TO OLDSMAR / UNITRONICS PROFILE";
    } else {
      resolvedAttackId = "water-oldsmar-remote";
      scopingReason = "MITIGATED → RECOVERING TO HAI 23.05 P3 NOMINAL";
    }
  } else {
    const chosen = getWaterAttackById(resolvedAttackId);
    scopingReason =
      activeIdx < 0 || t <= 0
        ? `ARMED [${chosen.code}] · PRE-ATTACK STANDBY (HAI 23.05 BASELINE)`
        : `GRAPH-SCOPED [${chosen.code}] ${chosen.title} (${chosen.source})`;
  }

  const evalRes = evaluateWaterSectorPhysics({
    t,
    totalTime,
    activeIdx,
    compromisedNodes,
    isolatedNodes,
    patchedNodes,
    physicsMul,
    controllerOverrides,
    haiBaseline,
    waterAttackId: resolvedAttackId,
  });

  const isMitigated =
    (isolatedNodes.has("plc-3") || patchedNodes.has("plc-3")) &&
    (isolatedNodes.has("plc-7") || patchedNodes.has("plc-7") || isolatedNodes.has("brk"));

  const csvRows = buildWaterAttackCsvSeries(
    {
      totalTime,
      compromisedNodes,
      isolatedNodes,
      patchedNodes,
      physicsMul,
      controllerOverrides,
      haiBaseline,
      waterAttackId: resolvedAttackId,
    },
    25,
  );

  return {
    spec: getWaterAttackById(resolvedAttackId),
    scopingReason,
    isMitigated,
    waterTruths: evalRes.waterTruths,
    haiAlignedCsv: formatWaterAttackCsv(csvRows),
  };
}
