import { describe, it, expect } from "vitest";
import { DEFAULT_NODES, EDGES, SCENARIOS, getScenarioData, type SectorId } from "@/data/scenarios";
import { evaluateSimulationState } from "@/lib/simulation-graph";
import { OIL_GAS_ATTACK_LIBRARY } from "@/sectors/oil-gas/sector-engine";
import { MANUFACTURING_ATTACK_LIBRARY } from "@/sectors/manufacturing/sector-engine";
import { PORT_ATTACK_LIBRARY } from "@/sectors/port/sector-engine";
import { SMART_BUILDING_ATTACK_LIBRARY } from "@/sectors/smart-building/sector-engine";
import { SMART_CITY_ATTACK_LIBRARY } from "@/sectors/smart-city/sector-engine";

const REMAINING_SECTORS = [
  "oil-gas",
  "manufacturing",
  "port",
  "smart-building",
  "smart-city",
] as const;

describe("Remaining 5 Sectors Domain Telemetry & Distinct Economics", () => {
  it("keeps nominal pre-attack baseline at t=0 for all 5 sectors", () => {
    for (const sector of REMAINING_SECTORS) {
      const scenario = getScenarioData(sector);
      const state = evaluateSimulationState({
        t: 0,
        nodes: DEFAULT_NODES,
        edges: EDGES,
        events: scenario.events,
        decisions: scenario.decisions,
        choices: {},
        isolatedNodes: new Set(),
        sector,
        totalTime: scenario.total,
      });

      expect(state.sectorTelemetry).toBeDefined();
      expect(state.sectorTelemetry?.sector).toBe(sector);
      expect(state.sectorTelemetry?.isAttackActive).toBe(false);
      expect(state.sectorTelemetry?.gauges.length).toBe(3);
      expect(state.sectorTelemetry?.subKpis.length).toBe(4);
    }
  });

  it("produces sector-distinct attack excursions, distinct costs, and air-gap recovery", () => {
    const attackCosts = new Set<number>();

    for (const sector of REMAINING_SECTORS) {
      const scenario = getScenarioData(sector);
      const attacked = evaluateSimulationState({
        t: scenario.total,
        nodes: DEFAULT_NODES,
        edges: EDGES,
        events: scenario.events,
        decisions: scenario.decisions,
        choices: {},
        isolatedNodes: new Set(),
        sector,
        totalTime: scenario.total,
      });

      expect(attacked.sectorTelemetry?.isAttackActive).toBe(true);
      expect(attacked.costMillion).toBe(attacked.sectorTelemetry?.costM);
      attackCosts.add(attacked.costMillion);

      const mitigated = evaluateSimulationState({
        t: scenario.total,
        nodes: DEFAULT_NODES,
        edges: EDGES,
        events: scenario.events,
        decisions: scenario.decisions,
        choices: {},
        isolatedNodes: new Set(["plc-3", "plc-7"]),
        patchedNodes: new Set(["plc-3", "plc-7"]),
        sector,
        totalTime: scenario.total,
      });

      expect(mitigated.sectorTelemetry?.isMitigated).toBe(true);
      expect(mitigated.sectorTelemetry?.isAttackActive).toBe(false);
    }

    // All 5 sectors must have distinct economic cost calculations
    expect(attackCosts.size).toBe(5);
  });

  it("maps all 9 topology nodes per remaining sector and aligns every attack target label", () => {
    const libraries = {
      "oil-gas": OIL_GAS_ATTACK_LIBRARY,
      manufacturing: MANUFACTURING_ATTACK_LIBRARY,
      port: PORT_ATTACK_LIBRARY,
      "smart-building": SMART_BUILDING_ATTACK_LIBRARY,
      "smart-city": SMART_CITY_ATTACK_LIBRARY,
    } as const;

    for (const sector of REMAINING_SECTORS) {
      const overrides = SCENARIOS[sector].nodeOverrides ?? {};
      const mappedNodes = DEFAULT_NODES.map((n) =>
        overrides[n.id] ? { ...n, ...overrides[n.id] } : n,
      );
      const labels = new Set(mappedNodes.map((n) => n.label));
      for (const defNode of DEFAULT_NODES) {
        const overridden = mappedNodes.find((n) => n.id === defNode.id);
        expect(overridden).toBeDefined();
        expect(overridden?.label).not.toBe(defNode.label);
      }
      for (const attack of libraries[sector]) {
        expect(attack.targetNodeIds?.length).toBeGreaterThan(0);
        for (const targetLabel of attack.targets) {
          expect(labels.has(targetLabel)).toBe(true);
        }
      }
    }
  });

  it("alters physical telemetry, sub-KPIs, cost, and target mitigation when switching sectorAttackId", () => {
    const cases: Array<{ sector: SectorId; a: string; b: string }> = [
      { sector: "oil-gas", a: "og-trisis-sis-bypass", b: "og-colonial-it-ot" },
      { sector: "manufacturing", a: "mfg-vision-poisoning", b: "mfg-mes-ransomware" },
      { sector: "port", a: "port-tos-manifest-rewrite", b: "port-reefer-temp-spoof" },
      { sector: "smart-building", a: "sb-bacnet-chiller-kill", b: "sb-badge-always-unlock" },
      { sector: "smart-city", a: "sc-ntcip-signal-hijack", b: "sc-vms-sign-defacement" },
    ];

    for (const { sector, a, b } of cases) {
      const scenario = getScenarioData(sector);
      const stateA = evaluateSimulationState({
        t: scenario.total,
        nodes: scenario.nodes,
        edges: EDGES,
        events: scenario.events,
        decisions: scenario.decisions,
        choices: {},
        isolatedNodes: new Set(),
        sector,
        totalTime: scenario.total,
        sectorAttackId: a,
      });
      const stateB = evaluateSimulationState({
        t: scenario.total,
        nodes: scenario.nodes,
        edges: EDGES,
        events: scenario.events,
        decisions: scenario.decisions,
        choices: {},
        isolatedNodes: new Set(),
        sector,
        totalTime: scenario.total,
        sectorAttackId: b,
      });

      expect(stateA.sectorTelemetry?.attackId).toBe(a);
      expect(stateB.sectorTelemetry?.attackId).toBe(b);
      expect(stateA.sectorTelemetry?.gauges.map((g) => g.value)).not.toEqual(
        stateB.sectorTelemetry?.gauges.map((g) => g.value),
      );
      expect(stateA.costMillion).not.toBe(stateB.costMillion);
    }

    // Verify target-node specific mitigation for MF-05 (MES-DEV + PLC-LINE -> ews-04 + plc-7)
    const mfg = getScenarioData("manufacturing");
    const mfgMitigated = evaluateSimulationState({
      t: mfg.total,
      nodes: mfg.nodes,
      edges: EDGES,
      events: mfg.events,
      decisions: mfg.decisions,
      choices: {},
      isolatedNodes: new Set(["ews-04", "plc-7"]),
      sector: "manufacturing",
      totalTime: mfg.total,
      sectorAttackId: "mfg-mes-ransomware",
    });
    expect(mfgMitigated.sectorTelemetry?.isMitigated).toBe(true);
    expect(mfgMitigated.sectorTelemetry?.isAttackActive).toBe(false);
  });
});
