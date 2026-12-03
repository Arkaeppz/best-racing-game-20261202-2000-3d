// VOLTA GP 3D — the car factory. Authored form first (per the AAA
// recipes): a tapered hull extruded from a side profile, glass canopy,
// rear wing on pylons, splitter, sidepods, wheels that steer and spin,
// light clusters, a number decal and a centre stripe. Six liveries from
// the roster. Plus the floating rival name label every leader carries.
window.VG = window.VG || {};

const hullProfile = () => {
  // Side profile in (z = forward, y = up), nose at +z.
  const s = new THREE.Shape();
  s.moveTo(-2.15, 0.28);
  s.lineTo(-2.18, 0.78);   // rear deck
  s.lineTo(-1.15, 0.86);   // engine cover
  s.lineTo(-0.15, 0.92);   // roof line base
  s.lineTo(0.85, 0.72);    // windscreen slope
  s.lineTo(1.75, 0.52);    // bonnet
  s.lineTo(2.2, 0.34);     // nose tip
  s.lineTo(2.2, 0.16);
  s.lineTo(-2.15, 0.14);
  s.closePath();
  return s;
};

VG.buildCar = function (entry, number) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    color: entry.color, roughness: 0.32, metalness: 0.55,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.5, metalness: 0.6 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: entry.stripe, roughness: 0.4, metalness: 0.4 });

  // Hull: extrude the side profile across the width, bevelled.
  const hullGeo = new THREE.ExtrudeGeometry(hullProfile(), {
    depth: 1.52, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.14,
    bevelSegments: 2, steps: 1,
  });
  hullGeo.translate(0, 0, -0.76);
  hullGeo.rotateY(-Math.PI / 2); // extrusion axis (z) -> car width (x)
  const hull = new THREE.Mesh(hullGeo, paint);
  hull.name = 'hull';
  car.add(hull);

  // Centre stripe along the deck.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 3.3), stripeMat);
  stripe.position.set(0, 0.9, -0.35);
  stripe.rotation.x = 0.03;
  car.add(stripe);

  // Canopy: faceted glass dome.
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x10151d, roughness: 0.12, metalness: 0.8 }));
  canopy.name = 'cockpitGlass';
  canopy.scale.set(0.95, 0.72, 1.7);
  canopy.position.set(0, 0.82, -0.28);
  car.add(canopy);

  // Rear wing: extruded plate on two pylons.
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-0.32, 0); wingShape.lineTo(0.32, 0); wingShape.lineTo(0.26, 0.09);
  wingShape.lineTo(-0.26, 0.09); wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 1.9, bevelEnabled: false });
  wingGeo.translate(0, 0, -0.95);
  wingGeo.rotateY(-Math.PI / 2);
  const wing = new THREE.Mesh(wingGeo, darkMetal);
  wing.position.set(0, 1.12, -2.05);
  wing.rotation.x = -0.1;
  car.add(wing);
  for (const sx of [-0.55, 0.55]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.3), darkMetal);
    pylon.position.set(sx, 0.92, -2.02);
    car.add(pylon);
  }
  // Wing endplate stripe.
  const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.1, 0.34), stripeMat);
  wingStripe.position.set(0, 1.16, -2.05);
  wingStripe.rotation.x = -0.1;
  car.add(wingStripe);

  // Front splitter + sidepods.
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.07, 0.55), darkMetal);
  splitter.position.set(0, 0.12, 2.05);
  car.add(splitter);
  for (const sx of [-0.92, 0.92]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 1.5), paint);
    pod.position.set(sx, 0.34, -0.5);
    car.add(pod);
  }
  // Mirrors.
  for (const sx of [-0.78, 0.78]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.06), darkMetal);
    mir.position.set(sx, 0.88, 0.55);
    car.add(mir);
  }
  // Headlights + tail strip (emissive signals).
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  for (const sx of [-0.52, 0.52]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.05), headMat);
    hl.position.set(sx, 0.42, 2.24);
    car.add(hl);
  }
  // Two-tone rear panel in the stripe colour, so the tail reads as a
  // designed surface from the chase angle, not a plain slab.
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.06), stripeMat);
  rearPanel.position.set(0, 0.5, -2.21);
  car.add(rearPanel);
  // Brake-light strip: wide, tall, and standing proud of the panel so
  // it reads as a red line from the high chase angle.
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xff1a12 }));
  tail.position.set(0, 0.7, -2.31);
  car.add(tail);
  // Rear diffuser with vertical fins under the panel.
  const diffuser = new THREE.Group();
  const diffPlate = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.2, 0.55), darkMetal);
  diffuser.add(diffPlate);
  for (const fx of [-0.6, -0.2, 0.2, 0.6]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.19, 0.5), darkMetal);
    fin.position.set(fx, 0, 0);
    diffuser.add(fin);
  }
  diffuser.position.set(0, 0.23, -2.22);
  diffuser.rotation.x = 0.22;
  car.add(diffuser);
  // Twin exhausts: bright metal so they catch the light.
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0xd7dce2, roughness: 0.25, metalness: 0.9 });
  for (const sx of [-0.3, 0.3]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.26, 8), exhaustMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(sx, 0.33, -2.32);
    car.add(ex);
  }

  // Number decal on the bonnet.
  const numTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#f4f1e8'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#17181c'; g.font = '900 74px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(number), 64, 68);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72),
    new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.5, transparent: true }));
  decal.rotation.x = -Math.PI / 2 + 0.22;
  decal.position.set(0, 0.62, 1.45);
  car.add(decal);

  // Wheels: shared geometry, steer on the front pair, spin on all.
  const tyreGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.3, 14);
  tyreGeo.rotateZ(Math.PI / 2);
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.95 });
  const hubGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.32, 8);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.35, metalness: 0.8 });
  const wheels = [];
  const wheelPos = [[-0.86, 1.42], [0.86, 1.42], [-0.96, -1.45], [0.96, -1.45]];
  wheelPos.forEach(([x, z], i) => {
    const w = new THREE.Group();
    const tyre = new THREE.Mesh(tyreGeo, tyreMat);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    w.add(tyre); w.add(hub);
    w.position.set(x, 0.37, z);
    if (i >= 2) w.scale.x = 1.3; // wider rear tyres, poking past the hull
    car.add(w);
    wheels.push({ grp: w, front: i < 2 });
  });
  // Rear wheel-arch flares so the wider rear track reads as bodywork.
  for (const sx of [-0.97, 0.97]) {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 1.06), paint);
    arch.position.set(sx, 0.56, -1.45);
    car.add(arch);
  }

  // Contact shadow: a plain dark footprint plane (recipes: cheap
  // grounding, no shadow-map cost). Kept texture-free — a gradient
  // sprite read as a pale halo on the dark asphalt in staged shots.
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.9),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;
  car.add(blob);

  car.userData.wheels = wheels;
  return car;
};

// Floating rival label: "P3 · MARINO" sprite above the car.
VG.buildLabel = function (entry) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 72;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(2.05, 0.58, 1); // leader-sized: ~40% smaller than v4
  sprite.userData.canvas = cv;
  sprite.userData.tex = tex;
  sprite.userData.entry = entry;
  return sprite;
};

VG.drawLabel = function (sprite, pos, isPlayer) {
  const cv = sprite.userData.canvas, g = cv.getContext('2d');
  const entry = sprite.userData.entry;
  g.clearRect(0, 0, 256, 72);
  g.fillStyle = isPlayer ? 'rgba(255,207,63,0.92)' : 'rgba(12,16,22,0.78)';
  g.beginPath();
  g.roundRect(28, 8, 200, 52, 12);
  g.fill();
  g.fillStyle = isPlayer ? '#17181c' : '#ffffff';
  g.font = '800 30px Arial';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('P' + pos + ' · ' + entry.short, 128, 35);
  sprite.userData.tex.needsUpdate = true;
};
