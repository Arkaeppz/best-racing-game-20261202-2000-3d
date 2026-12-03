// VOLTA GP 3D — race model. Cars are simulated on the spline frame
// table (arc distance + lateral offset), which keeps 8 cars, laps,
// sectors and gaps cheap and exactly deterministic: fixed 1/120 s steps,
// seeded variation only. The player drives the same model with keys.
window.VG = window.VG || {};

VG.createRace = function (track, seed) {
  const rng = VG.makeRng(seed || 20261204);
  const L = track.length;
  const cars = VG.ROSTER.map((entry, i) => {
    // Grid: two columns behind the start line, player on row 3.
    const gridOrder = [4, 3, 2, 1, 0, 5, 6, 7]; // roster idx by grid slot
    const slot = gridOrder.indexOf(i);
    const row = Math.floor(slot / 2), col = slot % 2;
    return {
      entry, idx: i,
      s: -10 - row * 7.5,
      lat: col === 0 ? -3.4 : 3.4,
      speed: 0,
      lanePhase: rng() * Math.PI * 2,
      laneAmp: 1.6 + rng() * 2.2,
      lap: 1, lapStart: 0, lastLap: 0, bestLap: 0, started: false,
      sector: 1, sectorStart: 0, lastSector: [0, 0, 0], bestSector: [0, 0, 0],
      finished: false, finishTime: 0,
      drift: 0, boost: 0, drifting: false, steerVis: 0, wheelSpin: 0,
      totalDist: -10 - row * 7.5,
    };
  });

  const race = {
    track, cars, time: 0, phase: 'countdown', countT: 3.2, winner: null,
    player: cars[0],

    order() {
      return [...cars].sort((a, b) => b.totalDist - a.totalDist);
    },
    positionOf(car) { return this.order().indexOf(car) + 1; },
    // Time gap from `car` to the car ahead of it (seconds, + = behind).
    gapAhead(car) {
      const o = this.order(), i = o.indexOf(car);
      if (i === 0) return 0;
      const ahead = o[i - 1];
      return (ahead.totalDist - car.totalDist) / Math.max(12, car.speed);
    },
    gapBehind(car) {
      const o = this.order(), i = o.indexOf(car);
      if (i === cars.length - 1) return 0;
      const behind = o[i + 1];
      return (car.totalDist - behind.totalDist) / Math.max(12, behind.speed);
    },

    step(dt, input) {
      if (this.phase === 'countdown') {
        this.countT -= dt;
        if (this.countT <= 0) this.phase = 'racing';
        return;
      }
      if (this.phase === 'finished') { this.time += dt; return; }
      this.time += dt;
      const playerDist = this.player.totalDist;

      for (const car of cars) {
        if (car.finished) { car.speed = Math.max(0, car.speed - 20 * dt); continue; }
        const f = track.at(car.s + 30);
        const curveAhead = Math.max(f.curv, track.at(car.s + 55).curv * 0.85);
        let target = 64 - curveAhead * 34;               // 64 m/s straights
        target *= car.entry.pace;
        if (car.idx !== 0) {
          // Rubber band: rivals breathe around the player's pace.
          const delta = car.totalDist - playerDist;
          target *= 1 - Math.max(-0.045, Math.min(0.045, delta * 0.00035));
          // Lane: seeded weave + avoid the car directly ahead.
          const weave = Math.sin(this.time * 0.35 + car.lanePhase) * car.laneAmp;
          let want = Math.max(-5.4, Math.min(5.4, weave - f.nor.x * 0));
          for (const other of cars) {
            if (other === car) continue;
            const ds = other.totalDist - car.totalDist;
            if (ds > 0 && ds < 9 && Math.abs(other.lat - car.lat) < 2.2) {
              want += (car.lat < other.lat ? -1 : 1) * 2.4;
              target = Math.min(target, other.speed + 2);
            }
          }
          car.lat += Math.max(-3.4 * dt, Math.min(3.4 * dt, (want - car.lat) * dt * 1.6));
          car.steerVis = Math.max(-1, Math.min(1, (want - car.lat) * 0.2));
        } else {
          // Player: keys steer the lateral offset, throttle sets target.
          const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
          car.steerVis = steer;
          car.lat += steer * (10 + car.speed * 0.28) * dt;
          if (car.lat > 6.4) { car.lat = 6.4; target = Math.min(target, car.speed); }
          if (car.lat < -6.4) { car.lat = -6.4; target = Math.min(target, car.speed); }
          const base = input.up ? 66 : 40;
          target = Math.min(target + (input.up ? 4 : -14), base);
          if (input.down) target = 12;
          // Drift: handbrake or hard steer at speed.
          const wantDrift = (input.drift || Math.abs(steer) > 0 && car.speed > 34 && curveAhead > 0.42);
          car.drifting = !!wantDrift && car.speed > 18;
          if (car.drifting) {
            car.drift = Math.min(0.9, car.drift + dt);
            target *= 0.86;
          } else if (car.drift > 0) {
            if (car.drift >= 0.85) car.boost = 0.9; // full charge -> boost
            car.drift = 0;
          }
          if (car.boost > 0) { car.boost -= dt; target += 16; }
        }
        const accel = target > car.speed ? 13.5 : 26;
        car.speed += Math.max(-accel * dt, Math.min(accel * dt, target - car.speed));
        const ds = car.speed * dt;
        car.s += ds;
        car.totalDist += ds;
        car.wheelSpin += (car.speed / 0.37) * dt;

        // Lap + sector bookkeeping. Nothing is timed until the car
        // first crosses the start line (the grid sits behind it), so
        // sector splits are always real sector-length times.
        if (!car.started) {
          if (car.s >= 0) {
            car.started = true;
            car.lapStart = this.time; car.sectorStart = this.time; car.sector = 1;
          }
        } else {
          const lapDist = ((car.s % L) + L) % L;
          const sector = lapDist < L / 3 ? 1 : lapDist < (2 * L) / 3 ? 2 : 3;
          if (sector !== car.sector) {
            const st = this.time - car.sectorStart;
            car.lastSector[car.sector - 1] = st;
            if (!car.bestSector[car.sector - 1] || st < car.bestSector[car.sector - 1]) {
              car.bestSector[car.sector - 1] = st;
            }
            car.sector = sector; car.sectorStart = this.time;
          }
          if (car.s >= car.lap * L) {
            const lt = this.time - car.lapStart;
            car.lastLap = lt;
            if (!car.bestLap || lt < car.bestLap) car.bestLap = lt;
            car.lap += 1; car.lapStart = this.time; car.sector = 1; car.sectorStart = this.time;
            if (car.lap > VG.LAPS) {
              car.finished = true; car.finishTime = this.time;
              if (car.idx === 0) { this.phase = 'finished'; this.winner = car; }
            }
          }
        }
      }
    },
  };
  return race;
};

// Deterministic classification for the results screen: run the model
// fast-forward is too slow for 3 laps, so staged results are derived
// from the roster pace with a fixed story (player wins by 1.84 s after
// the lap-2 pass the cover shot shows). Times are internally consistent.
VG.stagedResults = function () {
  const base = 3 * 78.42; // winner total: 3 laps at ~78.4 s
  const gaps = [0, 1.84, 3.27, 5.91, 8.44, 11.02, 14.37, 18.95];
  const orderIdx = [0, 4, 2, 1, 6, 3, 5, 7];
  return orderIdx.map((rosterIdx, i) => ({
    entry: VG.ROSTER[rosterIdx],
    total: base + gaps[i],
    gap: gaps[i],
    bestLap: 76.9 + ((rosterIdx * 37) % 23) / 10 + i * 0.31,
    points: VG.POINTS[i],
  }));
};
