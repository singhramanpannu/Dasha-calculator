// Fill these in before launch
const POSTHOG_KEY = 'phc_tdk8pbuhqkQzxS2c3zohaxbQMydgUCeLSJMWt4aT2gNc'; // from posthog.com
const FORM_URL = ''; // e.g. a Formspree endpoint

const queue = [];
let ph;
// Open the site once with ?me to mark this browser as yours (?me=off to undo)
const flag = new URLSearchParams(location.search).get('me');
let isMe = flag !== null && flag !== 'off';
try {
  if (flag !== null) localStorage.setItem('isMe', isMe ? '1' : '');
  isMe = localStorage.getItem('isMe') === '1';
} catch {}

const track = (name, props) => {
  if (isMe) console.log('tracked:', name, props || '');
  ph ? ph.capture(name, props) : queue.push([name, props]);
};
if (POSTHOG_KEY)
  import('https://cdn.jsdelivr.net/npm/posthog-js@1.200.0/+esm').then((m) => {
    ph = m.default;
    ph.init(POSTHOG_KEY, {
      api_host: 'https://us.i.posthog.com',
      autocapture: false,
      disable_session_recording: true,
    });
    ph.register({ is_test: isMe });
    queue.forEach((q) => ph.capture(...q));
  });

const P = [
  ['Ketu', 7, '#b79cff', 'letting go, introspection and sudden turns'],
  ['Venus', 20, '#ff8fc2', 'relationships, comfort and creativity'],
  ['Sun', 6, '#ff8b4d', 'authority, confidence and recognition'],
  ['Moon', 10, '#cfe4ff', 'emotions, home and change'],
  ['Mars', 7, '#ff6b6b', 'energy, courage and conflict'],
  ['Rahu', 18, '#5fd3c4', 'ambition, the unfamiliar and restlessness'],
  ['Jupiter', 16, '#f4b13e', 'learning, growth and guidance'],
  ['Saturn', 19, '#7f9cff', 'discipline, patience and responsibility'],
  ['Mercury', 17, '#7ddc7a', 'study, communication and trade'],
];
const NAK =
  'Ashwini,Bharani,Krittika,Rohini,Mrigashira,Ardra,Punarvasu,Pushya,Ashlesha,Magha,Purva Phalguni,Uttara Phalguni,Hasta,Chitra,Swati,Vishakha,Anuradha,Jyeshtha,Mula,Purva Ashadha,Uttara Ashadha,Shravana,Dhanishta,Shatabhisha,Purva Bhadrapada,Uttara Bhadrapada,Revati'.split(
    ',',
  );
const RASHI =
  'Mesha (Aries),Vrishabha (Taurus),Mithuna (Gemini),Karka (Cancer),Simha (Leo),Kanya (Virgo),Tula (Libra),Vrischika (Scorpio),Dhanu (Sagittarius),Makara (Capricorn),Kumbha (Aquarius),Meena (Pisces)'.split(
    ',',
  );
const YEAR = 365.25 * 864e5;
const $ = (id) => document.getElementById(id);
const fmt = (ms) =>
  new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

function drawWheel(active) {
  const pt = (a, r) => [200 + r * Math.sin(a), 200 - r * Math.cos(a)];
  let a = 0,
    out = '';
  P.forEach(([n, y, c], i) => {
    const b = a + (y / 120) * 2 * Math.PI,
      g = 0.015;
    const [x1, y1] = pt(a + g, 150),
      [x2, y2] = pt(b - g, 150),
      [tx, ty] = pt((a + b) / 2, 183);
    out += `<path d="M${x1} ${y1}A150 150 0 0 1 ${x2} ${y2}" fill="none" stroke="${c}" stroke-width="${i === active ? 34 : 20}" opacity="${active == null || i === active ? 1 : 0.3}"/><text x="${tx}" y="${ty + 4}">${n}</text>`;
    a = b;
  });
  const mid =
    active == null
      ? ['120', 'years, nine planets']
      : [P[active][0], 'your current period'];
  out += `<text x="200" y="200" style="font:400 44px Marcellus,serif">${mid[0]}</text><text x="200" y="232">${mid[1]}</text>`;
  $('wheel').innerHTML = out;
}

function compute(birth, now) {
  const years = (birth - Date.UTC(2000, 0, 1, 12)) / YEAR;
  const ayan = 23.853 + 0.013969 * years; // Lahiri, approximate
  const moon =
    (Astronomy.EclipticGeoMoon(new Date(birth)).lon - ayan + 360) % 360;
  const pos = moon / (360 / 27),
    n = Math.floor(pos);
  let i = n % 9,
    start = birth - (pos - n) * P[i][1] * YEAR;
  while (start + P[i][1] * YEAR <= now) {
    start += P[i][1] * YEAR;
    i = (i + 1) % 9;
  }
  let s = start,
    j = i,
    len;
  for (let k = 0; k < 9; k++, j = (j + 1) % 9) {
    len = ((P[i][1] * P[j][1]) / 120) * YEAR;
    if (s + len > now || k === 8) break;
    s += len;
  }
  return {
    moon,
    n,
    i,
    j,
    start,
    end: start + P[i][1] * YEAR,
    antarEnd: s + len,
  };
}

$('f').onsubmit = (e) => {
  e.preventDefault();
  const d = $('d').value,
    t = $('t').value,
    now = Date.now();
  const birth = Date.parse(`${d}T${t}:00+05:30`);
  const fail = (m) => ($('err').textContent = m);
  if (!d || !t) return fail('Enter both your date and time of birth.');
  if (d < '1920-01-01' || birth > now)
    return fail('Choose a date between 1920 and today.');
  if (!window.Astronomy)
    return fail(
      'The calculator didn’t load. Check your connection and refresh.',
    );
  fail('');
  const r = compute(birth, now),
    pct = ((now - r.start) / (r.end - r.start)) * 100;
  $('now').textContent = `You’re in ${P[r.i][0]} Mahadasha until ${fmt(r.end)}`;
  $('meaning').textContent = `Traditionally linked with ${P[r.i][3]}.`;
  $('rashi').textContent = RASHI[Math.floor(r.moon / 30)];
  $('nak').textContent = NAK[r.n];
  $('antar').textContent = P[r.j][0];
  $('antarEnd').textContent = `until ${fmt(r.antarEnd)}`;
  $('progText').textContent =
    `${Math.round(pct)}% of this Mahadasha is behind you (it began ${fmt(r.start)}).`;
  $('result').hidden = false;
  drawWheel(r.i);
  requestAnimationFrame(() => ($('prog').style.width = pct + '%'));
  $('result').scrollIntoView();
  track('dasha_calculated');
};

$('buy').onclick = () => {
  $('dlg').showModal();
  track('report_clicked', { price: 99 });
};

$('lead').onsubmit = async (e) => {
  e.preventDefault();
  if (!FORM_URL)
    return ($('msg').textContent =
      'Email signup isn’t connected yet. Add FORM_URL in the code.');
  try {
    const res = await fetch(FORM_URL, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new FormData(e.target),
    });
    if (!res.ok) throw 0;
    $('msg').textContent = 'Saved. We’ll email you when reports open.';
    track('email_left');
  } catch {
    $('msg').textContent = 'That didn’t save. Please try again.';
  }
};

drawWheel();
