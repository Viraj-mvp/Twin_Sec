import type { ComponentType } from "react";
import type { ChoiceId, Event, Exercise, ScenarioData, SectorId } from "@/data/scenarios";
import type { SimulationGraphState } from "@/lib/simulation-graph";

export interface PowerPhysicsState {
  frequencyHz: number;
  rocofHzPerSec: number;
  mechanicalPowerMw: number;
  electricalLoadMw: number;
  busVoltagePu: number;
  busVoltageKv: number;
  phaseAngleDeg: number;
  lineCurrentA: number;
  reactivePowerMvar: number;
  bearingTemperatureC: number;
  feederPressureBar: number;
  relayArmed: boolean;
  relayTampered: boolean;
  breakerClosed: boolean;
  outOfPhaseReclose: boolean;
  protocolAnomalyScore: number;
  isFrequencyAlarm: boolean;
  isRocofAlarm: boolean;
  isVoltageAlarm: boolean;
  isPhaseAlarm: boolean;
  isCurrentAlarm: boolean;
  isBearingAlarm: boolean;
  isPressureAlarm: boolean;
  isProtocolAlarm: boolean;
}

export interface SectorAttackSpec {
  id: string;
  code: string;
  title: string;
  basis: "research" | "real-incident";
  source: string;
  targets: string[];
  targetNodeIds?: string[];
  mitre: string[];
  summary: string;
}

export interface SectorGaugeSpec {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  crit: number;
  invert?: boolean;
  decimals?: number;
}

export interface SectorSubKpi {
  label: string;
  value: string;
  alarm?: boolean;
}

export interface SectorSeriesPoint {
  tSec: number;
  primary: number;
  secondary: number;
  anomalyScore: number;
}

export interface SectorDomainTelemetry {
  sector: SectorId;
  attackId: string;
  attackCode: string;
  attackTitle: string;
  attackSource: string;
  scopingReason: string;
  isMitigated: boolean;
  isAttackActive: boolean;
  costM: number;
  gauges: [SectorGaugeSpec, SectorGaugeSpec, SectorGaugeSpec];
  subKpis: [SectorSubKpi, SectorSubKpi, SectorSubKpi, SectorSubKpi];
  primarySeriesLabel: string;
  secondarySeriesLabel: string;
  series: SectorSeriesPoint[];
}

export interface SectorTelemetryProps {
  graphState: SimulationGraphState;
  totalTime?: number;
  compromisedNodes?: Set<string>;
  isolatedNodes?: Set<string>;
  patchedNodes?: Set<string>;
  controllerOverrides?: Record<string, { param: string; value: number }>;
  powerAttackId?: string;
  onSelectPowerAttack?: (attackId: string) => void;
  waterAttackId?: string;
  onSelectWaterAttack?: (attackId: string) => void;
  sectorAttackId?: string;
  onSelectSectorAttack?: (attackId: string) => void;
}

export interface SectorBenchmarkProps {
  onClose: () => void;
  sector: SectorId;
  t: number;
  totalTime: number;
  activeIdx: number;
  activeEvent: Event | null;
  isolatedNodes: Set<string>;
  patchedNodes: Set<string>;
  compromisedNodes: Set<string>;
  choices: Record<string, ChoiceId>;
  graphState?: SimulationGraphState;
  controllerOverrides?: Record<string, { param: string; value: number }>;
  powerAttackId?: string;
  onSelectPowerAttack?: (attackId: string) => void;
  waterAttackId?: string;
  sectorAttackId?: string;
  onSelectSectorAttack?: (attackId: string) => void;
  onApplyAdvisory?: (adv: {
    incidentId: string;
    summary: string;
    primaryTechnique?: { name?: string };
  }) => void;
}

export interface SectorModule {
  id: SectorId;
  label: string;
  benchmarkTabLabel: string;
  getScenarioData: () => ScenarioData;
  getExercise: () => Exercise;
  TelemetryCards?: ComponentType<SectorTelemetryProps>;
  BenchmarkPanel?: ComponentType<SectorBenchmarkProps>;
}
