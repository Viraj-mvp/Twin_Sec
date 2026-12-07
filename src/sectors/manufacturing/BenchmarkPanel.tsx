import type { SectorBenchmarkProps } from "@/sectors/types";
import { SectorBenchmarkView } from "@/components/simulation/SectorBenchmarkView";
import { MANUFACTURING_ATTACK_LIBRARY } from "./sector-engine";

export function ManufacturingBenchmarkPanel({
  graphState,
  t,
  onSelectSectorAttack,
  onClose,
}: SectorBenchmarkProps) {
  return (
    <SectorBenchmarkView
      title="LINE-A VISION QA, ROBOT TORQUE & SAFETY RELAY TELEMETRY"
      subtitle="MANUFACTURING SECTOR · REAL-TIME GRAPH-SCOPED ENGINE"
      telemetry={graphState?.sectorTelemetry}
      attacks={MANUFACTURING_ATTACK_LIBRARY}
      t={t}
      onSelectAttack={onSelectSectorAttack}
      onClose={onClose}
    />
  );
}
