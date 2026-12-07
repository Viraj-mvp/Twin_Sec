import type { SectorId } from "@/data/scenarios";
import type { SectorModule } from "./types";

const sectorCache = new Map<SectorId, SectorModule>();

const SECTOR_LOADERS: Record<SectorId, () => Promise<{ default: SectorModule }>> = {
  power: () => import("./power/index"),
  water: () => import("./water/index"),
  "oil-gas": () => import("./oil-gas/index"),
  manufacturing: () => import("./manufacturing/index"),
  port: () => import("./port/index"),
  "smart-building": () => import("./smart-building/index"),
  "smart-city": () => import("./smart-city/index"),
};

/**
 * Dynamically loads and caches only the requested sector module.
 * Vite code-splits each sector folder so inactive sectors are not loaded or executed.
 */
export async function loadSectorModule(sector: SectorId): Promise<SectorModule> {
  const cached = sectorCache.get(sector);
  if (cached) return cached;

  const loader = SECTOR_LOADERS[sector] || SECTOR_LOADERS.power;
  const mod = await loader();
  sectorCache.set(sector, mod.default);
  return mod.default;
}

export function getCachedSectorModule(sector: SectorId): SectorModule | null {
  return sectorCache.get(sector) ?? null;
}
