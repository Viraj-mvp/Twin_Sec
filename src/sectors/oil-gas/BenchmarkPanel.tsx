import type { SectorBenchmarkProps } from "@/sectors/types";
import { SectorBenchmarkView } from "@/components/simulation/SectorBenchmarkView";
import { OIL_GAS_ATTACK_LIBRARY } from "./sector-engine";

export function OilGasBenchmarkPanel({
  graphState,
  t,
  onSelectSectorAttack,
  onClose,
}: SectorBenchmarkProps) {
  return (
    <SectorBenchmarkView
      title="REFINERY OVERPRESSURE, COMPRESSOR SURGE & SIS-OG TELEMETRY"
      subtitle="OIL & GAS SECTOR · DELTA-12 REAL-TIME GRAPH-SCOPED ENGINE"
      telemetry={graphState?.sectorTelemetry}
      attacks={OIL_GAS_ATTACK_LIBRARY}
      t={t}
      onSelectAttack={onSelectSectorAttack}
      onClose={onClose}
    />
  );
}
