// Landmark topology (MediaPipe Face Mesh, 478 points with iris refinement)
// and the in-browser model loader.

export const IDX = {
  forehead: 10, glabella: 9, nasion: 168, bridge: 6, noseTip: 1, subnasale: 2,
  lipTop: 0, stomionU: 13, stomionL: 14, lipBottom: 17, menton: 152,
  rEyeOut: 33, rEyeIn: 133, rEyeTop: 159, rEyeBot: 145,
  lEyeOut: 263, lEyeIn: 362, lEyeTop: 386, lEyeBot: 374,
  rPupil: 468, lPupil: 473,
  rAlar: 129, lAlar: 358,
  mouthR: 61, mouthL: 291,
  rZyg: 234, lZyg: 454,
  rGon: 172, lGon: 397,
  rBrowPeak: 105, lBrowPeak: 334,
};

export const CONTOURS = {
  oval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
    152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109],
  rEyeUpper: [33, 246, 161, 160, 159, 158, 157, 173, 133],
  rEyeLower: [133, 155, 154, 153, 145, 144, 163, 7, 33],
  lEyeUpper: [263, 466, 388, 387, 386, 385, 384, 398, 362],
  lEyeLower: [362, 382, 381, 380, 374, 373, 390, 249, 263],
  rBrow: [70, 63, 105, 66, 107],
  lBrow: [300, 293, 334, 296, 336],
  noseBridge: [168, 6, 197, 195, 5, 4, 1],
  noseBase: [49, 129, 98, 97, 2, 326, 327, 358, 279],
  lipsUpperOuter: [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291],
  lipsLowerOuter: [291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 61],
  lipsUpperInner: [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308],
  lipsLowerInner: [308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78],
};

// Left/right mirror pairs used for the symmetry measurement.
export const PAIRS = [
  [33, 263], [133, 362], [159, 386], [145, 374], [70, 300], [63, 293], [105, 334], [66, 296], [107, 336],
  [129, 358], [98, 327], [61, 291], [234, 454], [172, 397], [58, 288], [136, 365], [148, 377], [176, 400],
  [93, 323], [132, 361], [127, 356], [162, 389], [21, 251], [54, 284], [103, 332], [67, 297], [109, 338],
  [150, 379], [149, 378], [468, 473], [40, 270], [39, 269], [37, 267], [84, 314], [181, 405], [91, 321],
];

export const MIDLINE = [10, 9, 168, 6, 197, 195, 5, 4, 1, 2, 0, 13, 14, 17, 152];

const VERSION = '0.10.14';
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const BUNDLE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let loading = null;
let tessellation = null;

/** Loads the face landmark model once. Resolves to a FaceLandmarker. */
export function loadModel() {
  if (loading) return loading;
  loading = (async () => {
    const vision = await import(/* webpackIgnore: true */ BUNDLE);
    const { FaceLandmarker, FilesetResolver } = vision;
    tessellation = FaceLandmarker.FACE_LANDMARKS_TESSELATION;
    const fileset = await FilesetResolver.forVisionTasks(WASM);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'IMAGE',
      numFaces: 2,
      outputFaceBlendshapes: true,
    });
    try {
      return await FaceLandmarker.createFromOptions(fileset, opts('GPU'));
    } catch {
      return await FaceLandmarker.createFromOptions(fileset, opts('CPU'));
    }
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

export function getTessellation() { return tessellation; }

/**
 * Runs detection on an image/canvas element. Returns
 * { faces, points (pixel map of first face), blend, width, height } or { faces: 0 }.
 */
export async function detect(source) {
  const model = await loadModel();
  const width = source.naturalWidth || source.videoWidth || source.width;
  const height = source.naturalHeight || source.videoHeight || source.height;
  const res = model.detect(source);
  const faces = res.faceLandmarks?.length || 0;
  if (!faces) return { faces: 0, width, height };
  const lm = res.faceLandmarks[0];
  const points = {};
  for (let i = 0; i < lm.length; i++) points[i] = [lm[i].x * width, lm[i].y * height, lm[i].z * width];
  const blend = {};
  (res.faceBlendshapes?.[0]?.categories || []).forEach((c) => { blend[c.categoryName] = c.score; });
  return { faces, points, blend, width, height };
}
