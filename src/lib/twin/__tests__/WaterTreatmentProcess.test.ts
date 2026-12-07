/**
 * WaterTreatmentProcess.test.ts
 *
 * Unit tests validating first-principles physical causality:
 * pump speed -> flow rate -> tank level;
 * dosing valve position -> chlorine injection -> concentration.
 */

import { describe, it, expect } from "vitest";
import { WaterTreatmentProcess } from "../process/WaterTreatmentProcess";
import { evaluateSimulationState } from "@/lib/simulation-graph";
import { DEFAULT_NODES, EDGES, DEFAULT_DECISIONS } from "@/data/scenarios";
import { buildWaterAttackCsvSeries } from "@/sectors/water/physics";
import { formatWaterAttackCsv } from "@/sectors/water/attack-primitives";
import { WATER_ATTACK_LIBRARY } from "@/sectors/water/attack-library";
import { scopeWaterDatasetFrame } from "@/sectors/water/dataset-engine";

describe("WaterTreatmentProcess Physics Unit Tests", () => {
  it("validates nominal bounds, pump hydraulics, and chemical dosing causality", () => {
    const plant = new WaterTreatmentProcess();
    const initial = plant.getState();

    // 1. Initial nominal bounds (HAI P3 calibrated)
    expect(initial.chlorineConcentration).toBeGreaterThan(2.0);
    expect(initial.chlorineConcentration).toBeLessThan(4.0);
    expect(initial.settlingTankLevel).toBeGreaterThan(40);
    expect(initial.settlingTankLevel).toBeLessThan(70);

    // 2. Increase intake pump speed -> Flow rate must causally increase
    const beforeFlow = initial.intakeFlowRate;
    plant.tick(5.0, { intakePumpSpeed: 100 });
    const afterState = plant.getState();
    expect(afterState.intakeFlowRate).toBeGreaterThan(beforeFlow);

    // 3. Open chlorine dosing valve to 100% -> Chlorine concentration must rise
    for (let i = 0; i < 60; i++) {
      plant.tick(1.0, { dosingValvePosition: 100 });
    }
    const overdoseState = plant.getState();
    expect(overdoseState.chlorineConcentration).toBeGreaterThan(5.0);

    // 4. Emergency trip -> Actuators close and process enters safe containment
    plant.emergencyTrip();
    expect(plant.isTripped()).toBe(true);
  });

  it("models pumpStress dry-run wear, causal pH shift, 3-truth divergence, and distinct attack CSV generation", () => {
    expect(WATER_ATTACK_LIBRARY.length).toBe(14);

    // Dry-run pump stress test (low tank level + pump forced ON -> DEGRADED)
    const dryPlant = new WaterTreatmentProcess();
    dryPlant.setVariable("settlingTankLevel", 12);
    dryPlant.setVariable("settlingTankVolume", 240);
    for (let i = 0; i < 15; i++) {
      dryPlant.tick(1.0, { intakePumpSpeed: 90, distributionPumpSpeed: 80 });
    }
    const dryState = dryPlant.getState();
    expect(dryState.pumpStress).toBeGreaterThanOrEqual(55);
    expect(dryState.equipmentState).toBe("DEGRADED");

    // Causal pH shift when chlorine rises
    const chemPlant = new WaterTreatmentProcess();
    for (let i = 0; i < 30; i++) {
      chemPlant.tick(1.0, { dosingValvePosition: 100 });
    }
    expect(chemPlant.getState().pH).toBeLessThan(7.2);

    // 3-Truths divergence on WADI replay + distinct CSV generation
    const csvRows = buildWaterAttackCsvSeries({
      totalTime: 9600,
      compromisedNodes: new Set(["ews-04", "plc-3"]),
      isolatedNodes: new Set(),
      patchedNodes: new Set(),
      physicsMul: 1,
      controllerOverrides: {},
      haiBaseline: { chlorinePpm: 2.95, pressureBar: 1.04 },
      waterAttackId: "water-wadi-sensor-replay",
    });
    expect(csvRows.length).toBe(25);
    const lastRow = csvRows[csvRows.length - 1];
    expect(lastRow.physicalChlorinePpm).toBeGreaterThan(lastRow.scadaChlorinePpm);
    const csvText = formatWaterAttackCsv(csvRows);
    expect(csvText).toContain("water-wadi-sensor-replay");
    expect(csvText).toContain("PLC != SCADA");

    // Real-time Water dataset scoping engine reacts to graph compromises and mitigations
    const waterAttack = scopeWaterDatasetFrame({
      t: 3000,
      totalTime: 9600,
      activeIdx: 3,
      compromisedNodes: new Set(["ews-04", "plc-7"]),
      isolatedNodes: new Set(),
      patchedNodes: new Set(),
      haiBaseline: { chlorinePpm: 2.95, pressureBar: 1.04 },
    });
    expect(waterAttack.spec.id).toBe("water-swat-pump-stress");
    expect(waterAttack.isMitigated).toBe(false);

    const waterMitigated = scopeWaterDatasetFrame({
      t: 3000,
      totalTime: 9600,
      activeIdx: 3,
      compromisedNodes: new Set(["ews-04", "plc-7", "plc-3"]),
      isolatedNodes: new Set(["plc-7", "plc-3"]),
      patchedNodes: new Set(),
      haiBaseline: { chlorinePpm: 2.95, pressureBar: 1.04 },
    });
    expect(waterMitigated.isMitigated).toBe(true);
  });

  it("populates altered waterPhysics only for water sector in evaluateSimulationState", () => {
    const waterEvents = [
      {
        t: 0,
        tag: "INITIAL ACCESS",
        node: "ews-04",
        title: "VPN",
        desc: "",
        sev: "MEDIUM" as const,
      },
      {
        t: 780,
        tag: "DISCOVERY",
        node: "hist",
        title: "Historian",
        desc: "",
        sev: "HIGH" as const,
      },
      {
        t: 1420,
        tag: "LATERAL",
        node: "hmi-11",
        title: "HMI",
        desc: "",
        sev: "HIGH" as const,
      },
      {
        t: 3550,
        tag: "STAGING",
        node: "switch-a",
        title: "Switch-A",
        desc: "",
        sev: "MEDIUM" as const,
      },
      {
        t: 6200,
        tag: "IMPACT",
        node: "plc-3",
        title: "Dose +6x",
        desc: "",
        sev: "CRITICAL" as const,
      },
      {
        t: 7900,
        tag: "IMPACT",
        node: "plc-7",
        title: "Pump 100%",
        desc: "",
        sev: "CRITICAL" as const,
      },
      {
        t: 9020,
        tag: "BYPASS",
        node: "sis",
        title: "SIS Disarmed",
        desc: "",
        sev: "CRITICAL" as const,
      },
      {
        t: 9500,
        tag: "PHYSICS",
        node: "cent",
        title: "Basin-3 chlorine 8.4 ppm",
        desc: "",
        sev: "CRITICAL" as const,
      },
      {
        t: 9560,
        tag: "CONSEQUENCE",
        node: "brk",
        title: "Mains off-spec",
        desc: "",
        sev: "CRITICAL" as const,
      },
    ];
    const unmitigated = evaluateSimulationState({
      t: 9600,
      nodes: DEFAULT_NODES as any,
      edges: EDGES as any,
      events: waterEvents,
      decisions: DEFAULT_DECISIONS as any,
      choices: { d1: "MISS", d2: "MISS", d3: "MISS" },
      isolatedNodes: new Set(),
      patchedNodes: new Set(),
      firstActionTime: null,
      sector: "water",
      totalTime: 9600,
    });

    expect(unmitigated.waterPhysics).toBeDefined();
    expect(unmitigated.waterPhysics!.chlorinePpm).toBeGreaterThan(7.0);
    expect(unmitigated.waterPhysics!.dosingValvePct).toBeGreaterThan(50);
    expect(unmitigated.waterPhysics!.sisArmed).toBe(false);

    const contained = evaluateSimulationState({
      t: 9500,
      nodes: DEFAULT_NODES as any,
      edges: EDGES as any,
      events: waterEvents,
      decisions: [],
      choices: {},
      isolatedNodes: new Set(["plc-3", "sis"]),
      patchedNodes: new Set(),
      firstActionTime: 1000,
      sector: "water",
      totalTime: 9600,
    });

    expect(contained.waterPhysics!.chlorinePpm).toBeLessThan(3.5);
    expect(contained.waterPhysics!.sisArmed).toBe(true);

    const powerRun = evaluateSimulationState({
      t: 9500,
      nodes: DEFAULT_NODES as any,
      edges: EDGES as any,
      events: waterEvents,
      decisions: [],
      choices: {},
      isolatedNodes: new Set(),
      patchedNodes: new Set(),
      firstActionTime: null,
      sector: "power",
      totalTime: 9600,
    });

    expect(powerRun.waterPhysics).toBeUndefined();
  });
});
