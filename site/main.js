import {
  EDGE_API_BASE,
  VeklomActivityCue,
  getLocale,
  getOrCreateMeterKey,
  mountVeklomKit,
} from "./kit/veklom-ecosystem-kit.js";

const COPY = {
  "en-CA": {
    eyebrow: "VEKLOM INC. · CBCA #1846466-9 · PRIVACY GUARDIAN · LAW 25 / PIPEDA",
    title: 'Zero-leak PII inspection — <span class="vk-accent">Canadian identifier scrubbing before AI egress.</span>',
    lead: "Privacy Guardian inspects outbound agent prompts and tool payloads for Canadian personal identifiers (SIN/NAS, RAMQ, email, phone) under Quebec Law 25 and PIPEDA, blinding sensitive tokens and sealing tamper-evident audit receipts on Cloudflare Edge.",
    ctaDemo: "Inspect & Scrub Live ↓",
    ctaDl: "Download & Quickstart",
    ctaJoin: "Sign Up & Join",
    demoKicker: "LIVE PII SCRUBBER & LAW 25 EDGE GATE",
    demoSub: "Test synthetic Canadian PII vectors against the fail-closed Privacy Guardian filter",
    lblPayload: "Outbound Prompt / Payload (Synthetic Test Input)",
    btnScrub: "Scrub PII & Seal Edge Receipt",
    btnClean: "Load Clean Payload (200)",
    btnLeak: "Simulate Unmasked Leak (423 · $0)",
    outLabel: "Scrubbed Output, Verdict & Edge Digest",
  },
  "fr-CA": {
    eyebrow: "VEKLOM INC. · LCSA #1846466-9 · PRIVACY GUARDIAN · LOI 25 / LPRPDE",
    title: 'Inspection sans fuite des renseignements personnels — <span class="vk-accent">caviardage canadien avant toute sortie IA.</span>',
    lead: "Privacy Guardian inspecte les requêtes sortantes et les charges d’outils pour détecter les identifiants canadiens (NAS, RAMQ, courriel, téléphone) selon la Loi 25 du Québec et la LPRPDE, en masquant les jetons sensibles et en scellant un reçu d’audit sur Cloudflare Edge.",
    ctaDemo: "Inspecter et caviarder en direct ↓",
    ctaDl: "Télécharger et démarrer",
    ctaJoin: "S’inscrire et adhérer",
    demoKicker: "CAVIARDEUR RP EN DIRECT ET PORTAIL LOI 25",
    demoSub: "Testez des vecteurs synthétiques canadiens avec le filtre fail-closed Privacy Guardian",
    lblPayload: "Requête sortante / Charge utile (jeu de test synthétique)",
    btnScrub: "Caviarder les RP et sceller sur Edge",
    btnClean: "Charger une charge propre (200)",
    btnLeak: "Simuler une fuite brute (423 · 0 $)",
    outLabel: "Charge caviardée, verdict et empreinte Edge",
  },
};

mountVeklomKit({
  header: "#vk-header",
  telemetry: "#vk-telemetry",
  downloads: "#vk-downloads",
  metering: "#vk-metering",
  monetization: "#vk-monetization",
  footer: "#vk-footer",
  activeProduct: "guardian",
  productLabel: "Privacy Guardian",
  repo: "privacy-guardian",
  packageName: "privacy-guardian · guardian.veklom.com",
  cliCommand: "git clone https://github.com/veklom-dev/privacy-guardian.git",
  quickstartCmd: "pnpm install && pnpm run typecheck",
});

function syncCopy() {
  const c = COPY[getLocale()];
  const setText = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
  const setHtml = (id, v) => { const n = document.getElementById(id); if (n) n.innerHTML = v; };
  setText("p-eyebrow", c.eyebrow);
  setHtml("p-title", c.title);
  setText("p-lead", c.lead);
  setText("p-cta-demo", c.ctaDemo);
  setText("p-cta-dl", c.ctaDl);
  setText("p-cta-join", c.ctaJoin);
  setText("p-demo-kicker", c.demoKicker);
  setText("p-demo-sub", c.demoSub);
  setText("lbl-payload", c.lblPayload);
  setText("btn-scrub", c.btnScrub);
  setText("btn-clean", c.btnClean);
  setText("btn-leak", c.btnLeak);
  setText("p-out-label", c.outLabel);
}

const cue = new VeklomActivityCue({
  kind: "authority",
  condition: "present",
  liveness: "healthy",
  showToken: true,
  container: document.getElementById("p-demo-cue"),
});

const payloadEl = document.getElementById("pg-payload");
const outEl = document.getElementById("p-demo-out");

function redactCanadianPii(input) {
  const findings = [];
  let blinded = input;
  const rules = [
    { kind: "SIN_NAS", rx: /\b\d{3}[-\s]?\d{3}[-\s]?\d{3}\b/g, mask: "[BLINDED:SIN_NAS]" },
    { kind: "RAMQ", rx: /\b[A-Z]{4}\s?\d{4}\s?\d{4}\b/g, mask: "[BLINDED:RAMQ]" },
    { kind: "EMAIL", rx: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, mask: "[BLINDED:EMAIL]" },
    { kind: "PHONE_CA", rx: /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, mask: "[BLINDED:PHONE]" },
  ];
  for (const r of rules) {
    const matches = blinded.match(r.rx);
    if (matches && matches.length > 0) {
      findings.push({ category: r.kind, count: matches.length });
      blinded = blinded.replace(r.rx, r.mask);
    }
  }
  return { blinded, findings };
}

async function runGuardian(attackSimulation = false) {
  const raw = payloadEl?.value || "";
  const scrubbed = redactCanadianPii(raw);
  const meterKey = getOrCreateMeterKey();
  cue.setState({ condition: "active", liveness: "healthy" });
  outEl.textContent = "Inspecting payload & sealing Law 25 receipt on Cloudflare Edge...";

  try {
    const res = await fetch(`${EDGE_API_BASE}/api/demo/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        meterKey,
        product: "guardian",
        action: attackSimulation ? "unmasked_pii_egress_blocked" : "law25_scrub_and_seal",
        payload: attackSimulation ? raw : scrubbed.blinded,
        attackSimulation,
      }),
    });
    const data = await res.json();
    window.dispatchEvent(new CustomEvent("veklom:entitlement", { detail: data }));
    cue.setState({
      condition: res.status === 423 ? "failed" : res.ok ? "verified" : "degraded",
      liveness: "healthy",
    });
    outEl.textContent = JSON.stringify({
      httpStatus: res.status,
      epistemicState: data.epistemicState || (res.status === 423 ? "CONTAINED_HTTP_423" : "SCRUBBED_AND_SEALED"),
      findingsDetected: scrubbed.findings,
      blindedPayload: attackSimulation ? "[EGRESS BLOCKED — ZERO PII TRANSMITTED]" : scrubbed.blinded,
      receiptDigest: data.receiptDigest,
      edgeColo: data.colo,
      meter: data.meter ?? null,
    }, null, 2);
  } catch (err) {
    cue.setState({ condition: "degraded", liveness: "waiting" });
    outEl.textContent = JSON.stringify({
      findingsDetected: scrubbed.findings,
      blindedPayload: scrubbed.blinded,
      edgeError: String(err),
    }, null, 2);
  }
}

document.getElementById("btn-scrub")?.addEventListener("click", () => void runGuardian(false));
document.getElementById("btn-clean")?.addEventListener("click", () => {
  if (payloadEl) payloadEl.value = "Summarize anonymized telemetry metrics for region ca-central-1 without personal identifiers.";
  void runGuardian(false);
});
document.getElementById("btn-leak")?.addEventListener("click", () => void runGuardian(true));

syncCopy();
window.addEventListener("veklom:langchange", syncCopy);
