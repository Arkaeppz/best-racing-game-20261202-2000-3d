// VOLTA GP 3D — main: renderer, scene assembly, input, the fixed-step
// loop, car mesh placement, effect emission, and the deterministic
// staged-shot mode (?shot=cover|start|drift|results) the screenshots
// are captured from. Shot staging never touches the live input path.
window.VG = window.VG || {};

(function () {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const W = 1280, H = 720;

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(VG.PALETTE.fog, 260, 1500);
  const camera = new THREE.PerspectiveCamera(62, W / H, 0.1, 4200);

  const track = VG.buildTrack();
  VG.buildLights(scene);
  VG.buildSky(scene);
  VG.buildTerrain(scene, track);
  VG.buildSea(scene);
  VG.buildHills(scene);
  scene.add(VG.buildRoad(track));
  VG.buildProps(scene, track);
  const effects = VG.createEffects(scene);

  const race = VG.createRace(track, 20261204);
  const carMeshes = race.cars.map((car, i) => {
    const m = VG.buildCar(car.entry, i + 1);
    scene.add(m);
    const label = VG.buildLabel(car.entry);
    label.position.y = 2.8;
    m.add(label);
    car.label = label;
    return m;
  });
  const hud = VG.buildHud();
  const chase = VG.createChaseCam(camera);

  // Place every car mesh from the race model.
  const tmpV = new THREE.Vector3();
  function placeCars() {
    race.cars.forEach((car, i) => {
      const { point, frame } = track.posAt(car.s, car.lat, 0.14);
      const m = carMeshes[i];
      m.position.copy(point);
      let yaw = Math.atan2(frame.tan.x, frame.tan.z);
      if (car.drifting) yaw += 0.38 * (car.steerVis >= 0 ? 1 : -1);
      m.rotation.set(0, yaw, 0);
      // Body roll into corners + pitch under braking, from the model.
      m.rotation.z = -car.steerVis * Math.min(0.09, car.speed * 0.0016);
      for (const w of m.userData.wheels) {
        w.grp.rotation.y = w.front ? car.steerVis * 0.42 : 0;
        w.grp.children.forEach(ch => { ch.rotation.x = car.wheelSpin; });
      }
      VG.drawLabel(car.label, race.positionOf(car), car.idx === 0);
    });
  }

  // Effects emission from the model state.
  function emitEffects(dt) {
    for (const car of race.cars) {
      if (!car.drifting || car.speed < 16) continue;
      const { point, frame } = track.posAt(car.s, car.lat, 0.3);
      const rear = point.clone().addScaledVector(frame.tan, -1.9);
      effects.emitSmoke(rear.x, 0.45, rear.z, 2.4, 2);
      if (Math.abs(car.lat) > 5.6) {
        const side = point.clone().addScaledVector(frame.nor, Math.sign(car.lat) * 1.0);
        effects.emitSparks(side.x, 0.3, side.z, -frame.tan.x, -frame.tan.z);
      }
    }
  }

  const input = { up: false, down: false, left: false, right: false, drift: false };
  const keyMap = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    Space: 'drift', ShiftLeft: 'drift',
  };
  addEventListener('keydown', (e) => { const k = keyMap[e.code]; if (k) { input[k] = true; e.preventDefault(); } });
  addEventListener('keyup', (e) => { const k = keyMap[e.code]; if (k) { input[k] = false; } });

  const DT = 1 / 120;
  let simT = 0;
  function stepOnce(inp) {
    race.step(DT, inp || input);
    simT += DT;
    effects.update(DT, simT);
    emitEffects(DT);
  }

  // Scripted driver for staged shots: throttle on, steer by curvature,
  // drift on the sharp entries — deterministic from the model itself.
  function scriptedInput() {
    const ahead = track.at(race.player.s + 26).curv;
    const here = track.at(race.player.s).curv;
    const steer = Math.max(-1, Math.min(1, (track.at(race.player.s + 30).p.x - track.at(race.player.s).p.x)));
    return {
      up: true, down: ahead > 0.75,
      left: steer > 0.12, right: steer < -0.12,
      drift: here > 0.55 && race.player.speed > 30,
    };
  }

  function render() {
    placeCars();
    VG.updateHud(hud, race);
    VG.drawMinimap(hud, track, race);
    renderer.render(scene, camera);
  }

  // ------------------------------------------------------------------
  // Staged shots
  // ------------------------------------------------------------------
  function runSim(seconds, inp) {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) stepOnce(inp || scriptedInput());
  }
  // Teleport a car to an exact arc distance/lane with a set speed.
  // The car's total is rebuilt around an anchor total (the player's),
  // so the standings tower and gaps the HUD derives stay truthful.
  function stage(car, sAbs, lat, speed, anchorTotal) {
    const L = track.length;
    const lapBase = Math.floor((anchorTotal !== undefined ? anchorTotal : car.totalDist) / L) * L;
    const lapDist = ((sAbs % L) + L) % L;
    car.s = sAbs;
    car.totalDist = lapBase + lapDist;
    // If the anchor is near the lap boundary, keep cars just behind the
    // line one lap down rather than wrapping them a lap ahead.
    if (anchorTotal !== undefined && car.totalDist - anchorTotal > L / 2) car.totalDist -= L;
    if (anchorTotal !== undefined && anchorTotal - car.totalDist > L / 2) car.totalDist += L;
    car.lat = lat; car.speed = speed;
  }
  function chaseSnap(car, dy, dist, latOff) {
    const { point, frame } = track.posAt(car.s, car.lat, 0);
    const p = point.clone().addScaledVector(frame.tan, -(dist || 11))
      .addScaledVector(frame.nor, (latOff || 0));
    p.y = dy || 4.8;
    camera.position.copy(p);
    const ahead = point.clone().addScaledVector(frame.tan, 20);
    ahead.y = 1.2;
    camera.lookAt(ahead);
    camera.fov = 62; camera.updateProjectionMatrix();
  }

  function stageShot(name) {
    const L = track.length;
    if (name === 'start') {
      race.phase = 'racing'; race.time = 0.4;
      chaseSnap(race.player, 5.4, 13.5, 0);
      VG.showBanner(hud, '');
      return;
    }
    // All other shots: build a real race history first (laps, sectors,
    // positions all genuine), then compose the frame around the player.
    runSim(150);
    const p = race.player;
    if (name === 'cover') {
      // Pack fight on the start straight just before the line, running
      // east: the gantry ahead, the new shoreline (sand shelf + sea) on
      // the right of frame with the lighthouse on its point, and the
      // field compressed into one tight fight — two cars ahead, one
      // alongside on the sea side, the rest filling the mirror.
      const u = 0.965;
      stage(p, u * L, -1.4, 44);
      const anchor = p.totalDist;
      const field = race.cars.slice(1);
      const slots = [
        [8, 2.6, 45], [15, -2.2, 45.5],      // the two cars ahead (P1, P2)
        [1.5, 3.9, 44],                        // alongside, door to door
        // The rest trail behind the camera plane (a car 7 m back sits
        // 4 m in front of the lens and its label lands on the HUD).
        [-13.5, 2.4, 43], [-20, -3.2, 42], [-27, 2.2, 41], [-34, -1.2, 40],
      ];
      field.forEach((c, i) => stage(c, u * L + slots[i][0], slots[i][1], slots[i][2], anchor));
      p.drifting = false;
      chase.snap(track.at(p.s), p.lat, p.speed, 0.15);
      chase.apply(p.speed);
      return;
    }
    if (name === 'drift') {
      // Drift at the harbor hairpin entry: smoke trailing the rear
      // wheels, sparks off the kerb, a rival alongside on the inside,
      // drift meter near full.
      const u = 0.545;
      stage(p, u * L, 5.7, 33);
      const anchor = p.totalDist;
      p.drifting = true; p.drift = 0.8; p.steerVis = 1;
      // The whole field is composed around the drift: three cars ahead
      // (the rival alongside counts as one), the rest filling in behind.
      stage(race.cars[4], u * L + 4, 0.4, 34, anchor);
      stage(race.cars[2], u * L + 14, -2.8, 35, anchor);
      stage(race.cars[6], u * L + 24, 2.6, 35, anchor);
      stage(race.cars[1], u * L - 11, 2.4, 32, anchor);
      stage(race.cars[3], u * L - 21, -3.0, 31, anchor);
      stage(race.cars[5], u * L - 33, 1.4, 30, anchor);
      stage(race.cars[7], u * L - 46, -1.8, 30, anchor);
      // Smoke laid densely along the arc the car has just travelled —
      // two puffs per step (one per rear wheel) with a wide spread, so
      // the trail reads as one thick plume behind the car, thickest at
      // the wheels and thinning down the arc.
      for (let i = 0; i < 30; i++) {
        const back = 1.6 + i * 1.15;
        const { point, frame } = track.posAt(p.s - back, p.lat - i * 0.04, 0.3);
        for (const wOff of [-0.85, 0.85]) {
          const rear = point.clone().addScaledVector(frame.tan, -1.6)
            .addScaledVector(frame.nor, wOff);
          effects.emitSmoke(rear.x, 0.5, rear.z, 2.4, 1);
        }
      }
      for (let i = 0; i < 30; i++) effects.update(DT, simT + i * DT);
      const { point, frame } = track.posAt(p.s, p.lat, 0.3);
      const side = point.clone().addScaledVector(frame.nor, 1.0);
      for (let i = 0; i < 12; i++) {
        effects.emitSparks(side.x, 0.3, side.z, -frame.tan.x, -frame.tan.z);
        effects.update(DT, simT + i * DT);
      }
      chase.snap(track.at(p.s), p.lat, p.speed, 1);
      chase.apply(p.speed);
      return;
    }
    if (name === 'results') {
      // Winner crosses the line under the gantry; confetti over the
      // finish scene; classification card on top.
      stage(p, L * 0.995, 0.4, 38);
      const anchor = p.totalDist;
      p.finished = true;
      const others = race.cars.slice(1);
      others.forEach((c, i) => stage(c, L * 0.995 - 12 - i * 9, i % 2 ? 3.2 : -3.2, 36 - i, anchor));
      effects.setConfetti(true, track.posAt(p.s, p.lat, 0).point);
      for (let i = 0; i < 30; i++) effects.update(DT, 2 + i * DT);
      chaseSnap(p, 7.2, 24, 7.5);
      VG.showResults(hud, VG.stagedResults(),
        'YOU take the Coastal Classic by 1.84 s — TANAKA sets the fastest lap (76.9 s) on the final tour.');
      return;
    }
  }

  if (shot) {
    stageShot(shot);
    render();
    document.title = 'shot-ready';
    window.__shotReady = true;
  } else {
    // Live game loop: fixed-step simulation, render each rAF.
    let last = performance.now(), acc = 0;
    function frame(now) {
      const frameDt = Math.min(0.1, (now - last) / 1000);
      acc += frameDt;
      last = now;
      while (acc >= DT) { stepOnce(); acc -= DT; }
      const p = race.player;
      if (race.phase === 'countdown') {
        VG.showBanner(hud, race.countT > 2.2 ? '3' : race.countT > 1.2 ? '2' : race.countT > 0.2 ? '1' : '');
        chaseSnap(p, 5.4, 13.5, 0);
      } else {
        VG.showBanner(hud, race.phase === 'finished' ? '🏁 YOU WIN' : '');
        const { frame: fr } = track.posAt(p.s, p.lat, 0);
        chase.update(frameDt, fr, p.lat, p.speed, p.steerVis);
      }
      render();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
})();
