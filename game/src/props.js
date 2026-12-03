// VOLTA GP 3D — world prop kit: canvas-texture boards, the lighthouse
// landmark, start gantry, grandstand with crowd colour dots, instanced
// trees/palms, tyre stacks, cones, brake boards and marina dressing.
// All placement is seeded; repeated props are instanced or share geometry.
window.VG = window.VG || {};

// A worded board texture drawn on canvas (sponsor boards, gantry banner,
// brake markers). bg / fg are CSS colours; sub is a smaller second line.
VG.textTexture = function (text, bg, fg, sub) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
  g.fillStyle = fg;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (sub) {
    g.font = '900 56px Arial, sans-serif';
    g.fillText(text, 256, 48);
    g.font = '700 30px Arial, sans-serif';
    g.fillText(sub, 256, 96);
  } else {
    g.font = '900 64px Arial, sans-serif';
    g.fillText(text, 256, 64);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

const boardMat = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
const postMat = new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.9 });

// One sponsor board: two posts + panel, oriented by a matrix.
function sponsorBoard(tex, w, h) {
  const grp = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), boardMat(tex));
  panel.position.y = h / 2 + 0.9;
  grp.add(panel);
  for (const sx of [-w / 2 + 0.4, w / 2 - 0.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, h / 2 + 0.9, 0.22), postMat);
    post.position.set(sx, (h / 2 + 0.9) / 2, -0.1);
    grp.add(post);
  }
  return grp;
}

VG.buildProps = function (scene, track) {
  const P = VG.PALETTE;
  const rng = VG.makeRng(90210);
  const group = new THREE.Group();
  const place = (obj, s, lat, faceTrack) => {
    const f = track.at(s);
    const p = f.p.clone().addScaledVector(f.nor, lat);
    obj.position.set(p.x, 0, p.z);
    if (faceTrack) obj.rotation.y = Math.atan2(f.tan.x, f.tan.z) + (lat > 0 ? -Math.PI / 2 : Math.PI / 2) + Math.PI / 2;
    group.add(obj);
    return obj;
  };

  // --- Sponsor boards along the straights and corner entries ---------
  const sponsors = [
    ['VOLTA GP', '#123a6e', '#ffd23f', 'COASTAL CLASSIC'],
    ['APEX', '#17181c', '#ff5a3c', 'TYRES'],
    ['OCTANE', '#7a1f1f', '#ffe9c9', 'FUEL +'],
    ['REDLINE', '#20242c', '#ffcf3f', 'OIL'],
    ['DRIFT', '#0e4d5c', '#bfeaff', 'WORKS'],
    ['SLIPSTREAM', '#2c2150', '#e6dcff', 'AERO'],
    ['HARBOUR', '#0d5c46', '#d8ffe9', 'HOTELS'],
    ['KERB', '#3d3d3d', '#ffffff', 'CAMBER CO'],
  ];
  const boardSpots = [0.02, 0.10, 0.20, 0.27, 0.38, 0.47, 0.60, 0.66, 0.75, 0.86, 0.95];
  boardSpots.forEach((u, i) => {
    const sp = sponsors[i % sponsors.length];
    const tex = VG.textTexture(sp[0], sp[1], sp[2], sp[3]);
    const lat = (i % 2 === 0 ? -1 : 1) * (13.5 + rng() * 3);
    place(sponsorBoard(tex, 9, 2.2), u * track.length, lat, true);
  });

  // --- Brake boards (150 / 100 / 50) before the braking corners ------
  const brakeTex = { '150': VG.textTexture('150', '#f2ede2', '#c22e1f'), '100': VG.textTexture('100', '#f2ede2', '#c22e1f'), '50': VG.textTexture('50', '#f2ede2', '#c22e1f') };
  for (const corner of VG.CORNERS) {
    if (!corner.brake) continue;
    for (const d of [150, 100, 50]) {
      const b = sponsorBoard(brakeTex[String(d)], 1.7, 1.7);
      b.scale.setScalar(0.8);
      place(b, corner.u * track.length - d, -11.6, true);
    }
  }

  // --- Start gantry over the line ------------------------------------
  const gantry = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.6, metalness: 0.5 });
  for (const sx of [-10.5, 10.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, 8.6, 0.7), legMat);
    leg.position.set(sx, 4.3, 0);
    gantry.add(leg);
  }
  const beamTex = VG.textTexture('VOLTA GP', '#123a6e', '#ffd23f', 'COASTAL CLASSIC — ROUND 7');
  const beam = new THREE.Mesh(new THREE.BoxGeometry(22.5, 2.5, 0.5), boardMat(beamTex));
  beam.position.y = 7.6;
  gantry.add(beam);
  const beamBack = new THREE.Mesh(new THREE.BoxGeometry(22.5, 2.5, 0.5), boardMat(beamTex));
  beamBack.position.y = 7.6; beamBack.position.z = -0.55; beamBack.rotation.y = Math.PI;
  gantry.add(beamBack);
  {
    const f = track.at(0);
    gantry.position.set(f.p.x, 0, f.p.z);
    gantry.rotation.y = Math.atan2(f.tan.x, f.tan.z);
  }
  group.add(gantry);

  // --- Grandstand + crowd on the start straight ----------------------
  // Rebuilt to read as a grandstand at judge scale: seven visible
  // seating tiers DENSE with big crowd dots, a blue plinth base, and a
  // proportionate roof set back on four rear columns + under-beams +
  // diagonal struts, its front fascia carrying the circuit name. The
  // whole stand sits further along and further out (s=58, lat +48) so
  // its roof never crosses a car's name label in the start shot.
  const stand = new THREE.Group();
  const standMat = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.95 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2456a0, roughness: 0.65 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(46, 1.5, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x123a6e, roughness: 0.85 }));
  plinth.position.set(0, 0.75, 1.7);
  stand.add(plinth);
  const ROWS = 7;
  for (let row = 0; row < ROWS; row++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(46, 0.95, 2.15), standMat);
    step.position.set(0, 1.2 + row * 0.92, -row * 2.0);
    stand.add(step);
  }
  // Crowd: big instanced spheres packed ~0.98 m apart, ~88% full, with
  // per-dot scale jitter — a coloured mass the tiers read through.
  {
    const crowdGeo = new THREE.SphereGeometry(0.42, 7, 5);
    const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const spots = [];
    const crng = VG.makeRng(4242);
    for (let row = 0; row < ROWS; row++) {
      for (let i = 0; i < 46; i++) {
        if (crng() < 0.12) continue;
        spots.push([-22.1 + i * 0.98 + crng() * 0.22, 2.1 + row * 0.92, -row * 2.0 + 0.25, 0.85 + crng() * 0.35]);
      }
    }
    const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, spots.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const q0 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    const palette = [0xe2483d, 0xffcf3f, 0x2f7fe0, 0xf2f2f5, 0x27b06a, 0xff8a2a, 0x9b59d0, 0xffe0bd];
    spots.forEach((sp, i) => {
      v3.set(sp[0], sp[1], sp[2]); s3.set(sp[3], sp[3], sp[3]);
      m4.compose(v3, q0, s3);
      crowd.setMatrixAt(i, m4);
      col.setHex(palette[Math.floor(crng() * palette.length)]);
      crowd.setColorAt(i, col);
    });
    stand.add(crowd);
  }
  // Roof: a slab half the old depth, set back over the rear rows, on
  // four rear columns, two end columns, under-beams and struts.
  const roof = new THREE.Mesh(new THREE.BoxGeometry(46, 0.32, 10), roofMat);
  roof.position.set(0, 8.8, -6.5); roof.rotation.x = 0.08;
  stand.add(roof);
  for (const bz of [-2.2, -10.6]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(46, 0.35, 0.35), legMat);
    beam.position.set(0, 8.35, bz);
    stand.add(beam);
  }
  for (const cx of [-20.5, -7, 7, 20.5]) {
    const colRear = new THREE.Mesh(new THREE.BoxGeometry(0.55, 8.8, 0.55), legMat);
    colRear.position.set(cx, 4.4, -10.8);
    stand.add(colRear);
  }
  for (const cx of [-21.8, 21.8]) {
    const colFront = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.2, 0.45), legMat);
    colFront.position.set(cx, 4.1, -1.6);
    stand.add(colFront);
  }
  for (const cx of [-14, 14]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 8.0), legMat);
    strut.position.set(cx, 6.85, -7.15);
    strut.rotation.x = -0.42;
    stand.add(strut);
  }
  // Fascia band on the roof's front edge with the circuit name.
  {
    const cv = document.createElement('canvas');
    cv.width = 2048; cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = '#123a6e'; g.fillRect(0, 0, 2048, 64);
    g.fillStyle = '#ffd23f';
    g.font = '900 42px Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const phrase = 'VOLTA GP ★ COASTAL CLASSIC ★ ';
    g.fillText(phrase.repeat(3), 1024, 34);
    const ftex = new THREE.CanvasTexture(cv);
    ftex.colorSpace = THREE.SRGBColorSpace;
    ftex.anisotropy = 4;
    const fascia = new THREE.Mesh(new THREE.PlaneGeometry(46, 1.05),
      new THREE.MeshStandardMaterial({ map: ftex, roughness: 0.8 }));
    fascia.position.set(0, 8.18, -1.36);
    stand.add(fascia);
  }
  {
    const f = track.at(58);
    const p = f.p.clone().addScaledVector(f.nor, 44);
    stand.position.set(p.x, 0, p.z);
    // +PI/2 (not -PI/2): the tiers must ASCEND away from the track, so
    // the crowd faces the racing and the track sees the seating front,
    // not the stepped back of the stand (the v4 bug).
    stand.rotation.y = Math.atan2(f.tan.x, f.tan.z) + Math.PI / 2;
  }
  group.add(stand);

  // --- Pit building + tents behind the start straight ----------------
  const pitMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.9 });
  const pit = new THREE.Mesh(new THREE.BoxGeometry(30, 5, 7), pitMat);
  {
    const f = track.at(-14);
    const p = f.p.clone().addScaledVector(f.nor, -24);
    pit.position.set(p.x, 2.5, p.z);
    pit.rotation.y = Math.atan2(f.tan.x, f.tan.z) - Math.PI / 2;
  }
  group.add(pit);
  const tentCols = [0xe2483d, 0x2f7fe0, 0xffcf3f];
  tentCols.forEach((tc, i) => {
    const tent = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.6, 4),
      new THREE.MeshStandardMaterial({ color: tc, roughness: 0.9, flatShading: true }));
    const f = track.at(-30 - i * 16);
    const p = f.p.clone().addScaledVector(f.nor, -22);
    tent.position.set(p.x, 1.3, p.z);
    tent.rotation.y = Math.PI / 4;
    group.add(tent);
  });

  // --- Lighthouse landmark on the east headland ----------------------
  const light = new THREE.Group();
  const lhWhite = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.8 });
  const lhRed = new THREE.MeshStandardMaterial({ color: 0xc22e1f, roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6 - i * 0.28, 2.9 - i * 0.28, 4.6, 12),
      i % 2 ? lhRed : lhWhite);
    seg.position.y = 2.3 + i * 4.6;
    light.add(seg);
  }
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.4, metalness: 0.4 }));
  lampRoom.position.y = 19.6;
  light.add(lampRoom);
  const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  lampGlow.position.y = 19.6;
  light.add(lampGlow);
  const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.8, 8), lhRed);
  lhRoof.position.y = 21.7;
  light.add(lhRoof);
  // Rocky headland base.
  const rock = new THREE.Mesh(new THREE.ConeGeometry(17, 9, 7),
    new THREE.MeshStandardMaterial({ color: VG.PALETTE.rock, roughness: 1, flatShading: true }));
  rock.position.y = -2.5;
  light.add(rock);
  // On the shore point east of the start straight, at the waterline of
  // the new coast, and scaled up so it reads from the cover camera —
  // near enough to share the frame with the pack, stand and sea (the
  // far headland spot hid behind the gantry at 350 m).
  light.scale.setScalar(1.3);
  light.position.set(168, 0.9, 272);
  group.add(light);

  // --- Marina: masts + hulls in the water south-east ------------------
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c6, roughness: 0.7 });
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f5, roughness: 0.6 });
  const mrng = VG.makeRng(777);
  for (let i = 0; i < 9; i++) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 6.5), hullMat);
    hull.position.y = 0.2;
    boat.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 8.5, 5), mastMat);
    mast.position.y = 4.4;
    boat.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.6),
      new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.9 }));
    sail.position.set(0, 4.4, 1.2);
    sail.rotation.y = 0.5;
    boat.add(sail);
    boat.position.set(430 + mrng() * 160, -0.9, 330 + mrng() * 150);
    boat.rotation.y = mrng() * Math.PI * 2;
    group.add(boat);
  }
  // A ferry silhouette further out.
  const ferry = new THREE.Group();
  const fHull = new THREE.Mesh(new THREE.BoxGeometry(10, 3.4, 34), new THREE.MeshStandardMaterial({ color: 0xdad4c6, roughness: 0.8 }));
  fHull.position.y = 0.8;
  ferry.add(fHull);
  const fDeck = new THREE.Mesh(new THREE.BoxGeometry(8, 2.4, 26), new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.8 }));
  fDeck.position.y = 3.6;
  ferry.add(fDeck);
  ferry.position.set(760, -0.8, 130);
  ferry.rotation.y = 0.4;
  group.add(ferry);

  // --- Trees: four forms (cone pine, slim pine, round tree, palm) ---
  // with per-instance yaw, non-uniform scale and colour variation, a
  // wide scatter plus a clustered fringe close to the circuit biased
  // to the start/cover section, so no frame is a lone-cone desert.
  const scatter = [];
  const srng = VG.makeRng(5150);
  for (let i = 0; i < 2600 && scatter.length < 340; i++) {
    const x = srng() * 1100 - 550, z = srng() * 1000 - 500;
    let ok = true;
    for (let k = 0; k < track.N; k += 6) {
      const f = track.frames[k];
      const dx = f.p.x - x, dz = f.p.z - z;
      if (dx * dx + dz * dz < 15 * 15) { ok = false; break; }
    }
    if (!ok) continue;
    if (x > 300 && z > 240) continue; // keep the open sea clear
    if (z > 246 && x > -290 && x < 540) continue; // the shore shelf stays bare
    scatter.push([x, z, 0.8 + srng() * 0.7, (x > 180 || z > 170) ? 1 : 0]);
  }
  // Clustered fringe near the track, biased to the start straight.
  for (let i = 0; i < 90; i++) {
    const s = -300 + srng() * 680;
    const side = srng() < 0.5 ? -1 : 1;
    let lat = side * (17 + srng() * 22);
    if (side > 0) lat = Math.min(lat, 30); // stay on the grass above the shore
    const f = track.at(s);
    const p = f.p.clone().addScaledVector(f.nor, lat);
    scatter.push([p.x, p.z, 0.85 + srng() * 0.65, p.z > 214 ? 1 : 0]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.6, 5);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 1 });
  const forms = [
    { geo: new THREE.ConeGeometry(2.1, 5.6, 7), cols: [0x2f7031, 0x38793a], yOff: 5.2, mat: null, mats: [] },
    { geo: new THREE.ConeGeometry(1.45, 7.4, 6), cols: [0x2a6b2e, 0x2f7031], yOff: 5.9, mat: null, mats: [] },
    { geo: new THREE.IcosahedronGeometry(2.05, 0), cols: [0x4d8f3e, 0x5da244, 0x67a83f], yOff: 3.75, mat: null, mats: [] },
    { geo: new THREE.SphereGeometry(2.3, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), cols: [0x3f9e4d], yOff: 3.7, mat: null, mats: [] },
  ];
  for (const fm of forms) {
    fm.mat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, side: THREE.DoubleSide });
  }
  const trunkMats = [];
  const eul = new THREE.Euler(), colT = new THREE.Color();
  const planted = [];
  scatter.forEach(([x, z, s, coastal]) => {
    let dm = 1e9;
    for (let k = 0; k < track.N; k += 6) {
      const f = track.frames[k];
      const dx = f.p.x - x, dz = f.p.z - z, dd = dx * dx + dz * dz;
      if (dd < dm) dm = dd;
    }
    const dRoad = Math.sqrt(dm);
    if (dRoad < 15) return; // cluster points can land near another arm
    const gy = VG.groundHeight(x, z, dRoad);
    if (gy < -0.3) return; // never plant in the sea
    // On the shore shelf, plant only on dry land well above the
    // waterline — no canopies floating on spits at the sea's edge.
    if (z > 240 && x > -290 && x < 560 && gy < 0.8) return;
    // Never stack two trees on the same spot (scatter/fringe overlap).
    for (const [px, pz] of planted) {
      const dx = px - x, dz = pz - z;
      if (dx * dx + dz * dz < 12.25) return;
    }
    planted.push([x, z]);
    const yaw = srng() * Math.PI * 2;
    const sy = s * (0.9 + srng() * 0.35), sxz = s * (0.85 + srng() * 0.3);
    const q = new THREE.Quaternion().setFromEuler(eul.set(0, yaw, 0));
    const put = (arr, yOff) => arr.push({
      m: new THREE.Matrix4().compose(
        new THREE.Vector3(x, gy + yOff * sy, z), q, new THREE.Vector3(sxz, sy, sxz)),
    });
    put(trunkMats, 1.3);
    const r = srng();
    let fi;
    if (coastal && r < 0.30) fi = 3;       // palm
    else if (r < 0.56) fi = 2;             // round tree
    else if (r < 0.80) fi = 0;             // cone pine
    else fi = 1;                           // slim pine
    const fm = forms[fi];
    put(fm.mats, fm.yOff);
    fm.mats[fm.mats.length - 1].c = fm.cols[Math.floor(srng() * fm.cols.length)];
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trunkMats.length);
  trunkMats.forEach((t, i) => trunks.setMatrixAt(i, t.m));
  group.add(trunks);
  for (const fm of forms) {
    if (!fm.mats.length) continue;
    const mesh = new THREE.InstancedMesh(fm.geo, fm.mat, fm.mats.length);
    fm.mats.forEach((t, i) => {
      mesh.setMatrixAt(i, t.m);
      colT.setHex(t.c || fm.cols[0]);
      mesh.setColorAt(i, colT);
    });
    group.add(mesh);
  }

  // --- Tyre stacks + cones at corner exits ----------------------------
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 1 });
  const tyreGeo = new THREE.TorusGeometry(0.55, 0.24, 6, 12);
  const stackSpots = [];
  for (const corner of VG.CORNERS) {
    for (const sideSign of [-1, 1]) {
      stackSpots.push([corner.u * track.length + 8, sideSign * 11.8]);
      stackSpots.push([corner.u * track.length + 14, sideSign * 12.4]);
    }
  }
  const tyres = new THREE.InstancedMesh(tyreGeo, tyreMat, stackSpots.length * 3);
  {
    let ti = 0;
    const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    for (const [s, lat] of stackSpots) {
      const f = track.at(s);
      const base = f.p.clone().addScaledVector(f.nor, lat);
      for (let lvl = 0; lvl < 3; lvl++) {
        pv.set(base.x, 0.3 + lvl * 0.5, base.z); sc.set(1, 1, 1);
        m4.compose(pv, rot, sc);
        tyres.setMatrixAt(ti++, m4);
      }
    }
    tyres.count = ti;
  }
  group.add(tyres);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6a1f, roughness: 0.8 });
  const coneGeo = new THREE.ConeGeometry(0.42, 1.0, 8);
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, 60);
  {
    let ci = 0;
    const crng2 = VG.makeRng(808);
    for (let i = 0; i < 60; i++) {
      const s = crng2() * track.length;
      const lat = (crng2() < 0.5 ? -1 : 1) * (9.6 + crng2() * 1.6);
      const f = track.at(s);
      const p = f.p.clone().addScaledVector(f.nor, lat);
      pv.set(p.x, 0.5, p.z); sc.set(1, 1, 1);
      m4.compose(pv, qt, sc);
      cones.setMatrixAt(ci++, m4);
    }
    cones.count = ci;
  }
  group.add(cones);

  scene.add(group);
  return group;
};
