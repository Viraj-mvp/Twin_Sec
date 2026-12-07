import { useMemo } from "react";
import { HaiReplayPanel } from "@/components/simulation/HaiReplayPanel";
import type { SectorBenchmarkProps } from "@/sectors/types";
import { downloadBlobFile } from "@/lib/utils";
import { scopeWaterDatasetFrame } from "./dataset-engine";

export function WaterHaiPanel(props: SectorBenchmarkProps) {
  const scoped = useMemo(
    () =>
      scopeWaterDatasetFrame({
        t: props.t,
        totalTime: props.totalTime,
        activeIdx: props.activeIdx,
        compromisedNodes: props.compromisedNodes,
        isolatedNodes: props.isolatedNodes,
        patchedNodes: props.patchedNodes,
        controllerOverrides: props.controllerOverrides,
        physicsMul: props.graphState?.physicsMul,
        haiBaseline: {
          chlorinePpm: props.graphState?.waterPhysics?.chlorinePpm ?? 2.95,
          pressureBar: (props.graphState?.waterPhysics?.distributionPressureBar ?? 3.8) - 2.76,
        },
        waterAttackId: props.waterAttackId,
      }),
    [
      props.t,
      props.totalTime,
      props.activeIdx,
      props.compromisedNodes,
      props.isolatedNodes,
      props.patchedNodes,
      props.controllerOverrides,
      props.graphState?.physicsMul,
      props.graphState?.waterPhysics?.chlorinePpm,
      props.graphState?.waterPhysics?.distributionPressureBar,
      props.waterAttackId,
    ],
  );

  return (
    <div className="w-full space-y-3">
      <div className="border-2 border-rule bg-card px-4 py-3 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <p className="text-[10px] text-accent font-bold">{scoped.scopingReason}</p>
          <p className="text-[10px] text-foreground/70 truncate">
            3-TRUTHS: {scoped.waterTruths.discrepancies.summary} · PUMP STRESS{" "}
            {scoped.waterTruths.physical.pumpStress.toFixed(0)}% · LOGIC{" "}
            {scoped.waterTruths.plc.logicIntegrity}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            downloadBlobFile(
              scoped.haiAlignedCsv,
              `twinsec-water-${scoped.spec.id}.csv`,
              "text/csv;charset=utf-8;",
            )
          }
          className="border-2 border-accent bg-accent/15 text-accent px-3 py-1.5 min-h-[44px] text-[10px] font-bold hover:bg-accent hover:text-accent-foreground cursor-pointer shrink-0"
        >
          EXPORT SCOPED WATER CSV
        </button>
      </div>

      <HaiReplayPanel
        onClose={props.onClose}
        sector={props.sector}
        t={props.t}
        totalTime={props.totalTime}
        activeIdx={props.activeIdx}
        activeEvent={props.activeEvent}
        isolatedNodes={props.isolatedNodes}
        patchedNodes={props.patchedNodes}
        compromisedNodes={props.compromisedNodes}
        choices={props.choices}
        onApplyAdvisory={props.onApplyAdvisory}
      />
    </div>
  );
}
