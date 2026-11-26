"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  ImagePlus,
  Ruler,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  FrameShape,
  FrameVariantRecord,
  NormalizedLandmark,
} from "@/lib/optical/types";
import {
  computePixelsPerMm,
  computeVtoTransform,
  type CalibrationSource,
} from "@/lib/vision/calibration";
import { getFaceLandmarker } from "@/lib/vision/mediapipe";
import { useFitProfileStore } from "@/stores/fit-profile";
import { FrameIllustration } from "@/components/catalog/FrameIllustration";

interface VirtualTryOnCanvasProps {
  frameName: string;
  frameShape: FrameShape;
  variant: FrameVariantRecord;
}

interface TrackedFaceState {
  landmarks: NormalizedLandmark[];
  matrixData: number[] | null;
  mediaWidth: number;
  mediaHeight: number;
}

interface VtoSnapshot {
  id: string;
  dataUrl: string;
  sku: string;
  label: string;
  totalWidthMm: number;
  sizeCode: string;
  widthFitNote: string | null;
}

const MAX_PHOTO_DIM = 1280;

export function VirtualTryOnCanvas({
  frameName,
  frameShape,
  variant,
}: VirtualTryOnCanvasProps) {
  const estimatedPdMm = useFitProfileStore((s) => s.estimatedPdMm);

  const [mode, setMode] = useState<"camera" | "photo">("camera");
  const [cameraActive, setCameraActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedFaceState | null>(null);
  const [stageDims, setStageDims] = useState({ width: 480, height: 360 });
  const [snapshots, setSnapshots] = useState<VtoSnapshot[]>([]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);
  const frameWrapRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const attemptIdRef = useRef(0);
  const mountedRef = useRef(true);
  const photoPreviewUrlRef = useRef<string | null>(null);
  const lastVideoTimeRef = useRef(-1);
  const lastTimestampRef = useRef(0);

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
    lastVideoTimeRef.current = -1;
    setCameraActive(false);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const onVisibility = () => {
      if (document.hidden) stopCamera();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", onVisibility);
      stopCamera();
      if (photoPreviewUrlRef.current) {
        URL.revokeObjectURL(photoPreviewUrlRef.current);
        photoPreviewUrlRef.current = null;
      }
    };
  }, [stopCamera]);

  // Keep overlay coordinates synchronized with actual rendered stage size
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageDims({ width: rect.width, height: rect.height });
      }
    };
    updateSize();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [tracked?.mediaWidth, tracked?.mediaHeight, cameraActive, photoPreviewUrl]);

  async function startLiveVto() {
    setErrorMessage(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErrorMessage(
        "Live camera requires HTTPS or localhost. Use Upload Portrait below for 1:1 Try-On."
      );
      return;
    }

    stopCamera();
    setTracked(null);
    const attemptId = ++attemptIdRef.current;
    setIsLoading(true);

    try {
      const [landmarker, stream] = await Promise.all([
        getFaceLandmarker("VIDEO"),
        navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        }),
      ]);

      if (attemptId !== attemptIdRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (attemptId === attemptIdRef.current) {
          setIsLoading(false);
        }
        return;
      }

      video.srcObject = stream;
      await video.play();

      if (attemptId !== attemptIdRef.current) {
        stopCamera();
        return;
      }

      setCameraActive(true);
      setIsLoading(false);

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

            const result = landmarker.detectForVideo(v, ts);
            if (result.faceLandmarks[0]) {
              setTracked({
                landmarks: result.faceLandmarks[0],
                matrixData: result.facialTransformationMatrixes[0]?.data
                  ? Array.from(result.facialTransformationMatrixes[0].data)
                  : null,
                mediaWidth: v.videoWidth,
                mediaHeight: v.videoHeight,
              });
            } else {
              setTracked(null);
            }
          }
        } catch (err) {
          stopCamera();
          setErrorMessage(
            err instanceof Error
              ? `Try-On stopped: ${err.message}`
              : "Try-On stopped due to a camera tracking error."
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
            ? `Camera unavailable: ${err.message}`
            : "Camera permission denied or unavailable."
        );
      }
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    stopCamera();
    const attemptId = ++attemptIdRef.current;
    setTracked(null);
    setErrorMessage(null);
    setIsLoading(true);

    const objectUrl = URL.createObjectURL(file);
    let urlAdopted = false;
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Could not decode image."));
        el.src = objectUrl;
      });

      if (!mountedRef.current || attemptId !== attemptIdRef.current) {
        return;
      }

      const scale = Math.min(
        1,
        MAX_PHOTO_DIM / Math.max(img.naturalWidth, img.naturalHeight)
      );
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const landmarker = await getFaceLandmarker("IMAGE");
      if (!mountedRef.current || attemptId !== attemptIdRef.current) {
        return;
      }

      const result = landmarker.detect(canvas);

      if (!result.faceLandmarks[0]) {
        setErrorMessage(
          "No face detected in photo. Please upload a clearer front-facing portrait."
        );
        return;
      }

      if (photoPreviewUrlRef.current) {
        URL.revokeObjectURL(photoPreviewUrlRef.current);
      }
      photoPreviewUrlRef.current = objectUrl;
      urlAdopted = true;
      setPhotoPreviewUrl(objectUrl);
      setTracked({
        landmarks: result.faceLandmarks[0],
        matrixData: result.facialTransformationMatrixes[0]?.data
          ? Array.from(result.facialTransformationMatrixes[0].data)
          : null,
        mediaWidth: targetW,
        mediaHeight: targetH,
      });
    } catch (err) {
      if (mountedRef.current && attemptId === attemptIdRef.current) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to process portrait."
        );
      }
    } finally {
      if (!urlAdopted) {
        URL.revokeObjectURL(objectUrl);
      }
      if (mountedRef.current && attemptId === attemptIdRef.current) {
        setIsLoading(false);
      }
      e.target.value = "";
    }
  }

  const calibration = useMemo(() => {
    if (!tracked) return null;
    return computePixelsPerMm({
      landmarks: tracked.landmarks,
      frameWidth: stageDims.width,
      frameHeight: stageDims.height,
      knownPdMm: estimatedPdMm,
    });
  }, [tracked, stageDims.width, stageDims.height, estimatedPdMm]);

  const vtoTransform = useMemo(() => {
    if (!tracked || !calibration) return null;
    return computeVtoTransform({
      landmarks: tracked.landmarks,
      matrixData: tracked.matrixData,
      frameWidth: stageDims.width,
      frameHeight: stageDims.height,
      pxPerMm: calibration.pxPerMm,
      cheekWidthMm: calibration.cheekWidthMm,
      variant,
      mirrored: mode === "camera",
    });
  }, [tracked, calibration, stageDims.width, stageDims.height, variant, mode]);

  async function captureSnapshot() {
    if (!vtoTransform || !tracked) return;
    const sourceEl =
      mode === "camera" ? videoRef.current : photoImgRef.current;
    if (!sourceEl) return;

    const w = Math.round(stageDims.width);
    const h = Math.round(stageDims.height);
    if (w <= 0 || h <= 0) return;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.save();
    if (mode === "camera") {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(sourceEl, 0, 0, w, h);
    ctx.restore();

    // Render SVG/PNG eyewear overlay onto snapshot canvas at exact 1:1 scale & pose
    const svgEl = frameWrapRef.current?.querySelector("svg");
    const imgEl = frameWrapRef.current?.querySelector("img");

    const drawOverlay = async () => {
      let overlaySource: CanvasImageSource | null = null;
      let aspect = 90 / 260;

      if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
        overlaySource = imgEl;
        aspect = imgEl.naturalHeight / imgEl.naturalWidth;
      } else if (svgEl) {
        const serialized = new XMLSerializer().serializeToString(svgEl);
        const blob = new Blob([serialized], {
          type: "image/svg+xml;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);
        try {
          const loaded = await new Promise<HTMLImageElement>(
            (resolve, reject) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = () => reject(new Error("SVG snapshot failed"));
              el.src = url;
            }
          );
          overlaySource = loaded;
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      if (overlaySource) {
        const boxW = vtoTransform.assetBoxWidthPx;
        const boxH = boxW * aspect;
        const yawScale = Math.max(
          0.5,
          Math.cos((vtoTransform.pose.yawDeg * Math.PI) / 180)
        );

        ctx.save();
        ctx.translate(vtoTransform.anchorXPx, vtoTransform.anchorYPx);
        ctx.rotate((vtoTransform.pose.rollDeg * Math.PI) / 180);
        ctx.scale(yawScale, 1);
        ctx.drawImage(
          overlaySource,
          -boxW / 2,
          -boxH * vtoTransform.bridgeAnchorRatioY,
          boxW,
          boxH
        );
        ctx.restore();
      }
    };

    try {
      await drawOverlay();
      const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
      const item: VtoSnapshot = {
        id: `${variant.sku}-${Date.now()}`,
        dataUrl,
        sku: variant.sku,
        label: `${frameName} · ${variant.colorName}`,
        totalWidthMm: variant.totalWidthMm,
        sizeCode: `${variant.lensWidthMm}□${variant.bridgeWidthMm}-${variant.templeLengthMm}`,
        widthFitNote: vtoTransform.widthFitNote,
      };
      setSnapshots((prev) => [item, ...prev].slice(0, 4));
    } catch {
      setErrorMessage("Could not capture snapshot image.");
    }
  }

  function calibrationLabel(source: CalibrationSource): string {
    switch (source) {
      case "pd":
        return `PD (${estimatedPdMm}mm)`;
      case "iris":
        return "Iris auto-scale (11.7mm)";
      case "estimated-face":
        return "Estimated face scale";
    }
  }

  const aspectRatioStyle = tracked
    ? `${tracked.mediaWidth} / ${tracked.mediaHeight}`
    : "4 / 3";

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-1">
          <button
            type="button"
            onClick={() => {
              attemptIdRef.current += 1;
              setMode("camera");
              setTracked(null);
              setIsLoading(false);
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              mode === "camera"
                ? "bg-zinc-950 text-white"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Live Camera</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              setMode("photo");
              setTracked(null);
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              mode === "photo"
                ? "bg-zinc-950 text-white"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>Photo Try-On</span>
          </button>
        </div>

        <span className="font-mono text-[11px] text-zinc-500">
          Physical width: {variant.totalWidthMm} mm
        </span>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Stage Container locked to exact media aspect ratio */}
      <div
        ref={stageRef}
        style={{ aspectRatio: aspectRatioStyle }}
        className="relative mx-auto w-full max-w-md overflow-hidden rounded-2xl bg-zinc-900"
      >
        {mode === "camera" ? (
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full -scale-x-100 object-cover"
          />
        ) : photoPreviewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={photoImgRef}
            src={photoPreviewUrl}
            alt="Portrait preview for virtual try-on"
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center text-zinc-300">
            <ImagePlus className="h-8 w-8 text-zinc-500" />
            <p className="mt-2 text-xs">
              Upload a front portrait to try on {frameName} at 1:1 scale.
            </p>
          </div>
        )}

        {/* 1:1 Calibrated Eyewear Overlay */}
        {vtoTransform && (
          <div
            ref={frameWrapRef}
            style={{
              left: `${vtoTransform.anchorXPx}px`,
              top: `${vtoTransform.anchorYPx}px`,
              width: `${vtoTransform.assetBoxWidthPx}px`,
              transform: `translate(-50%, -${
                vtoTransform.bridgeAnchorRatioY * 100
              }%) perspective(700px) rotateZ(${
                vtoTransform.pose.rollDeg
              }deg) rotateY(${vtoTransform.pose.yawDeg}deg) rotateX(${
                vtoTransform.pose.pitchDeg
              }deg)`,
            }}
            className="pointer-events-none absolute origin-center drop-shadow-[0_6px_8px_rgba(0,0,0,0.35)]"
          >
            {variant.frontOverlayUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={variant.frontOverlayUrl}
                crossOrigin="anonymous"
                alt={`${frameName} virtual try-on overlay`}
                className="h-auto w-full select-none"
              />
            ) : (
              <FrameIllustration
                shape={frameShape}
                colorHex={variant.colorHex}
                mode="vto"
                className="h-auto w-full"
              />
            )}
          </div>
        )}

        {calibration && vtoTransform && (
          <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-950/80 px-3 py-2 text-[11px] text-white backdrop-blur">
            <span className="inline-flex items-center gap-1.5">
              <Ruler className="h-3.5 w-3.5 text-emerald-400" />
              <span>{calibrationLabel(calibration.source)}</span>
            </span>
            {vtoTransform.widthFitNote && (
              <span className="font-medium text-emerald-300">
                {vtoTransform.widthFitNote}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Action Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {mode === "camera" ? (
          !cameraActive ? (
            <button
              type="button"
              disabled={isLoading}
              onClick={startLiveVto}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{isLoading ? "Starting VTO..." : "Start Live Try-On"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Stop Camera
            </button>
          )
        ) : (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800">
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{isLoading ? "Processing..." : "Choose Portrait"}</span>
            <input
              type="file"
              accept="image/*"
              disabled={isLoading}
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>
        )}

        {vtoTransform && (
          <button
            type="button"
            onClick={captureSnapshot}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Capture to Compare</span>
          </button>
        )}
      </div>

      {/* Side-by-Side Snapshot Comparison Grid */}
      {snapshots.length > 0 && (
        <div className="space-y-2 border-t border-zinc-100 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-zinc-900">
              Saved Snapshots ({snapshots.length}/4)
            </p>
            <button
              type="button"
              onClick={() => setSnapshots([])}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={snap.dataUrl}
                  alt={snap.label}
                  className="aspect-[4/3] w-full object-cover"
                />
                <div className="p-2 text-[11px]">
                  <p className="truncate font-semibold text-zinc-900">
                    {snap.label}
                  </p>
                  <p className="font-mono text-zinc-500">
                    {snap.sizeCode} · {snap.totalWidthMm}mm
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
