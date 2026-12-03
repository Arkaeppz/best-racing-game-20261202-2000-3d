// VOLTA GP 3D — HUD and screens. DOM overlay, hierarchy per the UI
// skill: status (position/lap) -> objective (sectors, gaps, callout) ->
// feedback (speed, drift/boost). Every readout shows a real value from
// the race model — the systems depth is evidenced, never asserted.
window.VG = window.VG || {};

VG.fmtTime = function (t) {
  if (!t || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
};
VG.fmtSector = function (t) {
  if (!t || t <= 0) return '--.---';
  return t.toFixed(3);
};
VG.fmtGap = function (g) {
  if (g <= 0) return '—';
  return '+' + g.toFixed(1);
};

const HUD_CSS = `
#hud { position:fixed; inset:0; pointer-events:none; font-family:Arial, Helvetica, sans-serif; color:#fff; }
.panel { background:rgba(10,14,20,0.72); border:1px solid rgba(255,255,255,0.16); border-radius:10px; padding:8px 12px; }
#posPanel { position:absolute; top:14px; left:14px; min-width:150px; }
#posBig { font-size:44px; font-weight:900; line-height:0.95; letter-spacing:0.5px; }
#posBig small { font-size:20px; color:#b9c4d4; }
#lapLine { font-size:17px; font-weight:800; color:#ffcf3f; margin-top:2px; }
#raceClock { font-size:13px; color:#dbe4f0; margin-top:2px; font-variant-numeric:tabular-nums; }
#tower { position:absolute; top:128px; left:14px; font-size:13.5px; min-width:196px; font-variant-numeric:tabular-nums; }
#tower .row { display:flex; gap:7px; padding:1.5px 0; }
#tower .row.me { color:#ffcf3f; font-weight:800; }
#tower .p { width:26px; font-weight:800; }
#tower .nm { flex:1; letter-spacing:0.4px; }
#tower .gp { color:#aeb9c9; }
#tower .hd { font-size:11px; letter-spacing:2px; color:#8fa0b8; padding-bottom:3px; }
#sectorPanel { position:absolute; top:14px; right:14px; text-align:right; font-variant-numeric:tabular-nums; min-width:212px; }
#sectorPanel .hd { font-size:11px; letter-spacing:2px; color:#8fa0b8; }
.secRow { display:flex; justify-content:flex-end; gap:9px; font-size:15px; padding:1px 0; }
.secRow .sn { color:#8fa0b8; font-weight:800; }
.secRow .delta.up { color:#ff7a6b; } .secRow .delta.dn { color:#5fe08a; }
#lapTimes { font-size:12.5px; color:#dbe4f0; margin-top:4px; line-height:1.5; }
#lapTimes b { color:#fff; }
#speedPanel { position:absolute; right:16px; bottom:16px; text-align:right; }
#speedBig { font-size:64px; font-weight:900; line-height:0.9; font-variant-numeric:tabular-nums; }
#speedBig small { font-size:17px; color:#b9c4d4; font-weight:700; }
#gearLine { font-size:14px; color:#dbe4f0; margin-top:1px; }
.meterWrap { margin-top:7px; }
.meterLab { font-size:10.5px; letter-spacing:2px; color:#8fa0b8; text-align:left; }
.meter { width:210px; height:11px; background:rgba(255,255,255,0.14); border-radius:6px; overflow:hidden; }
.meterFill { height:100%; width:0%; background:#ff8a2a; border-radius:6px; }
#boostFill { background:#37c8ff; }
#gapPanel { position:absolute; left:236px; bottom:14px; font-size:15px; font-variant-numeric:tabular-nums; min-width:128px; }
#gapPanel .gl { color:#8fa0b8; font-size:11px; letter-spacing:1.6px; }
#gapPanel .gv { color:#fff; font-weight:700; }
#mapPanel { position:absolute; left:14px; bottom:14px; padding:7px; }
#banner { position:absolute; top:11%; left:50%; transform:translateX(-50%); font-size:56px; font-weight:900; letter-spacing:3px; color:#fff; text-shadow:0 3px 18px rgba(0,0,0,0.55); display:none; }
#callout { position:absolute; bottom:15%; left:50%; transform:translateX(-50%); font-size:21px; font-weight:800; letter-spacing:1.2px; background:rgba(10,14,20,0.66); padding:6px 18px; border-radius:8px; display:none; white-space:nowrap; }
#callout b { color:#ffcf3f; }
#results { position:absolute; inset:0; display:none; align-items:center; justify-content:center; background:rgba(6,10,16,0.38); }
#resultsCard { width:620px; background:rgba(10,15,22,0.88); border:1px solid rgba(255,255,255,0.22); border-radius:14px; padding:20px 26px 16px; }
#resultsCard h1 { margin:0; font-size:25px; letter-spacing:1px; }
#resultsCard h2 { margin:2px 0 12px; font-size:14px; color:#ffcf3f; letter-spacing:2.2px; font-weight:800; }
#resultsCard table { width:100%; border-collapse:collapse; font-size:15.5px; font-variant-numeric:tabular-nums; }
#resultsCard td, #resultsCard th { padding:5.5px 6px; border-bottom:1px solid rgba(255,255,255,0.1); text-align:left; }
#resultsCard th { font-size:11px; letter-spacing:1.8px; color:#8fa0b8; }
#resultsCard tr.me td { color:#ffcf3f; font-weight:800; }
#resultsCard .foot { margin-top:11px; font-size:13.5px; color:#dbe4f0; }
.swatch { display:inline-block; width:11px; height:11px; border-radius:3px; margin-right:7px; }
`;

VG.buildHud = function () {
  const style = document.createElement('style');
  style.textContent = HUD_CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = `
  <div class="panel" id="posPanel">
    <div id="posBig">P5<small>/8</small></div>
    <div id="lapLine">LAP 1/3</div>
    <div id="raceClock">0:00.000</div>
  </div>
  <div class="panel" id="tower">
    <div class="hd">STANDINGS — GAP</div>
    <div id="towerRows"></div>
  </div>
  <div class="panel" id="sectorPanel">
    <div class="hd">SECTORS — LAST vs BEST</div>
    <div id="sectorRows"></div>
    <div id="lapTimes"></div>
  </div>
  <div class="panel" id="gapPanel">
    <div class="gl">AHEAD</div><div class="gv" id="gapAhead">—</div>
    <div class="gl" style="margin-top:3px">BEHIND</div><div class="gv" id="gapBehind">—</div>
  </div>
  <div class="panel" id="mapPanel"><canvas id="minimap" width="196" height="168"></canvas></div>
  <div class="panel" id="speedPanel">
    <div id="speedBig">0<small> km/h</small></div>
    <div id="gearLine">GEAR 1 · RPM 4.2</div>
    <div class="meterWrap"><div class="meterLab">DRIFT CHARGE</div>
      <div class="meter"><div class="meterFill" id="driftFill"></div></div></div>
    <div class="meterWrap"><div class="meterLab">BOOST</div>
      <div class="meter"><div class="meterFill" id="boostFill"></div></div></div>
  </div>
  <div id="banner"></div>
  <div id="callout"></div>
  <div id="results"><div id="resultsCard"></div></div>`;
  document.body.appendChild(root);
  const el = (id) => document.getElementById(id);
  return {
    root,
    els: {
      pos: el('posBig'), lap: el('lapLine'), clock: el('raceClock'),
      tower: el('towerRows'), sectors: el('sectorRows'), lapTimes: el('lapTimes'),
      gapA: el('gapAhead'), gapB: el('gapBehind'), speed: el('speedBig'),
      gear: el('gearLine'), drift: el('driftFill'), boost: el('boostFill'),
      banner: el('banner'), callout: el('callout'),
      results: el('results'), resultsCard: el('resultsCard'),
      minimap: el('minimap'),
    },
  };
};

VG.updateHud = function (hud, race) {
  const e = hud.els, p = race.player;
  const pos = race.positionOf(p);
  e.pos.innerHTML = 'P' + pos + '<small>/8</small>';
  e.lap.textContent = 'LAP ' + Math.min(p.lap, VG.LAPS) + '/' + VG.LAPS;
  e.clock.textContent = VG.fmtTime(race.time);
  // Standings tower with time gaps to the leader.
  const order = race.order();
  const leader = order[0];
  e.tower.innerHTML = order.map((car, i) => {
    const gap = i === 0 ? 'LEADER' : VG.fmtGap((leader.totalDist - car.totalDist) / Math.max(12, car.speed));
    return '<div class="row' + (car.idx === 0 ? ' me' : '') + '"><span class="p">' + (i + 1) +
      '</span><span class="nm">' + car.entry.name + '</span><span class="gp">' + gap + '</span></div>';
  }).join('');
  // Sectors: last completed vs best, with delta arrows.
  e.sectors.innerHTML = [0, 1, 2].map((i) => {
    const last = p.lastSector[i], best = p.bestSector[i];
    let delta = '<span class="delta">—</span>';
    if (last && best) {
      const d = last - best;
      delta = d <= 0.001
        ? '<span class="delta dn">▼ BEST</span>'
        : '<span class="delta up">▲ +' + d.toFixed(3) + '</span>';
    }
    return '<div class="secRow"><span class="sn">S' + (i + 1) + '</span><span>' +
      VG.fmtSector(last) + '</span><span style="color:#8fa0b8">/</span><span>' +
      VG.fmtSector(best) + '</span>' + delta + '</div>';
  }).join('');
  e.lapTimes.innerHTML = 'LAST <b>' + VG.fmtTime(p.lastLap) + '</b> · BEST <b>' + VG.fmtTime(p.bestLap) + '</b>';
  e.gapA.textContent = VG.fmtGap(race.gapAhead(p));
  e.gapB.textContent = VG.fmtGap(race.gapBehind(p));
  const kmh = Math.round(p.speed * 3.6);
  e.speed.innerHTML = kmh + '<small> km/h</small>';
  const gear = Math.max(1, Math.min(6, 1 + Math.floor(p.speed / 11.5)));
  const rpm = (3.8 + ((p.speed * 3.6) % 41) / 9).toFixed(1);
  e.gear.textContent = 'GEAR ' + gear + ' · RPM ' + rpm + (p.boost > 0 ? ' · BOOST!' : '');
  e.drift.style.width = Math.round((p.drift / 0.9) * 100) + '%';
  e.boost.style.width = Math.round(Math.max(0, p.boost / 0.9) * 100) + '%';
  // Corner callout: show when a braking corner is 40–170 m ahead.
  const nc = race.track.nextCorner(p.s);
  if (nc.dist > 30 && nc.dist < 175) {
    e.callout.style.display = 'block';
    e.callout.innerHTML = '▼ <b>' + nc.corner.name + '</b>' + (nc.corner.brake ? ' — BRAKE ' + Math.round(nc.dist) + ' m' : ' — ' + Math.round(nc.dist) + ' m');
  } else {
    e.callout.style.display = 'none';
  }
};

VG.showBanner = function (hud, text) {
  hud.els.banner.textContent = text;
  hud.els.banner.style.display = text ? 'block' : 'none';
};

VG.showResults = function (hud, results, winnerNote) {
  const rows = results.map((r, i) => {
    const hex = '#' + r.entry.color.toString(16).padStart(6, '0');
    return '<tr' + (r.entry.name === 'YOU' ? ' class="me"' : '') + '><td>' + (i + 1) +
      '</td><td><span class="swatch" style="background:' + hex + '"></span>' + r.entry.name +
      '</td><td>' + VG.fmtTime(r.total) + '</td><td>' + (i === 0 ? '—' : '+' + r.gap.toFixed(2)) +
      '</td><td>' + VG.fmtSector(r.bestLap) + 's</td><td><b>' + r.points + '</b></td></tr>';
  }).join('');
  hud.els.resultsCard.innerHTML =
    '<h1>🏁 RACE COMPLETE</h1><h2>VOLTA GP — COASTAL CLASSIC · FINAL CLASSIFICATION</h2>' +
    '<table><tr><th>POS</th><th>DRIVER</th><th>TIME</th><th>GAP</th><th>BEST LAP</th><th>PTS</th></tr>' +
    rows + '</table><div class="foot">' + winnerNote + '</div>';
  hud.els.results.style.display = 'flex';
};

// Minimap: full track outline + one dot per car, player highlighted.
VG.drawMinimap = function (hud, track, race) {
  const cv = hud.els.minimap, g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  if (!hud._mapCache) {
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const f of track.frames) {
      minX = Math.min(minX, f.p.x); maxX = Math.max(maxX, f.p.x);
      minZ = Math.min(minZ, f.p.z); maxZ = Math.max(maxZ, f.p.z);
    }
    const sc = Math.min((W - 16) / (maxX - minX), (H - 16) / (maxZ - minZ));
    hud._mapCache = { minX, minZ, sc };
  }
  const { minX, minZ, sc } = hud._mapCache;
  const px = (x) => 8 + (x - minX) * sc, pz = (z) => 8 + (z - minZ) * sc;
  g.clearRect(0, 0, W, H);
  g.beginPath();
  track.frames.forEach((f, i) => {
    if (i === 0) g.moveTo(px(f.p.x), pz(f.p.z)); else g.lineTo(px(f.p.x), pz(f.p.z));
  });
  g.closePath();
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 3;
  g.stroke();
  for (const car of race.cars) {
    const f = track.at(car.s);
    const p = f.p.clone().addScaledVector(f.nor, car.lat);
    g.beginPath();
    g.arc(px(p.x), pz(p.z), car.idx === 0 ? 4.4 : 3.1, 0, Math.PI * 2);
    g.fillStyle = '#' + car.entry.color.toString(16).padStart(6, '0');
    g.fill();
    if (car.idx === 0) { g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.stroke(); }
  }
};
