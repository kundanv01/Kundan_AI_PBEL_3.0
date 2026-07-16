import * as faceapi from "face-api.js";

let loaded = false;
export async function loadFaceModels() {
  if (loaded) return;
  const url = "/models";
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(url),
    faceapi.nets.faceLandmark68Net.loadFromUri(url),
    faceapi.nets.faceRecognitionNet.loadFromUri(url),
  ]);
  loaded = true;
}

export const detectorOptions = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });

// Euclidean distance between two descriptors
export function distance(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
}

// Best match; returns { student, dist, confidence }
export function matchDescriptor(descriptor, students, threshold = 0.5) {
  let best = null;
  let bestDist = Infinity;
  for (const s of students) {
    if (!s.face_descriptors || s.face_descriptors.length === 0) continue;
    for (const emb of s.face_descriptors) {
      const d = distance(descriptor, emb);
      if (d < bestDist) { bestDist = d; best = s; }
    }
  }
  if (!best || bestDist > threshold) return null;
  // Map dist (0..0.6+) to confidence (1.0..0.0). At d=0 confidence=1, at d=threshold confidence=0.5
  const confidence = Math.max(0, Math.min(1, 1 - bestDist));
  return { student: best, dist: bestDist, confidence };
}

export { faceapi };
