import type { SectorBenchmarkProps } from "@/sectors/types";
import { SectorBenchmarkView } from "@/components/simulation/SectorBenchmarkView";
import { SMART_BUILDING_ATTACK_LIBRARY } from "./sector-engine";

export function SmartBuildingBenchmarkPanel({
  graphState,
  t,
  onSelectSectorAttack,
  onClose,
}: SectorBenchmarkProps) {
  return (
    <SectorBenchmarkView
      title="BACNET CHILLER, MDF THERMAL & ACCESS CONTROL TELEMETRY"
      subtitle="SMART BUILDING SECTOR · MIDTOWN-NORTH REAL-TIME GRAPH-SCOPED ENGINE"
      telemetry={graphState?.sectorTelemetry}
      attacks={SMART_BUILDING_ATTACK_LIBRARY}
      t={t}
      onSelectAttack={onSelectSectorAttack}
      onClose={onClose}
    />
  );
}
