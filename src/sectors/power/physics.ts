import type { ChoiceId, Node } from "@/data/scenarios";
import type { PowerPhysicsState } from "@/sectors/types";
import { POWER_PROCESS_PARAMS } from "@/lib/twin/process/PowerGridProcess";
import { scopePowerDatasetFrame } from "./dataset-engine";
import { getPowerAttackById } from "./attack-library";

export interface PowerPhysicsInput {
  t: number;
  totalTime: number;
  activeIdx: number;
  nodes: readonly Node[] | Node[];
  compromisedNodes: Set<string>;
  isolatedNodes: Set<string>;
  patchedNodes: Set<string>;
  choices: Record<string, ChoiceId>;
  physicsMul: number;
  controllerOverrides: Record<string, { param: string; value: number }>;
  powerAttackId?: string;
}

/**
 * Power-specific Value of Lost Load (VoLL) + Turbine/Substation Equipment Damage Cost ($M).
 * Distinct from Water's municipal remediation cost model.
 */
export function computePowerOutageCostM(params: {
  mwShed: number;
  isGeneratorCompromised: boolean;
  isBreakerCompromised: boolean;
  outOfPhaseReclose: boolean;
  actCount: number;
  isolatedCount: number;
  compromisedCount: number;
}): number {
  const {
    mwShed,
    isGeneratorCompromised,
    isBreakerCompromised,
    outOfPhaseReclose,
    actCount,
    isolatedCount,
    compromisedCount,
  } = params;

  if (mwShed === 0 && !isGeneratorCompromised && !isBreakerCompromised) {
    // IT/OT containment only — no turbine or substation equipment damage
    return Number((0.15 + compromisedCount * 0.06).toFixed(2));
  }

  // Base VoLL (~$0.35M per MW shed) + HV substation breaker / relay recovery ($1.8M)
  // + Generator shaft/bearing/Aurora damage ($4.9M if GEN-14MW compromised or out-of-phase)
  const vollCost = mwShed * 0.35;
  const breakerCost = isBreakerCompromised ? 1.8 : 0;
  const generatorDamage = isGeneratorCompromised ? (outOfPhaseReclose ? 5.1 : 3.4) : 0;
  const mitigationSavings = actCount * 1.15 + isolatedCount * 0.45;

  return Number(
    Math.max(0.45, vollCost + breakerCost + generatorDamage - mitigationSavings).toFixed(2),
  );
}

/**
 * Pure Power-native cyber-physical evaluator (zero dependency on HAI water/boiler curves).
 * Models synchronous generator swing dynamics + 330kV substation PMU/relay/breaker states.
 * Guarantees nominal green baseline prior to attack onset and clean recovery once mitigated.
 */
export function evaluatePowerSectorPhysics(input: PowerPhysicsInput): PowerPhysicsState {
  const {
    t,
    totalTime,
    activeIdx,
    nodes,
    compromisedNodes,
    isolatedNodes,
    patchedNodes,
    physicsMul,
    controllerOverrides,
    powerAttackId,
  } = input;

  const spec = getPowerAttackById(powerAttackId);
  const P = POWER_PROCESS_PARAMS;
  const phase = totalTime > 0 ? Math.min(1, Math.max(0, t / totalTime)) : 0;

  let overrideFreq: number | null = null;
  let overrideBearing: number | null = null;
  let overridePressure: number | null = null;
  for (const ov of Object.values(controllerOverrides)) {
    const k = ov.param.toLowerCase();
    if (k.includes("freq") || k.includes("speed") || k.includes("gov")) overrideFreq = ov.value;
    else if (k.includes("temp") || k.includes("bearing")) overrideBearing = ov.value;
    else if (k.includes("press") || k.includes("oil")) overridePressure = ov.value;
  }

  const governorCompromised =
    compromisedNodes.has("plc-3") && !isolatedNodes.has("plc-3") && !patchedNodes.has("plc-3");
  const relayCompromised =
    compromisedNodes.has("plc-7") && !isolatedNodes.has("plc-7") && !patchedNodes.has("plc-7");
  const breakerCompromised =
    compromisedNodes.has("brk") && !isolatedNodes.has("brk") && !patchedNodes.has("brk");
  const generatorCompromised =
    (compromisedNodes.has("cent") ||
      nodes.some((n) => n.ring >= 5 && compromisedNodes.has(n.id) && !isolatedNodes.has(n.id))) &&
    !patchedNodes.has("cent");

  const attackStarted = activeIdx >= 0 && t > 0;

  // 1. Grid / Rotor Frequency (Hz) & RoCoF (Hz/s)
  let frequencyHz: number = P.f0;
  let rocofHzPerSec = 0;
  const isGovernorAttack =
    spec.id === "power-gov-overspeed" ||
    spec.id === "power-msu-pmu-fdi" ||
    spec.id === "power-ukraine-industroyer";
  if (overrideFreq !== null) {
    frequencyHz = overrideFreq;
    rocofHzPerSec = Number(((overrideFreq - P.f0) * 0.15).toFixed(3));
  } else if (attackStarted && (governorCompromised || generatorCompromised || isGovernorAttack)) {
    const freqDrift =
      (governorCompromised || spec.id === "power-gov-overspeed" ? 2.9 : 1.6) * phase * physicsMul;
    frequencyHz = P.f0 + freqDrift;
    rocofHzPerSec = Number((freqDrift * 0.42).toFixed(3));
  }

  // 2. Mechanical vs Electrical Power (MW)
  const isBreakerAttack =
    spec.id === "power-tud-goose-trip" ||
    spec.id === "power-rics-breaker-ioa" ||
    spec.id === "power-ukraine-industroyer";
  const breakerClosed = !(
    attackStarted &&
    (breakerCompromised || (isBreakerAttack && !isolatedNodes.has("brk"))) &&
    phase > 0.55
  );
  const electricalLoadMw = breakerClosed ? P.auxLoadBankMw : 0;
  const mechanicalPowerMw = Number(
    (
      P.auxLoadBankMw +
      (frequencyHz - P.f0) * 4.5 +
      (governorCompromised && attackStarted ? 6.2 * phase * physicsMul : 0)
    ).toFixed(2),
  );

  // 3. Synchrophasor Phase Angle (deg), Bus Voltage (pu/kV), Line Current (A), Reactive Power (MVAr)
  const outOfPhaseReclose =
    attackStarted &&
    ((breakerCompromised && governorCompromised) || spec.id === "power-epic-aurora-reclose") &&
    phase > 0.45;
  const phaseAngleDeg = Number(
    (
      P.nominalPhaseDeg +
      (frequencyHz - P.f0) * 18.5 +
      (outOfPhaseReclose ? 42.0 * phase * physicsMul : 0)
    ).toFixed(1),
  );

  const freqDelta = Math.abs(frequencyHz - P.f0);
  const busVoltagePu = Number(
    Math.max(
      0.72,
      Math.min(
        1.18,
        breakerClosed ? 1.0 - freqDelta * 0.032 - (outOfPhaseReclose ? 0.11 * phase : 0) : 0.84,
      ),
    ).toFixed(3),
  );
  const busVoltageKv = Number((busVoltagePu * P.nominalBusKv).toFixed(1));

  const lineCurrentA = Number(
    (breakerClosed
      ? P.nominalLineCurrentA * (1 + freqDelta * 0.14 + (outOfPhaseReclose ? 0.45 * phase : 0))
      : 0
    ).toFixed(2),
  );

  const reactivePowerMvar = Number(
    (breakerClosed
      ? P.nominalReactiveMvar + Math.abs(1.0 - busVoltagePu) * 45 + (outOfPhaseReclose ? 8.5 : 0)
      : 0.4
    ).toFixed(2),
  );

  // 4. Bearing Temperature (°C) & Hydraulic Oil Pressure (bar)
  let bearingTemperatureC: number = P.nominalBearingTemp;
  if (overrideBearing !== null) {
    bearingTemperatureC = overrideBearing;
  } else if (attackStarted && (generatorCompromised || (governorCompromised && phase > 0.45))) {
    bearingTemperatureC = Number((P.nominalBearingTemp + 38.0 * phase * physicsMul).toFixed(1));
  }

  let feederPressureBar: number = P.nominalOilPressure;
  if (overridePressure !== null) {
    feederPressureBar = overridePressure;
  } else if (attackStarted && (!breakerClosed || breakerCompromised || relayCompromised)) {
    feederPressureBar = Number(
      Math.max(5.8, P.nominalOilPressure - 1.65 * phase * physicsMul).toFixed(2),
    );
  }

  // 5. Protection Relay (IED-REL7) & Real-Time Graph-Scoped TUD/RICSel21 Protocol Anomaly
  const datasetScope = scopePowerDatasetFrame({
    t,
    totalTime,
    activeIdx,
    compromisedNodes,
    isolatedNodes,
    patchedNodes,
    controllerOverrides,
    physicsMul,
    powerAttackId,
  });
  const relayTampered = attackStarted && relayCompromised;
  const relayArmed = !relayTampered && !isolatedNodes.has("plc-7");
  const protocolAnomalyScore = Number(
    Math.min(
      0.98,
      Math.max(
        datasetScope.currentFrame.iec104Anomaly,
        attackStarted
          ? 0.03 +
              (governorCompromised ? 0.34 : 0) +
              (relayCompromised ? 0.32 : 0) +
              (breakerCompromised ? 0.28 : 0)
          : 0.02,
      ),
    ).toFixed(2),
  );

  return {
    frequencyHz: Number(frequencyHz.toFixed(2)),
    rocofHzPerSec,
    mechanicalPowerMw,
    electricalLoadMw,
    busVoltagePu,
    busVoltageKv,
    phaseAngleDeg,
    lineCurrentA,
    reactivePowerMvar,
    bearingTemperatureC,
    feederPressureBar,
    relayArmed,
    relayTampered,
    breakerClosed,
    outOfPhaseReclose,
    protocolAnomalyScore,
    isFrequencyAlarm: frequencyHz >= P.alarmFreqHigh || frequencyHz <= P.alarmFreqLow,
    isRocofAlarm: Math.abs(rocofHzPerSec) >= P.alarmRocofHzPerSec,
    isVoltageAlarm: busVoltagePu < 0.9 || busVoltagePu > 1.1,
    isPhaseAlarm: Math.abs(phaseAngleDeg) >= P.alarmPhaseDeg,
    isCurrentAlarm: lineCurrentA >= P.nominalLineCurrentA * 1.25,
    isBearingAlarm: bearingTemperatureC >= P.alarmTempHigh,
    isPressureAlarm: feederPressureBar <= P.alarmPressureLow,
    isProtocolAlarm: protocolAnomalyScore >= 0.65,
  };
}
