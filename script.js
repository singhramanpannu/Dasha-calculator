const SITE_URL = "https://dasha-calculator-delta.vercel.app/";
const MS_PER_YEAR = 365.2425 * 24 * 60 * 60 * 1000;

const DASHA_ORDER = [
  { lord: "Ketu", years: 7 },
  { lord: "Venus", years: 20 },
  { lord: "Sun", years: 6 },
  { lord: "Moon", years: 10 },
  { lord: "Mars", years: 7 },
  { lord: "Rahu", years: 18 },
  { lord: "Jupiter", years: 16 },
  { lord: "Saturn", years: 19 },
  { lord: "Mercury", years: 17 }
];

const DASHA_INTERPRETATIONS = {
  Ketu: "A detachment and course-correction cycle. Strip away noise, finish lingering work, and rely on intuition over hype.",
  Venus: "Focused on relationships, craft, comfort, and brand value. Good leverage for creative output and strategic partnerships.",
  Sun: "Visibility, authority, and leadership take center stage. Expect tests around ego, accountability, and owning your niche.",
  Moon: "Emotionally reactive and public-facing. Routine, mental bandwidth, and audience resonance matter more than speed.",
  Mars: "High-drive execution and friction. Channel urgency into shipping and fitness rather than reactive arguments.",
  Rahu: "Unconventional leaps, tech/media exposure, and hunger for scale. Verify facts carefully before big commitments.",
  Jupiter: "Expansion, mentorship, teaching, and long-term compounding. Protect focus so you don't over-commit.",
  Saturn: "Structure, discipline, and delayed-but-durable rewards. Consistency beats shortcuts during this window.",
  Mercury: "Analytical momentum, writing, deals, and skill stacking. Ship fast and document your systems."
};

let latestReport = null;

const POSTHOG_KEY = "phc_tdk8pbuhqkQzxS2c3zohaxbQMydgUCeLSJMWt4aT2gNc"; // project API key from posthog.com
const FORM_URL = "";    // e.g. a Formspree endpoint, to collect emails

// Open the site once with ?me to mark this browser as yours (?me=off to undo)
const meFlag = new URLSearchParams(location.search).get("me");
let isMe = meFlag !== null && meFlag !== "off";
try {
  if (meFlag !== null) localStorage.setItem("isMe", isMe ? "1" : "");
  isMe = localStorage.getItem("isMe") === "1";
} catch {}

let posthog = null;
const queue = [];
function trackEvent(name, props = {}) {
  if (isMe) console.log("tracked:", name, props);
  posthog ? posthog.capture(name, props) : queue.push([name, props]);
}
if (POSTHOG_KEY) {
  import("https://cdn.jsdelivr.net/npm/posthog-js@1.200.0/+esm").then((m) => {
    posthog = m.default;
    posthog.init(POSTHOG_KEY, { api_host: "https://us.i.posthog.com", autocapture: false, disable_session_recording: true });
    posthog.register({ is_test: isMe });
    queue.forEach((q) => posthog.capture(...q));
  });
}

function rotateFrom(lord) {
  const idx = DASHA_ORDER.findIndex((d) => d.lord === lord);
  const start = idx === -1 ? 0 : idx;
  return [...DASHA_ORDER.slice(start), ...DASHA_ORDER.slice(0, start)];
}

function buildMahadashas(birthDate, startLord) {
  const sequence = rotateFrom(startLord);
  let cursor = new Date(birthDate.getTime());
  return sequence.map((item) => {
    const start = new Date(cursor.getTime());
    const end = new Date(cursor.getTime() + item.years * MS_PER_YEAR);
    cursor = end;
    return { lord: item.lord, years: item.years, start, end };
  });
}

function getAntardasha(maha, now) {
  const totalMs = maha.end.getTime() - maha.start.getTime();
  const totalYears = DASHA_ORDER.reduce((sum, d) => sum + d.years, 0);
  const subOrder = rotateFrom(maha.lord);
  let cursor = maha.start.getTime();

  for (const sub of subOrder) {
    const sliceMs = totalMs * (sub.years / totalYears);
    const next = cursor + sliceMs;
    if (now.getTime() >= cursor && now.getTime() < next) {
      return { lord: sub.lord, start: new Date(cursor), end: new Date(next) };
    }
    cursor = next;
  }
  return { lord: subOrder[0].lord, start: maha.start, end: maha.end };
}

function formatDate(d) {
  return d.toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });
}

function buildShareText(report) {
  const yogas = report.yogas.map((y) => y.name).join(" • ");
  return [
    `My Vimshottari Dasha: ${report.maha.lord} Mahadasha → ${report.antar.lord} Antardasha (ends ${formatDate(report.antar.end)})`,
    `Yoga signals: ${yogas || "none of the five checked"}`,
    `Check yours: ${SITE_URL}`
  ].join("\n");
}

function renderReport(report) {
  latestReport = report;
  document.getElementById("results-section").classList.remove("hidden");

  document.getElementById("current-dasha-title").textContent =
    `${report.maha.lord} Mahadasha → ${report.antar.lord} Antardasha`;
  document.getElementById("current-dasha-dates").textContent =
    `Antardasha window: ${formatDate(report.antar.start)} – ${formatDate(report.antar.end)}`;

  const mahaText = DASHA_INTERPRETATIONS[report.maha.lord] || "";
  const antarText = DASHA_INTERPRETATIONS[report.antar.lord] || "";
  document.getElementById("dasha-interpretation").textContent =
    `${mahaText} Currently inside ${report.antar.lord} sub-period: ${antarText.toLowerCase()}`;

  const yogaList = document.getElementById("yoga-list");
  yogaList.innerHTML = !report.yogas.length ? "<p>None of the five yogas we check are present.</p>" : report.yogas
    .map(
      (y) => `
      <article class="yoga-item">
        <span class="eyebrow">${y.type}</span>
        <h3>${y.name}</h3>
        <p>${y.summary}</p>
      </article>`
    )
    .join("");

  const timeline = document.getElementById("dasha-timeline");
  timeline.innerHTML = report.mahadashas
    .map((m) => {
      const isCurrent = m.lord === report.maha.lord;
      return `
        <div class="timeline-row ${isCurrent ? "is-current" : ""}">
          <strong>${m.lord} (${m.years}y)${isCurrent ? " · Active" : ""}</strong>
          <span class="muted">${formatDate(m.start)} – ${formatDate(m.end)}</span>
        </div>`;
    })
    .join("");
}

function downloadShareCard(report) {
  const canvas = document.getElementById("share-canvas");
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#0d1017";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#e5b567";
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, canvas.width - 96, canvas.height - 96);

  ctx.fillStyle = "#e5b567";
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.fillText("VIMSHOTTARI DASHA & YOGA SNAPSHOT", 96, 145);

  ctx.fillStyle = "#eef2f7";
  ctx.font = "700 58px system-ui, sans-serif";
  ctx.fillText(`${report.maha.lord} Mahadasha`, 96, 250);
  ctx.font = "500 42px system-ui, sans-serif";
  ctx.fillStyle = "#9aa6b8";
  ctx.fillText(`→ ${report.antar.lord} Antardasha`, 96, 315);

  ctx.fillStyle = "#eef2f7";
  ctx.font = "600 32px system-ui, sans-serif";
  ctx.fillText("Raj / Dhana Yoga Signals", 96, 450);

  report.yogas.forEach((y, i) => {
    const yPos = 525 + i * 140;
    ctx.fillStyle = "#151a24";
    ctx.fillRect(96, yPos - 55, canvas.width - 192, 112);
    ctx.fillStyle = "#e5b567";
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.fillText(y.type.toUpperCase(), 124, yPos - 16);
    ctx.fillStyle = "#eef2f7";
    ctx.font = "600 32px system-ui, sans-serif";
    ctx.fillText(y.name, 124, yPos + 28);
  });

  ctx.fillStyle = "#9aa6b8";
  ctx.font = "500 28px system-ui, sans-serif";
  ctx.fillText(`Ends ${formatDate(report.antar.end)} · Indicative signal`, 96, 1080);

  ctx.fillStyle = "#e5b567";
  ctx.font = "700 32px system-ui, sans-serif";
  ctx.fillText(SITE_URL, 96, 1210);

  const link = document.createElement("a");
  link.download = "dasha-yoga-card.png";
  link.href = canvas.toDataURL("image/png");
  link.click();

  trackEvent("share_clicked", { method: "download_card", maha: report.maha.lord });
}

$("dasha-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const date = $("birth-date").value, time = $("birth-time").value, where = getPlace();
  const fail = (m) => ($("form-error").textContent = m);
  if (!date || !time) return fail("Enter your birth date and time.");
  if (!where) return fail("Pick a place from the list, or fill in all three coordinate fields.");
  if (!window.Astronomy) return fail("The astronomy library didn’t load. Check your connection and refresh.");
  const birth = toUTC(date, time, where.zone), now = new Date();
  if (birth > now.getTime()) return fail("The birth date is in the future.");
  fail("");

  const pos = positions(birth, where);
  const nak = pos.list.find((p) => p.key === "Mo").L / (360 / 27);
  const first = DASHA_ORDER[Math.floor(nak) % 9];
  const start = birth - (nak % 1) * first.years * MS_PER_YEAR;
  const mahadashas = buildMahadashas(new Date(start), first.lord);
  const maha = mahadashas.find((m) => now >= m.start && now < m.end) || mahadashas[0];
  const antar = getAntardasha(maha, now);
  mahadashas[0].start = maha === mahadashas[0] ? mahadashas[0].start : new Date(birth);

  drawCharts(pos);
  renderReport({ maha, antar, mahadashas, yogas: findYogas(pos) });
  $("polar").textContent = Math.abs(where.lat) > 66 ? "Near the poles the Ascendant is unreliable." : "";
  trackEvent("dasha_calculated");
  $("results-section").scrollIntoView();
});

document.getElementById("copy-result-btn").addEventListener("click", async () => {
  if (!latestReport) return;
  const feedback = document.getElementById("share-feedback");
  const text = buildShareText(latestReport);
  try {
    await navigator.clipboard.writeText(text);
    feedback.textContent = "Copied result summary + link to clipboard.";
  } catch {
    feedback.textContent = text;
  }
  trackEvent("share_clicked", { method: "copy_text", maha: latestReport.maha.lord });
});

document.getElementById("download-card-btn").addEventListener("click", () => {
  if (!latestReport) return;
  downloadShareCard(latestReport);
  document.getElementById("share-feedback").textContent = "Downloaded shareable PNG card.";
});

$("buy-btn").addEventListener("click", () => {
  $("lead-dialog").showModal();
  trackEvent("report_clicked", { price: 99 });
});
$("close-dialog").addEventListener("click", () => $("lead-dialog").close());
$("lead-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const say = (m) => ($("lead-msg").textContent = m);
  if (!FORM_URL) return say("Email signup isn’t connected yet.");
  try {
    const res = await fetch(FORM_URL, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(e.target) });
    if (!res.ok) throw 0;
    say("Saved. We’ll email you when reports open.");
    trackEvent("email_left");
  } catch {
    say("That didn’t save. Please try again.");
  }
});
