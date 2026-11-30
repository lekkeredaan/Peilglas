/* Glazen. d = omtrek zonder bovenrand (in een vak van 40 x 56), rim/bottom = y van de rand en de binnenbodem,
   liquid = y van het vloeistofoppervlak in het plaatje, foam = schuimbollen [x, y, straal], extra = losse lijnen. */
const GLASSES = [
  { id: 'auto', name: 'Weet ik niet', sub: 'AI herkent het', d: 'M6 8 L11.5 49 Q11.9 52 15 52 L25 52 Q28.1 52 28.5 49 L34 8', rim: 8, bottom: 47, dashed: true,
    extra: 'M16 24 Q16 18.5 20 18.5 Q24 18.5 24 22.5 Q24 25.5 20 27.5 L20 31 M20 36.5 L20 37.5' },
  { id: 'fluitje', name: 'Fluitje', sub: '20 cl', d: 'M11 3 L13.5 49 Q13.7 52 16.5 52 L23.5 52 Q26.3 52 26.5 49 L29 3', rim: 3, bottom: 47, liquid: 12,
    foam: [[15, 2.5, 4], [20.5, 0.5, 4.5], [25.5, 2.5, 3.5]], shine: 'M16 18 L17 38' },
  { id: 'vaasje', name: 'Vaasje', sub: '25 cl', d: 'M6 8 L11.5 49 Q11.9 52 15 52 L25 52 Q28.1 52 28.5 49 L34 8', rim: 8, bottom: 47, liquid: 18,
    foam: [[10.5, 7, 4.5], [20, 4.5, 5.5], [29.5, 7, 4.5]], shine: 'M12 24 L14.5 41' },
  { id: 'pint', name: 'Pint', sub: '50 cl', d: 'M7 2 Q5.5 10 8 15 Q9.5 18 10 23 L12 50 Q12.2 53 15 53 L25 53 Q27.8 53 28 50 L30 23 Q30.5 18 32 15 Q34.5 10 33 2', rim: 2, bottom: 48, liquid: 11,
    foam: [[11.5, 1.5, 4.5], [20, -0.5, 5.5], [28.5, 1.5, 4.5]], shine: 'M13.5 22 L15 42' },
  { id: 'longdrink', name: 'Longdrink', sub: '27 cl', d: 'M10 2 L10 49 Q10 53 14 53 L26 53 Q30 53 30 49 L30 2', rim: 2, bottom: 47, liquid: 12,
    ice: [[13.5, 17, -12], [19.5, 26, 14]], straw: 'M28 -4 L21.5 40' },
  { id: 'waterglas', name: 'Waterglas', sub: '20 cl', d: 'M6 20 L9 49 Q9.3 53 13 53 L27 53 Q30.7 53 31 49 L34 20', rim: 20, bottom: 48, liquid: 28, shine: 'M11.5 32 L13 44' },
  { id: 'wijnglas', name: 'Wijnglas', sub: '35 cl', d: 'M10 4 Q6 27 20 31 Q34 27 30 4', rim: 4, bottom: 31, liquid: 15, noBase: true,
    extra: 'M20 31 L20 50 M12 52 L28 52', shine: 'M13 18 Q13.5 23 16.5 26' },
  { id: 'anders', name: 'Ander glas', sub: 'inhoud onbekend', d: 'M6 8 L11.5 49 Q11.9 52 15 52 L25 52 Q28.1 52 28.5 49 L34 8', rim: 8, bottom: 47, dashed: true,
    extra: 'M14 30 L14 31 M20 30 L20 31 M26 30 L26 31' },
];
const INK = '#24103F';
function glassIcon(g) {
  const line = `fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"`;
  const clip = 'clip-' + g.id;
  let out = `<svg viewBox="0 -6 40 62" aria-hidden="true"><defs><clipPath id="${clip}"><path d="${g.d} Z"/></clipPath></defs>`;
  if (g.foam) out += g.foam.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`).join('');
  out += `<g clip-path="url(#${clip})"><rect x="0" y="-6" width="40" height="62" fill="${g.dashed ? 'none' : '#F3EEFA'}"/>`;
  if (g.liquid) {
    if (g.foam) out += `<rect x="0" y="-6" width="40" height="${g.liquid + 6}" fill="#fff"/>`;
    out += `<rect x="0" y="${g.liquid}" width="40" height="${g.bottom - g.liquid}" fill="#FFB000"/>`;
    if (!g.noBase) out += `<rect x="0" y="${g.bottom - 1.25}" width="40" height="2.5" fill="${INK}"/>`;
    if (g.ice) out += g.ice.map(([x, y, a]) => `<rect x="${x}" y="${y}" width="7.5" height="7.5" rx="1.8" fill="#FFE9B8" stroke="#fff" stroke-width="1.6" transform="rotate(${a} ${x + 3.75} ${y + 3.75})"/>`).join('');
    if (g.shine) out += `<path d="${g.shine}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>`;
  }
  out += '</g>';
  if (g.straw) out += `<path d="${g.straw}" ${line}/>`;
  out += `<path d="${g.d}${g.foam ? '' : ' Z'}" ${line}${g.dashed ? ' stroke-dasharray="4 5"' : ''}/>`;
  if (g.extra) out += `<path d="${g.extra}" ${line}/>`;
  return out + '</svg>';
}
const $ = id => document.getElementById(id);
const shots = [null, null];
let current = 0, stream = null;

$('glasses').innerHTML = GLASSES.map((g, i) =>
  `<label><input type="radio" name="glass" value="${g.id}"${i === 0 ? ' checked' : ''}>${glassIcon(g)}<span>${g.name}<small>${g.sub}</small></span></label>`).join('');

// Het kader in de camera krijgt de vorm van het gekozen glas.
function setFrame() {
  const id = document.querySelector('input[name=glass]:checked').value;
  const g = GLASSES.find(x => x.id === id);
  $('frameShape').setAttribute('d', g.d + ' Z');
  $('frameExtra').setAttribute('d', id === 'wijnglas' ? g.extra : '');
  for (const [line, tag, y] of [['frameRim', 'tagRim', g.rim], ['frameBottom', 'tagBottom', g.bottom]]) {
    $(line).setAttribute('y1', y); $(line).setAttribute('y2', y);
    $(tag).style.top = (6 + 88 * y / 56) + '%';
  }
}

function show(el, on) { $(el).hidden = !on; }
function fail(msg) { $('error').textContent = msg; show('error', true); }

// Maakt van een beeld (video of afbeelding) een jpeg van hooguit 1280 px, optioneel bijgesneden.
function toJpeg(source, sw, sh, crop) {
  const c = crop || { x: 0, y: 0, w: sw, h: sh };
  const scale = Math.min(1, 1280 / Math.max(c.w, c.h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(c.w * scale); canvas.height = Math.round(c.h * scale);
  canvas.getContext('2d').drawImage(source, c.x, c.y, c.w, c.h, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function setShot(i, dataUrl) {
  shots[i] = dataUrl;
  const el = $('shot' + i);
  el.querySelector('img')?.remove();
  el.querySelector('em').hidden = true;
  const img = new Image(); img.src = dataUrl; img.alt = i === 0 ? 'Foto voor de slok' : 'Foto na de slok';
  el.appendChild(img);
  $('go').disabled = !(shots[0] && shots[1]);
}

async function openCam(i) {
  current = i;
  setFrame();
  show('error', false);
  $('camStep').textContent = `Foto ${i + 1} van 2`;
  $('camTitle').textContent = i === 0 ? 'Eerst je glas voor de slok' : 'Nu hetzelfde glas na de slok';
  $('camHint').textContent = i === 0
    ? 'Zet het glas rechtop op tafel en vul het kader van rand tot bodem. Schuim telt niet mee.'
    : 'Zet het glas op dezelfde plek. Je ziet je eerste foto er vaag doorheen: leg ze over elkaar.';
  const ghost = $('ghost');
  ghost.hidden = !(i === 1 && shots[0]);
  if (!ghost.hidden) ghost.src = shots[0];
  if (!navigator.mediaDevices?.getUserMedia) return $('file').click();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    $('video').srcObject = stream;
    show('cam', true);
  } catch (e) {
    $('file').click(); // geen toestemming of geen camera: gewone fotokiezer
  }
}
function closeCam() {
  stream?.getTracks().forEach(t => t.stop());
  stream = null; $('video').srcObject = null;
  show('cam', false);
}

$('shutter').onclick = () => {
  const v = $('video');
  if (!v.videoWidth) return;
  // Alleen het zichtbare deel bewaren (de video vult het vlak en wordt aan de randen afgesneden).
  const box = $('view').getBoundingClientRect();
  const scale = Math.max(box.width / v.videoWidth, box.height / v.videoHeight);
  const w = box.width / scale, h = box.height / scale;
  setShot(current, toJpeg(v, v.videoWidth, v.videoHeight, { x: (v.videoWidth - w) / 2, y: (v.videoHeight - h) / 2, w, h }));
  closeCam();
};
$('camClose').onclick = closeCam;
$('camFile').onclick = () => { closeCam(); $('file').click(); };
$('shot0').onclick = () => openCam(0);
$('shot1').onclick = () => openCam(1);

$('file').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const img = new Image();
  img.onload = () => { setShot(current, toJpeg(img, img.naturalWidth, img.naturalHeight)); URL.revokeObjectURL(img.src); };
  img.onerror = () => fail('Deze foto kon niet worden geopend. Probeer een andere.');
  img.src = URL.createObjectURL(f);
};

const num = x => String(x).replace('.', ',');
try { const a = JSON.parse(localStorage.getItem('pg.access')); if (a && a.code) $('access').value = a.code; } catch (e) { /* geen opslag */ }

$('go').onclick = async () => {
  show('error', false); show('result', false); show('busy', true);
  $('go').disabled = true;
  try {
    const glass = document.querySelector('input[name=glass]:checked').value;
    const access = $('access').value.trim().toUpperCase();
    if (!access) throw new Error('Vul eerst je toegangscode in.');
    try { localStorage.setItem('pg.access', JSON.stringify({ code: access })); } catch (e) { /* niet erg */ }
    const r = await fetch('/api/measure', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ before: shots[0], after: shots[1], glass, access }) });
    const data = await r.json().catch(() => null);
    if (!data?.ok) throw new Error(data?.error || 'Het meten is niet gelukt. Probeer het opnieuw.');
    render(data.result, data.ms);
  } catch (e) {
    fail(e.message === 'Failed to fetch' ? 'Geen verbinding met de server. Controleer je internet en probeer opnieuw.' : e.message);
  } finally {
    show('busy', false); $('go').disabled = false;
  }
};

function render(r, ms) {
  $('rPct').textContent = num(Math.max(0, r.drunkPct)) + '%';
  const cl = r.drunkCl != null ? ` Dat is ongeveer ${num(Math.max(0, r.drunkCl))} cl (plus of min ${num(r.marginCl)} cl).` : '';
  $('rSub').textContent = `van het hele glas, plus of min ${num(r.marginPct)} procentpunt.${cl}`;
  $('sRest').style.width = r.afterFill + '%';
  $('sSip').style.left = r.afterFill + '%';
  $('sSip').style.width = Math.max(0, r.beforeFill - r.afterFill) + '%';
  $('rBefore').textContent = num(r.beforeFill) + '%' + (r.foamBefore ? ' · schuim gezien' : '');
  $('rAfter').textContent = num(r.afterFill) + '%' + (r.foamAfter ? ' · schuim gezien' : '');
  $('rSure').textContent = r.certainty;
  $('rGlass').textContent = r.glassLabel + (r.glassCl ? ` · ${r.glassCl} cl` : ' · inhoud onbekend');
  $('rDrink').textContent = r.drink;
  $('rMs').textContent = num(Math.round(ms / 100) / 10) + ' s';
  $('rNote').textContent = r.note;
  const warn = [];
  if (!r.sameGlass) warn.push('De AI denkt dat dit niet twee keer hetzelfde glas is.');
  if (!r.transparent) warn.push('Het glas lijkt niet doorzichtig; dan is de meting een gok.');
  if (r.drunkPct < 0) warn.push('Op de tweede foto lijkt er meer in te zitten dan op de eerste.');
  if (r.usable === false && r.sameGlass) warn.push('De AI kon het peil niet goed aflezen.');
  $('rWarn').textContent = warn.join(' ');
  show('rWarn', warn.length > 0);
  show('result', true);
  $('result').scrollIntoView({ behavior: 'smooth' });
}

$('again').onclick = () => {
  for (const i of [0, 1]) { shots[i] = null; const el = $('shot' + i); el.querySelector('img')?.remove(); el.querySelector('em').hidden = false; }
  $('go').disabled = true; show('result', false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
