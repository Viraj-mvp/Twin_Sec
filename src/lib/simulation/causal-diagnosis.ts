/**
 * causal-diagnosis.ts
 *
 * Deterministic industrial causal inference engine for cyber-physical incident diagnostics.
 * Evaluates active telemetry anomalies and returns both:
 * 1. Plain-language, deeply humanised narratives for non-technical stakeholders.
 * 2. Step-by-step Purdue Model traversal chains for technical operators.
 */

import type { SimEventRecord } from "./event-store";

export interface HumanStory {
  headline: string;
  whatHappened: string;
  theBreakIn: string;
  theDeception: string;
  thePhysicalDanger: string;
  theDefenseMove: string;
  communityImpact: string;
}

export interface CausalExplanation {
  summary: string;
  rootCauseNodeId: string;
  causalChainSteps: string[];
  recommendedAction: string;
  suggestedCmd?: string;
  source: "deterministic-engine" | "llm-enriched";
  humanStory: HumanStory;
}

function getSectorPlainName(sector: string): string {
  switch (sector.toLowerCase()) {
    case "water":
      return "Municipal Drinking Water Plant";
    case "power":
      return "High-Voltage Electric Power Grid Substation";
    case "oil-gas":
      return "Petroleum Refinery & Pipeline Facility";
    case "manufacturing":
      return "Automated Industrial Manufacturing Plant";
    case "port":
      return "Maritime Container Terminal & Port Logistics";
    case "smart-building":
      return "High-Rise Commercial Facility & Smart Building";
    case "smart-city":
      return "Municipal Smart City & Emergency Dispatch";
    default:
      return "Critical Infrastructure Industrial Facility";
  }
}

export function getInstantCausalDiagnosis(
  sector: string,
  event: SimEventRecord | null,
): CausalExplanation | null {
  if (!event) return null;
  const node = (event.sourceAssetId || "SCADA").toUpperCase();
  const rawTitle = (event.title || "").toLowerCase();
  const facility = getSectorPlainName(sector);

  let summary = "";
  let causalChainSteps: string[] = [];
  let recommendedAction = "";
  let suggestedCmd = `isolate ${event.sourceAssetId}`;

  let humanStory: HumanStory;

  if (
    rawTitle.includes("vpn") ||
    rawTitle.includes("teamviewer") ||
    rawTitle.includes("spear-phish") ||
    rawTitle.includes("pin 1111") ||
    rawTitle.includes("initial") ||
    rawTitle.includes("jump-host")
  ) {
    summary = `Perimeter compromise on asset [${node}]: Adversary bypassed authentication boundary and established unmonitored ingress into the OT supervisory LAN.`;
    causalChainSteps = [
      `1. External network ingress established to ${node} via remote protocol`,
      `2. Credential harvesting / default credential authentication confirmed`,
      `3. Session opened without secondary multi-factor challenge`,
      `4. Attacker staging lateral reconnaissance into Purdue Ring 2 SCADA HMI`,
    ];
    suggestedCmd = `isolate ${event.sourceAssetId}`;
    recommendedAction = `Execute immediate network severance on ${node} and revoke all active remote session tokens.`;

    humanStory = {
      headline: `Unauthorized Remote Intrusion Detected at ${facility}`,
      whatHappened: `An outside attacker has unlocked a digital doorway into the facility by breaking into [${node}]. They are now sitting inside the plant's internal computer network, quietly mapping out the machinery.`,
      theBreakIn: `The attacker found an unmonitored remote connection (like an old remote desktop or VPN portal) that wasn't properly guarded with two-factor verification. Using guessed or stolen credentials, they bypassed the outer firewall.`,
      theDeception: `The intruder is disguising their internet traffic to look like a normal remote maintenance worker so the automated alarms don't immediately disconnect them.`,
      thePhysicalDanger: `If the attacker stays inside this network, they can reach the master control screens and start turning heavy industrial machinery on or off at will.`,
      theDefenseMove: `Severing the network connection to [${node}] (air-gapping) instantly kicks the intruder out of the facility before they can send dangerous commands to physical pumps or circuit breakers.`,
      communityImpact: `Early containment at the perimeter prevents any disruption to public service, keeping municipal systems operating safely and securely.`,
    };
  } else if (
    rawTitle.includes("setpoint") ||
    rawTitle.includes("dosing") ||
    rawTitle.includes("asdu") ||
    rawTitle.includes("naoh") ||
    rawTitle.includes("command") ||
    rawTitle.includes("breaker") ||
    rawTitle.includes("valve")
  ) {
    summary = `Unauthorized parameter tampering detected on [${node}]: Process setpoint walked beyond safe physical bounds without supervisory alarm trip.`;
    causalChainSteps = [
      `1. Compromised supervisory host dispatched command write message`,
      `2. Industrial protocol message accepted by ${node} without secondary hardware interlock`,
      `3. Physical actuator received abnormal setpoint, initiating process drift`,
      `4. Telemetry trend divergence detected between digital twin model and field sensor`,
    ];
    suggestedCmd = `isolate ${event.sourceAssetId}`;
    recommendedAction = `Lock controller registers on ${node} into READ_ONLY mode and engage manual physical bypass.`;

    const physicalContext =
      sector === "water"
        ? "trying to pump dangerous amounts of caustic chemicals into the drinking water supply"
        : sector === "power"
          ? "forcing high-voltage breakers to trip open, which could cause a sudden blackout"
          : "forcing emergency valves open, threatening hazardous leaks or over-pressurization";

    humanStory = {
      headline: `Malicious Tampering of Plant Machinery via [${node}]`,
      whatHappened: `An attacker is secretly tampering with the physical equipment at the ${facility}. They are ${physicalContext}, while attempting to make the control screens look normal.`,
      theBreakIn: `After infiltrating the facility's control network, the attacker sent rogue instruction packets straight into [${node}], overriding the normal operating safety limits.`,
      theDeception: `The attacker is actively 'walking' the dials—changing settings incrementally rather than all at once—hoping the human operators won't notice until physical damage has already occurred.`,
      thePhysicalDanger: `Left unchecked, this parameter shift will push the physical equipment past its safe operational threshold, causing physical equipment damage, chemical contamination, or widespread outages.`,
      theDefenseMove: `Isolating [${node}] locks out the rogue control commands and switches the facility into safe local fallback mode, halting the dangerous chemical/electrical drift immediately.`,
      communityImpact: `Halting this tampering guarantees clean drinking water and unbroken electrical power to thousands of homes and local hospitals.`,
    };
  } else if (
    rawTitle.includes("dos") ||
    rawTitle.includes("flood") ||
    rawTitle.includes("offline") ||
    rawTitle.includes("crashed") ||
    rawTitle.includes("siprotec") ||
    rawTitle.includes("slammer")
  ) {
    summary = `Telemetry blindness / Denial of Service on [${node}]: Protective controller blinded via network buffer saturation or firmware memory corruption.`;
    causalChainSteps = [
      `1. High-frequency packet flood or exploit payload dispatched to ${node}`,
      `2. Controller communication stack crashed; watchdog timer failed to reset`,
      `3. Supervisory SCADA lost live telemetry feedback from field actuators`,
      `4. Physical protective trips vulnerable to blind execution under live load`,
    ];
    suggestedCmd = `isolate ${event.sourceAssetId}`;
    recommendedAction = `Sever flood source IP immediately and cycle power to restore autonomous watchdog trips.`;

    humanStory = {
      headline: `Safety Sensors and Controllers Blinded on [${node}]`,
      whatHappened: `The control screens have gone blank for [${node}]. The attacker blasted the controller with a massive flood of data, essentially 'blinding' the plant operators so they cannot see what the machinery is doing.`,
      theBreakIn: `The attacker used a flood of junk data packets or a software flaw to overload the computer chip inside [${node}], causing its communications to freeze and crash.`,
      theDeception: `While the operators are distracted trying to figure out why their screens froze, the attacker can manipulate the physical machinery completely undetected.`,
      thePhysicalDanger: `Running heavy industrial machinery 'blind' without active temperature, pressure, or frequency readings is extremely dangerous and can trigger explosive pressure buildups or transformer fires.`,
      theDefenseMove: `Air-gapping the flood source and rebooting [${node}] into isolated autonomous control restores safety watchdog trips and brings dials back online.`,
      communityImpact: `Restoring safety monitors ensures plant operators maintain 24/7 visibility over community life-support systems.`,
    };
  } else {
    summary = `Physical telemetry drift verified on [${node}]: Process metrics diverging from nominal baseline envelope.`;
    causalChainSteps = [
      `1. Intrusion traversed Purdue Model boundaries reaching Level 1 controller ${node}`,
      `2. Control logic altered, inducing physical telemetry drift`,
      `3. CyberX ML anomaly classifier flagged statistical Z-score outlier`,
      `4. Consequence trajectory moving toward safety shutdown threshold`,
    ];
    suggestedCmd = `isolate ${event.sourceAssetId}`;
    recommendedAction = `Isolate ${node} from the control bus and cross-verify with analog field gauges.`;

    humanStory = {
      headline: `Abnormal Equipment Behavior Detected on [${node}]`,
      whatHappened: `Digital twin anomaly sensors have detected strange, abnormal behavior on [${node}]. The physical equipment is vibrating or shifting away from its normal safe rhythm.`,
      theBreakIn: `Subtle malicious instructions have slipped across network boundaries into controller [${node}], altering its internal timing and operation.`,
      theDeception: `The changes are subtle enough that standard alert bells didn't ring, but computer models comparing expected physics against actual physics caught the variance.`,
      thePhysicalDanger: `Even small continuous deviations in pressure, speed, or dosage will eventually wear out machinery, crack pipelines, or degrade utility safety over time.`,
      theDefenseMove: `Isolating [${node}] from the data bus stops the rogue influence and allows field technicians to verify dials with physical manual gauges.`,
      communityImpact: `Proactive detection keeps the facility running smoothly without emergency shutdowns or public service interruptions.`,
    };
  }

  return {
    summary,
    rootCauseNodeId: event.sourceAssetId || "SCADA",
    causalChainSteps,
    recommendedAction,
    suggestedCmd,
    source: "deterministic-engine",
    humanStory,
  };
}
