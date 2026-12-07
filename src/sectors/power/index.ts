import type { SectorModule } from "@/sectors/types";
import { getPowerExercise, getPowerScenarioData } from "./scenario";
import { PowerTelemetryCards } from "./PowerTelemetryCards";
import { PowerBenchmarkPanel } from "./PowerBenchmarkPanel";

export const powerSectorModule: SectorModule = {
  id: "power",
  label: "Power Grid",
  benchmarkTabLabel: "[03] TUD CPPS · RICSEL21 · PMU BENCHMARK",
  getScenarioData: getPowerScenarioData,
  getExercise: getPowerExercise,
  TelemetryCards: PowerTelemetryCards,
  BenchmarkPanel: PowerBenchmarkPanel,
};

export default powerSectorModule;
