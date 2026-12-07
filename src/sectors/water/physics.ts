import type { WaterPhysicsState } from "@/lib/simulation-graph";
import { getWaterAttackById } from "./attack-library";
import type { WaterAttackCsvRow, WaterThreeTruthsState } from "./attack-primitives";

export interface WaterEvaluationInput {
  t: number;
  totalTime: number;
  activeIdx: number;
  compromisedNodes: Set<string>;
  isolatedNodes: Set<string>;
  patchedNodes: Set<string>;
  physicsMul: number;
  controllerOverrides: Record<string, { param: string; value: number }>;
  haiBaseline: {
    chlorinePpm: number;
    pressureBar: number;
  };
  waterAttackId?: string;
}

export interface WaterEvaluationResult {
  waterPhysics: WaterPhysicsState;
  waterTruths: WaterThreeTruthsState;
  chlorinePpm: number;
}

/**
 * Evaluates Water Physical Twin + Cyber/PLC View + Operator/Historian View
 * directly from the active simulation graph, user-selected Water attack profile,
 * and operator mitigations.
 */
export function evaluateWaterSectorPhysics(input: WaterEvaluationInput): WaterEvaluationResult {
  const {
    t,
    totalTime,
    activeIdx,
    compromisedNodes,
    isolatedNodes,
    patchedNodes,
    physicsMul,
    controllerOverrides,
    haiBaseline,
    waterAttackId,
  } = input;

  const spec = getWaterAttackById(waterAttackId);
  const phase = totalTime > 0 ? Math.min(1, Math.max(0, t / totalTime)) : 0;

  let overrideChlorine: number | null = null;
  let overridePressure: number | null = null;
  for (const ov of Object.values(controllerOverrides)) {
    const k = ov.param.toLowerCase();
    if (k.includes("dose") || k.includes("chlorine")) overrideChlorine = ov.value;
    else if (k.includes("press")) overridePressure = ov.value;
  }

  const dosingCompromised = compromisedNodes.has("plc-3") || compromisedNodes.has("cent");
  const pumpCompromised = compromisedNodes.has("plc-7") || compromisedNodes.has("brk");
  const sisDisarmed =
    compromisedNodes.has("sis") && !isolatedNodes.has("sis") && !patchedNodes.has("sis");
  const basinIsolated = isolatedNodes.has("plc-7") || isolatedNodes.has("brk");
  const dosingMitigated =
    isolatedNodes.has("plc-3") ||
    isolatedNodes.has("cent") ||
    patchedNodes.has("plc-3") ||
    patchedNodes.has("cent");

  const attackLive = activeIdx >= 0 && t > 0 && !dosingMitigated;
  const activeFactor = attackLive ? Math.max(0.15, phase) * physicsMul : 0;

  // Determine active primitive flags from the user-selected Water attack spec
  const hasDosingActuator = spec.primitives.some(
    (p) => p.type === "overrideActuator" && p.target === "dosingValve",
  );
  const hasPumpOrValve = spec.primitives.some(
    (p) =>
      p.type === "overrideActuator" &&
      (p.target === "intakePump" || p.target === "inletValve" || p.target === "distPump"),
  );
  const spoofLevel = spec.primitives.find(
    (p) => p.type === "spoofSensor" && p.target === "tankLevel",
  );
  const spoofFlow = spec.primitives.find(
    (p) => p.type === "spoofSensor" && p.target === "intakeFlow",
  );
  const replayPrim = spec.primitives.find((p) => p.type === "replayTelemetry");
  const plcMemPrim = spec.primitives.find((p) => p.type === "corruptPLCInput");
  const logicBombPrim = spec.primitives.find((p) => p.type === "modifyPLCLogic");
  const scadaPrim = spec.primitives.find((p) => p.type === "manipulateSCADA");
  const dosPrim = spec.primitives.find((p) => p.type === "degradeCommunication");
  const historianPrim = spec.primitives.find((p) => p.type === "corruptHistorian");
  const remotePrim = spec.primitives.find((p) => p.type === "compromiseRemoteAccess");

  // 1. PHYSICAL TWIN (Ground Truth)
  let chlorinePpm = haiBaseline.chlorinePpm;
  if (overrideChlorine !== null) {
    chlorinePpm = overrideChlorine;
  } else if ((dosingCompromised || (attackLive && hasDosingActuator)) && !dosingMitigated) {
    chlorinePpm = haiBaseline.chlorinePpm + Math.max(activeFactor, phase * physicsMul) * 5.6;
  }

  const dosingValvePct = Math.max(0, Math.min(100, (chlorinePpm / 2.95) * 22.1));

  const intakeFlowM3h =
    spec.id === "water-swat-flow-spoof" || spec.id === "water-swat-pump-stress"
      ? attackLive
        ? Math.max(0, 299.0 - activeFactor * 280.0)
        : 299.0
      : (pumpCompromised || (attackLive && hasPumpOrValve)) && !basinIsolated
        ? Math.min(500, 299.0 + Math.max(activeFactor, phase * physicsMul) * 140.0)
        : 299.0;

  const distributionFlowM3h = basinIsolated
    ? 120.0
    : pumpCompromised || (attackLive && hasPumpOrValve)
      ? Math.min(450, 292.5 + Math.max(activeFactor, phase * physicsMul) * 157.5)
      : 292.5;

  let settlingTankPct = Math.max(
    10,
    Math.min(98, 65.0 + (intakeFlowM3h - distributionFlowM3h) * 0.08),
  );
  if (attackLive && (spoofLevel || plcMemPrim || spec.id === "water-swat-valve-manip")) {
    settlingTankPct = Math.min(98, 65.0 + activeFactor * 31.0);
  } else if (attackLive && spec.id === "water-swat-pump-stress") {
    settlingTankPct = Math.max(11, 65.0 - activeFactor * 52.0);
  }
  const settlingTankM3 = (settlingTankPct / 100) * 2000;

  const haiBasePressure = Math.max(2.6, Math.min(4.4, haiBaseline.pressureBar + 2.76));
  const distributionPressureBar =
    overridePressure !== null
      ? overridePressure
      : basinIsolated
        ? 2.45
        : pumpCompromised || (attackLive && hasPumpOrValve)
          ? haiBasePressure + Math.max(activeFactor, phase * physicsMul) * 1.9
          : haiBasePressure;

  const physicalPH = Number(
    Math.max(5.5, Math.min(11.5, 7.2 + (chlorinePpm - 2.95) * 0.24)).toFixed(2),
  );

  const isDryRunStress =
    attackLive &&
    (spec.id === "water-swat-pump-stress" ||
      spec.id === "water-swat-flow-spoof" ||
      settlingTankPct < 20 ||
      distributionPressureBar > 6.0);
  const pumpStress = isDryRunStress ? Math.min(100, Number((activeFactor * 92).toFixed(1))) : 0;
  const equipmentState: "NOMINAL" | "DEGRADED" | "TRIPPED" =
    chlorinePpm >= 10.0 || distributionPressureBar >= 7.0
      ? "TRIPPED"
      : pumpStress >= 55
        ? "DEGRADED"
        : "NOMINAL";

  // 2. CYBER / PLC VIEW
  const plcTank =
    attackLive && plcMemPrim && plcMemPrim.register === "tankLevel"
      ? plcMemPrim.spoofedValue
      : attackLive && spoofLevel && "value" in spoofLevel && spoofLevel.value !== undefined
        ? spoofLevel.value
        : settlingTankPct;
  const plcFlow =
    attackLive && spoofFlow && "value" in spoofFlow && spoofFlow.value !== undefined
      ? spoofFlow.value
      : intakeFlowM3h;
  const plcChlorine = chlorinePpm;

  const logicIntegrity: "INTACT" | "MODIFIED" | "LOGIC_BOMB_ARMED" =
    attackLive && logicBombPrim
      ? "LOGIC_BOMB_ARMED"
      : attackLive && remotePrim
        ? "MODIFIED"
        : "INTACT";
  const commsState: "NORMAL" | "DEGRADED" | "TIMEOUT" | "OFFLINE" =
    attackLive && dosPrim ? dosPrim.commsState : "NORMAL";

  // 3. OPERATOR / SCADA & HISTORIAN VIEW
  const replaying = Boolean(attackLive && replayPrim);
  const scadaTank = replaying
    ? 64.8
    : attackLive && scadaPrim?.displayOverrides.tankLevel !== undefined
      ? scadaPrim.displayOverrides.tankLevel
      : plcTank;
  const scadaFlow = replaying ? 299.0 : plcFlow;
  const scadaChlorine = replaying
    ? 2.95
    : attackLive && scadaPrim?.displayOverrides.chlorine !== undefined
      ? scadaPrim.displayOverrides.chlorine
      : plcChlorine;
  const scadaPressure = replaying ? 3.8 : distributionPressureBar;

  const historianTampered = Boolean(attackLive && historianPrim);
  const histTank = historianTampered ? 65.0 : scadaTank;
  const histFlow = historianTampered ? 299.0 : scadaFlow;
  const histChlorine = historianTampered ? 2.95 : scadaChlorine;

  const physicalVsPlc =
    Math.abs(settlingTankPct - plcTank) > 2 || Math.abs(intakeFlowM3h - plcFlow) > 10;
  const plcVsScada =
    Math.abs(plcTank - scadaTank) > 2 || Math.abs(plcChlorine - scadaChlorine) > 0.4 || replaying;
  const scadaVsHistorian = historianTampered;

  const divergenceSummary = !attackLive
    ? "ALL PLANES ALIGNED (Physical = PLC = SCADA = Historian)"
    : [
        physicalVsPlc ? "Physical != PLC" : "Physical == PLC",
        plcVsScada ? "PLC != SCADA" : "PLC == SCADA",
        scadaVsHistorian ? "SCADA != Historian" : "SCADA == Historian",
      ].join(" · ");

  return {
    chlorinePpm,
    waterPhysics: {
      chlorinePpm,
      dosingValvePct,
      settlingTankPct,
      settlingTankM3,
      intakeFlowM3h,
      distributionFlowM3h,
      distributionPressureBar,
      sisArmed: !sisDisarmed,
      isChlorineAlarm: chlorinePpm > 4.0,
      isValveAlarm: dosingValvePct > 50.0,
      isPressureAlarm: distributionPressureBar > 5.5 || distributionPressureBar < 2.2,
      isTankAlarm: settlingTankPct > 90.0 || settlingTankPct < 20.0,
    },
    waterTruths: {
      attackId: spec.id,
      attackTitle: spec.title,
      physical: {
        tankLevelPct: settlingTankPct,
        intakeFlowM3h,
        distPressureBar: distributionPressureBar,
        chlorinePpm,
        pH: physicalPH,
        pumpStress,
        equipmentState,
      },
      plc: {
        tankLevelPct: plcTank,
        intakeFlowM3h: plcFlow,
        distPressureBar: distributionPressureBar,
        chlorinePpm: plcChlorine,
        pH: physicalPH,
        logicIntegrity,
        logicVersion: logicIntegrity === "INTACT" ? "v1.0-golden" : "v1.2-modified",
        commsState,
        remoteAccessCompromised: Boolean(attackLive && remotePrim),
      },
      scada: {
        tankLevelPct: scadaTank,
        intakeFlowM3h: scadaFlow,
        distPressureBar: scadaPressure,
        chlorinePpm: scadaChlorine,
        pH: replaying ? 7.2 : physicalPH,
        replayingNormalWindow: replaying,
        hmiDefaced: Boolean(attackLive && remotePrim?.defaceHmi),
      },
      historian: {
        tankLevelPct: histTank,
        intakeFlowM3h: histFlow,
        distPressureBar: scadaPressure,
        chlorinePpm: histChlorine,
        pH: historianTampered ? 7.2 : physicalPH,
        tampered: historianTampered,
        forgedNote: historianTampered ? historianPrim?.forgedSummary || "TAMPERED" : null,
      },
      discrepancies: {
        physicalVsPlc,
        plcVsScada,
        scadaVsHistorian,
        summary: divergenceSummary,
      },
    },
  };
}

/**
 * Generates a distinct, standalone CSV telemetry series on its own for the selected Water attack
 * directly from the simulation graph parameters.
 */
export function buildWaterAttackCsvSeries(
  baseInput: Omit<WaterEvaluationInput, "t" | "activeIdx">,
  steps = 25,
): WaterAttackCsvRow[] {
  const rows: WaterAttackCsvRow[] = [];
  const total = Math.max(60, baseInput.totalTime);
  for (let i = 0; i < steps; i++) {
    const stepT = Math.round((i / Math.max(1, steps - 1)) * total);
    const res = evaluateWaterSectorPhysics({
      ...baseInput,
      t: stepT,
      activeIdx: stepT > 0 ? 1 : -1,
    });
    const wt = res.waterTruths;
    rows.push({
      tSec: stepT,
      attackId: wt.attackId,
      physicalTankPct: wt.physical.tankLevelPct,
      plcTankPct: wt.plc.tankLevelPct,
      scadaTankPct: wt.scada.tankLevelPct,
      historianTankPct: wt.historian.tankLevelPct,
      physicalFlowM3h: wt.physical.intakeFlowM3h,
      plcFlowM3h: wt.plc.intakeFlowM3h,
      scadaFlowM3h: wt.scada.intakeFlowM3h,
      physicalChlorinePpm: wt.physical.chlorinePpm,
      plcChlorinePpm: wt.plc.chlorinePpm,
      scadaChlorinePpm: wt.scada.chlorinePpm,
      physicalPH: wt.physical.pH,
      pumpStressPct: wt.physical.pumpStress,
      equipmentState: wt.physical.equipmentState,
      logicIntegrity: wt.plc.logicIntegrity,
      commsState: wt.plc.commsState,
      divergenceSummary: wt.discrepancies.summary,
    });
  }
  return rows;
}
