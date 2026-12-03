// VOLTA GP 3D — the Volta Coastal Circuit: a lightning-bolt closed spline
// on a shoreline. Builds a frame table (position / tangent / normal /
// arc-length every sample) that the road ribbons, the race model, the
// minimap and the camera all share, so every system agrees on the track.
window.VG = window.VG || {};

VG.buildTrack = function () {
  // Control points (x, z). The bolt: a long coastal straight along the
  // south shore (sea at +x beyond the east headland and along the south),
  // two sharp zigs inland, a hairpin at the marina (west), back east.
  const pts = [
    [0, 210], [90, 205], [170, 196], [235, 178], [268, 140],
    [238, 104], [268, 62], [236, 20], [168, 6], [128, -38],
    [138, -86], [96, -118], [30, -104], [-6, -128], [-58, -104],
    [-96, -124], [-150, -96], [-186, -118], [-228, -88], [-206, -40],
    [-238, 6], [-204, 48], [-222, 96], [-176, 128], [-188, 172],
    [-128, 196], [-58, 206],
  ].map(p => new THREE.Vector3(p[0], 0, p[1]));

  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.6);
  const N = VG.TRACK.samples;
  const frames = [];
  let total = 0;
  let prev = curve.getPointAt(0);
  // First pass: arc lengths via dense chord sums.
  const raw = [];
  for (let i = 0; i < N; i++) raw.push(curve.getPointAt(i / N));
  const cum = [0];
  for (let i = 1; i <= N; i++) {
    total += raw[i % N].distanceTo(raw[i - 1]);
    cum.push(total);
  }
  for (let i = 0; i < N; i++) {
    const p = raw[i];
    const q = raw[(i + 1) % N];
    const tan = q.clone().sub(p); tan.y = 0; tan.normalize();
    const nor = new THREE.Vector3(-tan.z, 0, tan.x); // left of travel
    // Curvature: angle between this tangent and the one 12 samples ahead.
    const q2 = raw[(i + 12) % N], q1 = raw[(i + 11) % N];
    const tan2 = q2.clone().sub(q1); tan2.y = 0; tan2.normalize();
    const curv = Math.min(1, tan.angleTo(tan2) * 3.5);
    frames.push({ p, tan, nor, s: cum[i], curv });
  }

  const track = {
    curve, frames, length: total, N,
    // Frame at arc distance s (metres), interpolated.
    at(s) {
      s = ((s % total) + total) % total;
      const f = (s / total) * N;
      const i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
      const A = frames[i], B = frames[j];
      return {
        p: A.p.clone().lerp(B.p, t),
        tan: A.tan.clone().lerp(B.tan, t).normalize(),
        nor: A.nor.clone().lerp(B.nor, t).normalize(),
        curv: A.curv + (B.curv - A.curv) * t,
        s,
      };
    },
    // World position for a car: arc distance + lateral offset (left +).
    posAt(s, lat, y) {
      const f = this.at(s);
      return { point: f.p.clone().addScaledVector(f.nor, lat).setY(y || 0), frame: f };
    },
    // Corner callout lookup: the next named corner ahead of s.
    nextCorner(s) {
      const u = (((s % total) + total) % total) / total;
      let best = null, bestD = 1e9;
      for (const c of VG.CORNERS) {
        let d = c.u - u; if (d < 0) d += 1;
        if (d < bestD) { bestD = d; best = c; }
      }
      return { corner: best, dist: bestD * total };
    },
  };
  return track;
};

// A flat ribbon mesh following the spline between lateral offsets a..b,
// with per-vertex colours from colourFn(u, side) — side is -1, 0, +1.
// y lifts the ribbon slightly above the ground plane.
VG.ribbon = function (track, a, b, y, colourFn, segments) {
  const seg = segments || 700;
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= seg; i++) {
    const s = (i / seg) * track.length;
    const f = track.at(s);
    const u = i / seg;
    for (let k = 0; k <= 1; k++) {
      const lat = a + (b - a) * k;
      const v = f.p.clone().addScaledVector(f.nor, lat);
      pos.push(v.x, y, v.z);
      colourFn(u, k === 0 ? -1 : 1, c, s);
      col.push(c.r, c.g, c.b);
    }
    if (i < seg) {
      const r = i * 2;
      idx.push(r, r + 1, r + 2, r + 1, r + 3, r + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.94, metalness: 0.0,
  }));
};

VG.buildRoad = function (track) {
  const group = new THREE.Group();
  const P = VG.PALETTE;
  // Asphalt ribbon with a slightly darker centre wear band baked into
  // vertex colours via a second, narrower ribbon on top. The base tone
  // breathes along the lap (deterministic in s): subtle light patches
  // and occasional dark staining, so the surface is never one flat fill.
  const asphalt = VG.ribbon(track, -VG.TRACK.roadHalf, VG.TRACK.roadHalf, 0.06, (u, side, c, s) => {
    c.setHex(P.asphalt);
    const n = Math.sin(s * 0.021) * 0.5 + Math.sin(s * 0.0053 + 1.7) * 0.5;
    c.offsetHSL(0, 0, n * 0.011);
    const stain = Math.pow(Math.max(0, Math.sin(s * 0.0021 + 0.6)), 8);
    c.offsetHSL(0, 0, -stain * 0.02);
  });
  asphalt.material.roughness = 0.97;
  group.add(asphalt);
  // Centre wear + dashed white line: narrow ribbon segments alternate.
  const wear = VG.ribbon(track, -2.6, 2.6, 0.075, (u, side, c) => {
    c.setHex(0x363a41);
  });
  group.add(wear);
  const dash = VG.ribbon(track, -0.22, 0.22, 0.09, (u, side, c, s) => {
    const on = (Math.floor(s / 6) % 2) === 0;
    c.setHex(on ? 0xd9d4c6 : P.asphalt);
  });
  group.add(dash);
  // Kerbs: alternating red/white blocks along both edges.
  for (const sideSign of [-1, 1]) {
    const inner = sideSign * 7.2, outer = sideSign * 8.35;
    const kerb = VG.ribbon(track, Math.min(inner, outer), Math.max(inner, outer), 0.085,
      (u, side, c, s) => {
        c.setHex((Math.floor(s / 4) % 2) === 0 ? P.kerbRed : P.kerbWhite);
      });
    group.add(kerb);
  }
  // Start/finish checker band across the full road width at s = 0.
  const start = track.at(0);
  const checker = new THREE.Group();
  const rows = 2, cols = 8, w = 14.4 / cols, d = 1.1;
  const black = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.9 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.9 });
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      const cell = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), (r + q) % 2 ? black : white);
      const lat = -7.2 + w * (q + 0.5);
      const back = (r - (rows - 1) / 2) * d;
      const p = start.p.clone().addScaledVector(start.nor, lat).addScaledVector(start.tan, back);
      cell.position.set(p.x, 0.1, p.z);
      cell.rotation.y = Math.atan2(start.tan.x, start.tan.z);
      checker.add(cell);
    }
  }
  group.add(checker);
  // Baked skid marks on the marina hairpin: two dark bands following
  // the drift line through the corner, fading into the asphalt at both
  // ends (vertex colours lerp to the asphalt tone) so they read as
  // rubber laid down over a season, not painted stripes.
  function skidBand(s0, s1, latFn, halfW) {
    const steps = 44, pos = [], col = [], idx = [];
    const dark = new THREE.Color(0x22242a), base = new THREE.Color(P.asphalt), c = new THREE.Color();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, s = s0 + (s1 - s0) * t;
      const f = track.at(s);
      const fade = Math.min(1, Math.min(t, 1 - t) / 0.14);
      c.copy(base).lerp(dark, fade * 0.92);
      for (const k of [-1, 1]) {
        const v = f.p.clone().addScaledVector(f.nor, latFn(t) + k * halfW);
        pos.push(v.x, 0.088, v.z);
        col.push(c.r, c.g, c.b);
      }
      if (i < steps) { const r = i * 2; idx.push(r, r + 1, r + 2, r + 1, r + 3, r + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  }
  {
    const L = track.length;
    const s0 = 0.516 * L, s1 = 0.58 * L;
    const line = (t) => 5.0 + 1.3 * t; // the drift line drifts outward
    group.add(skidBand(s0, s1, (t) => line(t) - 0.88, 0.36));
    group.add(skidBand(s0, s1, (t) => line(t) + 0.88, 0.36));
  }
  return group;
};
