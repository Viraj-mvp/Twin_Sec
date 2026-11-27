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
