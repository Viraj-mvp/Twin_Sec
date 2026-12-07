import type { SectorModule } from "@/sectors/types";
import { getSmartBuildingExercise, getSmartBuildingScenarioData } from "./scenario";
import { SmartBuildingTelemetryCards } from "./TelemetryCards";
import { SmartBuildingBenchmarkPanel } from "./BenchmarkPanel";

export const smartBuildingSectorModule: SectorModule = {
  id: "smart-building",
  label: "Smart Building",
  benchmarkTabLabel: "[03] BMS BACNET & ACCESS DRIFT",
  getScenarioData: getSmartBuildingScenarioData,
  getExercise: getSmartBuildingExercise,
  TelemetryCards: SmartBuildingTelemetryCards,
  BenchmarkPanel: SmartBuildingBenchmarkPanel,
};

export default smartBuildingSectorModule;
