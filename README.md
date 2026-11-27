<div align="center">

<img src="./public/assets/twinsec-hero.svg" alt="TwinSec Industrial Cyber Range Hero Banner" width="100%" />

<br/>

[![React 19](https://img.shields.io/badge/React-19.2.0-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4.2.1-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![TanStack Start](https://img.shields.io/badge/TanStack_Start-v1.168.60-FF4154?style=flat-square&logo=react)](https://tanstack.com/start)
[![SQLite WAL](https://img.shields.io/badge/SQLite-WAL_Mode-003B57?style=flat-square&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-v0.45.2-C5F74F?style=flat-square&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![MITRE ICS](https://img.shields.io/badge/MITRE_ATT%26CK-ICS_STIX_2.1-FF4D4D?style=flat-square)](https://attack.mitre.org/matrices/ics/)
[![HAI 23.05](https://img.shields.io/badge/HAI_Dataset-23.05_Replay-FFB800?style=flat-square)](https://github.com/icsdataset/hai)
[![BFS Air-Gap](https://img.shields.io/badge/Air--Gap_Severance-%3C_0.03ms-00F0FF?style=flat-square)](https://github.com/)
[![License](https://img.shields.io/badge/License-Proprietary_Research-8892A4?style=flat-square)](#)

<p align="center">
  <b>TwinSec</b> is a local, deterministic <b>Industrial Cyber-Physical Range &amp; Digital Twin Security Simulator</b>.<br/>
  Built for ICS/OT security researchers, SCADA engineers, and SOC defenders, TwinSec models how IT/OT network compromises propagate down the Purdue hierarchy into real physical equipment degradation—and how targeted network air-gapping, register overrides, and safety interlocks arrest cyber-physical cascades.
</p>

[🧭 What TwinSec Solves](#-what-twinsec-is-about) • [📊 Metrics Dashboard](#-operational-telemetry--system-metrics) • [🏛️ Purdue Architecture](#️-purdue-hierarchy--air-gap-severance) • [🏭 Sector Designations](#-critical-infrastructure-sectors--designations) • [🧪 Physics Models](#-mathematical-physics-drift-models) • [💻 Tactical CLI](#-tactical-operator-cli-cyber-range) • [🚀 Quickstart](#-developer-quickstart)

</div>

---

## 🧭 What TwinSec Is About

Most cybersecurity simulators stop at packet logs or IT host alerts. In Industrial Control Systems (ICS) and Operational Technology (OT), however, a compromised engineering workstation or forged control command does not merely leak data—it alters valve positions, governor setpoints, chemical concentrations, turbine rotor frequencies, and safety relays.

**TwinSec bridges the cyber-physical gap** by coupling an interactive OT network graph with deterministic physical-process equations and historical ICS threat intelligence:

- **Cyber-to-Physical Causality:** Compromising a PLC or overwriting a controller register (`Modbus TCP` / `DNP3` / `IEC 60870-5-104`) directly drives continuous physical process variables rather than pre-scripted visual animations.
- **Deterministic Reproducibility:** Seeded PRNG execution (`Mulberry32`) and discrete time-stepped solvers ensure that identical attack paths and operator interventions yield bit-for-bit reproducible outcomes.
- **Empirical Testbed Grounding:** Process baselines, anomaly thresholds, and adversary TTPs are calibrated against the **HAI 23.05** industrial testbed dataset, **MITRE ATT&CK for ICS (STIX 2.1)**, and **OTCAD** historical cyber-physical incidents.
- **Defensive Containment Engineering:** Operators defend live infrastructure from an embedded tactical CLI (`root@twinsec:~#`), isolating compromised zones via Breadth-First Search (BFS) graph severance, patching controller logic, and exporting Sigma detection rules and forensic audit dossiers.

---

## 📊 Operational Telemetry & System Metrics

<div align="center">
  <img src="./public/assets/twinsec-metrics.svg" alt="TwinSec System Metrics Overview" width="100%" />
</div>

---

## ⚡ Core Engineering Specialties

1. **Causal Differential Process Physics (`src/lib/twin/`):**
   Continuous Ordinary Differential Equation (ODE) solvers model physical plant dynamics—most completely in **Municipal Water Treatment** (hydraulic flow, settling tank volume, chemical dosing kinetics, and WHO/SIS chlorine limits) and **Power Generation & Transmission** (synchronous rotor swing dynamics and bearing thermal rise).
2. **Purdue Multi-Ring Reachability & Air-Gap Severance (`src/lib/simulation-graph.ts`):**
   Models industrial networks from Enterprise IT (Level 4) to Field Actuators (Level 0). Every isolation action runs BFS reachability across active edges in `< 0.03 ms` to determine which controllers remain exposed to an adversary pivot and which downstream physical assets are protected.
3. **Native Binary ICS Protocol Decoders (`src/lib/protocols/decoder.ts`):**
   Implements byte-level frame parsing for **Modbus TCP** (`FC03`, `FC06`, `FC16` over Port `502`) and **DNP3** (IEEE 1815 Data Link octets, 16-bit CRC verification, and Application Layer `READ` / `WRITE` / `SELECT-OPERATE` / `DIRECT-OPERATE` over Port `20000`).
4. **Empirical Multi-Loop Anomaly Detection (`src/lib/ml-anomaly-detector.ts`):**
   Evaluates multi-sensor z-score residuals and HAI 23.05 attack windows across Boiler (`P1`), Turbine (`P2`), Water Treatment (`P3`), and Thermal Power (`P4`) loops.
5. **Resilient Multi-Provider AI Orchestration (`src/lib/ai-providers.server.ts`):**
   Routes role briefings, tactical hints, adversary interrogation, and forensic debrief synthesis across `Groq`, `Gemini`, `Cerebras`, `OpenRouter`, and local `Ollama` with strict timeouts and deterministic offline fallbacks.

---

## 🏛️ Purdue Hierarchy & Air-Gap Severance

TwinSec structures every critical-infrastructure environment according to the **Purdue Enterprise Reference Architecture (PERA)**—from **Level 4 (Enterprise IT / Engineering Workstations)** down to **Level 0 (Physical Field Actuators & Sensors)**. When an operator executes `isolate <node_id>`, the BFS graph engine immediately recalculates reachability and severs lateral propagation paths:

<div align="center">
  <img src="./public/assets/purdue-flow.svg" alt="Purdue Hierarchy & Dynamic Air-Gap Flow" width="100%" />
</div>

<details>
<summary><b>🔍 Expand Purdue Zone Designations &amp; Role Breakdown</b></summary>
<br/>

- **Level 4 — Enterprise IT / Engineering Workstation (`EWS-04` / `IT-VPN`):** Remote contractor/vendor VPN ingress and engineering project-file repositories; common initial access vector via credential replay or spear-phishing.
- **Level 3.5 — Industrial DMZ & Process Historian (`HIST-PI` / `DMZ-GW`):** Data diodes, jump hosts, and OPC-UA/Historian buffers that aggregate telemetry and are targeted for HMI trend spoofing.
- **Level 2 — Supervisory Control & OT Switching (`HMI-11` / `SW-A` / `SCADA`):** Operator consoles and industrial Ethernet switches where adversaries issue unauthorized telecontrol commands.
- **Level 1 — Basic Control & Safety Instrumented Systems (`PLC-*` / `RTU-*` / `SIS-*`):** Programmable Logic Controllers, protective relays, and independent hardware Safety Instrumented Systems (SIS) governing physical interlocks.
- **Level 0 — Physical Field Process (`CENT-Δ`, `BRK-33B`, `DOSE-A`, `PUMP-2B`):** Generators, breakers, chemical dosing injectors, compressors, cranes, and chillers where cyber commands manifest as kinetic or chemical impact.

</details>

---

## 🏭 Critical Infrastructure Sectors & Designations

TwinSec models **7 critical-infrastructure sectors** with dedicated Purdue topologies, industrial protocol stacks, and high-resolution schematics. **Power Grid** and **Municipal Water** feature complete continuous ODE process twins, while the remaining 5 sectors operate via causal event-graph propagation and sector-specific telemetry models.

| Sector              | SCADA Target     | Controller & Safety Designations (L1)                           | Physical Actuator & Process Designations (L0)           | Primary Protocols                      | Modeling Depth             |                                                                |
| :------------------ | :--------------- | :-------------------------------------------------------------- | :------------------------------------------------------ | :------------------------------------- | :------------------------- | :------------------------------------------------------------------------ |
| **Power Grid**      | `HOLLOW`         | `PLC-3` (Governor), `PLC-7` (Breaker Relay)                     | `CENT-Δ` (14 MW Generator), `BRK-33B` (HV Breaker)      | `IEC 60870-5-104`, `IEC 61850`, `DNP3` | **Full ODE Twin**          |
| **Municipal Water** | `BASIN`          | `PLC-DOSE` (Chlorine), `PLC-PUMP` (Hydraulics), `SIS-W`         | `DOSE-A` (NaOCl Injector), `PUMP-2B` (Distribution)     | `Modbus TCP`, `OPC-UA`, `DNP3`         | **Full ODE Twin (HAI P3)** |
| **Oil & Gas**       | `SEVENTH BREATH` | `PLC-DIST` (Fractionation), `PLC-COMP` (Anti-Surge), `SIS-SIL3` | `COMP-1A` (Compressor), `FLARE-B` (Flare Header)        | `Modbus TCP`, `OPC-UA`, `HART`         | Causal Event-Graph         | 
| **Manufacturing**   | `MISFIRE`        | `PLC-LINE` (Assembly), `PLC-ROBOT` (Motion Cell)                | `ARM-4X` (Robotic Cell), `CONV-2` (Conveyor Drive)      | `PROFINET`, `EtherNet/IP`, `S7comm`    | Causal Event-Graph         | 
| **Port Logistics**  | `MANIFEST`       | `PLC-CRANE` (Gantry), `PLC-GATE` (TOS Bridge)                   | `STS-01` (Ship-to-Shore Crane), `SPREAD-2` (Spreader)   | `Modbus TCP`, `PROFINET`, `MQTT`       | Causal Event-Graph         |
| **Smart Building**  | `DESIGO`         | `PLC-HVAC` (AHU Control), `PLC-ACCESS` (Badge Controller)       | `CHILL-1` (Centrifugal Chiller), `DOOR-N` (Access Lock) | `BACnet/IP`, `Modbus TCP`              | Causal Event-Graph         |
| **Smart City**      | `CORRIDOR`       | `PLC-TRAF` (Traffic Signal), `PLC-TRANS` (Grid Sub-Node)        | `SIGN-12` (VMS Gateway), `SUB-CITY` (Feeder Switch)     | `NTCIP`, `DNP3`, `MQTT`                | Causal Event-Graph         |

### Complete Process Twin Spotlight: Municipal Water (`BASIN`)

Defined in [`src/lib/twin/process/WaterTreatmentProcess.ts`](./src/lib/twin/process/WaterTreatmentProcess.ts) and calibrated to **HAI 23.05 P3** distributions, the Municipal Water twin models the end-to-end physical treatment chain:

```text
Raw Intake ──▶ Intake Pump ──▶ Settling Tank (2000 m³) ──▶ Chemical Dosing (PLC-DOSE / DOSE-A)
                                                                       │
Network ◀── Distribution Pump (PLC-PUMP / PUMP-2B) ◀── Contact Tank ◀──┘
```

Every variable is causally coupled: `intakePumpSpeed → intakeFlowRate → settlingTankLevel`, `dosingValvePosition → chlorineInjectionRate → chlorineConcentration`, and `distributionPumpSpeed → distributionFlowRate → distributionPressure`. Independent **Safety Instrumented System (SIS)** hardware interlocks trip automatically if chlorine exceeds `10.0 mg/L`, distribution pressure exceeds `7.0 bar`, or settling tank level exceeds `98%` (unless explicitly bypassed by the adversary).

---

## 🧪 Mathematical Physics Drift Models

### 1. Water Treatment Chemical Kinetics & Hydraulics (`WaterTreatmentProcess.ts`)

Disinfectant residual concentration $C(t)$ ($\text{mg/L}$) and settling tank volume $V(t)$ ($\text{m}^3$) evolve continuously from the HAI P3 nominal operating point:

$$V(t) \frac{dC(t)}{dt} = \dot{m}_{\text{dose}}(t) - Q_{\text{out}}(t)\, C(t) - k_d\, C(t)\, V(t)$$

Verified process constants from `WATER_PROCESS_PARAMS`:

- **Settling Tank Capacity:** $V_{\max} = 2000\text{ m}^3$ (nominal operating level $65\% = 1300\text{ m}^3$; overflow alarm $95\%$, low alarm $15\%$)
- **Intake & Distribution Flow:** Max intake $500\text{ m}^3/\text{h}$ ($\eta = 0.92$); max distribution $450\text{ m}^3/\text{h}$ at $3.8\text{ bar}$ nominal ($6.0\text{ bar}$ max no-load)
- **Chemical Dosing & Decay:** Max injection $\dot{m}_{\max} = 4.0\text{ kg/h}$ at $100\%$ valve (`22.1%` nominal for $2.95\text{ mg/L}$); first-order decay rate $k_d = 0.02\text{ min}^{-1}$
- **WHO & SIS Safety Thresholds:** Nominal $2.95\text{ mg/L}$ ($\sigma = 0.6\text{ mg/L}$), minimum disinfection $0.2\text{ mg/L}$, taste/odor threshold $4.0\text{ mg/L}$, acute health risk $8.0\text{ mg/L}$, **SIS hard trip** at $10.0\text{ mg/L}$ chlorine / $7.0\text{ bar}$ / $98\%$ level.

### 2. Synchronous Power Generator Rotor Dynamics (`PowerGridProcess.ts`)

Turbine rotor electrical frequency $f(t)$ and bearing temperature $T_b(t)$ obey the electromechanical swing equation:

$$2H \frac{df(t)}{dt} = \left(\frac{P_m(t) - P_e(t)}{S_{\text{rated}}}\right) f_0 - D \cdot (f(t) - f_0)$$

Verified process constants from `PowerGridProcess.ts`:

- **Nominal Grid Frequency:** $f_0 = 50.0\text{ Hz}$
- **Rotor Inertia Constant:** $H = 4.2\text{ s}$
- **Mechanical vs. Electrical Power:** $P_m(t)$ driven by governor `PLC-3` valve position against electrical load $P_e(t)$
- **Breaker Latch & Thermal Trip:** Breaker `BRK-33B` trips and latches on high-frequency excursion ($f(t) > 52.5\text{ Hz}$) or bearing thermal limit ($T_b(t) > 95.0\text{ °C}$).

<div align="center">
  <img src="./public/assets/threat-matrix-card.svg" alt="TwinSec Threat Radar & Consequence Monitor Card" width="100%" />
</div>

---

## 💻 Tactical Operator CLI Cyber Range

Operators interact directly with the simulated OT network through the embedded Kali-style CLI (`root@twinsec:~#`):

<div align="center">
  <img src="./public/assets/terminal-demo.svg" alt="Interactive Kali Terminal CLI Demo" width="100%" />
</div>

### Range Command Reference

| Command     | Syntax                            | Operational Effect                                                                                                        |
| :---------- | :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| `scan`      | `scan [node_id]`                  | Inspects Purdue layer, exposed OT ports (`502`, `20000`, `2404`), firmware, and compromise status.                        |
| `isolate`   | `isolate <node_id>`               | **Air-gaps the asset** from the OT fieldbus via BFS edge severance (`< 0.03 ms`), blocking downstream pivots.             |
| `reconnect` | `reconnect <node_id>`             | Restores severed physical links and rejoins a quarantined node to the routing matrix.                                     |
| `override`  | `override <node> [param] [val]`   | Forces controller setpoints/registers (e.g., `override plc-3 freq 50.0`) to stabilize physical drift.                     |
| `patch`     | `patch <node_id>`                 | Restores golden ladder-logic checksums and remediates vulnerable controller firmware.                                     |
| `attack`    | `attack <node_id>`                | Injects simulated adversary exploitation payloads (MITRE ICS T0855, T0831) across reachable edges.                        |
| `step`      | `step`                            | Advances the incident timeline to the next chronological attack or telemetry phase.                                       |
| `status`    | `status`                          | Displays live physical variables ($\text{Hz}$, $\text{°C}$, $\text{mg/L}$, $\text{bar}$), MTTD, MTTR, and impact metrics. |
| `sigma`     | `sigma [export]`                  | Compiles YAML Sigma detection rules mapped to observed MITRE ATT&CK for ICS techniques.                                   |
| `export`    | `export [pdf\|report\|csv\|json]` | Exports run telemetry or generates a 6-page vector forensic dossier PDF.                                                  |

---

## 🔬 Binary ICS Protocol Decoders

Located in [`src/lib/protocols/decoder.ts`](./src/lib/protocols/decoder.ts), TwinSec parses raw hexadecimal/byte payloads for industrial fieldbus protocols:

```text
[Modbus TCP MBAP Header]
00 01 00 00 00 06 01 03 00 64 00 0A
──┬── ──┬── ──┬── ─┬ ─┬ ──┬── ──┬──
  │     │     │    │  │   │     └─ Register Count: 10
  │     │     │    │  │   └─────── Start Address: 0x0064 (Register 100)
  │     │     │    │  └─────────── Function Code: 0x03 (Read Holding Registers)
  │     │     │    └────────────── Unit Identifier: 0x01 (PLC-3)
  │     │     └─────────────────── Length: 6 bytes
  │     └───────────────────────── Protocol ID: 0x0000 (Modbus)
  └─────────────────────────────── Transaction ID: 0x0001
```

- **Modbus TCP (`Port 502`):** Decodes MBAP headers and Function Codes `FC03` (Read Holding Registers), `FC06` (Write Single Register), and `FC16` (Write Multiple Registers).
- **DNP3 (`IEEE 1815 / Port 20000`):** Decodes Data Link frames (`0x0564` sync octets, source/destination addresses, control byte), 16-bit CRC integrity, and Application Layer commands (`READ`, `WRITE`, `SELECT/OPERATE`, `DIRECT OPERATE`).

---

## 📊 Ground Truth Benchmarks & Datasets

TwinSec ships with local, offline-verified industrial security datasets under [`dataset/`](./dataset/):

1. **HAI 23.05 ICS Security Dataset (`dataset/hai/hai-23.05/`):**
   - Multi-loop industrial testbed telemetry (`hai-test1.csv`, `label-test1.csv`, `summary_label1.txt`) spanning Boiler (`P1`), Turbine (`P2`), Water Treatment (`P3`), and Thermal Power (`P4`).
   - Labeled ground-truth attack windows used to calibrate Water physics and evaluate multi-sensor anomaly detection.
2. **MITRE ATT&CK for ICS STIX 2.1 (`dataset/mitre/ics-attack.json`):**
   - Complete STIX 2.1 bundle indexing 81+ industrial adversary techniques, tactics, platforms, and mitigations.
3. **OTCAD Historical Cyber Incidents (`dataset/otcad/cyberattacks.json`):**
   - Structured incident repository cataloging landmark OT attacks including Stuxnet, Ukraine Power Grid (Industroyer), Triton/TRISIS, Maroochy Water, and Colonial Pipeline.

---

## 🗄️ Database Architecture

TwinSec persists state in a local SQLite database ([`data/twinsec.db`](./data/twinsec.db)) configured in **Write-Ahead Logging (WAL)** mode via **Drizzle ORM** ([`src/lib/db/schema.ts`](./src/lib/db/schema.ts)):

```text
twinsec.db
├── operators            -> Operator callsigns, clearance levels, bcrypt password hashes, roles
├── sessions             -> HttpOnly authenticated operator session tokens
├── training_runs        -> Drill debrief ledger (sector, branch, MTTD/MTTR, impact cost, role)
├── audit_logs           -> Append-only forensic timeline of operator & system actions
├── simulation_scenarios -> Custom AI- and operator-authored cyber range scenarios
├── leaderboard_entries  -> Recorded drill scores and containment metrics
├── mitre_techniques     -> Relational cache of STIX 2.1 ICS TTP definitions
├── otcad_incidents      -> Relational cache of historical cyber incident case files
├── hai_attack_periods   -> Ground-truth anomaly attack windows from HAI 23.05
├── experiments          -> Reproducible simulation experiment seeds & metrics
├── simulation_events    -> Immutable event store capturing state transitions
└── simulation_snapshots -> Time-series state checkpoints for deterministic rollback
```

---

## 🚀 Developer Quickstart

### 1. Prerequisites

- **Node.js:** `v20.x` or `v22.x` (LTS recommended; CI runs on Node `22`)
- **Package Manager:** `npm` v10+

### 2. Installation & Environment Setup

```bash
# Clone the repository
git clone https://github.com/viraj-mvp/twinsec.git
cd twinsec

# Install dependencies (use --legacy-peer-deps for React 19 peer alignment)
npm install --legacy-peer-deps

# Create local environment file from template
cp .env.example .env
```

### 3. Configure Environment & AI Providers

Review `.env` (see [`.env.example`](./.env.example)). Local database defaults work out of the box; supplying at least one AI key enables live LLM briefings, adversary chat, and AI forensic dossier synthesis (falling back gracefully to deterministic local engines when offline):

```env
# Database & Session
DB_PATH=./data/twinsec.db
SESSION_SECRET=32_byte_random_hex_secret_here
NODE_ENV=development

# Multi-Provider AI Gateway Keys (Optional — deterministic fallback when omitted)
GROQ_API_KEY=gsk_your_groq_key_here
CEREBRAS_API_KEY=csk_your_cerebras_key_here
GEMINI_API_KEY=AIza_your_gemini_key_here
OPENROUTER_API_KEY=sk-or_your_openrouter_key_here

# Local Offline LLM Fallback
OLLAMA_BASE_URL=http://localhost:11434/v1
OLLAMA_MODEL=qwen2.5:7b
```

### 4. Run Development Server

```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** to enter the TwinSec War Room (`/simulation`), Operations Dashboard (`/dashboard`), Case Files (`/case-files`), Threat Profiles (`/threat-profiles`), and Training Ledger (`/training-ledger`).

---

## 🧪 Automated Verification & Diagnostics

All test suites and build gates can be run directly via `npm` scripts defined in [`package.json`](./package.json):

```bash
# 1. System Health & Database Diagnostic
npm run health

# 2. TypeScript Type Checking & ESLint / Prettier Validation
npx tsc --noEmit
npm run lint

# 3. Full Unit, Protocol, Physics, Topology & PDF Test Suite
npm test

# 4. End-to-End Browser Verification
npm run test:e2e

# 5. Production Build Validation
npm run build
```

---

## 📋 Architectural Boundaries & Limitations

- **Software Emulation:** TwinSec is a software cyber-physical simulation and research testbed. It evaluates binary protocol frames and differential process models in software and does not connect to live high-voltage equipment or physical PLC hardware racks.
- **Discrete Integration:** Process dynamics use discrete numerical solvers ($\Delta t = 1.0\text{s}$) designed for real-time cyber range training and causal analysis, not sub-millisecond electromagnetic transient simulation (EMTP).
- **Physics Depth per Sector:** Full continuous differential physics is implemented for **Power Grid** and **Municipal Water**. The remaining 5 sectors operate using causal event-graph propagation, Purdue topology reachability, and SCADA schematics.
- **Local-First Persistence:** All simulation state, operator accounts, and drill ledgers reside locally in SQLite (`data/twinsec.db`). TwinSec never executes live network scans against external third-party hosts.

---

<div align="center">
  <a href="https://github.com/viraj-mvp">
    <img src="https://img.shields.io/badge/ENGINEERED%20BY-VIRAJ-BFFF2E?style=for-the-badge&logo=target&logoColor=000000&labelColor=161b22" alt="Made by Viraj" />
  </a>
  <br/>
  <sub>TwinSec Cyber-Physical Range · Built for ICS/OT Security Research · Systematic Industrial Neo-Brutalism</sub>
</div>
