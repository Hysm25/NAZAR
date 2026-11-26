"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardList,
  ImagePlus,
  RotateCcw,
  Shield,
} from "lucide-react";
import {
  averageLandmarks,
  classifyFaceShape,
  estimatePdFromIris,
} from "@/lib/optical/face-shape";
import {
  FACE_SHAPE_RECOMMENDATIONS,
  type FaceShape,
  type FaceShapeAnalysis,
  type NormalizedLandmark,
} from "@/lib/optical/types";
import { getFaceLandmarker } from "@/lib/vision/mediapipe";
import { evaluateQualityGate } from "@/lib/vision/pose-gate";
import { sanitizePdMm, useFitProfileStore } from "@/stores/fit-profile";

type ScanMode = "camera" | "photo" | "quiz";
type QuizLength = "short" | "balanced" | "long";
type QuizWidest = "forehead" | "cheekbones" | "equal";
type QuizJaw = "angular" | "rounded" | "tapered";

const TARGET_CAPTURE_FRAMES = 12;
const MAX_UPLOAD_DIMENSION_PX = 1280;

function computeCanvasLuminance(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number
): number {
  ctx.drawImage(source, 0, 0, srcW, srcH, 0, 0, 48, 48);
  const { data } = ctx.getImageData(0, 0, 48, 48);
  let total = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return pixels > 0 ? total / pixels : 128;
}

function buildQuizAnalysis(
  length: QuizLength,
  widest: QuizWidest,
  jaw: QuizJaw
): FaceShapeAnalysis {
  let primary: FaceShape = "oval";
  let secondary: FaceShape = "round";

  if (length === "long") {
    primary = "oblong";
    secondary = jaw === "angular" ? "square" : "oval";
  } else if (widest === "forehead" || jaw === "tapered") {
    primary = widest === "cheekbones" ? "diamond" : "heart";
    secondary = primary === "heart" ? "oval" : "heart";
  } else if (length === "short" && jaw === "angular") {
    primary = "square";
    secondary = "round";
  } else if (length === "short" && jaw === "rounded") {
    primary = "round";
    secondary = "oval";
  } else if (widest === "cheekbones") {
    primary = "diamond";
    secondary = "oval";
  } else if (jaw === "angular") {
    primary = "square";
    secondary = "oval";
  }

  return {
    primary,
    secondary,
    confidence: 0.75,
    secondaryConfidence: 0.25,
    scores: [
      { shape: primary, probability: 0.75 },
      { shape: secondary, probability: 0.25 },
    ],
    ratios: {
      lengthToCheek: length === "long" ? 1.6 : length === "short" ? 1.15 : 1.4,
      foreheadToCheek: widest === "forehead" ? 0.98 : 0.88,
      jawToCheek: jaw === "tapered" ? 0.68 : jaw === "angular" ? 0.92 : 0.78,
      jawToForehead: jaw === "tapered" ? 0.7 : 0.92,
      gonialAngleDeg: jaw === "angular" ? 122 : 145,
      chinAngleDeg: jaw === "tapered" ? 96 : 118,
    },
    reasoning: FACE_SHAPE_RECOMMENDATIONS[primary].summary,
    source: "quiz",
  };
}

export function FaceScannerClient() {
  const {
    faceShapeAnalysis,
    estimatedPdMm,
    setFaceShapeResult,
    setEstimatedPdMm,
    clearFaceShape,
  } = useFitProfileStore();

  const [mode, setMode] = useState<ScanMode>("camera");
  const [cameraActive, setCameraActive] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    "Center your face in the oval to begin."
  );
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [captureProgress, setCaptureProgress] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);

  const [pdDraft, setPdDraft] = useState(
    estimatedPdMm !== null ? String(estimatedPdMm) : ""
  );
  const [pdError, setPdError] = useState<string | null>(null);

  const [quizLength, setQuizLength] = useState<QuizLength>("balanced");
  const [quizWidest, setQuizWidest] = useState<QuizWidest>("equal");
  const [quizJaw, setQuizJaw] = useState<QuizJaw>("rounded");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const attemptIdRef = useRef(0);
  const capturedFramesRef = useRef<NormalizedLandmark[][]>([]);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastTimestampRef = useRef<number>(0);

  const stopCamera = useCallback(() => {
    attemptIdRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    capturedFramesRef.current = [];
    lastVideoTimeRef.current = -1;
    setCaptureProgress(0);
    setCameraActive(false);
    setIsProcessing(false);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        stopCamera();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    setPdDraft(estimatedPdMm !== null ? String(estimatedPdMm) : "");
  }, [estimatedPdMm]);

  async function startCamera() {
    setErrorMessage(null);
    setWarningMessage(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErrorMessage(
        "Live camera is unavailable in this browser context (HTTPS or localhost required). Use Photo Upload or the Quick Quiz below."
      );
      return;
    }

    stopCamera();
    const attemptId = ++attemptIdRef.current;
    setIsProcessing(true);
    setStatusMessage("Loading on-device face analyzer...");

    try {
      const [landmarker, stream] = await Promise.all([
        getFaceLandmarker("VIDEO"),
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        }),
      ]);

      // Guard against unmount, mode switch, or newer start attempt while awaiting permission
      if (attemptId !== attemptIdRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        setIsProcessing(false);
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setIsProcessing(false);
        return;
      }

      video.srcObject = stream;
      await video.play();

      if (attemptId !== attemptIdRef.current) {
        stopCamera();
        return;
      }

      setCameraActive(true);
      setIsProcessing(false);
      setStatusMessage("Look straight ahead with your face inside the oval.");

      const lumaCanvas = document.createElement("canvas");
      lumaCanvas.width = 48;
      lumaCanvas.height = 48;
      const lumaCtx = lumaCanvas.getContext("2d", { willReadFrequently: true });

      const tick = () => {
        if (attemptId !== attemptIdRef.current || !videoRef.current) return;
        const v = videoRef.current;

        try {
          if (
            v.readyState >= 2 &&
            v.videoWidth > 0 &&
            v.videoHeight > 0 &&
            v.currentTime !== lastVideoTimeRef.current
          ) {
            lastVideoTimeRef.current = v.currentTime;
            const now = performance.now();
            const ts = Math.max(now, lastTimestampRef.current + 0.1);
            lastTimestampRef.current = ts;

            const meanLuminance = lumaCtx
              ? computeCanvasLuminance(lumaCtx, v, v.videoWidth, v.videoHeight)
              : undefined;

            const result = landmarker.detectForVideo(v, ts);
            const gate = evaluateQualityGate({
              landmarks: result.faceLandmarks[0] ?? [],
              faceCount: result.faceLandmarks.length,
              matrixData: result.facialTransformationMatrixes[0]?.data,
              meanLuminance,
              mode: "camera",
            });

            if (!gate.ok) {
              // Reset buffer immediately on mid-capture drift to avoid mixing poses
              capturedFramesRef.current = [];
              setCaptureProgress(0);
              setStatusMessage(gate.guidanceMessage);
            } else {
              capturedFramesRef.current.push(result.faceLandmarks[0]);
              const count = capturedFramesRef.current.length;
              setCaptureProgress(count);
              setStatusMessage(
                `Hold still... (${count}/${TARGET_CAPTURE_FRAMES})`
              );

              if (count >= TARGET_CAPTURE_FRAMES) {
                const averaged = averageLandmarks(capturedFramesRef.current);
                const aspectRatio = v.videoWidth / v.videoHeight;
                const analysis = classifyFaceShape(
                  averaged,
                  aspectRatio,
                  "camera"
                );
                const pd = estimatePdFromIris(averaged, aspectRatio);
                stopCamera();
                setFaceShapeResult(analysis, pd);
                return;
              }
            }
          }
        } catch (tickErr) {
          stopCamera();
          setErrorMessage(
            tickErr instanceof Error
              ? `Face analysis error: ${tickErr.message}. Try Photo Upload or the Quick Quiz.`
              : "Face analysis failed during camera capture. Try Photo Upload or the Quick Quiz."
          );
          return;
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      if (attemptId === attemptIdRef.current) {
        stopCamera();
        setErrorMessage(
          err instanceof Error
            ? `Camera unavailable: ${err.message}. Try Photo Upload or the Quick Quiz.`
            : "Camera permission denied or unavailable. Try Photo Upload or the Quick Quiz."
        );
      }
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setWarningMessage(null);
    setIsProcessing(true);

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Could not decode image file."));
        el.src = objectUrl;
      });

      const scale = Math.min(
        1,
        MAX_UPLOAD_DIMENSION_PX / Math.max(img.naturalWidth, img.naturalHeight)
      );
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        throw new Error("2D canvas context unavailable.");
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const lumaCanvas = document.createElement("canvas");
      lumaCanvas.width = 48;
      lumaCanvas.height = 48;
      const lumaCtx = lumaCanvas.getContext("2d", { willReadFrequently: true });
      const meanLuminance = lumaCtx
        ? computeCanvasLuminance(lumaCtx, canvas, targetW, targetH)
        : undefined;

      const landmarker = await getFaceLandmarker("IMAGE");
      const result = landmarker.detect(canvas);
      const gate = evaluateQualityGate({
        landmarks: result.faceLandmarks[0] ?? [],
        faceCount: result.faceLandmarks.length,
        matrixData: result.facialTransformationMatrixes[0]?.data,
        meanLuminance,
        mode: "photo",
      });

      if (!gate.ok) {
        setErrorMessage(gate.guidanceMessage);
        return;
      }

      const aspectRatio = targetW / targetH;
      const analysis = classifyFaceShape(
        result.faceLandmarks[0],
        aspectRatio,
        "photo"
      );
      const pd = estimatePdFromIris(result.faceLandmarks[0], aspectRatio);
      setWarningMessage(gate.warningMessage);
      setFaceShapeResult(analysis, pd);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to analyze photo. Please try a clearer front portrait."
      );
    } finally {
      URL.revokeObjectURL(objectUrl);
      setIsProcessing(false);
      e.target.value = "";
    }
  }

  function handleQuizSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setWarningMessage(null);
    const analysis = buildQuizAnalysis(quizLength, quizWidest, quizJaw);
    setFaceShapeResult(analysis);
  }

  function handlePdChange(raw: string) {
    setPdDraft(raw);
    const trimmed = raw.trim();
    if (trimmed === "") {
      setPdError(null);
      setEstimatedPdMm(null);
      return;
    }
    const parsed = Number(trimmed);
    const valid = sanitizePdMm(parsed);
    if (valid === null) {
      setPdError("PD must be between 45 and 80 mm.");
      return;
    }
    setPdError(null);
    setEstimatedPdMm(valid);
  }

  const guide = faceShapeAnalysis
    ? FACE_SHAPE_RECOMMENDATIONS[faceShapeAnalysis.primary]
    : null;

  return (
    <div className="space-y-6">
      {/* Privacy + Glasses Reminder */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600">
        <span className="inline-flex items-center gap-2 font-medium text-zinc-800">
          <Shield className="h-4 w-4 text-emerald-600" />
          100% private: video and photos never leave your browser.
        </span>
        <span className="font-medium text-amber-700">
          Tip: Remove your glasses for accurate jawline &amp; iris readings.
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-zinc-200 bg-white p-1.5">
        <button
          type="button"
          onClick={() => {
            setMode("camera");
            setErrorMessage(null);
          }}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
            mode === "camera"
              ? "bg-zinc-950 text-white"
              : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          <Camera className="h-4 w-4" />
          <span>Live Camera</span>
        </button>

        <button
          type="button"
          onClick={() => {
            stopCamera();
            setMode("photo");
            setErrorMessage(null);
          }}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
            mode === "photo"
              ? "bg-zinc-950 text-white"
              : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          <ImagePlus className="h-4 w-4" />
          <span>Upload Photo</span>
        </button>

        <button
          type="button"
          onClick={() => {
            stopCamera();
            setMode("quiz");
            setErrorMessage(null);
          }}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
            mode === "quiz"
              ? "bg-zinc-950 text-white"
              : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          <span>Quick Quiz</span>
        </button>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {warningMessage && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{warningMessage}</span>
        </div>
      )}

      {/* Active Mode Panel */}
      {mode === "camera" && (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-6">
          <div className="relative mx-auto aspect-[4/3] max-w-lg overflow-hidden rounded-2xl bg-zinc-900">
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full -scale-x-100 object-cover"
            />
            {/* Alignment Oval */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className={`h-64 w-48 rounded-[50%] border-2 transition ${
                  captureProgress > 0
                    ? "border-emerald-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
                    : "border-white/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                }`}
              />
            </div>

            <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-xl bg-zinc-950/80 px-4 py-2.5 text-xs text-white backdrop-blur">
              <span>{cameraActive ? statusMessage : "Camera paused"}</span>
              {captureProgress > 0 && (
                <span className="font-mono font-bold text-emerald-400">
                  {Math.round((captureProgress / TARGET_CAPTURE_FRAMES) * 100)}%
                </span>
              )}
            </div>
          </div>

          <div className="mt-5 flex justify-center gap-3">
            {!cameraActive ? (
              <button
                type="button"
                disabled={isProcessing}
                onClick={startCamera}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                <Camera className="h-4 w-4" />
                <span>
                  {isProcessing ? "Starting..." : "Start Camera Scan"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-xl border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                Stop Camera
              </button>
            )}
          </div>
        </div>
      )}

      {mode === "photo" && (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center">
          <ImagePlus className="mx-auto h-8 w-8 text-zinc-400" />
          <h2 className="mt-3 text-base font-bold text-zinc-950">
            Upload a Front-Facing Portrait
          </h2>
          <p className="mt-1 text-xs text-zinc-600">
            Analyzed locally with the same MediaPipe face landmarker—helpful if
            webcam permissions are blocked.
          </p>
          <label className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800">
            <span>{isProcessing ? "Analyzing..." : "Choose Photo"}</span>
            <input
              type="file"
              accept="image/*"
              disabled={isProcessing}
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>
        </div>
      )}

      {mode === "quiz" && (
        <form
          onSubmit={handleQuizSubmit}
          className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              1. Overall Face Length vs. Width
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["short", "Short / Compact"],
                  ["balanced", "Balanced"],
                  ["long", "Long / Elongated"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQuizLength(val)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    quizLength === val
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              2. Widest Part of Your Face
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["forehead", "Forehead"],
                  ["cheekbones", "Cheekbones"],
                  ["equal", "Even Across All Thirds"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQuizWidest(val)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    quizWidest === val
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              3. Jawline &amp; Chin Contour
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["angular", "Defined / Angular"],
                  ["rounded", "Soft / Rounded"],
                  ["tapered", "Narrow / Pointed Chin"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQuizJaw(val)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    quizJaw === val
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            <span>Calculate Face Shape</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      )}

      {/* Result Card */}
      {faceShapeAnalysis && guide && (
        <div className="rounded-2xl border border-violet-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-0.5 text-xs font-semibold text-violet-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Face Profile Saved ({faceShapeAnalysis.source})
              </span>
              <h2 className="mt-2 text-2xl font-bold text-zinc-950">
                {guide.label} Face Shape (
                {Math.round(faceShapeAnalysis.confidence * 100)}%)
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Secondary match:{" "}
                <span className="font-semibold capitalize text-zinc-700">
                  {faceShapeAnalysis.secondary}
                </span>{" "}
                ({Math.round(faceShapeAnalysis.secondaryConfidence * 100)}%)
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                clearFaceShape();
                setWarningMessage(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>

          <p className="mt-3 text-sm text-zinc-700">
            {faceShapeAnalysis.reasoning}
          </p>

          <div className="mt-4 grid gap-4 rounded-xl border border-zinc-100 bg-zinc-50 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Recommended Frame Styles
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {guide.recommendedFrames.map((shape) => (
                  <span
                    key={shape}
                    className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-emerald-800"
                  >
                    {shape.replace("_", "-")}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="pd-input"
                className="block text-xs font-semibold uppercase tracking-wider text-zinc-500"
              >
                Estimated PD (mm, 45–80)
              </label>
              <input
                id="pd-input"
                type="number"
                step="0.5"
                min={45}
                max={80}
                value={pdDraft}
                onChange={(e) => handlePdChange(e.target.value)}
                placeholder="e.g. 63"
                className="mt-1.5 w-36 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-mono text-xs text-zinc-900 focus:border-violet-600 focus:outline-none"
              />
              {pdError && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">
                  {pdError}
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-500">{guide.summary}</p>
            <Link
              href="/catalog"
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
            >
              <span>Browse Recommended Frames</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
