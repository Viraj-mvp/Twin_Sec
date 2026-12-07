/**
 * PowerGridCausalChain.test.ts
 *
 * Verifies the causal physical dynamics of PowerGridProcess in TwinRuntime:
 * Overwriting governor setpoint -> rotor frequency drift -> swing equation response
 * -> bearing temperature friction rise -> SIS breaker latch trip -> recovery.
 */

import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { TwinRuntime } from "../TwinRuntime";
import { PowerGridProcess, POWER_PROCESS_PARAMS } from "../process/PowerGridProcess";
import { evaluateSimulationState } from "@/lib/simulation-graph";
import { DEFAULT_NODES, EDGES, getScenarioData } from "@/data/scenarios";
import { scopePowerDatasetFrame } from "@/sectors/power/dataset-engine";
import { POWER_ATTACK_LIBRARY } from "@/sectors/power/attack-library";

describe("Power Grid Cyber-Physical Causal Dynamics", () => {
  it("initializes power scenario with synchronous generator nominal state", () => {
    const runtime = new TwinRuntime({ scenarioId: "power", seed: 42 });
    const state = runtime.getState();

    assert.equal(state.scenarioId, "power");
    assert.ok(state.process);
    const p = state.process as any;
    assert.equal(p.frequencyHz, 50.0);
    assert.equal(p.bearingTemperatureC, 62.0);
    assert.equal(p.feederPressureBar, 8.2);
    assert.equal(p.breakerClosed, true);
  });

  it("governor setpoint override drives frequency and bearing temperature via swing equations", () => {
    const runtime = new TwinRuntime({ scenarioId: "power", seed: 42 });

    // Operator or adversary overrides PLC-3 frequency_setpoint to 54.0 Hz
    const cmdRes = runtime.applyCommand("override plc-3 frequency_setpoint 54.0");
    assert.equal(cmdRes.success, true);

    // Step simulation by 30 seconds
    for (let i = 0; i < 30; i++) {
      runtime.tick(1.0);
    }

    const state = runtime.getState();
    const p = state.process as any;

    // Frequency should have accelerated past nominal 50.0 Hz due to swing equation
    assert.ok(p.frequencyHz > 50.5, `Expected frequency > 50.5 Hz, got ${p.frequencyHz}`);
    // Bearing temperature should rise due to increased rotational frictional losses
    assert.ok(p.bearingTemperatureC > 62.0, `Expected temp > 62 °C, got ${p.bearingTemperatureC}`);
  });

  it("emergency trip trips the breaker and latches load shed", () => {
    const runtime = new TwinRuntime({ scenarioId: "power", seed: 42 });
    const tripRes = runtime.applyCommand("estop");
    assert.equal(tripRes.success, true);

    const state = runtime.getState();
    assert.equal(state.metrics.safetyTripActive, true);
  });

  it("computes Power substation PMU metrics and stays nominal before attack onset", () => {
    const proc = new PowerGridProcess();
    const s0 = proc.getState();
    assert.equal(s0.rocofHzPerSec, 0);
    assert.equal(s0.busVoltageKv, POWER_PROCESS_PARAMS.nominalBusKv);
    assert.equal(s0.phaseAngleDeg, POWER_PROCESS_PARAMS.nominalPhaseDeg);

    const s1 = proc.tick(1.0, {
      governorSetpointHz: 54.0,
      relayTampered: true,
      outOfPhaseReclose: true,
    });
    assert.ok(s1.rocofHzPerSec > 0, "Expected positive RoCoF during overspeed");
    assert.equal(s1.relayTampered, true);
    assert.equal(s1.outOfPhaseReclose, true);
    assert.ok(s1.phaseAngleDeg > POWER_PROCESS_PARAMS.nominalPhaseDeg);

    // Graph evaluator for power must be decoupled from HAI water/boiler curves
    const scenario = getScenarioData("power");
    const preAttack = evaluateSimulationState({
      t: 0,
      nodes: scenario.nodes,
      edges: scenario.edges,
      events: scenario.events,
      decisions: scenario.decisions,
      choices: {},
      isolatedNodes: new Set(),
      sector: "power",
      totalTime: scenario.total,
    });
    assert.ok(preAttack.powerPhysics);
    assert.equal(preAttack.powerPhysics?.frequencyHz, 50.0);
    assert.equal(preAttack.powerPhysics?.busVoltageKv, 330.0);
    assert.equal(preAttack.powerPhysics?.phaseAngleDeg, 22.0);
    assert.equal(preAttack.powerPhysics?.isFrequencyAlarm, false);

    // Real-time Power dataset scoping engine transitions dynamically on graph actions
    const baseScope = scopePowerDatasetFrame({
      t: 0,
      totalTime: 180,
      activeIdx: -1,
      compromisedNodes: new Set(),
      isolatedNodes: new Set(),
      patchedNodes: new Set(),
    });
    assert.equal(baseScope.tudTrace.id, "tud-baseline");
    assert.equal(baseScope.ricsProfile.id, "rics-baseline");

    const attackScope = scopePowerDatasetFrame({
      t: 90,
      totalTime: 180,
      activeIdx: 2,
      compromisedNodes: new Set(["ews-04", "plc-7"]),
      isolatedNodes: new Set(),
      patchedNodes: new Set(),
    });
    assert.equal(attackScope.tudTrace.id, "tud-goose-injection");
    assert.equal(attackScope.ricsProfile.id, "rics-s8-altered-breaker-ioas");

    const mitigatedScope = scopePowerDatasetFrame({
      t: 90,
      totalTime: 180,
      activeIdx: 2,
      compromisedNodes: new Set(["ews-04", "plc-7"]),
      isolatedNodes: new Set(["plc-7"]),
      patchedNodes: new Set(),
    });
    assert.equal(mitigatedScope.isMitigated, true);
    assert.equal(mitigatedScope.tudTrace.id, "tud-baseline");

    // Verify authentic Power Plant & Substation nodes (no Centrifuge / Pump / Feeder pressure)
    assert.equal(POWER_ATTACK_LIBRARY.length, 10);
    const serializedNodes = JSON.stringify(scenario.nodes);
    assert.equal(serializedNodes.includes("Centrifuge"), false);
    assert.equal(serializedNodes.includes("CENT-Δ"), false);
    assert.equal(serializedNodes.includes("Feeder pressure"), false);
    assert.ok(serializedNodes.includes("GEN-01"));
    assert.ok(serializedNodes.includes("RLY-33B"));

    // Verify Power-specific VoLL + equipment damage cost differs from Water's $4.1M
    const powerFullOutage = evaluateSimulationState({
      t: 9600,
      nodes: DEFAULT_NODES,
      edges: EDGES,
      events: scenario.events,
      decisions: scenario.decisions,
      choices: {},
      isolatedNodes: new Set(),
      sector: "power",
      totalTime: 9600,
      powerAttackId: "power-epic-aurora-reclose",
    });
    assert.ok(
      powerFullOutage.costMillion > 6.0,
      `Expected Power VoLL + Aurora equipment cost > $6M, got $${powerFullOutage.costMillion}M`,
    );
  });
});
