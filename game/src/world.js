// VOLTA GP 3D — environment: gradient sky dome with sun disc, stylised
// sea, grass terrain with palette variation, beach, headland hills and
// the lighting rig. Everything reads its colours from VG.PALETTE.
window.VG = window.VG || {};

VG.buildLights = function (scene) {
  const P = VG.PALETTE;
  const hemi = new THREE.HemisphereLight(P.hemiSky, P.hemiGround, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(P.sunColor, 2.0);
  sun.position.copy(P.sunDir).multiplyScalar(400);
  scene.add(sun);
  // Warm bounce from the sea side so car flanks facing the water glow.
  const bounce = new THREE.DirectionalLight(0x9fd4e8, 0.35);
  bounce.position.set(300, 120, 300);
  scene.add(bounce);
  return { hemi, sun };
};

VG.buildSky = function (scene) {
  const P = VG.PALETTE;
  const geo = new THREE.SphereGeometry(2600, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zen: { value: new THREE.Color(P.skyZenith) },
      mid: { value: new THREE.Color(P.skyMid) },
      hor: { value: new THREE.Color(P.skyHorizon) },
      sunDir: { value: P.sunDir },
      sunCol: { value: new THREE.Color(P.sunColor) },
    },
    vertexShader: [
      'varying vec3 vDir;',
      'void main(){ vDir = normalize(position);',
      ' gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vDir;',
      'uniform vec3 zen; uniform vec3 mid; uniform vec3 hor;',
      'uniform vec3 sunDir; uniform vec3 sunCol;',
      'void main(){',
      ' float h = clamp(vDir.y, -0.08, 1.0);',
      ' vec3 col = mix(hor, mid, smoothstep(0.0, 0.22, h));',
      ' col = mix(col, zen, smoothstep(0.18, 0.65, h));',
      ' float d = max(dot(normalize(vDir), normalize(sunDir)), 0.0);',
      ' col += sunCol * pow(d, 6.0) * 0.35;',          // wide horizon glow
      ' col += sunCol * smoothstep(0.9985, 0.9995, d) * 1.4;', // sun disc
      ' gl_FragColor = vec4(col, 1.0); }',
    ].join('\n'),
  });
  const dome = new THREE.Mesh(geo, mat);
  dome.renderOrder = -10;
  scene.add(dome);
  return dome;
};

// Shared ground height so props sit on the same rolls the terrain draws.
VG.groundHeight = function (x, z, distToRoad) {
  if (distToRoad <= 26) return 0;
  let y = Math.sin(x * 0.011 + 2.0) * Math.cos(z * 0.013) * 3.2
        + Math.sin(x * 0.004) * Math.cos(z * 0.005 + 1.0) * 5.0;
  y *= Math.min(1, (distToRoad - 26) / 60);
  // The shoreline: beyond the start straight (+z side) the land falls
  // away through a sand shelf to below sea level, so the water plane
  // meets a real coast beside the circuit instead of a distant band.
  const sstep = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const xf = sstep((x + 290) / 80) * (1 - sstep((x - 430) / 90));
  const zt = sstep((z - 252) / 64);
  if (xf > 0 && zt > 0) {
    const dipY = 0.4 - 3.4 * zt * xf;
    if (dipY < y) y = dipY;
  }
  return y;
};

// Grass: one big plane, vertex-coloured in palette patches by seeded
// value noise, with a sand apron under the track's coastal side and a
// darker infield. Slight undulation far from the circuit only.
VG.buildTerrain = function (scene, track) {
  const P = VG.PALETTE;
  const rng = VG.makeRng(7101);
  const SIZE = 1500, SEG = 96;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const posA = geo.attributes.position;
  const colours = new Float32Array(posA.count * 3);
  const cA = new THREE.Color(P.grassA), cB = new THREE.Color(P.grassB),
        cC = new THREE.Color(P.grassC), tmp = new THREE.Color();
  // Patch grid of palette choices, sampled bilinearly-ish by cell.
  const cell = 90;
  const grid = [];
  const GW = Math.ceil(SIZE / cell) + 2;
  for (let i = 0; i < GW * GW; i++) grid.push(rng());
  const patchAt = (x, z) => {
    const gx = Math.floor((x + SIZE / 2) / cell) + 1, gz = Math.floor((z + SIZE / 2) / cell) + 1;
    return grid[Math.max(0, Math.min(GW * GW - 1, gz * GW + gx))];
  };
  // Distance to the racing line, so the apron near the road stays flat.
  const nearRoad = (x, z) => {
    let m = 1e9;
    for (let i = 0; i < track.N; i += 8) {
      const f = track.frames[i];
      const dx = f.p.x - x, dz = f.p.z - z, d = dx * dx + dz * dz;
      if (d < m) m = d;
    }
    return Math.sqrt(m);
  };
  const sandC = new THREE.Color(P.sand);
  for (let i = 0; i < posA.count; i++) {
    const x = posA.getX(i), z = posA.getZ(i);
    const d = nearRoad(x, z);
    const y = VG.groundHeight(x, z, d);
    posA.setY(i, y);
    const pv = patchAt(x, z);
    if (pv < 0.45) tmp.copy(cA); else if (pv < 0.8) tmp.copy(cB); else tmp.copy(cC);
    // Fine mow-stripes / wear noise so the grass is never one flat fill.
    const micro = Math.sin(x * 0.55 + z * 0.21) * 0.5 + Math.sin(x * 0.13 - z * 0.47) * 0.5;
    tmp.offsetHSL(0, 0, micro * 0.018);
    // Sandy tint on the seaward apron (east + south-east rim).
    const seaPull = Math.max(0, (x - 240) / 260) + Math.max(0, (z - 260) / 300);
    if (seaPull > 0.25 && d > 10) tmp.lerp(sandC, Math.min(0.8, seaPull * 0.7));
    // Height-driven shore colours, gated by the same shore falloff
    // that shapes the dip — dry sand above the waterline, wet dark
    // sand at it — so flat infield elsewhere keeps its grass.
    const sstep = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
    const shore = sstep((x + 290) / 80) * (1 - sstep((x - 430) / 90)) * sstep((z - 246) / 58);
    if (shore > 0.02 && y < 0.6) tmp.lerp(sandC, Math.min(1, (0.6 - y) / 0.75) * Math.min(1, shore * 1.7));
    if (shore > 0.02 && y < -0.9) tmp.lerp(new THREE.Color(0x9a825e), Math.min(0.75, (-0.9 - y) / 1.6));
    colours[i * 3] = tmp.r; colours[i * 3 + 1] = tmp.g; colours[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1.0, metalness: 0,
  }));
  scene.add(mesh);
  return mesh;
};

// The sea: a big plane east/south of the headland with a voronoi-cell
// shader (hard-edged sparkle cells match the flat-shaded world) and a
// sun glint path. Static uniforms — deterministic.
VG.buildSea = function (scene) {
  const P = VG.PALETTE;
  const geo = new THREE.PlaneGeometry(2600, 2600, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      deep: { value: new THREE.Color(P.seaDeep) },
      mid: { value: new THREE.Color(P.seaMid) },
      spark: { value: new THREE.Color(P.seaSpark) },
      sunDir: { value: new THREE.Vector2(P.sunDir.x, P.sunDir.z).normalize() },
    },
    vertexShader: [
      'varying vec3 vW;',
      'void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz;',
      ' gl_Position = projectionMatrix * viewMatrix * w; }',
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vW;',
      'uniform vec3 deep; uniform vec3 mid; uniform vec3 spark; uniform vec2 sunDir;',
      'vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),',
      ' dot(p,vec2(269.5,183.3))))*43758.5453); }',
      'float vor(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); float f1=8.0; float f2=8.0;',
      ' for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y));',
      '  vec2 o=hash2(i+g); vec2 r=g+o-f; float d=dot(r,r);',
      '  if(d<f1){f2=f1;f1=d;} else if(d<f2){f2=d;} } return f2-f1; }',
      'void main(){',
      ' float v = vor(vW.xz * 0.055);',
      ' vec3 col = mix(deep, mid, smoothstep(0.0, 0.75, v));',
      ' float glint = pow(max(dot(normalize(vec2(vW.x, vW.z) + vec2(900.0, 500.0)), sunDir), 0.0), 3.0);',
      ' col += spark * smoothstep(0.82, 0.98, v) * (0.35 + glint * 0.8);',
      ' float shore = smoothstep(620.0, 260.0, length(vW.xz - vec2(430.0, 330.0)));',
      ' col = mix(col, spark * 0.55 + mid * 0.45, shore * 0.25);',
      ' gl_FragColor = vec4(col, 1.0); }',
    ].join('\n'),
  });
  const sea = new THREE.Mesh(geo, mat);
  sea.position.set(700, -1.4, 600);
  scene.add(sea);
  // No separate beach mesh: the terrain itself now shelves down to the
  // waterline beside the start straight (see groundHeight), and its
  // height-driven colours paint the sand band.
  return sea;
};

// Distant headland hills: faceted cones/ridges silhouetted against the
// sunset, plus a nearer cliff behind the harbor sweep.
VG.buildHills = function (scene) {
  const P = VG.PALETTE;
  const group = new THREE.Group();
  const matFar = new THREE.MeshStandardMaterial({ color: 0x7186a0, roughness: 1, flatShading: true });
  const matNear = new THREE.MeshStandardMaterial({ color: 0x5f7f52, roughness: 1, flatShading: true });
  const rng = VG.makeRng(311);
  const ridge = [
    [-900, -700, 260, 150], [-500, -820, 320, 190], [-60, -880, 380, 220],
    [420, -840, 330, 170], [820, -700, 280, 150], [-980, -200, 300, 160],
    [-1020, 260, 320, 180], [900, 240, 260, 120],
  ];
  for (const [x, z, r, h] of ridge) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), matFar);
    cone.position.set(x, h / 2 - 6, z);
    cone.rotation.y = rng() * Math.PI;
    cone.scale.set(1, 1, 0.62 + rng() * 0.3); // squashed ridge, not a pyramid
    group.add(cone);
  }
  // Near green shoulders inland (north-west of the circuit).
  for (const [x, z, r, h] of [[-420, -330, 150, 52], [-180, -390, 190, 64], [120, -360, 160, 48], [380, -300, 140, 44]]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), matNear);
    cone.position.set(x, h / 2 - 4, z);
    cone.rotation.y = rng() * Math.PI;
    group.add(cone);
  }
  scene.add(group);
  return group;
};
