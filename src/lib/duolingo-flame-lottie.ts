/**
 * Authentic 60-FPS Duolingo streak flame morph animation in Lottie JSON (v5.7.4).
 *
 * Sequences the exact physical motion captured in open-ui Duolingo recordings
 * (Shots 1317140399 / 1483221306 / 1623661529):
 *   1. Frames 0..18   (0.00s..0.30s): Dormant slate flame resting on oval shadow
 *   2. Frames 18..42  (0.30s..0.70s): Coiling & rounding into glowing horizontal capsule
 *                                     with swirling orbital yellow inner core
 *   3. Frames 42..56  (0.70s..0.93s): Aerodynamic vertical teardrop rocket launch off base
 *   4. Frames 56..65  (0.93s..1.08s): Slam impact, wide squash splash, rising drop & radial confetti
 *   5. Frames 65..112 (1.08s..1.87s): Elastic rebound into iconic asymmetric orange Duolingo flame
 */

export const DUO_LOTTIE_FPS = 60;
export const DUO_LOTTIE_COIL_START_FRAME = 18;
export const DUO_LOTTIE_HIDE_OLD_NUMBER_FRAME = 44;
export const DUO_LOTTIE_SLAM_FRAME = 62;
export const DUO_LOTTIE_SETTLED_FRAME = 84;
export const DUO_LOTTIE_TOTAL_FRAMES = 112;

export type BezierShape = {
  v: [number, number][];
  i: [number, number][];
  o: [number, number][];
  c: boolean;
};

type CubicEase = {
  i: { x: number[]; y: number[] };
  o: { x: number[]; y: number[] };
};

const EASE_SMOOTH: CubicEase = {
  o: { x: [0.42], y: [0] },
  i: { x: [0.2], y: [1] },
};

const EASE_SNAP: CubicEase = {
  o: { x: [0.25], y: [0.1] },
  i: { x: [0.15], y: [1] },
};

const EASE_LAUNCH: CubicEase = {
  o: { x: [0.2], y: [0.9] },
  i: { x: [0.25], y: [1] },
};

const EASE_SLAM: CubicEase = {
  o: { x: [0.6], y: [0] },
  i: { x: [0.85], y: [0.4] },
};

function rgb(hex: string): [number, number, number, number] {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [
    Math.round(r * 1000) / 1000,
    Math.round(g * 1000) / 1000,
    Math.round(b * 1000) / 1000,
    1,
  ];
}

// ---------------------------------------------------------------------------
// 8-Vertex Clockwise Outer Flame Keyframe Poses (Strict equal-N correspondence)
// Order: [0: rightCrown, 1: rightSlope, 2: rightBelly, 3: bottomRight,
//         4: bottomCenter, 5: leftBelly, 6: leftLobe, 7: notchValley]
// ---------------------------------------------------------------------------

export const OUTER_POSE_FLAME_IDLE: BezierShape = {
  v: [
    [6, -64],
    [35, -18],
    [47, 15],
    [28, 44],
    [0, 50],
    [-45, 14],
    [-33, -46],
    [-14, -33],
  ],
  i: [
    [-7, -1],
    [-11, -18],
    [0, -14],
    [13, -11],
    [16, 0],
    [8, 22],
    [-5, 18],
    [-5, -2],
  ],
  o: [
    [8, 2],
    [9, 14],
    [0, 14],
    [-11, 8],
    [-18, 0],
    [-4, -20],
    [6, -4],
    [6, -9],
  ],
  c: true,
};

// Swirl / curl melt transition (Matches duo-4day frame 0.9s)
export const OUTER_POSE_SWIRL_MELT: BezierShape = {
  v: [
    [22, -16],
    [48, 0],
    [54, 20],
    [34, 46],
    [0, 51],
    [-50, 19],
    [-44, -22],
    [-16, -15],
  ],
  i: [
    [-16, -2],
    [-10, -8],
    [0, -10],
    [12, -8],
    [18, 0],
    [8, 20],
    [-4, 14],
    [-10, -2],
  ],
  o: [
    [14, 2],
    [8, 8],
    [0, 12],
    [-12, 8],
    [-20, 0],
    [-2, -16],
    [6, -3],
    [12, -2],
  ],
  c: true,
};

// Horizontal rounded stadium ember pill ("the fire is rounding like that")
export const OUTER_POSE_ROUNDED_PILL: BezierShape = {
  v: [
    [14, -14],
    [48, -6],
    [57, 19],
    [38, 46],
    [0, 51],
    [-57, 19],
    [-42, -10],
    [-14, -14],
  ],
  i: [
    [-14, 0],
    [-10, -6],
    [0, -14],
    [12, -7],
    [20, 0],
    [8, 18],
    [-10, 7],
    [-14, 0],
  ],
  o: [
    [14, 0],
    [10, 7],
    [0, 14],
    [-12, 7],
    [-20, 0],
    [0, -18],
    [10, -6],
    [14, 0],
  ],
  c: true,
};

// Aerodynamic single-tip vertical rocket teardrop launch
export const OUTER_POSE_ROCKET_TEARDROP: BezierShape = {
  v: [
    [0, -68],
    [24, -18],
    [37, 16],
    [22, 42],
    [0, 47],
    [-37, 16],
    [-24, -18],
    [-9, -48],
  ],
  i: [
    [-6, 0],
    [-7, -18],
    [0, -13],
    [10, -8],
    [14, 0],
    [6, 15],
    [-7, 16],
    [-5, 11],
  ],
  o: [
    [6, 0],
    [8, 16],
    [0, 13],
    [-10, 8],
    [-14, 0],
    [0, -13],
    [7, -14],
    [4, -11],
  ],
  c: true,
};

// Ground slam liquid rubber splash wave
export const OUTER_POSE_SLAM_SQUASH: BezierShape = {
  v: [
    [-4, -20],
    [24, 2],
    [59, 23],
    [37, 48],
    [0, 52],
    [-61, 24],
    [-39, -5],
    [-19, -18],
  ],
  i: [
    [-12, 0],
    [-8, -10],
    [-4, -14],
    [14, -7],
    [22, 0],
    [8, 18],
    [-12, 9],
    [-8, 3],
  ],
  o: [
    [10, 2],
    [12, 4],
    [4, 12],
    [-14, 7],
    [-24, 0],
    [0, -16],
    [10, -7],
    [8, -3],
  ],
  c: true,
};

// Overshoot bounce up right after splash before settling
export const OUTER_POSE_REBOUND_TALL: BezierShape = {
  v: [
    [6, -69],
    [33, -20],
    [45, 14],
    [26, 44],
    [0, 49],
    [-43, 14],
    [-31, -50],
    [-13, -36],
  ],
  i: [
    [-6, -1],
    [-10, -19],
    [0, -15],
    [12, -11],
    [15, 0],
    [8, 22],
    [-5, 19],
    [-5, -2],
  ],
  o: [
    [7, 2],
    [9, 15],
    [0, 14],
    [-10, 8],
    [-16, 0],
    [-4, -20],
    [6, -4],
    [6, -10],
  ],
  c: true,
};

// ---------------------------------------------------------------------------
// 8-Vertex Clockwise Inner Core Keyframe Poses
// ---------------------------------------------------------------------------

export const INNER_POSE_TEARDROP_IDLE: BezierShape = {
  v: [
    [-1, -11],
    [13, 4],
    [20, 18],
    [14, 33],
    [0, 38],
    [-14, 33],
    [-20, 18],
    [-13, 4],
  ],
  i: [
    [-5, 0],
    [-4, -6],
    [0, -6],
    [6, -5],
    [8, 0],
    [6, 5],
    [0, 7],
    [-4, 6],
  ],
  o: [
    [5, 0],
    [4, 6],
    [0, 7],
    [-6, 5],
    [-8, 0],
    [-6, -5],
    [0, -6],
    [4, -6],
  ],
  c: true,
};

// Inner bright droplet tucked right with subtle curl inside swirl
export const INNER_POSE_SWIRL_RIGHT: BezierShape = {
  v: [
    [18, 2],
    [32, 10],
    [37, 22],
    [26, 34],
    [11, 35],
    [-6, 24],
    [0, 9],
    [9, 4],
  ],
  i: [
    [-6, 0],
    [-6, -4],
    [0, -6],
    [6, -4],
    [8, 0],
    [2, 7],
    [-4, 5],
    [-5, 2],
  ],
  o: [
    [6, 0],
    [5, 5],
    [0, 7],
    [-6, 4],
    [-8, 0],
    [-1, -6],
    [4, -4],
    [5, -2],
  ],
  c: true,
};

// Swirling horizontal yellow comma orbiting across bottom of rounded pill
export const INNER_POSE_ORBITAL_COMMA: BezierShape = {
  v: [
    [-6, 4],
    [16, 12],
    [26, 22],
    [14, 34],
    [-6, 36],
    [-26, 22],
    [-22, 6],
    [-12, 3],
  ],
  i: [
    [-7, 0],
    [-8, -4],
    [0, -6],
    [7, -4],
    [10, 0],
    [2, 7],
    [-4, 6],
    [-4, 1],
  ],
  o: [
    [8, 1],
    [7, 5],
    [0, 6],
    [-7, 4],
    [-10, 0],
    [-1, -7],
    [4, -5],
    [4, -1],
  ],
  c: true,
};

// Swirl reaches left cheek inside orange rounded capsule
export const INNER_POSE_SWIRL_LEFT: BezierShape = {
  v: [
    [-11, 2],
    [4, 10],
    [9, 22],
    [-2, 35],
    [-17, 36],
    [-33, 21],
    [-28, 7],
    [-19, 2],
  ],
  i: [
    [-5, 0],
    [-6, -4],
    [0, -6],
    [6, -5],
    [8, 0],
    [2, 7],
    [-4, 5],
    [-4, 1],
  ],
  o: [
    [6, 0],
    [4, 5],
    [0, 7],
    [-6, 5],
    [-8, 0],
    [-1, -7],
    [5, -4],
    [4, -1],
  ],
  c: true,
};

// Stretched slim rocket teardrop core
export const INNER_POSE_ROCKET_CORE: BezierShape = {
  v: [
    [0, -24],
    [11, -3],
    [16, 13],
    [11, 26],
    [0, 31],
    [-11, 26],
    [-16, 13],
    [-11, -3],
  ],
  i: [
    [-4, 0],
    [-3, -7],
    [0, -5],
    [5, -4],
    [6, 0],
    [5, 4],
    [0, 6],
    [-3, 7],
  ],
  o: [
    [4, 0],
    [3, 5],
    [0, 5],
    [-5, 4],
    [-6, 0],
    [-5, -4],
    [0, -5],
    [3, -7],
  ],
  c: true,
};

// Wide horizontal stadium bar during ground slam splash
export const INNER_POSE_SLAM_BAR: BezierShape = {
  v: [
    [0, 10],
    [26, 10],
    [39, 22],
    [26, 35],
    [0, 35],
    [-26, 35],
    [-39, 22],
    [-26, 10],
  ],
  i: [
    [-12, 0],
    [-10, 0],
    [0, -7],
    [10, 0],
    [12, 0],
    [10, 0],
    [0, 7],
    [-10, 0],
  ],
  o: [
    [12, 0],
    [10, 0],
    [0, 7],
    [-10, 0],
    [-12, 0],
    [-10, 0],
    [0, -7],
    [10, 0],
  ],
  c: true,
};

export const DUO_FLAME_SHAPE_KEYFRAMES: BezierShape[] = [
  OUTER_POSE_FLAME_IDLE,
  OUTER_POSE_SWIRL_MELT,
  OUTER_POSE_ROUNDED_PILL,
  OUTER_POSE_ROCKET_TEARDROP,
  OUTER_POSE_SLAM_SQUASH,
  OUTER_POSE_REBOUND_TALL,
];

export const DUO_CORE_SHAPE_KEYFRAMES: BezierShape[] = [
  INNER_POSE_TEARDROP_IDLE,
  INNER_POSE_SWIRL_RIGHT,
  INNER_POSE_ORBITAL_COMMA,
  INNER_POSE_SWIRL_LEFT,
  INNER_POSE_ROCKET_CORE,
  INNER_POSE_SLAM_BAR,
];

function makeParticleLayer(params: {
  ind: number;
  nm: string;
  startPos: [number, number];
  endPos: [number, number];
  size: [number, number];
  roundness: number;
  color: string;
  startRot?: number;
  endRot?: number;
  startFrame?: number;
  endFrame?: number;
}) {
  const sf = params.startFrame ?? 62;
  const ef = params.endFrame ?? 88;
  return {
    ddd: 0,
    ind: params.ind,
    ty: 4,
    nm: params.nm,
    sr: 1,
    ks: {
      o: {
        a: 1,
        k: [
          { t: 0, s: [0], e: [0], ...EASE_SMOOTH },
          { t: sf - 1, s: [0], e: [100], ...EASE_SNAP },
          { t: sf + 1, s: [100], e: [100], ...EASE_SMOOTH },
          { t: ef - 8, s: [100], e: [0], ...EASE_SMOOTH },
          { t: ef, s: [0] },
        ],
      },
      r: {
        a: 1,
        k: [
          { t: sf, s: [params.startRot ?? 0], e: [params.endRot ?? 0], ...EASE_LAUNCH },
          { t: ef, s: [params.endRot ?? 0] },
        ],
      },
      p: {
        a: 1,
        k: [
          {
            t: sf,
            s: [params.startPos[0], params.startPos[1], 0],
            e: [params.endPos[0], params.endPos[1], 0],
            ...EASE_LAUNCH,
          },
          { t: ef, s: [params.endPos[0], params.endPos[1], 0] },
        ],
      },
      a: { a: 0, k: [0, 0, 0] },
      s: {
        a: 1,
        k: [
          { t: sf, s: [65, 65, 100], e: [110, 110, 100], ...EASE_LAUNCH },
          { t: sf + 8, s: [110, 110, 100], e: [55, 55, 100], ...EASE_SMOOTH },
          { t: ef, s: [55, 55, 100] },
        ],
      },
    },
    ao: 0,
    shapes: [
      {
        ty: "gr",
        it: [
          {
            ty: "rc",
            d: 1,
            s: { a: 0, k: params.size },
            p: { a: 0, k: [0, 0] },
            r: { a: 0, k: params.roundness },
            nm: "Rect",
          },
          {
            ty: "fl",
            c: { a: 0, k: rgb(params.color) },
            o: { a: 0, k: 100 },
            r: 1,
            nm: "Fill",
          },
          {
            ty: "tr",
            p: { a: 0, k: [0, 0] },
            a: { a: 0, k: [0, 0] },
            s: { a: 0, k: [100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
        ],
        nm: params.nm,
      },
    ],
    ip: 0,
    op: DUO_LOTTIE_TOTAL_FRAMES,
    st: 0,
    bm: 0,
  };
}

/**
 * Generates a self-contained Lottie JSON composition for the Duolingo streak flame.
 */
export function buildDuolingoFlameLottieData(options?: {
  dormantOnly?: boolean;
}) {
  const dormantOnly = Boolean(options?.dormantOnly);

  const heroPositionKeyframes = dormantOnly
    ? { a: 0, k: [150, 168, 0] }
    : {
        a: 1,
        k: [
          { t: 0, s: [150, 168, 0], e: [150, 168, 0], ...EASE_SMOOTH },
          { t: 22, s: [150, 168, 0], e: [150, 173, 0], ...EASE_SMOOTH },
          { t: 32, s: [150, 173, 0], e: [150, 171, 0], ...EASE_SMOOTH },
          { t: 43, s: [150, 171, 0], e: [150, 98, 0], ...EASE_LAUNCH },
          { t: 54, s: [150, 98, 0], e: [150, 177, 0], ...EASE_SLAM },
          { t: 62, s: [150, 177, 0], e: [150, 161, 0], ...EASE_LAUNCH },
          { t: 74, s: [150, 161, 0], e: [150, 169, 0], ...EASE_SNAP },
          { t: 84, s: [150, 169, 0], e: [150, 168, 0], ...EASE_SMOOTH },
          { t: 94, s: [150, 168, 0] },
        ],
      };

  const outerShapeProp = dormantOnly
    ? { a: 0, k: OUTER_POSE_FLAME_IDLE }
    : {
        a: 1,
        k: [
          { t: 0, s: [OUTER_POSE_FLAME_IDLE], e: [OUTER_POSE_FLAME_IDLE], ...EASE_SMOOTH },
          { t: 18, s: [OUTER_POSE_FLAME_IDLE], e: [OUTER_POSE_SWIRL_MELT], ...EASE_SMOOTH },
          { t: 26, s: [OUTER_POSE_SWIRL_MELT], e: [OUTER_POSE_ROUNDED_PILL], ...EASE_SMOOTH },
          { t: 32, s: [OUTER_POSE_ROUNDED_PILL], e: [OUTER_POSE_ROUNDED_PILL], ...EASE_SMOOTH },
          { t: 42, s: [OUTER_POSE_ROUNDED_PILL], e: [OUTER_POSE_ROCKET_TEARDROP], ...EASE_LAUNCH },
          { t: 50, s: [OUTER_POSE_ROCKET_TEARDROP], e: [OUTER_POSE_ROCKET_TEARDROP], ...EASE_SLAM },
          { t: 57, s: [OUTER_POSE_ROCKET_TEARDROP], e: [OUTER_POSE_SLAM_SQUASH], ...EASE_SLAM },
          { t: 62, s: [OUTER_POSE_SLAM_SQUASH], e: [OUTER_POSE_REBOUND_TALL], ...EASE_LAUNCH },
          { t: 74, s: [OUTER_POSE_REBOUND_TALL], e: [OUTER_POSE_FLAME_IDLE], ...EASE_SNAP },
          { t: 84, s: [OUTER_POSE_FLAME_IDLE] },
        ],
      };

  const outerColorProp = dormantOnly
    ? { a: 0, k: rgb("#495860") }
    : {
        a: 1,
        k: [
          { t: 0, s: rgb("#495860"), e: rgb("#495860"), ...EASE_SMOOTH },
          { t: 18, s: rgb("#495860"), e: rgb("#9E8E72"), ...EASE_SMOOTH },
          { t: 25, s: rgb("#9E8E72"), e: rgb("#F6BC2E"), ...EASE_SMOOTH },
          { t: 33, s: rgb("#F6BC2E"), e: rgb("#FF9600"), ...EASE_SMOOTH },
          { t: 41, s: rgb("#FF9600") },
        ],
      };

  const innerShapeProp = dormantOnly
    ? { a: 0, k: INNER_POSE_TEARDROP_IDLE }
    : {
        a: 1,
        k: [
          { t: 0, s: [INNER_POSE_TEARDROP_IDLE], e: [INNER_POSE_TEARDROP_IDLE], ...EASE_SMOOTH },
          { t: 18, s: [INNER_POSE_TEARDROP_IDLE], e: [INNER_POSE_SWIRL_RIGHT], ...EASE_SMOOTH },
          { t: 27, s: [INNER_POSE_SWIRL_RIGHT], e: [INNER_POSE_ORBITAL_COMMA], ...EASE_SMOOTH },
          { t: 34, s: [INNER_POSE_ORBITAL_COMMA], e: [INNER_POSE_SWIRL_LEFT], ...EASE_SMOOTH },
          { t: 42, s: [INNER_POSE_SWIRL_LEFT], e: [INNER_POSE_ROCKET_CORE], ...EASE_LAUNCH },
          { t: 50, s: [INNER_POSE_ROCKET_CORE], e: [INNER_POSE_ROCKET_CORE], ...EASE_SLAM },
          { t: 57, s: [INNER_POSE_ROCKET_CORE], e: [INNER_POSE_SLAM_BAR], ...EASE_SLAM },
          { t: 62, s: [INNER_POSE_SLAM_BAR], e: [INNER_POSE_TEARDROP_IDLE], ...EASE_SNAP },
          { t: 76, s: [INNER_POSE_TEARDROP_IDLE] },
        ],
      };

  const innerColorProp = dormantOnly
    ? { a: 0, k: rgb("#273238") }
    : {
        a: 1,
        k: [
          { t: 0, s: rgb("#273238"), e: rgb("#273238"), ...EASE_SMOOTH },
          { t: 18, s: rgb("#273238"), e: rgb("#FFF0AB"), ...EASE_SMOOTH },
          { t: 28, s: rgb("#FFF0AB"), e: rgb("#FFE162"), ...EASE_SMOOTH },
          { t: 36, s: rgb("#FFE162"), e: rgb("#FFC800"), ...EASE_SMOOTH },
          { t: 44, s: rgb("#FFC800") },
        ],
      };

  const highlightOpacityProp = dormantOnly
    ? { a: 0, k: 38 }
    : {
        a: 1,
        k: [
          { t: 0, s: [38], e: [38], ...EASE_SMOOTH },
          { t: 18, s: [38], e: [0], ...EASE_SMOOTH },
          { t: 23, s: [0], e: [0], ...EASE_SMOOTH },
          { t: 78, s: [0], e: [28], ...EASE_SMOOTH },
          { t: 88, s: [28] },
        ],
      };

  const highlightColorProp = dormantOnly
    ? { a: 0, k: rgb("#6B7D87") }
    : {
        a: 1,
        k: [
          { t: 0, s: rgb("#6B7D87"), e: rgb("#FFB947"), ...EASE_SMOOTH },
          { t: 78, s: rgb("#FFB947") },
        ],
      };

  const shadowSizeProp = dormantOnly
    ? { a: 0, k: [92, 22] }
    : {
        a: 1,
        k: [
          { t: 0, s: [92, 22], e: [92, 22], ...EASE_SMOOTH },
          { t: 24, s: [92, 22], e: [104, 24], ...EASE_SMOOTH },
          { t: 43, s: [104, 24], e: [66, 17], ...EASE_LAUNCH },
          { t: 54, s: [66, 17], e: [118, 25], ...EASE_SLAM },
          { t: 62, s: [118, 25], e: [90, 21], ...EASE_SNAP },
          { t: 80, s: [90, 21], e: [92, 22], ...EASE_SMOOTH },
          { t: 90, s: [92, 22] },
        ],
      };

  const shadowColorProp = dormantOnly
    ? { a: 0, k: rgb("#212B30") }
    : {
        a: 1,
        k: [
          { t: 0, s: rgb("#212B30"), e: rgb("#212B30"), ...EASE_SMOOTH },
          { t: 22, s: rgb("#212B30"), e: rgb("#4A4516"), ...EASE_SMOOTH },
          { t: 36, s: rgb("#4A4516") },
        ],
      };

  const particleLayers = dormantOnly
    ? []
    : [
        // Main center vertical splash drop blasting upward from slam
        makeParticleLayer({
          ind: 10,
          nm: "splash_drop_top",
          startPos: [150, 140],
          endPos: [150, 34],
          size: [14, 25],
          roundness: 8,
          color: "#FF9600",
          startFrame: 61,
          endFrame: 86,
        }),
        makeParticleLayer({
          ind: 11,
          nm: "spark_top_right_dot",
          startPos: [176, 152],
          endPos: [228, 74],
          size: [9, 13],
          roundness: 5,
          color: "#FFC800",
          startRot: 15,
          endRot: 48,
          startFrame: 62,
          endFrame: 88,
        }),
        makeParticleLayer({
          ind: 12,
          nm: "spark_right_diamond",
          startPos: [192, 168],
          endPos: [256, 128],
          size: [11, 11],
          roundness: 2,
          color: "#FFC800",
          startRot: 20,
          endRot: 110,
          startFrame: 62,
          endFrame: 92,
        }),
        makeParticleLayer({
          ind: 13,
          nm: "spark_right_pill",
          startPos: [195, 186],
          endPos: [254, 180],
          size: [7, 13],
          roundness: 4,
          color: "#FF9600",
          startRot: 55,
          endRot: 125,
          startFrame: 63,
          endFrame: 90,
        }),
        makeParticleLayer({
          ind: 14,
          nm: "spark_left_diamond",
          startPos: [106, 164],
          endPos: [44, 140],
          size: [12, 12],
          roundness: 2,
          color: "#FF9600",
          startRot: 18,
          endRot: -95,
          startFrame: 62,
          endFrame: 92,
        }),
        makeParticleLayer({
          ind: 15,
          nm: "spark_left_small",
          startPos: [112, 188],
          endPos: [58, 198],
          size: [9, 9],
          roundness: 2,
          color: "#FFC800",
          startRot: 35,
          endRot: -75,
          startFrame: 63,
          endFrame: 90,
        }),
        makeParticleLayer({
          ind: 16,
          nm: "spark_top_left_capsule",
          startPos: [126, 146],
          endPos: [84, 62],
          size: [8, 14],
          roundness: 4,
          color: "#FF9600",
          startRot: -25,
          endRot: -70,
          startFrame: 62,
          endFrame: 89,
        }),
      ];

  return {
    v: "5.7.4",
    fr: DUO_LOTTIE_FPS,
    ip: 0,
    op: DUO_LOTTIE_TOTAL_FRAMES,
    w: 300,
    h: 300,
    nm: "duolingo_streak_flame",
    ddd: 0,
    assets: [],
    layers: [
      ...particleLayers,
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: "flame_hero",
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: 0 },
          p: heroPositionKeyframes,
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: [
          // Gloss pill along upper right cheek
          {
            ty: "gr",
            it: [
              {
                ty: "rc",
                d: 1,
                s: { a: 0, k: [6, 18] },
                p: { a: 0, k: [0, 0] },
                r: { a: 0, k: 3 },
                nm: "ShinePill",
              },
              {
                ty: "fl",
                c: highlightColorProp,
                o: highlightOpacityProp,
                r: 1,
                nm: "ShineFill",
              },
              {
                ty: "tr",
                p: { a: 0, k: [20, -28] },
                a: { a: 0, k: [0, 0] },
                s: { a: 0, k: [100, 100] },
                r: { a: 0, k: -31 },
                o: { a: 0, k: 100 },
              },
            ],
            nm: "HighlightGroup",
          },
          // Inner morphing yellow core
          {
            ty: "gr",
            it: [
              {
                ty: "sh",
                ind: 0,
                ks: innerShapeProp,
                nm: "InnerPath",
              },
              {
                ty: "fl",
                c: innerColorProp,
                o: { a: 0, k: 100 },
                r: 1,
                nm: "InnerFill",
              },
              {
                ty: "tr",
                p: { a: 0, k: [0, 0] },
                a: { a: 0, k: [0, 0] },
                s: { a: 0, k: [100, 100] },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              },
            ],
            nm: "InnerFlameGroup",
          },
          // Outer morphing flame silhouette
          {
            ty: "gr",
            it: [
              {
                ty: "sh",
                ind: 0,
                ks: outerShapeProp,
                nm: "OuterPath",
              },
              {
                ty: "fl",
                c: outerColorProp,
                o: { a: 0, k: 100 },
                r: 1,
                nm: "OuterFill",
              },
              {
                ty: "tr",
                p: { a: 0, k: [0, 0] },
                a: { a: 0, k: [0, 0] },
                s: { a: 0, k: [100, 100] },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              },
            ],
            nm: "OuterFlameGroup",
          },
        ],
        ip: 0,
        op: DUO_LOTTIE_TOTAL_FRAMES,
        st: 0,
        bm: 0,
      },
      {
        ddd: 0,
        ind: 3,
        ty: 4,
        nm: "flame_shadow",
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [150, 222, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: [
          {
            ty: "gr",
            it: [
              {
                ty: "el",
                d: 1,
                s: shadowSizeProp,
                p: { a: 0, k: [0, 0] },
                nm: "ShadowEllipse",
              },
              {
                ty: "fl",
                c: shadowColorProp,
                o: { a: 0, k: 100 },
                r: 1,
                nm: "ShadowFill",
              },
              {
                ty: "tr",
                p: { a: 0, k: [0, 0] },
                a: { a: 0, k: [0, 0] },
                s: { a: 0, k: [100, 100] },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              },
            ],
            nm: "ShadowGroup",
          },
        ],
        ip: 0,
        op: DUO_LOTTIE_TOTAL_FRAMES,
        st: 0,
        bm: 0,
      },
    ],
  };
}
