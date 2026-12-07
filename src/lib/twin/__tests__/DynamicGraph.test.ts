import { describe, it, expect } from "vitest";
import { DEFAULT_NODES, SECTOR_IDS, SCENARIOS, getScenarioData, type Node } from "@/data/scenarios";
import { buildDynamicSectorGraph } from "@/lib/simulation/dynamic-graph-builder";
import { evaluateSimulationState } from "@/lib/simulation-graph";

describe("Dynamic & Scalable Sector-Attack Graph Architecture", () => {
  it("generates sector-unique node IDs and distinct graph architectures across all 7 sectors", () => {
    const seenIdsAcrossSectors = new Map<string, string>();
    const architectureSignatures = new Set<string>();

    for (const sector of SECTOR_IDS) {
      const overrides = SCENARIOS[sector].nodeOverrides ?? {};
      const baseNodes = DEFAULT_NODES.map((n) =>
        overrides[n.id] ? { ...n, ...overrides[n.id] } : { ...n },
      );
      const scenarioData = getScenarioData(sector);
      const graph = buildDynamicSectorGraph({
        sector,
        baseNodes,
        baseEvents: SCENARIOS[sector].events ?? scenarioData.events,
        baseDecisions: SCENARIOS[sector].decisions ?? scenarioData.decisions,
      });

      for (const n of graph.nodes) {
        expect(seenIdsAcrossSectors.has(n.id)).toBe(false);
        seenIdsAcrossSectors.set(n.id, sector);
        expect(n.x).toBeGreaterThanOrEqual(0);
        expect(n.x).toBeLessThanOrEqual(100);
        expect(n.y).toBeGreaterThanOrEqual(0);
        expect(n.y).toBeLessThanOrEqual(100);
      }

      const edgeSig = graph.edges
        .map((e) => `${e.from}->${e.to}`)
        .sort()
        .join("|");
      expect(architectureSignatures.has(edgeSig)).toBe(false);
      architectureSignatures.add(edgeSig);
    }

    expect(architectureSignatures.size).toBe(SECTOR_IDS.length);
  });

  it("mutates graph nodes and edges dynamically when switching sectorAttackId", () => {
    const overrides = SCENARIOS["oil-gas"].nodeOverrides ?? {};
    const baseNodes = DEFAULT_NODES.map((n) =>
      overrides[n.id] ? { ...n, ...overrides[n.id] } : { ...n },
    );
    const ogData = getScenarioData("oil-gas");
    const baseEvents = SCENARIOS["oil-gas"].events ?? ogData.events;
    const baseDecisions = SCENARIOS["oil-gas"].decisions ?? ogData.decisions;

    const gTrisis = buildDynamicSectorGraph({
      sector: "oil-gas",
      baseNodes,
      baseEvents,
      baseDecisions,
      sectorAttackId: "og-trisis-sis-bypass",
    });
    const gColonial = buildDynamicSectorGraph({
      sector: "oil-gas",
      baseNodes,
      baseEvents,
      baseDecisions,
      sectorAttackId: "og-colonial-it-ot",
    });
    const gReplay = buildDynamicSectorGraph({
      sector: "oil-gas",
      baseNodes,
      baseEvents,
      baseDecisions,
      sectorAttackId: "og-deltav-replay",
    });

    const idsA = gTrisis.nodes
      .map((n) => n.id)
      .sort()
      .join(",");
    const idsB = gColonial.nodes
      .map((n) => n.id)
      .sort()
      .join(",");
    const idsC = gReplay.nodes
      .map((n) => n.id)
      .sort()
      .join(",");

    expect(idsA).not.toBe(idsB);
    expect(idsB).not.toBe(idsC);
    expect(idsA).not.toBe(idsC);
  });

  it("scales cleanly with extra factor nodes and evaluates simulation state with sector-unique IDs", () => {
    const extraNodes: Node[] = [
      {
        id: "mfg-extra-lidar",
        label: "LIDAR-CELL",
        kind: "3D Safety Scanner",
        x: 0,
        y: 0,
        ring: 2,
        vendor: "SICK",
        firmware: "v1.0",
        exposure: "OT/L1",
        affects: ["Zone intrusion"],
      },
      {
        id: "mfg-extra-erp",
        label: "ERP-SYNC",
        kind: "Order Sync Gateway",
        x: 0,
        y: 0,
        ring: 0,
        vendor: "SAP",
        firmware: "v2.0",
        exposure: "IT/L4",
        affects: ["Production orders"],
      },
    ];

    const overrides = SCENARIOS.manufacturing.nodeOverrides ?? {};
    const baseNodes = DEFAULT_NODES.map((n) =>
      overrides[n.id] ? { ...n, ...overrides[n.id] } : { ...n },
    );

    const mfgData = getScenarioData("manufacturing");
    const graph = buildDynamicSectorGraph({
      sector: "manufacturing",
      baseNodes,
      baseEvents: SCENARIOS.manufacturing.events ?? mfgData.events,
      baseDecisions: SCENARIOS.manufacturing.decisions ?? mfgData.decisions,
      sectorAttackId: "mfg-vision-poisoning",
      extraFactorNodes: extraNodes,
      extraFactorEdges: [
        { from: "mfg-extra-erp", to: "ews-04" },
        { from: "switch-a", to: "mfg-extra-lidar" },
      ],
    });

    expect(graph.nodes.length).toBeGreaterThanOrEqual(14);
    for (const n of graph.nodes) {
      expect(Number.isFinite(n.x)).toBe(true);
      expect(Number.isFinite(n.y)).toBe(true);
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.x).toBeLessThanOrEqual(100);
      expect(n.y).toBeGreaterThanOrEqual(0);
      expect(n.y).toBeLessThanOrEqual(100);
    }

    const total = (graph.events[graph.events.length - 1]?.t ?? 900) + 60;
    const state = evaluateSimulationState({
      t: total,
      nodes: graph.nodes,
      edges: graph.edges,
      events: graph.events,
      decisions: graph.decisions,
      choices: {},
      isolatedNodes: new Set(),
      sector: "manufacturing",
      totalTime: total,
      sectorAttackId: "mfg-vision-poisoning",
    });

    expect(state.sectorTelemetry?.isAttackActive).toBe(true);
    expect(state.compromisedNodes.has("mfg-vis-ctl")).toBe(true);
  });
});
