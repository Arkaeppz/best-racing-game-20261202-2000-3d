// VOLTA GP 3D — shared configuration and the single coastal palette.
// One palette object feeds sky, fog, lights, water and terrain so the
// whole frame grades as one sunset-coast scene (never tune systems
// separately). Namespace: window.VG.
window.VG = window.VG || {};

VG.PALETTE = {
  skyZenith: 0x2e63a8,
  skyMid: 0x7fb2dd,
  skyHorizon: 0xffc98a,
  sunColor: 0xffd9a0,
  sunDir: new THREE.Vector3(-0.55, 0.38, -0.74).normalize(),
  fog: 0xf2c184,
  hemiSky: 0xbdd8f2,
  hemiGround: 0x8a7a56,
  grassA: 0x5da244,
  grassB: 0x47853a,
  grassC: 0x74b45c,
  sand: 0xe6cf9e,
  seaDeep: 0x1d6f9e,
  seaMid: 0x2f96c4,
  seaSpark: 0xbfeaff,
  asphalt: 0x3c4148,
  asphaltEdge: 0x34383f,
  kerbRed: 0xd8402f,
  kerbWhite: 0xf2ede2,
  rock: 0x8d8578,
};

// Race structure.
VG.LAPS = 3;
VG.CARS = 8;
VG.TRACK = {
  roadHalf: 7.2,        // metres, centreline to kerb outer edge
  kerbHalf: 8.3,        // metres, centreline to kerb strip outer edge
  samples: 1600,        // frame-table resolution around the loop
};

// The grid: name, livery, stripe, pace factor (seeded spread, player = idx 0).
VG.ROSTER = [
  { name: 'YOU',     short: 'YOU', color: 0xffcf3f, stripe: 0x22262c, pace: 1.000 },
  { name: 'VOLKOV',  short: 'VLK', color: 0xe2483d, stripe: 0xf2ede2, pace: 0.994 },
  { name: 'MARINO',  short: 'MAR', color: 0x2f7fe0, stripe: 0xffcf3f, pace: 0.997 },
  { name: 'OKAFOR',  short: 'OKA', color: 0x27b06a, stripe: 0x22262c, pace: 0.990 },
  { name: 'TANAKA',  short: 'TAN', color: 0xf2f2f5, stripe: 0xe2483d, pace: 1.002 },
  { name: 'DUARTE',  short: 'DUA', color: 0xff8a2a, stripe: 0x2f7fe0, pace: 0.988 },
  { name: 'KOWALSKI',short: 'KOW', color: 0x9b59d0, stripe: 0xf2ede2, pace: 0.992 },
  { name: 'HADDAD',  short: 'HAD', color: 0x22b8c9, stripe: 0x22262c, pace: 0.986 },
];

// Named corners, keyed by progress fraction around the lap. The HUD
// callout and brake boards read from this table.
VG.CORNERS = [
  { u: 0.045, name: 'T1 LIGHTHOUSE', brake: true },
  { u: 0.16,  name: 'T2 CLIFF RISE', brake: false },
  { u: 0.30,  name: 'T3 HARBOR SWEEP', brake: true },
  { u: 0.44,  name: 'T4 BOLT KINK', brake: false },
  { u: 0.55,  name: 'T5 MARINA HAIRPIN', brake: true },
  { u: 0.68,  name: 'T6 PALM RUN', brake: false },
  { u: 0.80,  name: 'T7 FERRY BEND', brake: true },
  { u: 0.92,  name: 'T8 VOLTA STRAIGHT', brake: false },
];

// F1-style championship points for the results screen.
VG.POINTS = [25, 18, 15, 12, 10, 8, 6, 4];
