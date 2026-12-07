import type { SectorBenchmarkProps } from "@/sectors/types";
import { SectorBenchmarkView } from "@/components/simulation/SectorBenchmarkView";
import { SMART_CITY_ATTACK_LIBRARY } from "./sector-engine";

export function SmartCityBenchmarkPanel({
  graphState,
  t,
  onSelectSectorAttack,
  onClose,
}: SectorBenchmarkProps) {
  return (
    <SectorBenchmarkView
      title="NTCIP SIGNAL LOCKOUT, CORRIDOR CONGESTION & EVP TELEMETRY"
      subtitle="SMART CITY SECTOR · CORRIDOR REAL-TIME GRAPH-SCOPED ENGINE"
      telemetry={graphState?.sectorTelemetry}
      attacks={SMART_CITY_ATTACK_LIBRARY}
      t={t}
      onSelectAttack={onSelectSectorAttack}
      onClose={onClose}
    />
  );
}
