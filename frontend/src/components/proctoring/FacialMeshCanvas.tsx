/**
 * FacialMeshCanvas.tsx — Green Triangulated Facial Landmark & Red Iris Mesh Overlay.
 *
 * Aligns MediaPipe 478 normalized landmarks accurately over an `object-fit: cover`
 * mirrored <video> element at any webcam resolution or container aspect ratio.
 */
import { useEffect, useRef } from 'react';
import type { Point2D } from '@/services/proctoring/visionAnalyzer';

interface FacialMeshCanvasProps {
  landmarks: Point2D[] | null;
  videoElement?: HTMLVideoElement | null;
  mirrored?: boolean;
  showMesh?: boolean;
  showEyeTracking?: boolean;
  gazeDirection?: 'CENTER' | 'LEFT' | 'RIGHT' | 'UP' | 'DOWN';
  className?: string;
}

const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
  397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10,
];

const LEFT_EYE = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7, 33];
const RIGHT_EYE = [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382, 362];
const LIPS_OUTER = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 61];
const NOSE_BRIDGE = [168, 6, 197, 195, 5, 4, 1, 19, 94, 2];

const MESH_TRIANGLES: Array<[number, number, number]> = [
  [10, 67, 109], [10, 338, 297], [10, 168, 67], [10, 168, 297],
  [67, 103, 54], [54, 21, 162], [162, 127, 234], [234, 93, 132],
  [297, 332, 284], [284, 251, 389], [389, 356, 454], [454, 323, 361],
  [67, 168, 33], [33, 168, 133], [297, 168, 263], [263, 168, 362],
  [33, 234, 132], [132, 58, 172], [263, 454, 361], [361, 288, 397],
  [33, 133, 1], [133, 168, 1], [362, 168, 1], [263, 362, 1],
  [33, 1, 61], [1, 61, 152], [263, 1, 291], [1, 291, 152],
  [172, 136, 150], [150, 149, 176], [176, 148, 152],
  [397, 365, 379], [379, 378, 400], [400, 377, 152],
  [61, 172, 150], [291, 397, 379], [1, 17, 152],
  [103, 67, 168], [332, 297, 168], [54, 103, 33], [284, 332, 263],
  [133, 1, 195], [362, 1, 195], [58, 132, 61], [288, 361, 291],
];

export default function FacialMeshCanvas({
  landmarks,
  videoElement,
  mirrored = true,
  showMesh = true,
  showEyeTracking = true,
  gazeDirection = 'CENTER',
  className = '',
}: FacialMeshCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.clientWidth || 320;
    const ch = canvas.clientHeight || 180;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    ctx.clearRect(0, 0, cw, ch);
    if (!landmarks || landmarks.length === 0) return;

    // Compute object-fit: cover projection from video space to canvas space
    const vw = videoElement?.videoWidth || cw;
    const vh = videoElement?.videoHeight || ch;
    const scale = Math.max(cw / vw, ch / vh);
    const renderedW = vw * scale;
    const renderedH = vh * scale;
    const offsetX = (renderedW - cw) / 2;
    const offsetY = (renderedH - ch) / 2;

    const pt = (idx: number): { x: number; y: number } | null => {
      const p = landmarks[idx];
      if (!p) return null;
      const normX = mirrored ? 1 - p.x : p.x;
      return {
        x: normX * renderedW - offsetX,
        y: p.y * renderedH - offsetY,
      };
    };

    const drawPath = (indices: number[], stroke: string, lineWidth = 1) => {
      ctx.beginPath();
      let started = false;
      for (const idx of indices) {
        const p = pt(idx);
        if (!p) continue;
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };

    // 1. Triangulated green facial mesh & contours
    if (showMesh) {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.42)';
      ctx.lineWidth = 0.8;
      for (const [a, b, c] of MESH_TRIANGLES) {
        const pa = pt(a);
        const pb = pt(b);
        const pc = pt(c);
        if (!pa || !pb || !pc) continue;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.lineTo(pc.x, pc.y);
        ctx.closePath();
        ctx.stroke();
      }

      drawPath(FACE_OVAL, 'rgba(74, 222, 128, 0.8)', 1.25);
      drawPath(NOSE_BRIDGE, 'rgba(74, 222, 128, 0.75)', 1.15);
      drawPath(LIPS_OUTER, 'rgba(74, 222, 128, 0.65)', 1.0);

      // Key landmark vertices
      ctx.fillStyle = 'rgba(134, 239, 172, 0.85)';
      for (const idx of [1, 10, 152, 33, 133, 362, 263, 61, 291, 168]) {
        const p = pt(idx);
        if (p) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 2. Eye contours, eye landmarks & RED iris tracking markers (GazeRecorder-style)
    if (showEyeTracking) {
      drawPath(LEFT_EYE, '#22C55E', 1.4);
      drawPath(RIGHT_EYE, '#22C55E', 1.4);

      // Small eye boundary markers
      ctx.fillStyle = '#EF4444';
      for (const eyeIdx of [33, 133, 159, 145, 362, 263, 386, 374]) {
        const ep = pt(eyeIdx);
        if (ep) {
          ctx.beginPath();
          ctx.arc(ep.x, ep.y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Gaze vector offset for subtle directional indicator
      const dx = gazeDirection === 'LEFT' ? -8 : gazeDirection === 'RIGHT' ? 8 : 0;
      const dy = gazeDirection === 'UP' ? -7 : gazeDirection === 'DOWN' ? 7 : 0;

      // Red iris center rings + directional tick (468 = left iris, 473 = right iris)
      for (const irisIdx of [468, 473]) {
        const ip = pt(irisIdx);
        if (ip) {
          ctx.beginPath();
          ctx.arc(ip.x, ip.y, 4.2, 0, Math.PI * 2);
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(ip.x, ip.y, 1.7, 0, Math.PI * 2);
          ctx.fillStyle = '#EF4444';
          ctx.fill();

          if (dx !== 0 || dy !== 0) {
            ctx.beginPath();
            ctx.moveTo(ip.x, ip.y);
            ctx.lineTo(ip.x + dx, ip.y + dy);
            ctx.strokeStyle = '#F87171';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }
      }
    }
  }, [landmarks, videoElement, mirrored, showMesh, showEyeTracking, gazeDirection]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none ${className}`}
    />
  );
}
