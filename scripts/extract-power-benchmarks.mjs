import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TUD_ROOT = path.join(
  ROOT,
  "dataset",
  "2026_03_17_CPPS_Dataset_CyberSec_DigitalSubstation_TUD",
  "2026_03_17_CPPS_Dataset_CyberSec_DigitalSubstation_TUD",
  "Scenarios",
);
const RICS_ROOT = path.join(
  ROOT,
  "dataset",
  "2021_attack_rics-master",
  "2021_attack_rics-master",
  "CSV",
);
const OUT_DIR = path.join(ROOT, "dataset", "power-grid");

function findFirstRscadCsv(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      const found = findFirstRscadCsv(full);
      if (found) return found;
    } else if (e.name.endsWith("_rscad.csv")) {
      return full;
    }
  }
  return null;
}

function extractTudScenario(scenarioName, csvPath) {
  const raw = fs.readFileSync(csvPath, "utf8");
  const lines = raw.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return null;

  const headers = lines[0].split(",");
  const idx = {
    time: headers.indexOf("time"),
    ia: headers.indexOf("I1_a"),
    ib: headers.indexOf("I1_b"),
    ic: headers.indexOf("I1_c"),
    flt: headers.indexOf("FLT_input"),
    cb: headers.indexOf("CB1_state"),
    ied: headers.indexOf("ied_trip_signal"),
    vied: headers.indexOf("vied_trip_signal"),
    va: headers.indexOf("V1_a"),
    vb: headers.indexOf("V1_b"),
    vc: headers.indexOf("V1_c"),
  };

  const dataRows = lines.slice(1);
  const buckets = 60;
  const bucketSize = Math.max(1, Math.floor(dataRows.length / buckets));
  const series = [];

  for (let b = 0; b < buckets; b++) {
    const start = b * bucketSize;
    const end = Math.min(dataRows.length, start + bucketSize);
    if (start >= dataRows.length) break;

    let sumV2 = 0;
    let sumI2 = 0;
    let count = 0;
    let cbClosed = 1;
    let fltActive = 0;
    let iedTrip = 0;
    let viedTrip = 0;
    let tVal = 0;

    for (let i = start; i < end; i++) {
      const cols = dataRows[i].split(",");
      if (cols.length < 11) continue;
      const t = parseFloat(cols[idx.time]) || 0;
      const ia = parseFloat(cols[idx.ia]) || 0;
      const ib = parseFloat(cols[idx.ib]) || 0;
      const ic = parseFloat(cols[idx.ic]) || 0;
      const va = parseFloat(cols[idx.va]) || 0;
      const vb = parseFloat(cols[idx.vb]) || 0;
      const vc = parseFloat(cols[idx.vc]) || 0;

      sumI2 += (ia * ia + ib * ib + ic * ic) / 3;
      sumV2 += (va * va + vb * vb + vc * vc) / 3;
      if (parseFloat(cols[idx.cb]) === 0) cbClosed = 0;
      if (parseFloat(cols[idx.flt]) > 0.5) fltActive = 1;
      if (parseFloat(cols[idx.ied]) > 0.5) iedTrip = 1;
      if (parseFloat(cols[idx.vied]) > 0.5) viedTrip = 1;
      tVal = t;
      count++;
    }

    if (count > 0) {
      series.push({
        tSec: Number(tVal.toFixed(3)),
        vRmsKv: Number(Math.sqrt(sumV2 / count).toFixed(2)),
        iRmsA: Number(Math.sqrt(sumI2 / count).toFixed(3)),
        cbClosed: cbClosed === 1,
        faultActive: fltActive === 1,
        iedTrip: iedTrip === 1,
        viedTrip: viedTrip === 1,
      });
    }
  }

  return {
    id: `tud-${scenarioName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    scenario: scenarioName,
    sourceFile: path.basename(csvPath),
    rawRowCount: dataRows.length,
    points: series,
  };
}

function extractRicsScenarios() {
  const dirs = fs.readdirSync(RICS_ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "prev");
  const scenarios = [];

  for (const dir of dirs) {
    const fullDir = path.join(RICS_ROOT, dir.name);
    const csvFiles = fs.readdirSync(fullDir).filter((f) => f.endsWith(".csv"));
    let totalEvents = 0;
    const ioaTargets = [];
    const interArrivals = [];

    for (const f of csvFiles) {
      const content = fs.readFileSync(path.join(fullDir, f), "utf8");
      const rows = content.split(/\r?\n/).slice(1).filter(Boolean);
      totalEvents += rows.length;
      if (f.includes("M_DP_TB_1") || f.includes("M_ME_NA_1") || f.includes("M_SP_NA_1")) {
        ioaTargets.push(f.replace(/^1_export_RTUA_/, "").replace(/\.csv$/, ""));
      }
      if (rows.length >= 2) {
        let prev = parseFloat(rows[0].split(",")[0]);
        for (let i = 1; i < Math.min(rows.length, 200); i++) {
          const cur = parseFloat(rows[i].split(",")[0]);
          if (Number.isFinite(cur) && Number.isFinite(prev) && cur >= prev) {
            interArrivals.push(cur - prev);
          }
          prev = cur;
        }
      }
    }

    const avgGapSec =
      interArrivals.length > 0
        ? Number((interArrivals.reduce((a, b) => a + b, 0) / interArrivals.length).toFixed(3))
        : 0;
    const maxGapSec =
      interArrivals.length > 0 ? Number(Math.max(...interArrivals).toFixed(3)) : 0;

    scenarios.push({
      id: `rics-${dir.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      scenario: dir.name,
      csvFileCount: csvFiles.length,
      totalAsduEvents: totalEvents,
      avgInterArrivalSec: avgGapSec,
      maxInterArrivalSec: maxGapSec,
      sampleAsduStreams: ioaTargets.slice(0, 6),
    });
  }

  return scenarios;
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const tudScenarioDirs = fs.readdirSync(TUD_ROOT, { withFileTypes: true }).filter((d) => d.isDirectory());
const tudScenarios = [];
for (const d of tudScenarioDirs) {
  const csvPath = findFirstRscadCsv(path.join(TUD_ROOT, d.name));
  if (csvPath) {
    const extracted = extractTudScenario(d.name, csvPath);
    if (extracted) tudScenarios.push(extracted);
  }
}

fs.writeFileSync(
  path.join(OUT_DIR, "tud-substation-benchmarks.json"),
  JSON.stringify(
    {
      dataset: "TUD CPPS Digital Substation (RTDS + IEC 61850 HIL)",
      doi: "10.5281/zenodo.15371179",
      scenarios: tudScenarios,
    },
    null,
    2,
  ),
);

const ricsScenarios = extractRicsScenarios();
fs.writeFileSync(
  path.join(OUT_DIR, "ricsel21-scada-benchmarks.json"),
  JSON.stringify(
    {
      dataset: "RICSel21 IEC 60870-5-104 Power Grid SCADA Testbed",
      origin: "Swedish MSB / FOI RICS-el",
      scenarios: ricsScenarios,
    },
    null,
    2,
  ),
);

console.log(`Extracted ${tudScenarios.length} TUD CPPS scenarios and ${ricsScenarios.length} RICSel21 scenarios to ${OUT_DIR}`);
