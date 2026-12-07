export interface PowerAttackSpec {
  id: string;
  code: string;
  title: string;
  basis: "research" | "real-incident";
  source: string;
  historicalIncident: string | null;
  tudScenarioId: string;
  ricsScenarioId: string;
  targets: string[];
  mitre: string[];
  summary: string;
}

export const POWER_ATTACK_LIBRARY: PowerAttackSpec[] = [
  {
    id: "power-tud-goose-trip",
    code: "P-01",
    title: "IEC 61850 GOOSE Trip Injection",
    basis: "research",
    source: "TUD CPPS / ERENO IEC-61850",
    historicalIncident: null,
    tudScenarioId: "tud-goose-injection",
    ricsScenarioId: "rics-s8-altered-breaker-ioas",
    targets: ["IED-REL7", "BRK-33B"],
    mitre: ["T0855"],
    summary:
      "Forges Layer-2 GOOSE trip frame to HV breaker BRK-33B with zero physical fault current (IED vs vIED split).",
  },
  {
    id: "power-tud-sv-spoof",
    code: "P-02",
    title: "Sampled Values (SV) Waveform Injection",
    basis: "research",
    source: "TUD CPPS Digital Substation",
    historicalIncident: null,
    tudScenarioId: "tud-sv-injection",
    ricsScenarioId: "rics-s6-altered-measurements1",
    targets: ["IED-REL7", "PRP-SW1"],
    mitre: ["T0831", "T0856"],
    summary:
      "Injects forged 3-phase current/voltage SV streams into protection IEDs to force false overcurrent trips.",
  },
  {
    id: "power-rics-breaker-ioa",
    code: "P-03",
    title: "IEC-104 Altered Breaker IOAs (M_DP_TB_1)",
    basis: "research",
    source: "RICSel21 Scenario S8",
    historicalIncident: null,
    tudScenarioId: "tud-goose-injection",
    ricsScenarioId: "rics-s8-altered-breaker-ioas",
    targets: ["SCADA-EMS", "IED-REL7", "BRK-33B"],
    mitre: ["T0855"],
    summary:
      "Rewrites double-point breaker IOAs on the IEC 60870-5-104 telecontrol link to open 330kV feeders.",
  },
  {
    id: "power-rics-meas-tamper",
    code: "P-04",
    title: "IEC-104 Measurement Alteration (M_ME_NA_1)",
    basis: "research",
    source: "RICSel21 Scenario S6",
    historicalIncident: null,
    tudScenarioId: "tud-sv-injection",
    ricsScenarioId: "rics-s6-altered-measurements1",
    targets: ["EMS-PDC", "GOV-PLC3"],
    mitre: ["T0831"],
    summary:
      "Modifies spontaneous normalized MW/Hz measurands in transit to mask turbine governor drift from EMS.",
  },
  {
    id: "power-rics-dos-drop",
    code: "P-05",
    title: "IEC-104 Telecontrol DoS Drop-All",
    basis: "research",
    source: "RICSel21 Scenario S1",
    historicalIncident: null,
    tudScenarioId: "tud-resource-exhaustion",
    ricsScenarioId: "rics-s1-dos-drop-all",
    targets: ["PRP-SW1", "SCADA-EMS", "SIS-UFLS"],
    mitre: ["T0814", "T0803"],
    summary:
      "Drops RTU/IED telecontrol packets, starving control center EMS visibility for up to 1,516s.",
  },
  {
    id: "power-msu-relay-disable",
    code: "P-06",
    title: "Protective Relay Setting Tampering",
    basis: "research",
    source: "MSU / ORNL Event EV-23",
    historicalIncident: null,
    tudScenarioId: "tud-resource-exhaustion",
    ricsScenarioId: "rics-s8-altered-breaker-ioas",
    targets: ["EWS-SUB", "IED-REL7"],
    mitre: ["T0836", "T0857"],
    summary:
      "Modifies distance protection pickup thresholds on IED-REL7 so fault clearing fails during line overload.",
  },
  {
    id: "power-msu-pmu-fdi",
    code: "P-07",
    title: "PMU Synchrophasor False Data Injection",
    basis: "research",
    source: "MSU / ORNL Event EV-31",
    historicalIncident: null,
    tudScenarioId: "tud-sv-injection",
    ricsScenarioId: "rics-s6-altered-measurements1",
    targets: ["EMS-PDC", "GEN-14MW"],
    mitre: ["T0831", "T0856"],
    summary:
      "Spoofs IEEE C37.118 synchrophasor phase angles while synchronous generator GEN-14MW drifts out of step.",
  },
  {
    id: "power-epic-aurora-reclose",
    code: "P-08",
    title: "Out-of-Phase Breaker Reclosing (Aurora)",
    basis: "research",
    source: "EPIC iTrust / Idaho Aurora",
    historicalIncident: "Aurora Generator Test (2007)",
    tudScenarioId: "tud-goose-injection",
    ricsScenarioId: "rics-s8-altered-breaker-ioas",
    targets: ["IED-REL7", "BRK-33B", "GEN-14MW"],
    mitre: ["T0855", "T0879"],
    summary:
      "Rapidly opens and recloses BRK-33B above 90° phase separation, inflicting severe shaft torque and reactive surge.",
  },
  {
    id: "power-gov-overspeed",
    code: "P-09",
    title: "Turbine Governor & AVR Setpoint Hijack",
    basis: "research",
    source: "SPPA-T3000 Swing Dynamics",
    historicalIncident: null,
    tudScenarioId: "tud-sv-injection",
    ricsScenarioId: "rics-s6-altered-measurements1",
    targets: ["GOV-PLC3", "GEN-14MW", "SIS-UFLS"],
    mitre: ["T0836", "T0828"],
    summary:
      "Walks turbine governor setpoint above 52.5 Hz, driving bearing thermal rise and mechanical resonance.",
  },
  {
    id: "power-ukraine-industroyer",
    code: "P-10",
    title: "Coordinated Substation Blackout Cascade",
    basis: "real-incident",
    source: "Industroyer / Ukraine 2016",
    historicalIncident: "Ukraine Power Grid (2016)",
    tudScenarioId: "tud-goose-injection",
    ricsScenarioId: "rics-s8-altered-breaker-ioas",
    targets: ["EWS-SUB", "SCADA-EMS", "IED-REL7", "BRK-33B"],
    mitre: ["T0865", "T0855", "T0814"],
    summary:
      "Controlled simulation derived from documented IEC-104/61850 substation blackout and HMI blinding.",
  },
];

export function getPowerAttackById(id?: string | null): PowerAttackSpec {
  return (
    POWER_ATTACK_LIBRARY.find((a) => a.id === id) ||
    POWER_ATTACK_LIBRARY.find((a) => a.id === "power-ukraine-industroyer") ||
    POWER_ATTACK_LIBRARY[0]
  );
}
