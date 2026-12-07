import type { SectorModule } from "@/sectors/types";
import { getWaterExercise, getWaterScenarioData } from "./scenario";
import { WaterTelemetryCards } from "./WaterTelemetryCards";
import { WaterHaiPanel } from "./WaterHaiPanel";

export const waterSectorModule: SectorModule = {
  id: "water",
  label: "Municipal Water",
  benchmarkTabLabel: "[03] HAICON 23.05 SENSOR DRIFT",
  getScenarioData: getWaterScenarioData,
  getExercise: getWaterExercise,
  TelemetryCards: WaterTelemetryCards,
  BenchmarkPanel: WaterHaiPanel,
};

export default waterSectorModule;
