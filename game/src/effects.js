// VOLTA GP 3D — VFX: pooled drift smoke (soft sprites), scrape sparks
// (additive points) and results confetti (instanced quads). Pools are
// pre-allocated and recycled; motion integrates on the same fixed clock
// as the race, and emission draws from a seeded stream — staged shots
// reproduce exactly. (Per the VFX craft rule: update attribute arrays,
// never reallocate per frame.)
window.VG = window.VG || {};

function softCircleTexture(inner, outer) {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

VG.createEffects = function (scene) {
  const rng = VG.makeRng(60606);

  // --- Drift smoke: a pool of sprites, each with its own opacity, so
  // a puff fades with age instead of stacking into a white blob. ------
  const SMOKE_N = 110;
  const smokeTex = softCircleTexture('rgba(146,148,156,1)', 'rgba(146,148,156,0)');
  const smokeDat = [];
  for (let i = 0; i < SMOKE_N; i++) {
    const mat = new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 });
    const spr = new THREE.Sprite(mat);
    spr.position.y = -100;
    spr.scale.set(1.6, 1.6, 1);
    scene.add(spr);
    smokeDat.push({ spr, life: 0, max: 1, vx: 0, vy: 0, vz: 0 });
  }
  let smokeHead = 0;

  // --- Sparks -----------------------------------------------------------
  const SPARK_N = 160;
  const sparkPos = new Float32Array(SPARK_N * 3);
  const sparkDat = [];
  for (let i = 0; i < SPARK_N; i++) {
    sparkDat.push({ life: 0, vx: 0, vy: 0, vz: 0 });
    sparkPos[i * 3 + 1] = -100;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    color: 0xffc46b, size: 0.85, blending: THREE.AdditiveBlending,
    transparent: true, depthWrite: false, sizeAttenuation: true,
  }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sparkHead = 0;

  // --- Confetti (results screen) ---------------------------------------
  const CONF_N = 130;
  const confetti = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.42, 0.26),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    CONF_N);
  confetti.frustumCulled = false;
  const confDat = [];
  {
    const col = new THREE.Color();
    const palette = [0xe2483d, 0xffcf3f, 0x2f7fe0, 0x27b06a, 0xff8a2a, 0x9b59d0, 0xf2f2f5];
    for (let i = 0; i < CONF_N; i++) {
      confDat.push({
        x: (rng() - 0.5) * 46, y: 6 + rng() * 16, z: (rng() - 0.5) * 30,
        fall: 1.1 + rng() * 1.3, sway: rng() * Math.PI * 2, spin: (rng() - 0.5) * 5,
      });
      col.setHex(palette[i % palette.length]);
      confetti.setColorAt(i, col);
    }
  }
  confetti.visible = false;
  scene.add(confetti);
  const confCenter = new THREE.Vector3();
  const confM4 = new THREE.Matrix4(), confQ = new THREE.Quaternion(),
        confE = new THREE.Euler(), confS = new THREE.Vector3(1, 1, 1), confP = new THREE.Vector3();

  return {
    emitSmoke(x, y, z, spread, count) {
      for (let n = 0; n < count; n++) {
        const i = smokeHead; smokeHead = (smokeHead + 1) % SMOKE_N;
        const d = smokeDat[i];
        d.life = d.max = 0.85 + rng() * 0.5;
        d.vx = (rng() - 0.5) * spread; d.vz = (rng() - 0.5) * spread;
        d.vy = 0.8 + rng() * 0.9;
        d.spr.position.set(x + (rng() - 0.5) * 1.1, y, z + (rng() - 0.5) * 1.1);
      }
    },
    emitSparks(x, y, z, dirx, dirz) {
      for (let n = 0; n < 7; n++) {
        const i = sparkHead; sparkHead = (sparkHead + 1) % SPARK_N;
        const d = sparkDat[i];
        d.life = 0.28 + rng() * 0.3;
        d.vx = dirx * (2 + rng() * 5) + (rng() - 0.5) * 3;
        d.vz = dirz * (2 + rng() * 5) + (rng() - 0.5) * 3;
        d.vy = 1.5 + rng() * 3.2;
        sparkPos[i * 3] = x; sparkPos[i * 3 + 1] = y; sparkPos[i * 3 + 2] = z;
      }
    },
    setConfetti(on, center) {
      confetti.visible = on;
      if (center) confCenter.copy(center);
    },
    update(dt, t) {
      for (let i = 0; i < SMOKE_N; i++) {
        const d = smokeDat[i];
        if (d.life <= 0) continue;
        d.life -= dt;
        if (d.life <= 0) { d.spr.position.y = -100; d.spr.material.opacity = 0; continue; }
        const age = 1 - d.life / d.max;
        d.spr.position.x += d.vx * dt;
        d.spr.position.y += d.vy * dt;
        d.spr.position.z += d.vz * dt;
        const sc = 1.7 + age * 4.1;
        d.spr.scale.set(sc, sc, 1);
        d.spr.material.opacity = 0.34 * Math.sin(Math.PI * Math.min(1, age * 1.15));
      }
      for (let i = 0; i < SPARK_N; i++) {
        const d = sparkDat[i];
        if (d.life <= 0) continue;
        d.life -= dt;
        if (d.life <= 0) { sparkPos[i * 3 + 1] = -100; continue; }
        d.vy -= 14 * dt;
        sparkPos[i * 3] += d.vx * dt;
        sparkPos[i * 3 + 1] += d.vy * dt;
        sparkPos[i * 3 + 2] += d.vz * dt;
        if (sparkPos[i * 3 + 1] < 0.08) sparkPos[i * 3 + 1] = 0.08;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      if (confetti.visible) {
        for (let i = 0; i < CONF_N; i++) {
          const d = confDat[i];
          let y = d.y - ((t * d.fall) % 20);
          if (y < 0.3) y += 20;
          confE.set(t * d.spin, d.sway + t * 1.3, t * d.spin * 0.7);
          confQ.setFromEuler(confE);
          confP.set(confCenter.x + d.x + Math.sin(t * 1.7 + d.sway) * 1.6, y, confCenter.z + d.z);
          confM4.compose(confP, confQ, confS);
          confetti.setMatrixAt(i, confM4);
        }
        confetti.instanceMatrix.needsUpdate = true;
      }
    },
  };
};
