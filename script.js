// ORCA frontend logic - vanilla JS, no frameworks.

const PIPELINE_STEPS = [
  { step: "Query Analyzer", description: "Interpreting intent, language, and zone references" },
  { step: "Task Planner", description: "Building the agent execution plan" },
  { step: "Weather Agent", description: "Retrieving wind, gusts, and precipitation data" },
  { step: "Ocean Agent", description: "Retrieving wave height, wave period, and sea temperature" },
  { step: "Fishing Agent", description: "Combining ocean data with fishing indicators" },
  { step: "Risk Engine", description: "Computing deterministic safety and fishing scores" },
  { step: "Recommendation Engine", description: "Ranking zones and selecting the best balance" },
  { step: "Gemini Explanation", description: "Generating a natural language explanation" },
];

const UI_TEXT = {
  en: {
    placeholder: "Ask ORCA about fishing safety, zones, or sea conditions...",
    send: "Analyze",
    thinking: "Analyzing conditions across all zones...",
    baseline: "Baseline snapshot across all monitored zones",
    afterQuery: "Latest analysis based on your query",
    recommended: "Recommended",
    demoLabel: "Demo",
    liveLabel: "Live",
  },
  ta: {
    placeholder: "மீன்பிடி பாதுகாப்பு, மண்டலங்கள் அல்லது கடல் நிலைமைகள் பற்றி ORCA-விடம் கேளுங்கள்...",
    send: "பகுப்பாய்வு",
    thinking: "அனைத்து மண்டலங்களிலும் நிலைமைகளை பகுப்பாய்வு செய்கிறது...",
    baseline: "கண்காணிக்கப்படும் அனைத்து மண்டலங்களின் அடிப்படை தரவு",
    afterQuery: "உங்கள் கேள்வியின் அடிப்படையிலான சமீபத்திய பகுப்பாய்வு",
    recommended: "பரிந்துரைக்கப்படுகிறது",
    demoLabel: "டெமோ",
    liveLabel: "நேரடி",
  },
};

let state = {
  language: "en",
};

document.addEventListener("DOMContentLoaded", () => {
  renderPipeline(null);
  wireUI();
  loadStatus();
  loadBaselineZones();
});

function wireUI() {
  document.getElementById("btnEnglish").addEventListener("click", () => setLanguage("en"));
  document.getElementById("btnTamil").addEventListener("click", () => setLanguage("ta"));

  document.getElementById("queryForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("queryInput");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    handleQuery(text);
  });

  document.querySelectorAll(".suggested-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = btn.getAttribute("data-query");
      handleQuery(q);
    });
  });
}

function setLanguage(lang) {
  state.language = lang;
  document.getElementById("btnEnglish").classList.toggle("active", lang === "en");
  document.getElementById("btnTamil").classList.toggle("active", lang === "ta");
  document.getElementById("queryInput").placeholder = UI_TEXT[lang].placeholder;
  document.getElementById("sendBtn").textContent = UI_TEXT[lang].send;
}

// ---------------- Status header ----------------

async function loadStatus() {
  try {
    const res = await fetch("/api/status");
    const data = await res.json();
    setDot("dotWeather", data.weather_api === "operational" ? "ok" : "err");
    setDot("dotMarine", data.marine_api === "operational" ? "ok" : "err");
    setDot("dotGemini", data.gemini === "configured" ? "ok" : "warn");
    setDot("dotSupabase", data.supabase === "connected" ? "ok" : "warn");
  } catch (err) {
    ["dotWeather", "dotMarine", "dotGemini", "dotSupabase"].forEach((id) => setDot(id, "err"));
  }
}

function setDot(id, cls) {
  const el = document.getElementById(id);
  el.classList.remove("ok", "warn", "err");
  el.classList.add(cls);
}

// ---------------- Pipeline rendering ----------------

function renderPipeline(activeIndex) {
  const list = document.getElementById("pipelineList");
  list.innerHTML = "";
  PIPELINE_STEPS.forEach((step, idx) => {
    const li = document.createElement("li");
    if (activeIndex === null) {
      // idle state, nothing highlighted
    } else if (idx < activeIndex) {
      li.classList.add("done");
    } else if (idx === activeIndex) {
      li.classList.add("active");
    }
    li.innerHTML = `
      <span class="step-index">${String(idx + 1).padStart(2, "0")}</span>
      <span class="step-marker"></span>
      <span class="step-text">
        <span class="step-name">${step.step}</span>
        <span class="step-desc">${step.description}</span>
      </span>
    `;
    list.appendChild(li);
  });
}

async function animatePipeline() {
  for (let i = 0; i < PIPELINE_STEPS.length; i++) {
    renderPipeline(i);
    await sleep(160);
  }
  renderPipeline(PIPELINE_STEPS.length); // all done
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------- Chat ----------------

function appendMessage(role, text, badge) {
  const log = document.getElementById("chatLog");
  const div = document.createElement("div");
  div.className = `chat-message ${role}`;
  const roleLabel = role === "user" ? "You" : "ORCA";
  div.innerHTML = `
    <div class="message-role">${roleLabel}</div>
    <div class="message-body">${escapeHtml(text)}</div>
    ${badge ? `<div class="message-badge">${badge}</div>` : ""}
  `;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function escapeHtml(str) {
  const d = document.createElement("div");
  d.innerText = str;
  return d.innerHTML;
}

async function handleQuery(text) {
  appendMessage("user", text);
  document.getElementById("sendBtn").disabled = true;

  const pipelinePromise = animatePipeline();

  try {
    const res = await fetch("/api/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: text, language: state.language }),
    });

    await pipelinePromise;

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      appendMessage("assistant", errBody.error || "The request could not be processed. Please try again.");
      return;
    }

    const data = await res.json();

    const badge = data.gemini_used
      ? `Explanation source: Gemini &middot; Persistence: ${data.supabase_connected ? "Supabase connected" : "offline mode"}`
      : `Explanation source: Python fallback (Gemini unavailable) &middot; Persistence: ${data.supabase_connected ? "Supabase connected" : "offline mode"}`;

    appendMessage("assistant", data.explanation, badge);
    renderResults(data.zones, data.recommendation, UI_TEXT[state.language].afterQuery);
  } catch (err) {
    await pipelinePromise;
    appendMessage(
      "assistant",
      "ORCA could not reach the backend service. Please verify the server is running and try again."
    );
  } finally {
    document.getElementById("sendBtn").disabled = false;
  }
}

// ---------------- Results rendering ----------------

async function loadBaselineZones() {
  try {
    const res = await fetch("/api/zones");
    const data = await res.json();
    renderResults(data.zones, data.recommendation, UI_TEXT[state.language].baseline);
  } catch (err) {
    document.getElementById("resultsCaption").textContent =
      "Unable to load baseline zone data. Backend may be offline.";
  }
}

function renderResults(zones, recommendation, caption) {
  document.getElementById("resultsCaption").textContent = caption;
  const bestZone = zones.find((z) => z.zone === recommendation.best_zone) || zones[0];

  renderScoreCards(bestZone, recommendation);
  renderConditionsTable(zones);
  renderRecommendation(recommendation, zones);
  renderZoneComparison(zones, recommendation.best_zone);
}

function renderScoreCards(bestZone, recommendation) {
  const container = document.getElementById("scoreCards");
  container.innerHTML = `
    <div class="score-card">
      <div class="score-card-label">SAFETY SCORE &mdash; ZONE ${bestZone.zone}</div>
      <div class="score-card-value">${bestZone.safety_score}<span> / 100</span></div>
      <div class="tag ${safetyTagClass(bestZone.safety_label)}">${bestZone.safety_label}</div>
    </div>
    <div class="score-card">
      <div class="score-card-label">FISHING POTENTIAL &mdash; ZONE ${bestZone.zone}</div>
      <div class="score-card-value">${bestZone.fishing_score}<span> / 100</span></div>
      <div class="score-card-sub">Based on sea temperature, chlorophyll reference, and wave period</div>
    </div>
    <div class="score-card">
      <div class="score-card-label">RECOMMENDATION SCORE &mdash; ZONE ${bestZone.zone}</div>
      <div class="score-card-value">${bestZone.recommendation_score}<span> / 100</span></div>
      <div class="tag cyan">60% Safety + 40% Fishing Potential</div>
    </div>
  `;
}

function safetyTagClass(label) {
  if (label === "Safe") return "safe";
  if (label === "Caution") return "caution";
  return "unsafe";
}

function renderConditionsTable(zones) {
  const tbody = document.getElementById("conditionsTableBody");
  tbody.innerHTML = "";
  zones.forEach((z) => {
    const tr = document.createElement("tr");
    const weatherSource = z.weather.source;
    const oceanSource = z.ocean.source;
    const isLive = weatherSource === "live" && oceanSource === "live";
    tr.innerHTML = `
      <td class="zone-name-cell">Zone ${z.zone}</td>
      <td>${z.weather.wind_speed_kmh}</td>
      <td>${z.ocean.wave_height_m}</td>
      <td>${z.ocean.wave_period_s}</td>
      <td>${z.ocean.sea_surface_temperature_c}</td>
      <td>${z.weather.precipitation_probability}</td>
      <td><span class="source-badge ${isLive ? "live" : ""}">${isLive ? "Live" : "Demo / Partial"}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

function renderRecommendation(recommendation, zones) {
  const box = document.getElementById("recommendationBox");
  const evidenceItems = recommendation.reasoning.map((r) => `<li>${r}</li>`).join("");
  box.innerHTML = `
    <div class="recommendation-headline">Recommended zone: <span class="cyan-text">Zone ${recommendation.best_zone}</span></div>
    <ul class="evidence-list">${evidenceItems}</ul>
  `;
}

function renderZoneComparison(zones, bestZoneKey) {
  const container = document.getElementById("zoneComparison");
  container.innerHTML = "";
  zones.forEach((z) => {
    const isBest = z.zone === bestZoneKey;
    const card = document.createElement("div");
    card.className = `zone-card ${isBest ? "recommended" : ""}`;
    card.innerHTML = `
      ${isBest ? `<div class="recommended-flag">RECOMMENDED</div>` : ""}
      <div class="zone-card-title">Zone ${z.zone}</div>
      <div class="zone-card-desc">${z.description}</div>
      <div class="zone-metric-row">
        <span class="zone-metric-label">Safety score</span>
        <span class="zone-metric-value">${z.safety_score} / 100</span>
      </div>
      <div class="zone-metric-row">
        <span class="zone-metric-label">Fishing potential</span>
        <span class="zone-metric-value">${z.fishing_score} / 100</span>
      </div>
      <div class="zone-metric-row">
        <span class="zone-metric-label">Recommendation score</span>
        <span class="zone-metric-value">${z.recommendation_score} / 100</span>
      </div>
      <div class="zone-metric-row">
        <span class="zone-metric-label">Wave height</span>
        <span class="zone-metric-value">${z.ocean.wave_height_m} m</span>
      </div>
      <div class="zone-metric-row">
        <span class="zone-metric-label">Wind speed</span>
        <span class="zone-metric-value">${z.weather.wind_speed_kmh} km/h</span>
      </div>
    `;
    container.appendChild(card);
  });
}
