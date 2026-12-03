// VOLTA GP 3D — seeded RNG (mulberry32). Every scatter, crowd colour and
// particle in the game draws from one of these streams so staged
// screenshots are byte-stable: no Math.random anywhere in the game.
window.VG = window.VG || {};

VG.makeRng = function (seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

VG.rngRange = function (rng, lo, hi) { return lo + rng() * (hi - lo); };
VG.rngPick = function (rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; };
