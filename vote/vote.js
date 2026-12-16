// The page a friend opens from a text. The secret part of the link sits after the #, so it never
// reaches the website's own logs. Everything people typed is shown as plain text, never as code.
const SERVER = 'https://byjckmdihdurjmpkilwm.supabase.co/functions/v1/vote-link';
const $ = (id) => document.getElementById(id);
const key = location.hash.slice(1);
let ask = null, pick = null;

// One browser, one vote. This random id stays on this phone and is scrambled before it's saved.
let voter = null;
try { voter = localStorage.getItem('voter'); } catch {}
if (!voter) {
  voter = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem('voter', voter); } catch {}
}

const call = (body) => fetch(SERVER, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, voter, ...body }),
}).then((r) => r.json());

function show(id) {
  for (const s of ['wait', 'ask', 'done', 'closed']) $(s).hidden = s !== id;
  $('reportBox').hidden = id !== 'ask' && id !== 'done';
  scrollTo(0, 0);
}
function stop(icon, title, text) {
  $('closedIcon').textContent = icon; $('closedTitle').textContent = title; $('closedText').textContent = text;
  show('closed'); $('closedTitle').focus();
}
const closed = () => stop('💫', 'This vote is closed', 'Links last 48 hours, or until your friend turns them off. Ask them for a new one!');

function choose(i) {
  pick = i;
  document.querySelectorAll('#pics button').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  $('oops').textContent = '';
}

function showAsk() {
  const solo = ask.photos.length === 1;
  $('from').textContent = `${ask.from} wants your opinion 👀`;
  $('who').textContent = ask.from;
  $('question').textContent = ask.question;
  $('solo').hidden = !solo;
  if (solo) { $('soloPic').src = ask.photos[0]; $('soloPic').alt = `${ask.from}'s photo`; }
  $('pics').className = solo ? 'pics' : `pics n${ask.photos.length}`;
  $('pics').replaceChildren(...ask.labels.map((label, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = solo ? 'choice' : 'pic'; b.setAttribute('aria-pressed', 'false');
    if (solo) b.textContent = label;
    else {
      const img = new Image(); img.src = ask.photos[i]; img.alt = '';
      const t = document.createElement('span'); t.textContent = label;
      b.append(img, t);
    }
    b.onclick = () => choose(i);
    return b;
  }));
  show('ask');
}

function showDone(mine, results) {
  const total = results.reduce((a, b) => a + b, 0) || 1;
  $('doneTitle').textContent = `You picked ${ask.labels[mine]}`;
  $('results').replaceChildren(...ask.labels.map((label, i) => {
    const row = document.createElement('div'), top = document.createElement('div'), bar = document.createElement('div'), fill = document.createElement('i');
    const a = document.createElement('span'), b = document.createElement('span');
    const pct = Math.round((results[i] / total) * 100);
    row.className = i === mine ? 'row mine' : 'row'; bar.className = 'bar';
    a.textContent = label; b.textContent = `${pct}%`; fill.style.width = `${pct}%`;
    top.append(a, b); bar.append(fill); row.append(top, bar);
    return row;
  }));
  show('done'); $('doneTitle').focus();
}

$('send').onclick = async () => {
  const name = $('name').value.trim();
  if (pick === null) { $('oops').textContent = 'Tap your favorite first 💖'; return; }
  if (!name) { $('oops').textContent = `Add your first name so ${ask.from} knows it's you 😊`; $('name').focus(); return; }
  $('send').disabled = true; $('oops').textContent = '';
  try {
    const r = await call({ do: 'vote', name, pick });
    if (r.ok) showDone(r.mine, r.results);
    else if (r.reason === 'closed') closed();
    else if (r.reason === 'full') stop('🎉', 'So many votes!', `${ask.from} already has all the votes this link can hold. Thank you for stopping by!`);
    else if (r.reason === 'name') { $('oops').textContent = 'Just letters in your name, please 😊'; $('name').focus(); }
    else $('oops').textContent = "That didn't go through. Try again in a moment 💫";
  } catch { $('oops').textContent = "That didn't go through. Check your internet and try again 💫"; }
  $('send').disabled = false;
};
$('name').oninput = () => { $('oops').textContent = ''; };
$('name').onkeydown = (e) => { if (e.key === 'Enter') $('send').click(); };

$('report').onclick = async () => {
  if (!confirm('Report this to the Shoperone team?')) return;
  try {
    const r = await call({ do: 'report' });
    if (r.ok || r.reason === 'closed') stop('🛡️', 'Thank you for telling us', 'Our team will take a look. You can close this page now.');
    else alert("That didn't go through. Try again in a moment.");
  } catch { alert("That didn't go through. Check your internet and try again."); }
};

// A new link pasted into the same tab should open the new ask.
addEventListener('hashchange', () => location.reload());

if (!/^[0-9a-f]{32}$/.test(key)) closed();
else call({ do: 'open' }).then((r) => {
  if (!r.ok) return r.reason === 'closed' ? closed() : stop('💫', 'One moment', "This didn't open. Wait a minute, then try your link again.");
  ask = r;
  if (r.mine === null || r.mine === undefined) showAsk(); else showDone(r.mine, r.results);
}).catch(() => stop('💫', "This didn't open", 'Check your internet, then try your link again.'));
