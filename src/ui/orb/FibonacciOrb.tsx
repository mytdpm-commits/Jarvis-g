import { useEffect, useRef } from 'react';
import type { OrbState, ThemeMode } from '../../types/ultron';

interface Point3D {
  x: number;
  y: number;
  z: number;
  phase: number;
}

const DOT_COUNT = 700;
const GOLDEN_ANGLE = Math.PI * (3.0 - Math.sqrt(5.0));

function generateFibonacciSphere(count: number): Point3D[] {
  const points: Point3D[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = GOLDEN_ANGLE * i;
    points.push({
      x: Math.cos(theta) * radiusAtY,
      y,
      z: Math.sin(theta) * radiusAtY,
      phase: (i * 0.37) % (Math.PI * 2),
    });
  }
  return points;
}

const SPHERE_POINTS = generateFibonacciSphere(DOT_COUNT);

export interface FibonacciOrbProps {
  state: OrbState;
  audioLevel: number;
  pulseEnabled: boolean;
  theme: ThemeMode;
  onClick?: () => void;
  ariaLabel?: string;
}

export function FibonacciOrb({
  state,
  audioLevel,
  pulseEnabled,
  theme,
  onClick,
  ariaLabel = 'Ultron voice assistant orb',
}: FibonacciOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<OrbState>(state);
  const audioRef = useRef<number>(audioLevel);
  const pulseRef = useRef<boolean>(pulseEnabled);
  const themeRef = useRef<ThemeMode>(theme);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    audioRef.current = Math.max(0, Math.min(1, audioLevel));
  }, [audioLevel]);

  useEffect(() => {
    pulseRef.current = pulseEnabled;
  }, [pulseEnabled]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let rotY = 0;
    let rotX = 0.22;

    // Smoothly damped visual parameters
    let smoothLevel = 0;
    let smoothRadiusMul = 1;
    let smoothDotScale = 1;
    let smoothBaseAlpha = 0.42;
    let smoothSpeedY = 0.18;
    let smoothSpread = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const currentState = stateRef.current;
      const targetLevel = audioRef.current;
      const pulse = pulseRef.current;
      const isDark = themeRef.current === 'black';

      const damp = 1 - Math.exp(-dt * 9.5);
      smoothLevel += (targetLevel - smoothLevel) * (1 - Math.exp(-dt * 14));

      let targetRadiusMul = 1;
      let targetDotScale = 1;
      let targetBaseAlpha = 0.42;
      let targetSpeedY = 0.16;
      let targetSpread = 0;

      if (currentState === 'standby') {
        const breathe = pulse ? Math.sin(elapsed * 1.35) * 0.025 : 0;
        targetRadiusMul = 1 + breathe;
        targetDotScale = 0.96;
        targetBaseAlpha = 0.42;
        targetSpeedY = 0.18;
        targetSpread = 0;
      } else if (currentState === 'listening') {
        targetRadiusMul = 1 + (pulse ? 0.03 + smoothLevel * 0.12 : smoothLevel * 0.08);
        targetDotScale = 1.02 + smoothLevel * 0.25;
        targetBaseAlpha = 0.78 + smoothLevel * 0.22;
        targetSpeedY = 0.42 + smoothLevel * 0.35;
        targetSpread = smoothLevel * 0.22;
      } else if (currentState === 'thinking') {
        targetRadiusMul = pulse ? 0.93 + Math.sin(elapsed * 3.8) * 0.02 : 0.94;
        targetDotScale = 0.72;
        targetBaseAlpha = 0.82;
        targetSpeedY = 1.65;
        targetSpread = 0;
      } else {
        // speaking
        targetRadiusMul = 1 + (pulse ? smoothLevel * 0.26 + 0.02 * Math.sin(elapsed * 4.5) : smoothLevel * 0.18);
        targetDotScale = 1.05 + (pulse ? smoothLevel * 0.58 : smoothLevel * 0.35);
        targetBaseAlpha = 0.92 + smoothLevel * 0.08;
        targetSpeedY = 0.52 + smoothLevel * 0.42;
        targetSpread = smoothLevel * 0.1;
      }

      smoothRadiusMul += (targetRadiusMul - smoothRadiusMul) * damp;
      smoothDotScale += (targetDotScale - smoothDotScale) * damp;
      smoothBaseAlpha += (targetBaseAlpha - smoothBaseAlpha) * damp;
      smoothSpeedY += (targetSpeedY - smoothSpeedY) * damp;
      smoothSpread += (targetSpread - smoothSpread) * damp;

      rotY += smoothSpeedY * dt;
      rotX = 0.22 + Math.sin(elapsed * 0.45) * 0.12;

      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const width = canvas.width;
      const height = canvas.height;
      const cx = width * 0.5;
      const cy = height * 0.5;
      const baseRadius = Math.min(width, height) * 0.31;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      ctx.clearRect(0, 0, width, height);

      const dotColor = isDark ? '255, 255, 255' : '0, 0, 0';

      for (let i = 0; i < SPHERE_POINTS.length; i++) {
        const pt = SPHERE_POINTS[i];
        const x1 = pt.x * cosY + pt.z * sinY;
        const z1 = -pt.x * sinY + pt.z * cosY;
        const y2 = pt.y * cosX - z1 * sinX;
        const z2 = pt.y * sinX + z1 * cosX;

        const radialWave =
          smoothSpread > 0.001
            ? 1 + smoothSpread * (0.55 + 0.45 * Math.sin(elapsed * 7.5 + pt.phase))
            : 1;

        const radius = baseRadius * smoothRadiusMul * radialWave;
        const perspective = 2.8 / (2.8 - z2 * 0.6);

        const px = cx + x1 * radius * perspective;
        const py = cy + y2 * radius * perspective;

        // Normalize depth from [-1, 1] -> [0, 1]
        const depth = Math.max(0, Math.min(1, (z2 + 1) * 0.5));
        const dotRadius = (0.85 + depth * 1.45) * dpr * smoothDotScale * (0.85 + perspective * 0.15);
        const alpha = Math.max(0.08, Math.min(1, smoothBaseAlpha * (0.22 + depth * 0.78)));

        ctx.fillStyle = `rgba(${dotColor}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="relative flex items-center justify-center w-[min(76vw,340px)] aspect-square cursor-pointer bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--ultron-fg)] rounded-full"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block pointer-events-none"
      />
    </button>
  );
}
