/**
 * Power Sector Empirical Benchmark Data
 *
 * Grounded in real distilled datasets under dataset/power-grid/:
 * 1. TUD CPPS Digital Substation (TU Delft RTDS + IEC 61850 HIL, DOI 10.5281/zenodo.15371179)
 * 2. RICSel21 (Swedish MSB/FOI IEC 60870-5-104 Power Grid SCADA Testbed)
 * Plus reference profiles from MSU/ORNL (37-event PMU/Relay) & EPIC (iTrust SUTD).
 */

import tudData from "../../../dataset/power-grid/tud-substation-benchmarks.json";
import ricsData from "../../../dataset/power-grid/ricsel21-scada-benchmarks.json";

export type PowerBenchmarkScenarioId =
  | "tud-baseline"
  | "tud-fault"
  | "tud-goose-injection"
  | "tud-sv-injection"
  | "tud-resource-exhaustion"
  | "rics-s8-altered-breaker-ioas"
  | "rics-s6-altered-measurements1"
  | "rics-s5-altered-sequencenumber"
  | "rics-s1-dos-drop-all"
  | "msu-pmu-fdi"
  | "epic-aurora-sync";

export interface PowerBenchmarkScenario {
  id: PowerBenchmarkScenarioId;
  dataset: "TUD CPPS" | "RICSel21" | "MSU/ORNL" | "EPIC iTrust";
  code: string;
  title: string;
  classification: "NORMAL" | "NATURAL_FAULT" | "CYBER_ATTACK";
  mitreId: string;
  protocol: string;
  description: string;
  keySignature: string;
}

export interface TudPoint {
  tSec: number;
  vRmsKv: number;
  iRmsA: number;
  cbClosed: boolean;
  faultActive: boolean;
  iedTrip: boolean;
  viedTrip: boolean;
}

export interface TudScenarioTrace {
  id: string;
  scenario: string;
  sourceFile: string;
  rawRowCount: number;
  points: TudPoint[];
}

export interface RicsScenarioProfile {
  id: string;
  scenario: string;
  csvFileCount: number;
  totalAsduEvents: number;
  avgInterArrivalSec: number;
  maxInterArrivalSec: number;
  sampleAsduStreams: string[];
}

export const TUD_SUBSTATION_TRACES = tudData.scenarios as TudScenarioTrace[];
export const RICSEL21_SCADA_PROFILES = ricsData.scenarios as RicsScenarioProfile[];

export const POWER_BENCHMARK_SCENARIOS: PowerBenchmarkScenario[] = [
  {
    id: "tud-baseline",
    dataset: "TUD CPPS",
    code: "TUD-01",
    title: "Digital Substation Baseline (RTDS)",
    classification: "NORMAL",
    mitreId: "—",
    protocol: "IEC 61850 SV / GOOSE",
    description: "Steady-state 3-phase RTDS substation operation (37,500 HIL samples distilled).",
    keySignature: "Vrms ~199.2 kV, Irms ~0.35 A, CB1 CLOSED, 0 trips",
  },
  {
    id: "tud-fault",
    dataset: "TUD CPPS",
    code: "TUD-02",
    title: "Natural Single-Phase Ground Fault",
    classification: "NATURAL_FAULT",
    mitreId: "N/A (Physical)",
    protocol: "IEC 61850 SV / GOOSE",
    description: "Legitimate physical short-circuit fault cleared by physical & virtual IEDs.",
    keySignature: "FLT_input = 1 + Irms fault surge + coordinated IED & vIED trip",
  },
  {
    id: "tud-goose-injection",
    dataset: "TUD CPPS",
    code: "TUD-03",
    title: "GOOSE Trip Injection (IED vs vIED Split)",
    classification: "CYBER_ATTACK",
    mitreId: "T0855",
    protocol: "IEC 61850 GOOSE",
    description: "Malicious GOOSE frame trips circuit breaker CB1 without physical fault current.",
    keySignature: "CB1 OPEN with FLT_input = 0 (unjustified trip divergence)",
  },
  {
    id: "tud-sv-injection",
    dataset: "TUD CPPS",
    code: "TUD-04",
    title: "Sampled Values (SV) Waveform Injection",
    classification: "CYBER_ATTACK",
    mitreId: "T0831 / T0856",
    protocol: "IEC 61850-9-2 SV",
    description: "Forged SV current/voltage frames induce false overcurrent protection pickup.",
    keySignature: "Injected SV current spike diverges from physical RTDS fault flag",
  },
  {
    id: "tud-resource-exhaustion",
    dataset: "TUD CPPS",
    code: "TUD-05",
    title: "Virtual IED Resource Exhaustion",
    classification: "CYBER_ATTACK",
    mitreId: "T0814",
    protocol: "IEC 61850 MMS / TCP",
    description: "CPU/memory exhaustion degrades virtual IED protection response latency.",
    keySignature: "vIED trip delayed or suppressed relative to physical IED",
  },
  {
    id: "rics-s8-altered-breaker-ioas",
    dataset: "RICSel21",
    code: "S8",
    title: "Altered IEC-104 Breaker IOAs",
    classification: "CYBER_ATTACK",
    mitreId: "T0855",
    protocol: "IEC 60870-5-104",
    description:
      "Rewrites M_DP_TB_1 double-point breaker IOAs (5001–5006) across RTU-to-SCADA link.",
    keySignature: "Unexpected M_DP_TB_1 state transitions on IOA 5004–5006",
  },
  {
    id: "rics-s6-altered-measurements1",
    dataset: "RICSel21",
    code: "S6",
    title: "Altered IEC-104 Measurements (M_ME_NA_1)",
    classification: "CYBER_ATTACK",
    mitreId: "T0831",
    protocol: "IEC 60870-5-104",
    description: "MitM tampering of spontaneous normalized measurand ASDUs (IOA 10002–10010).",
    keySignature: "1,302 ASDU events with anomalous measurement step deltas",
  },
  {
    id: "rics-s5-altered-sequencenumber",
    dataset: "RICSel21",
    code: "S5",
    title: "Altered IEC-104 Sequence Numbers",
    classification: "CYBER_ATTACK",
    mitreId: "T0856",
    protocol: "IEC 60870-5-104",
    description: "Manipulates APCI N(S)/N(R) sequence counters to desynchronize SCADA polling.",
    keySignature: "387 ASDU events with shortened 12.88s inter-arrival & seq gaps",
  },
  {
    id: "rics-s1-dos-drop-all",
    dataset: "RICSel21",
    code: "S1",
    title: "IEC-104 DoS Drop-All Blindness",
    classification: "CYBER_ATTACK",
    mitreId: "T0814 / T0803",
    protocol: "IEC 60870-5-104",
    description: "Drops all RTU telecontrol packets, spiking max inter-arrival gap to 1,516s.",
    keySignature: "Mean inter-arrival rises 18.2s -> 29.7s; telemetry blackout",
  },
  {
    id: "msu-pmu-fdi",
    dataset: "MSU/ORNL",
    code: "EV-31",
    title: "PMU Synchrophasor False Data Injection",
    classification: "CYBER_ATTACK",
    mitreId: "T0831",
    protocol: "IEEE C37.118",
    description: "Spoofed synchrophasor phase-angle stream masks real generator rotor drift.",
    keySignature: "Phase angle residual > 35° vs. local governor frequency RoCoF",
  },
  {
    id: "epic-aurora-sync",
    dataset: "EPIC iTrust",
    code: "SC-01",
    title: "Out-of-Phase Breaker Reclose (Aurora)",
    classification: "CYBER_ATTACK",
    mitreId: "T0855 / T0803",
    protocol: "IEC 61850 / Modbus",
    description: "Rapid open/close cycling of BRK-33B out of synchronism (> 90° phase separation).",
    keySignature: "Phase angle > 90° + severe RoCoF + reactive power surge > 14 MVAr",
  },
];

export interface PowerBenchmarkPoint {
  t: number;
  frequencyHz: number;
  rocofHzPerSec: number;
  busVoltagePu: number;
  phaseAngleDeg: number;
  lineCurrentA: number;
  protocolAnomalyScore: number;
  isAttackActive: boolean;
}

export function buildPowerBenchmarkSeries(params: {
  t: number;
  totalTime: number;
  activeIdx: number;
  compromisedNodes: Set<string>;
  isolatedNodes: Set<string>;
  patchedNodes: Set<string>;
  currentFrequencyHz: number;
  currentPhaseAngleDeg: number;
  currentBusVoltagePu: number;
  currentProtocolAnomaly: number;
}): PowerBenchmarkPoint[] {
  const {
    t,
    totalTime,
    activeIdx,
    compromisedNodes,
    isolatedNodes,
    patchedNodes,
    currentFrequencyHz,
    currentPhaseAngleDeg,
    currentBusVoltagePu,
    currentProtocolAnomaly,
  } = params;

  const hasLiveAttack =
    activeIdx >= 0 &&
    (compromisedNodes.has("plc-3") ||
      compromisedNodes.has("plc-7") ||
      compromisedNodes.has("brk") ||
      compromisedNodes.has("cent"));

  const isMitigated =
    (isolatedNodes.has("plc-3") || patchedNodes.has("plc-3")) &&
    (isolatedNodes.has("plc-7") || patchedNodes.has("plc-7") || isolatedNodes.has("brk"));

  const points: PowerBenchmarkPoint[] = [];
  const count = 32;
  const maxT = Math.max(30, totalTime);

  for (let i = 0; i < count; i++) {
    const sampleT = (i / (count - 1)) * maxT;
    const isPastOrNow = sampleT <= t;

    if (!isPastOrNow || activeIdx < 0) {
      points.push({
        t: sampleT,
        frequencyHz: 50.0,
        rocofHzPerSec: 0.0,
        busVoltagePu: 1.0,
        phaseAngleDeg: 22.0,
        lineCurrentA: 24.5,
        protocolAnomalyScore: 0.02,
        isAttackActive: false,
      });
      continue;
    }

    const progress = t > 0 ? Math.min(1, sampleT / Math.max(1, t)) : 0;
    const attackWeight = hasLiveAttack ? (isMitigated ? progress * 0.25 : progress) : 0;

    const freq = 50.0 + (currentFrequencyHz - 50.0) * attackWeight;
    const phaseAngle = 22.0 + (currentPhaseAngleDeg - 22.0) * attackWeight;
    const busPu = 1.0 + (currentBusVoltagePu - 1.0) * attackWeight;
    const protoScore = 0.02 + Math.max(0, currentProtocolAnomaly - 0.02) * attackWeight;
    const rocof = attackWeight > 0.05 ? Number(((freq - 50.0) * 0.42).toFixed(3)) : 0.0;
    const lineA = Number((24.5 * (1 + Math.abs(freq - 50.0) * 0.14)).toFixed(2));

    points.push({
      t: sampleT,
      frequencyHz: Number(freq.toFixed(3)),
      rocofHzPerSec: rocof,
      busVoltagePu: Number(busPu.toFixed(3)),
      phaseAngleDeg: Number(phaseAngle.toFixed(1)),
      lineCurrentA: lineA,
      protocolAnomalyScore: Number(protoScore.toFixed(2)),
      isAttackActive: attackWeight > 0.15 && !isMitigated,
    });
  }

  return points;
}
