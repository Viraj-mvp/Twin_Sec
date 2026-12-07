export type SensorTarget = "tankLevel" | "intakeFlow" | "distPressure" | "chlorine";
export type ActuatorTarget = "intakePump" | "distPump" | "dosingValve" | "inletValve";

export type AttackPrimitive =
  | {
      type: "spoofSensor";
      target: SensorTarget;
      mode: "HIGH" | "LOW" | "DRIFT" | "STUCK";
      value?: number;
    }
  | {
      type: "overrideActuator";
      target: ActuatorTarget;
      mode: "FORCE_ON" | "FORCE_OFF" | "FORCE_OPEN" | "FORCE_CLOSED";
      value?: number;
    }
  | { type: "freezeSensor"; target: SensorTarget }
  | { type: "driftSensor"; target: SensorTarget; ratePerSec: number }
  | { type: "replayTelemetry"; targets: SensorTarget[]; offsetPhase: number }
  | { type: "corruptPLCInput"; register: SensorTarget; spoofedValue: number }
  | {
      type: "modifyPLCLogic";
      ruleLabel: string;
      triggerTankPct: number;
      maliciousAction: string;
    }
  | { type: "manipulateSCADA"; displayOverrides: Partial<Record<SensorTarget, number>> }
  | {
      type: "degradeCommunication";
      commsState: "DEGRADED" | "TIMEOUT" | "OFFLINE";
      latencyMs: number;
    }
  | { type: "corruptHistorian"; forgedSummary: string }
  | { type: "compromiseRemoteAccess"; entryNode: string; defaceHmi: boolean };

export interface WaterTelemetryPlane {
  tankLevelPct: number;
  intakeFlowM3h: number;
  distPressureBar: number;
  chlorinePpm: number;
  pH: number;
}

export interface WaterThreeTruthsState {
  attackId: string;
  attackTitle: string;
  physical: WaterTelemetryPlane & {
    pumpStress: number;
    equipmentState: "NOMINAL" | "DEGRADED" | "TRIPPED";
  };
  plc: WaterTelemetryPlane & {
    logicIntegrity: "INTACT" | "MODIFIED" | "LOGIC_BOMB_ARMED";
    logicVersion: string;
    commsState: "NORMAL" | "DEGRADED" | "TIMEOUT" | "OFFLINE";
    remoteAccessCompromised: boolean;
  };
  scada: WaterTelemetryPlane & {
    replayingNormalWindow: boolean;
    hmiDefaced: boolean;
  };
  historian: WaterTelemetryPlane & {
    tampered: boolean;
    forgedNote: string | null;
  };
  discrepancies: {
    physicalVsPlc: boolean;
    plcVsScada: boolean;
    scadaVsHistorian: boolean;
    summary: string;
  };
}

export interface WaterAttackCsvRow {
  tSec: number;
  attackId: string;
  physicalTankPct: number;
  plcTankPct: number;
  scadaTankPct: number;
  historianTankPct: number;
  physicalFlowM3h: number;
  plcFlowM3h: number;
  scadaFlowM3h: number;
  physicalChlorinePpm: number;
  plcChlorinePpm: number;
  scadaChlorinePpm: number;
  physicalPH: number;
  pumpStressPct: number;
  equipmentState: string;
  logicIntegrity: string;
  commsState: string;
  divergenceSummary: string;
}

export function formatWaterAttackCsv(rows: WaterAttackCsvRow[]): string {
  const headers = [
    "t_sec",
    "attack_id",
    "physical_tank_pct",
    "plc_tank_pct",
    "scada_tank_pct",
    "historian_tank_pct",
    "physical_flow_m3h",
    "plc_flow_m3h",
    "scada_flow_m3h",
    "physical_chlorine_ppm",
    "plc_chlorine_ppm",
    "scada_chlorine_ppm",
    "physical_ph",
    "pump_stress_pct",
    "equipment_state",
    "logic_integrity",
    "comms_state",
    "divergence_summary",
  ];
  const lines = rows.map((r) =>
    [
      r.tSec,
      r.attackId,
      r.physicalTankPct.toFixed(2),
      r.plcTankPct.toFixed(2),
      r.scadaTankPct.toFixed(2),
      r.historianTankPct.toFixed(2),
      r.physicalFlowM3h.toFixed(1),
      r.plcFlowM3h.toFixed(1),
      r.scadaFlowM3h.toFixed(1),
      r.physicalChlorinePpm.toFixed(2),
      r.plcChlorinePpm.toFixed(2),
      r.scadaChlorinePpm.toFixed(2),
      r.physicalPH.toFixed(2),
      r.pumpStressPct.toFixed(1),
      r.equipmentState,
      r.logicIntegrity,
      r.commsState,
      `"${r.divergenceSummary.replace(/"/g, '""')}"`,
    ].join(","),
  );
  return [headers.join(","), ...lines].join("\n");
}
