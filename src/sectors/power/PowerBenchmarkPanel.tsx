import { useMemo, useState } from "react";
import type { SectorBenchmarkProps } from "@/sectors/types";
import { downloadBlobFile } from "@/lib/utils";
import {
  POWER_BENCHMARK_SCENARIOS,
  buildPowerBenchmarkSeries,
  type PowerBenchmarkScenarioId,
} from "./benchmark-data";
import { buildPowerScopedCsv, scopePowerDatasetFrame } from "./dataset-engine";

export function PowerBenchmarkPanel({
  onClose,
  t,
  totalTime,
  activeIdx,
  isolatedNodes,
  patchedNodes,
  compromisedNodes,
  controllerOverrides,
  powerAttackId,
  graphState,
}: SectorBenchmarkProps) {
  const [manualId, setManualId] = useState<PowerBenchmarkScenarioId | "auto">("auto");
  const pp = graphState?.powerPhysics;

  const scoped = useMemo(
    () =>
      scopePowerDatasetFrame({
        t,
        totalTime,
        activeIdx,
        compromisedNodes,
        isolatedNodes,
        patchedNodes,
        controllerOverrides,
        physicsMul: graphState?.physicsMul,
        manualScenarioId: manualId,
        powerAttackId,
      }),
    [
      t,
      totalTime,
      activeIdx,
      compromisedNodes,
      isolatedNodes,
      patchedNodes,
      controllerOverrides,
      graphState?.physicsMul,
      manualId,
      powerAttackId,
    ],
  );

  const selectedScenario =
    POWER_BENCHMARK_SCENARIOS.find((s) => s.id === scoped.tudTrace.id) ||
    POWER_BENCHMARK_SCENARIOS.find((s) => s.id === scoped.ricsProfile.id) ||
    POWER_BENCHMARK_SCENARIOS[0];

  const series = useMemo(
    () =>
      buildPowerBenchmarkSeries({
        t,
        totalTime,
        activeIdx,
        compromisedNodes,
        isolatedNodes,
        patchedNodes,
        currentFrequencyHz: pp?.frequencyHz ?? graphState?.physics.speedHz ?? 50.0,
        currentPhaseAngleDeg: pp?.phaseAngleDeg ?? 22.0,
        currentBusVoltagePu: pp?.busVoltagePu ?? 1.0,
        currentProtocolAnomaly: pp?.protocolAnomalyScore ?? 0.02,
      }),
    [
      t,
      totalTime,
      activeIdx,
      compromisedNodes,
      isolatedNodes,
      patchedNodes,
      pp?.frequencyHz,
      pp?.phaseAngleDeg,
      pp?.busVoltagePu,
      pp?.protocolAnomalyScore,
      graphState?.physics.speedHz,
    ],
  );

  const freqPoints = series
    .map((pt, idx) => {
      const x = (idx / Math.max(1, series.length - 1)) * 520;
      const y = 110 - Math.max(0, Math.min(1, (pt.frequencyHz - 48.0) / 6.0)) * 96;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const phasePoints = series
    .map((pt, idx) => {
      const x = (idx / Math.max(1, series.length - 1)) * 520;
      const y = 110 - Math.max(0, Math.min(1, pt.phaseAngleDeg / 120.0)) * 96;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  // Real-time graph-scoped TUD CPPS RMS oscillography stream up to live cursor
  const tudCurrentPoints = scoped.liveFrames
    .map((pt, idx) => {
      const maxI = Math.max(1, ...scoped.liveFrames.map((p) => p.iRmsA));
      const x = (idx / Math.max(1, scoped.liveFrames.length - 1)) * 520;
      const y = 92 - Math.min(1, pt.iRmsA / maxI) * 78;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const isAttackSignal = Boolean(
    pp?.isFrequencyAlarm ||
    pp?.isPhaseAlarm ||
    pp?.isProtocolAlarm ||
    pp?.relayTampered ||
    pp?.outOfPhaseReclose,
  );

  const handleExportPowerCsv = () => {
    const csv = buildPowerScopedCsv(scoped.liveFrames, scoped.tudTrace.id, scoped.ricsProfile.id);
    downloadBlobFile(csv, `twinsec-power-${scoped.tudTrace.id}.csv`, "text/csv;charset=utf-8;");
  };

  return (
    <div className="w-full border-2 border-rule bg-card text-foreground p-4 sm:p-6 space-y-5 shadow-comic">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-rule pb-3">
        <div>
          <p className="mono-label text-[10px] text-accent">
            REAL-TIME GRAPH-SCOPED POWER ENGINE · TUD CPPS (RTDS) + RICSEL21 (IEC-104)
          </p>
          <h3 className="display text-xl sm:text-2xl mt-1">
            SUBSTATION OSCILLOGRAPHY, PMU SYNCHROPHASOR &amp; IEC-104 FORENSICS
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportPowerCsv}
            className="border-2 border-accent bg-accent/15 text-accent px-3 py-1.5 min-h-[44px] font-mono text-xs font-bold hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            EXPORT SCOPED CSV
          </button>
          <button
            type="button"
            onClick={onClose}
            className="border-2 border-rule px-3 py-1.5 min-h-[44px] font-mono text-xs font-bold hover:border-accent cursor-pointer"
          >
            CLOSE [X]
          </button>
        </div>
      </div>

      {/* Live Graph Scoping Banner */}
      <div
        className={`border-2 px-3.5 py-2.5 font-mono text-xs flex flex-wrap items-center justify-between gap-2 ${
          scoped.isMitigated
            ? "border-accent bg-accent/10 text-accent"
            : isAttackSignal
              ? "border-danger bg-danger/10 text-danger"
              : "border-rule bg-background text-foreground/90"
        }`}
      >
        <span className="font-bold">{scoped.scopingReason}</span>
        <span className="text-[10px] opacity-80">
          LIVE FRAME: {scoped.currentFrame.vRmsKv} kV · {scoped.currentFrame.iRmsA} A · CB1{" "}
          {scoped.currentFrame.cbClosed ? "CLOSED" : "OPEN"}
        </span>
      </div>

      {/* Live Power Plant + Substation KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono text-xs">
        <div className="border-2 border-rule bg-background p-2.5">
          <span className="text-[9px] text-foreground/50 block">FREQUENCY</span>
          <span
            className={`font-bold text-sm ${pp?.isFrequencyAlarm ? "text-danger" : "text-accent"}`}
          >
            {(pp?.frequencyHz ?? 50.0).toFixed(2)} Hz
          </span>
        </div>
        <div className="border-2 border-rule bg-background p-2.5">
          <span className="text-[9px] text-foreground/50 block">RoCoF (df/dt)</span>
          <span
            className={`font-bold text-sm ${pp?.isRocofAlarm ? "text-danger" : "text-foreground"}`}
          >
            {(pp?.rocofHzPerSec ?? 0).toFixed(3)} Hz/s
          </span>
        </div>
        <div className="border-2 border-rule bg-background p-2.5">
          <span className="text-[9px] text-foreground/50 block">BUS VOLTAGE</span>
          <span
            className={`font-bold text-sm ${pp?.isVoltageAlarm ? "text-danger" : "text-foreground"}`}
          >
            {(pp?.busVoltageKv ?? 330.0).toFixed(1)} kV ({(pp?.busVoltagePu ?? 1.0).toFixed(2)} pu)
          </span>
        </div>
        <div className="border-2 border-rule bg-background p-2.5">
          <span className="text-[9px] text-foreground/50 block">PMU PHASE ANGLE</span>
          <span
            className={`font-bold text-sm ${pp?.isPhaseAlarm ? "text-danger" : "text-foreground"}`}
          >
            {(pp?.phaseAngleDeg ?? 22.0).toFixed(1)}°
          </span>
        </div>
        <div className="border-2 border-rule bg-background p-2.5">
          <span className="text-[9px] text-foreground/50 block">LINE CURRENT / Q</span>
          <span
            className={`font-bold text-sm ${pp?.isCurrentAlarm ? "text-danger" : "text-foreground"}`}
          >
            {(pp?.lineCurrentA ?? 24.5).toFixed(1)}A · {(pp?.reactivePowerMvar ?? 2.4).toFixed(1)}
            MVAr
          </span>
        </div>
        <div className="border-2 border-rule bg-background p-2.5">
          <span className="text-[9px] text-foreground/50 block">GOOSE / IEC-104 SCORE</span>
          <span
            className={`font-bold text-sm ${pp?.isProtocolAlarm ? "text-danger" : "text-accent"}`}
          >
            {(pp?.protocolAnomalyScore ?? 0.02).toFixed(2)} (
            {isAttackSignal ? "ANOMALY" : "NOMINAL"})
          </span>
        </div>
      </div>

      {/* Live Attack-Linked Synchrophasor + TUD RTDS Oscillography */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border-2 border-rule bg-background p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <span className="text-foreground/70">SYNCHROPHASOR RESPONSE (T+{Math.round(t)}s)</span>
            <div className="flex items-center gap-3">
              <span className="text-accent">━━ Hz</span>
              <span className="text-warn">━━ PHASE (°)</span>
            </div>
          </div>
          <svg viewBox="0 0 520 120" className="w-full h-28 bg-card/40 border border-rule">
            <line x1="0" y1="60" x2="520" y2="60" stroke="#30363d" strokeDasharray="4 4" />
            <polyline fill="none" stroke="#bfff2e" strokeWidth="2.2" points={freqPoints} />
            <polyline fill="none" stroke="#ffbf2e" strokeWidth="1.8" points={phasePoints} />
          </svg>
        </div>

        <div className="border-2 border-rule bg-background p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <span className="text-accent font-bold">
              TUD CPPS LIVE TRACE: {scoped.tudTrace.scenario.toUpperCase()} (
              {scoped.liveFrames.length}/60 frames)
            </span>
            <span className="text-foreground/70">
              IED: {scoped.liveFrames.filter((p) => p.iedTrip).length} · vIED:{" "}
              {scoped.liveFrames.filter((p) => p.viedTrip).length}
            </span>
          </div>
          <svg viewBox="0 0 520 100" className="w-full h-28 bg-card/40 border border-rule">
            <polyline fill="none" stroke="#00f0ff" strokeWidth="2" points={tudCurrentPoints} />
          </svg>
        </div>
      </div>

      {/* RICSel21 Live IEC-104 Forensics Strip */}
      <div className="border-2 border-rule bg-background p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
        <div>
          <span className="text-[9px] text-foreground/50 block">SCOPED RICSEL21 PROFILE</span>
          <span className="font-bold text-accent">{scoped.ricsProfile.scenario}</span>
        </div>
        <div>
          <span className="text-[9px] text-foreground/50 block">IEC-104 ASDU EVENTS</span>
          <span className="font-bold text-foreground">{scoped.ricsProfile.totalAsduEvents}</span>
        </div>
        <div>
          <span className="text-[9px] text-foreground/50 block">AVG / MAX INTER-ARRIVAL</span>
          <span className="font-bold text-warn">
            {scoped.ricsProfile.avgInterArrivalSec}s / {scoped.ricsProfile.maxInterArrivalSec}s
          </span>
        </div>
        <div>
          <span className="text-[9px] text-foreground/50 block">TARGETED IOA STREAMS</span>
          <span className="font-bold text-[10px] text-foreground/80">
            {scoped.ricsProfile.sampleAsduStreams.slice(0, 2).join(", ")}
          </span>
        </div>
      </div>

      {/* Mode Selector: AUTO (GRAPH-SCOPED) vs Manual Reference Pin */}
      <div className="space-y-2">
        <p className="mono-label text-[10px] text-foreground/60">
          SCOPING MODE (DEFAULT: AUTO LIVE GRAPH-SCOPED · OR PIN REFERENCE SCENARIO)
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setManualId("auto")}
            className={`px-3 py-2 min-h-[44px] border-2 font-mono text-[10px] font-bold cursor-pointer ${
              manualId === "auto"
                ? "bg-accent text-accent-foreground border-black shadow-comic-sm"
                : "bg-background text-foreground/80 border-rule hover:border-accent"
            }`}
          >
            [AUTO] LIVE GRAPH-SCOPED
          </button>
          {POWER_BENCHMARK_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setManualId(sc.id)}
              className={`px-3 py-2 min-h-[44px] border-2 font-mono text-[10px] font-bold cursor-pointer ${
                manualId === sc.id
                  ? "bg-accent text-accent-foreground border-black shadow-comic-sm"
                  : "bg-background text-foreground/80 border-rule hover:border-accent"
              }`}
            >
              [{sc.dataset}] {sc.code}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Scenario Detail */}
      <div className="border-2 border-rule bg-background p-3.5 font-mono text-xs space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-accent">
            {selectedScenario.dataset} // {selectedScenario.code} — {selectedScenario.title}
          </span>
          <span className="px-2 py-0.5 border border-rule text-[10px]">
            {selectedScenario.classification} · {selectedScenario.protocol} · MITRE{" "}
            {selectedScenario.mitreId}
          </span>
        </div>
        <p className="text-foreground/80 text-[11px]">{selectedScenario.description}</p>
        <p className="text-warn text-[11px]">
          DETECTION SIGNATURE: {selectedScenario.keySignature}
        </p>
      </div>
    </div>
  );
}
