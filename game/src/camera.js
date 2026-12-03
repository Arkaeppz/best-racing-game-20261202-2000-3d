// VOLTA GP 3D — chase camera. Frame-rate-independent exponential
// smoothing (camera-systems skill: never a fixed per-frame lerp),
// look-ahead toward the next decision, lateral sway into corners, and
// a speed FOV kick / pull-back. In staged shots the camera is placed
// directly on its solved pose so frames are byte-stable.
window.VG = window.VG || {};

VG.createChaseCam = function (camera) {
  const pos = new THREE.Vector3(0, 6, -12);
  const look = new THREE.Vector3();
  let fov = 62;
  return {
    camera, pos, look,
    // Solved chase pose for a car frame: behind + above, aimed ahead.
    solve(frame, lat, speed, steerVis) {
      const back = 8.6 + speed * 0.05;
      const up = 5.0 + speed * 0.008;
      const carP = frame.p.clone().addScaledVector(frame.nor, lat);
      const p = carP.clone().addScaledVector(frame.tan, -back)
        .addScaledVector(frame.nor, lat * 0.35 + (steerVis || 0) * -1.4);
      p.y = up;
      const ahead = carP.clone().addScaledVector(frame.tan, 15 + speed * 0.22);
      ahead.y = 0.9;
      return { p, ahead, carP };
    },
    snap(frame, lat, speed, steerVis) {
      const s = this.solve(frame, lat, speed, steerVis);
      this.pos.copy(s.p); this.look.copy(s.ahead);
      this.apply(speed);
    },
    update(dt, frame, lat, speed, steerVis) {
      const s = this.solve(frame, lat, speed, steerVis);
      const k = 1 - Math.exp(-7.5 * dt);
      this.pos.lerp(s.p, k);
      this.look.lerp(s.ahead, 1 - Math.exp(-10 * dt));
      this.apply(speed);
    },
    apply(speed) {
      this.camera.position.copy(this.pos);
      this.camera.lookAt(this.look);
      const targetFov = 62 + Math.min(13, Math.max(0, (speed - 26) * 0.36));
      if (Math.abs(targetFov - fov) > 0.05) {
        fov += (targetFov - fov) * 0.12;
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
    },
  };
};
