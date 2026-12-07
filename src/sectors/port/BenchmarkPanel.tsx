import type { SectorBenchmarkProps } from "@/sectors/types";
import { SectorBenchmarkView } from "@/components/simulation/SectorBenchmarkView";
import { PORT_ATTACK_LIBRARY } from "./sector-engine";

export function PortBenchmarkPanel({
  graphState,
  t,
  onSelectSectorAttack,
  onClose,
}: SectorBenchmarkProps) {
  return (
    <SectorBenchmarkView
      title="TOS MANIFEST, STS CRANE SWAY & REEFER COLD-CHAIN TELEMETRY"
      subtitle="PORT LOGISTICS SECTOR · BERTH 7-14 REAL-TIME GRAPH-SCOPED ENGINE"
      telemetry={graphState?.sectorTelemetry}
      attacks={PORT_ATTACK_LIBRARY}
      t={t}
      onSelectAttack={onSelectSectorAttack}
      onClose={onClose}
    />
  );
}
