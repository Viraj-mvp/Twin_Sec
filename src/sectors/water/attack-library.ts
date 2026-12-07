import type { AttackPrimitive } from "./attack-primitives";

export interface WaterAttackSpec {
  id: string;
  code: string;
  title: string;
  basis: "research" | "real-incident";
  source: string;
  historicalIncident: string | null;
  attackClass: string;
  targets: string[];
  primitives: AttackPrimitive[];
  processImpact: string[];
  mitre: string[];
  summary: string;
}

export const WATER_ATTACK_LIBRARY: WaterAttackSpec[] = [
  {
    id: "water-swat-level-spoof",
    code: "W-01",
    title: "False Tank-Level Sensor (LIT101)",
    basis: "research",
    source: "SWaT (iTrust SUTD)",
    historicalIncident: null,
    attackClass: "sensor-manipulation",
    targets: ["tank.level"],
    primitives: [
      { type: "spoofSensor", target: "tankLevel", mode: "LOW", value: 18 },
      { type: "overrideActuator", target: "intakePump", mode: "FORCE_ON" },
    ],
    processImpact: ["tank-overflow", "plc-false-low-level"],
    mitre: ["T0831", "T0856"],
    summary:
      "Spoofs LIT101 low so PLC keeps filling the settling tank while actual level climbs toward overflow.",
  },
  {
    id: "water-swat-flow-spoof",
    code: "W-02",
    title: "False Flow Sensor (FIT101 Dry-Run)",
    basis: "research",
    source: "SWaT (iTrust SUTD)",
    historicalIncident: null,
    attackClass: "sensor-manipulation",
    targets: ["intake.flow", "pump.p101"],
    primitives: [
      { type: "spoofSensor", target: "intakeFlow", mode: "HIGH", value: 320 },
      { type: "overrideActuator", target: "inletValve", mode: "FORCE_CLOSED" },
    ],
    processImpact: ["dry-running", "pump-stress"],
    mitre: ["T0856", "T0831"],
    summary:
      "Reports nominal flow to PLC while inlet valve is closed, inducing physical dry-running stress.",
  },
  {
    id: "water-swat-pump-stress",
    code: "W-03",
    title: "Pump Manipulation (P101 Dry-Run Wear)",
    basis: "research",
    source: "SWaT (iTrust SUTD)",
    historicalIncident: null,
    attackClass: "actuator-manipulation",
    targets: ["pump.p101"],
    primitives: [
      { type: "overrideActuator", target: "intakePump", mode: "FORCE_ON" },
      { type: "overrideActuator", target: "inletValve", mode: "FORCE_CLOSED" },
    ],
    processImpact: ["pump-overheating", "equipment-degraded"],
    mitre: ["T0855", "T0879"],
    summary:
      "Forces intake pump ON under depleted tank/closed inlet conditions, driving pumpStress toward DEGRADED.",
  },
  {
    id: "water-swat-valve-manip",
    code: "W-04",
    title: "Motorized Valve Manipulation (MV101)",
    basis: "research",
    source: "SWaT / WADI",
    historicalIncident: null,
    attackClass: "actuator-manipulation",
    targets: ["valve.mv101", "tank.level"],
    primitives: [{ type: "overrideActuator", target: "inletValve", mode: "FORCE_OPEN" }],
    processImpact: ["tank-overflow", "hydraulic-surge"],
    mitre: ["T0855"],
    summary:
      "Forces motorized inlet valve MV101 open continuously, letting ODE mass-balance drive tank overflow.",
  },
  {
    id: "water-swat-multipoint",
    code: "W-05",
    title: "Multi-Point Sensor + Actuator (LIT101+FIT101+MV101)",
    basis: "research",
    source: "SWaT Single-Stage Multipoint",
    historicalIncident: null,
    attackClass: "multipoint-attack",
    targets: ["tank.level", "intake.flow", "valve.mv101"],
    primitives: [
      { type: "spoofSensor", target: "tankLevel", mode: "LOW", value: 24 },
      { type: "spoofSensor", target: "intakeFlow", mode: "STUCK", value: 299 },
      { type: "overrideActuator", target: "inletValve", mode: "FORCE_OPEN" },
    ],
    processImpact: ["stealth-overflow", "cross-sensor-masking"],
    mitre: ["T0831", "T0855", "T0856"],
    summary:
      "Coordinates level, flow, and valve manipulation simultaneously to defeat single-sensor checks.",
  },
  {
    id: "water-ciss-chem-dosing",
    code: "W-06",
    title: "Chemical Dosing Manipulation (NaOCl → pH)",
    basis: "research",
    source: "SWaT / WADI / CISS2021-OL",
    historicalIncident: null,
    attackClass: "chemical-dosing",
    targets: ["dosing.valve", "water.chlorine", "water.ph"],
    primitives: [
      { type: "overrideActuator", target: "dosingValve", mode: "FORCE_OPEN", value: 96 },
    ],
    processImpact: ["chlorine-overdose", "ph-alkaline-shift"],
    mitre: ["T0836", "T0855"],
    summary:
      "Walks chemical dosing valve open so chlorine concentration and water pH rise causally above WHO limits.",
  },
  {
    id: "water-wadi-sensor-replay",
    code: "W-07",
    title: "Sensor Replay Attack (Normal Window Spoof)",
    basis: "research",
    source: "WADI (iTrust SUTD)",
    historicalIncident: null,
    attackClass: "replay-attack",
    targets: ["tank.level", "intake.flow", "water.chlorine"],
    primitives: [
      { type: "overrideActuator", target: "dosingValve", mode: "FORCE_OPEN", value: 82 },
      {
        type: "replayTelemetry",
        targets: ["tankLevel", "intakeFlow", "chlorine"],
        offsetPhase: 0.1,
      },
    ],
    processImpact: ["hidden-deviation", "plausible-hmi-replay"],
    mitre: ["T0856"],
    summary:
      "Replays earlier normal telemetry to SCADA while physical chlorine and tank levels diverge.",
  },
  {
    id: "water-wadi-coord-deception",
    code: "W-08",
    title: "Coordinated Sensor + Actuator Deception",
    basis: "research",
    source: "WADI Cyber-Physical Deception",
    historicalIncident: null,
    attackClass: "coordinated-deception",
    targets: ["pump.dist", "tank.level", "dist.pressure"],
    primitives: [
      { type: "overrideActuator", target: "distPump", mode: "FORCE_ON" },
      { type: "replayTelemetry", targets: ["tankLevel", "distPressure"], offsetPhase: 0.05 },
    ],
    processImpact: ["pressure-excursion", "zero-alarm-hmi"],
    mitre: ["T0855", "T0856"],
    summary:
      "Drives physical distribution pressure excursion while replaying nominal sensor and actuator states.",
  },
  {
    id: "water-s7-plc-memory",
    code: "W-09",
    title: "PLC Input Memory Manipulation (L0→L1)",
    basis: "research",
    source: "Siemens S7-1500 Clean-Water Study",
    historicalIncident: null,
    attackClass: "plc-memory",
    targets: ["plc.io_image", "tank.level"],
    primitives: [
      { type: "corruptPLCInput", register: "tankLevel", spoofedValue: 19 },
      { type: "overrideActuator", target: "intakePump", mode: "FORCE_ON" },
    ],
    processImpact: ["io-image-corruption", "tank-overflow"],
    mitre: ["T0831", "T0836"],
    summary:
      "Physical L0 sensor stays accurate while L1 PLC input memory is overwritten, tricking control logic.",
  },
  {
    id: "water-swat-logic-bomb",
    code: "W-10",
    title: "PLC Logic Modification / Logic Bomb",
    basis: "research",
    source: "SWaT Ladder-Logic Bomb Study",
    historicalIncident: null,
    attackClass: "plc-logic-bomb",
    targets: ["plc.logic", "dosing.valve"],
    primitives: [
      {
        type: "modifyPLCLogic",
        ruleLabel: "IF tankLevel > 65% THEN FORCE_DOSE_95%",
        triggerTankPct: 65,
        maliciousAction: "FORCE_DOSING_HIGH",
      },
      { type: "overrideActuator", target: "dosingValve", mode: "FORCE_OPEN", value: 92 },
    ],
    processImpact: ["persistent-malicious-logic", "conditional-overdose"],
    mitre: ["T0873", "T0839"],
    summary:
      "Injects conditional malicious branch into PLC program (logicIntegrity: LOGIC_BOMB_ARMED).",
  },
  {
    id: "water-ciss-scada-dos",
    code: "W-11",
    title: "SCADA/HMI Manipulation & Control DoS",
    basis: "research",
    source: "CISS2021-OL / SWaT DoS",
    historicalIncident: null,
    attackClass: "scada-dos",
    targets: ["scada.hmi", "ot.comms"],
    primitives: [
      { type: "manipulateSCADA", displayOverrides: { chlorine: 2.95, tankLevel: 65.0 } },
      { type: "degradeCommunication", commsState: "TIMEOUT", latencyMs: 4200 },
      { type: "overrideActuator", target: "dosingValve", mode: "FORCE_OPEN", value: 78 },
    ],
    processImpact: ["field-vs-hmi-split", "delayed-operator-control"],
    mitre: ["T0814", "T0856"],
    summary:
      "Degrades PLC-to-HMI communications to TIMEOUT while spoofing HMI readings (FIELD != OPERATOR).",
  },
  {
    id: "water-ciss-historian",
    code: "W-12",
    title: "Historian Manipulation (DFIR Deception)",
    basis: "research",
    source: "CISS2021-OL Historian Study",
    historicalIncident: null,
    attackClass: "historian-tampering",
    targets: ["historian.db"],
    primitives: [
      { type: "overrideActuator", target: "dosingValve", mode: "FORCE_OPEN", value: 74 },
      {
        type: "corruptHistorian",
        forgedSummary: "NOMINAL BATCH LOGGED (2.95 ppm / 65% LEVEL) — AUDIT TAMPERED",
      },
    ],
    processImpact: ["forensic-evidence-deception"],
    mitre: ["T0872", "T0856"],
    summary:
      "Alters historian records so archived forensic logs contradict real physical & PLC telemetry.",
  },
  {
    id: "water-oldsmar-remote",
    code: "W-13",
    title: "Remote PLC/HMI Compromise (Oldsmar / Unitronics)",
    basis: "real-incident",
    source: "Oldsmar 2021 / CISA AA23-335A",
    historicalIncident: "Oldsmar 2021",
    attackClass: "remote-access",
    targets: ["ews-04", "hmi-11", "dosing.valve"],
    primitives: [
      { type: "compromiseRemoteAccess", entryNode: "ews-04", defaceHmi: true },
      { type: "overrideActuator", target: "dosingValve", mode: "FORCE_OPEN", value: 98 },
    ],
    processImpact: ["unauthorized-dosing-escalation", "hmi-defacement"],
    mitre: ["T0886", "T0855"],
    summary:
      "Controlled simulation derived from documented remote-access HMI/PLC dosing escalation.",
  },
  {
    id: "water-swat-multistage-cascade",
    code: "W-14",
    title: "Cascading Multi-Stage Plant Attack (P1→P4)",
    basis: "research",
    source: "SWaT 6-Stage / CISS",
    historicalIncident: null,
    attackClass: "multistage-cascade",
    targets: ["p1.intake", "p2.dosing", "p3.contact", "p4.distribution", "historian.db"],
    primitives: [
      { type: "spoofSensor", target: "tankLevel", mode: "LOW", value: 21 },
      { type: "overrideActuator", target: "inletValve", mode: "FORCE_OPEN" },
      { type: "overrideActuator", target: "dosingValve", mode: "FORCE_OPEN", value: 90 },
      {
        type: "modifyPLCLogic",
        ruleLabel: "MULTI-STAGE CASCADE INTERLOCK BYPASS",
        triggerTankPct: 60,
        maliciousAction: "SUSTAIN_OVERDOSE",
      },
      { type: "corruptHistorian", forgedSummary: "MULTI-STAGE CASCADE MASKED IN HISTORIAN" },
    ],
    processImpact: ["cross-stage-cascade", "quality-and-hydraulic-failure"],
    mitre: ["T0831", "T0855", "T0873", "T0872"],
    summary:
      "Full P1 intake -> P2 chemical -> P3/P4 distribution cascade with simultaneous 3-truth divergence.",
  },
];

export function getWaterAttackById(id?: string | null): WaterAttackSpec {
  return (
    WATER_ATTACK_LIBRARY.find((a) => a.id === id) ||
    WATER_ATTACK_LIBRARY.find((a) => a.id === "water-oldsmar-remote") ||
    WATER_ATTACK_LIBRARY[0]
  );
}
