# `src/app/scan`

## Overview
Next.js App Router page for `/scan`, hosting the client-side Face Shape Analyzer (`FaceScannerClient`) powered by MediaPipe FaceLandmarker and dual photo/quiz fallbacks.

## Interface
- `FaceScanPage()` `[page.tsx:FaceScanPage]` — Default exported Server Component rendering the Face Shape Analyzer heading and `<FaceScannerClient />`.

## Invariants
- None (`[page.tsx:FaceScanPage]` delegates all camera, photo, quiz, and store state invariants to `FaceScannerClient`).

## Side Effects
- None (`[page.tsx:FaceScanPage]` renders static wrapper JSX; client-side camera/storage effects live inside `FaceScannerClient`).

## Verification
- Run: `bun test && bun run typecheck`
