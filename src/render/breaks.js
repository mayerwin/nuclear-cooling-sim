// Where each pipe gives way: point on the cut, direction, how wide, what comes out.
export const BREAKS = {
  hotleg: [67.2, 15.3, 0.35, 1, 1.0, 'hot'],
  coldleg: [66.0, 7.0, 1, 0.25, 0.9, 'hot'],
  steam: [48.6, 24.3, -0.15, 1, 0.8, 'hot'],
  feed: [46.1, 11.5, 1, 0.1, 0.6, 'wet'],
  sea: [23.3, 1.2, 1, 0.35, 0.9, 'wet'],
  pool: [80.3, 22.5, -1, 0.2, 0.6, 'wet'],
  drain: [83.0, 14.6, -1, 0.15, 0.55, 'wet'],
  inject: [81.7, 3.6, -1, 0.3, 0.6, 'wet'],
  containment: [86.6, 43.4, 1, 0.8, 2.6, 'air'],
  crack: [82.3, 24.2, -1, 0.1, 0.42, 'wet'],
};
