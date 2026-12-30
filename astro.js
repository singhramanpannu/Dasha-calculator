// Place search, time zones, planet positions and D1/D9/D10 charts
const RAD = Math.PI/180, norm = x => ((x % 360) + 360) % 360;
const $ = id => document.getElementById(id);
let place = null, timer, lastQuery = "";

// Local clock time in an IANA zone -> UTC (handles daylight saving and past offsets)
function toUTC(date, time, zone) {
  const local = Date.parse(`${date}T${time}:00Z`);
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const offset = t => {
    const p = Object.fromEntries(fmt.formatToParts(t).map(x => [x.type, +x.value]));
    return Date.UTC(p.year, p.month-1, p.day, p.hour, p.minute, p.second) - t;
  };
  return local - offset(local - offset(local));
}

$("place").addEventListener("input", () => {
  place = null; clearTimeout(timer); $("places").innerHTML = "";
  const q = $("place").value.split(",")[0].trim(); lastQuery = q;
  if (q.length < 2) return;
  timer = setTimeout(async () => {
    try {
      const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=${encodeURIComponent(q)}`);
      if (!res.ok) throw 0;
      const found = (await res.json()).results || [];
      if (q !== lastQuery) return;
      if (!found.length) $("places").textContent = "No match. Try a nearby town or enter coordinates.";
      found.forEach(r => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = [r.name, r.admin1, r.country].filter(Boolean).join(", ");
        b.onclick = () => { place = { lat: r.latitude, lon: r.longitude, zone: r.timezone }; $("place").value = b.textContent; $("places").innerHTML = ""; };
        $("places").append(b);
      });
    } catch { $("places").textContent = "Search failed. Enter coordinates instead."; }
  }, 350);
});

(Intl.supportedValuesOf?.("timeZone") || ["Asia/Kolkata","Europe/London","America/New_York"]).forEach(z => $("zone").add(new Option(z, z)));

function getPlace() {
  const lat = $("lat").value, lon = $("lon").value, zone = $("zone").value;
  if (lat && lon && zone) return Math.abs(+lat) <= 90 && Math.abs(+lon) <= 180 ? { lat: +lat, lon: +lon, zone } : null;
  return place;
}

function positions(birth, { lat, lon }) {
  const date = new Date(birth), days = (birth - Date.UTC(2000,0,1,12))/864e5, T = days/36525;
  const ayan = 23.853 + 0.013969*days/365.25; // Lahiri, approximate
  const rahu = 125.04452 - 1934.136261*T; // mean node
  const list = [["Su","Sun"],["Mo"],["Ma","Mars"],["Me","Mercury"],["Ju","Jupiter"],["Ve","Venus"],["Sa","Saturn"],["Ra"],["Ke"]].map(([key, body]) => {
    const L = key === "Ra" ? rahu : key === "Ke" ? rahu+180
      : key === "Mo" ? Astronomy.EclipticGeoMoon(date).lon
      : Astronomy.Ecliptic(Astronomy.GeoVector(body, date, true)).elon;
    return { key, L: norm(L - ayan) };
  });
  const th = (Astronomy.SiderealTime(date)*15 + lon)*RAD, eps = (23.4393 - 0.013*T)*RAD;
  const asc = Math.atan2(Math.cos(th), -(Math.sin(th)*Math.cos(eps) + Math.tan(lat*RAD)*Math.sin(eps)))/RAD;
  return { asc: norm(asc - ayan), list };
}

const sign = L => Math.floor(L/30);
const VARGAS = [
  ["D1","Rashi", sign],
  ["D9","Navamsha", L => ([0,9,6,3][sign(L)%4] + Math.floor((L%30)/(30/9))) % 12],
  ["D10","Dashamsha", L => (sign(L) + (sign(L)%2 ? 8 : 0) + Math.floor((L%30)/3)) % 12]
];
const HOUSES = [[200,100],[100,45],[45,100],[100,200],[45,300],[100,355],[200,300],[300,355],[355,300],[300,200],[355,100],[300,45]];

function drawCharts(pos) {
  $("charts").innerHTML = VARGAS.map(([code, name, fn]) => {
    const lagna = fn(pos.asc);
    const cells = HOUSES.map(([x,y], h) => {
      const s = (lagna+h) % 12, here = pos.list.filter(p => fn(p.L) === s);
      const top = y - Math.ceil(here.length/2)*9;
      return `<text class="num" x="${x}" y="${top}">${s+1}</text>` + here.map((p,k) => {
        const dx = k === here.length-1 && k%2 === 0 ? 0 : k%2 ? 17 : -17;
        return `<text class="pl" x="${x+dx}" y="${top + 20 + Math.floor(k/2)*19}">${p.key}</text>`;
      }).join("");
    }).join("");
    return `<figure class="chart"><figcaption><b>${code}</b> ${name}</figcaption><svg viewBox="-4 -4 408 408" role="img" aria-label="${code}, ascendant sign ${lagna+1}. ${pos.list.map(p => `${p.key} in sign ${fn(p.L)+1}`).join(", ")}"><path d="M0 0H400V400H0ZL400 400M400 0L0 400M200 0L400 200L200 400L0 200Z"/>${cells}</svg></figure>`;
  }).join("");
}

// Yogas checked against real D1 placements
function findYogas({ asc, list }) {
  const s = Object.fromEntries(list.map(p => [p.key, sign(p.L)])), lagna = sign(asc);
  const kendra = (a, b) => (a - b + 12) % 3 === 0;
  return [
    [kendra(s.Ju, s.Mo), "Gaja-Kesari", "Dhana Yoga", "Jupiter is in a kendra from the Moon."],
    [s.Su === s.Me, "Budhaditya", "Raj / Dhana", "Sun and Mercury share a sign."],
    [s.Mo === s.Ma, "Chandra-Mangala", "Dhana Yoga", "Moon and Mars share a sign."],
    [kendra(s.Ju, lagna) && [3,8,11].includes(s.Ju), "Hamsa", "Raj Yoga", "Jupiter is strong by sign in a kendra from the Ascendant."],
    [kendra(s.Sa, lagna) && [6,9,10].includes(s.Sa), "Shasha", "Raj Yoga", "Saturn is strong by sign in a kendra from the Ascendant."]
  ].filter(y => y[0]).slice(0,3).map(([, name, type, summary]) => ({ name, type, summary }));
}
