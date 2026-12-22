import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, OrbitControls } from '@react-three/drei';
import { Temporal } from 'temporal-polyfill';
import { type Axis, type Move, RubiksCubeGLTF } from './components/RubiksCubeGLTF';
import { ReloadPrompt } from './components/ReloadPrompt';

const FACE_BUTTONS: { label: string; move: Move; prime: Move }[] = [
  {
    label: 'U',
    move: { axis: 'y', layer: 1, dir: -1 },
    prime: { axis: 'y', layer: 1, dir: 1 },
  },
  {
    label: 'D',
    move: { axis: 'y', layer: -1, dir: 1 },
    prime: { axis: 'y', layer: -1, dir: -1 },
  },
  {
    label: 'L',
    move: { axis: 'x', layer: -1, dir: 1 },
    prime: { axis: 'x', layer: -1, dir: -1 },
  },
  {
    label: 'R',
    move: { axis: 'x', layer: 1, dir: -1 },
    prime: { axis: 'x', layer: 1, dir: 1 },
  },
  {
    label: 'F',
    move: { axis: 'z', layer: 1, dir: -1 },
    prime: { axis: 'z', layer: 1, dir: 1 },
  },
  {
    label: 'B',
    move: { axis: 'z', layer: -1, dir: 1 },
    prime: { axis: 'z', layer: -1, dir: -1 },
  },
  {
    label: 'M',
    move: { axis: 'x', layer: 0, dir: 1 },
    prime: { axis: 'x', layer: 0, dir: -1 },
  },
  {
    label: 'E',
    move: { axis: 'y', layer: 0, dir: 1 },
    prime: { axis: 'y', layer: 0, dir: -1 },
  },
  {
    label: 'S',
    move: { axis: 'z', layer: 0, dir: -1 },
    prime: { axis: 'z', layer: 0, dir: 1 },
  },
];

export default function App() {
  const queueRef = useRef<Move[]>([]);
  // const [, setTick] = useState(0);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const enqueueMove = (move: Move) => {
    queueRef.current.push(move);
    // setTick((t) => t + 1);
  };

  const scramble = () => {
    const axes: Axis[] = ['x', 'y', 'z'];
    const layers: (-1 | 0 | 1)[] = [-1, 0, 1];
    const dirs: (1 | -1)[] = [1, -1];
    for (let i = 0; i < 20; i++) {
      enqueueMove({
        axis: axes[Math.floor(Math.random() * 3)],
        layer: layers[Math.floor(Math.random() * 3)],
        dir: dirs[Math.floor(Math.random() * 2)],
      });
    }
  };

  const resetCube = () => {
    const response = window.confirm('Are you sure you want to start over?\n\nThis counts as failing to solve the cube.');
    if (response) setResetSignal((s) => s + 1);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Close the About dialog if open
      if (e.key === 'Escape' && isAboutOpen) {
        setIsAboutOpen(false);
        return;
      }
      if (isAboutOpen) return;

      const inv = e.shiftKey ? -1 : 1;
      const keyMap: Record<string, Move> = {
        u: { axis: 'y', layer: 1, dir: (-1 * inv) as 1 | -1 },
        d: { axis: 'y', layer: -1, dir: (1 * inv) as 1 | -1 },
        r: { axis: 'x', layer: 1, dir: (-1 * inv) as 1 | -1 },
        l: { axis: 'x', layer: -1, dir: (1 * inv) as 1 | -1 },
        f: { axis: 'z', layer: 1, dir: (-1 * inv) as 1 | -1 },
        b: { axis: 'z', layer: -1, dir: (1 * inv) as 1 | -1 },
        m: { axis: 'x', layer: 0, dir: (1 * inv) as 1 | -1 },
        e: { axis: 'y', layer: 0, dir: (1 * inv) as 1 | -1 },
        s: { axis: 'z', layer: 0, dir: (-1 * inv) as 1 | -1 },
      };

      const move = keyMap[e.key.toLowerCase()];
      if (move) enqueueMove(move);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAboutOpen]);

  return (
    <div className="relative min-h-dvh h-dvh w-full overflow-hidden bg-radial from-slate-800 via-slate-900 to-slate-950 select-none">
      <Canvas camera={{ position: [14, 11.5, 14], fov: 35 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[6, 10, 7]} intensity={1.5} />
        <Environment preset="city" />

        <Suspense fallback={null}>
          <group position={[0, 0.45, 0]}>
            <RubiksCubeGLTF queueRef={queueRef} resetSignal={resetSignal} />
          </group>
        </Suspense>

        <OrbitControls
          makeDefault
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.8}
          minDistance={7}
          maxDistance={22}
        />
      </Canvas>

      {/* Header */}
      <header className="pointer-events-none absolute inset-x-0 top-6 left-6 z-10 flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center justify-center text-slate-100">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" version="1.1" xmlns="http://www.w3.org/2000/svg">
              <title>Rubik&apos; Cube</title>
              <rect x="0" y="0" width="8" height="8" rx="2" />
              <rect x="8" y="0" width="8" height="8" rx="2" />
              <rect x="16" y="0" width="8" height="8" rx="2" />
              <rect x="0" y="8" width="8" height="8" rx="2" />
              <rect x="8" y="8" width="8" height="8" rx="2" />
              <rect x="16" y="8" width="8" height="8" rx="2" />
              <rect x="0" y="16" width="8" height="8" rx="2" />
              <rect x="8" y="16" width="8" height="8" rx="2" />
              <rect x="16" y="16" width="8" height="8" rx="2" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-wider text-slate-100 uppercase">
              Rubik&apos;s Cube
            </h1>
            <p className="text-xs text-slate-400">
              Drag to orbit &bull; Scroll to zoom
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsAboutOpen(true)}
          aria-label="About this app"
          className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/75 px-3.5 py-2 text-xs font-medium text-slate-200 shadow-lg backdrop-blur-md cursor-pointer motion-safe:transition hover:border-white/20 hover:bg-slate-800/90 hover:text-white active:scale-95"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full border border-slate-400/50 text-[10px] font-bold text-slate-300">
            ?
          </span>
          About
        </button>
      </header>

      {/* Bottom controls */}
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3">
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-slate-900/75 p-2.5 shadow-2xl backdrop-blur-md">
          {/* Clockwise & Counter-Clockwise Face Buttons */}
          <div className="flex items-center gap-1.5">
            {FACE_BUTTONS.map(({ label, move, prime }) => (
              <div
                key={label}
                className="flex overflow-hidden rounded-xl border border-white/10 bg-slate-800/80"
              >
                <button
                  onClick={() => enqueueMove(move)}
                  title={`Turn ${label} clockwise`}
                  className="px-3 py-2 text-xs font-semibold text-slate-100 cursor-pointer motion-safe:transition hover:bg-white/15 active:scale-95"
                >
                  {label}
                </button>
                <button
                  onClick={() => enqueueMove(prime)}
                  title={`Turn ${label}' counter-clockwise`}
                  className="border-l border-white/10 px-2.5 py-2 text-xs font-medium text-slate-400 cursor-pointer motion-safe:transition hover:bg-white/15 hover:text-slate-100 active:scale-95"
                >
                  {label}&apos;
                </button>
              </div>
            ))}
          </div>

          <div className="mx-1 hidden h-7 w-px bg-white/10 sm:block" />

          {/* Scramble action */}
          <button
            onClick={scramble}
            className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 cursor-pointer motion-safe:transition hover:bg-indigo-400 active:scale-95"
          >
            Scramble
          </button>

          {/* Reset button */}
          <button
            onClick={resetCube}
            className="rounded-xl border border-white/10 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 not-disabled:cursor-pointer motion-safe:transition hover:bg-white/15 hover:text-white active:scale-95"
          >
            Reset
          </button>
        </div>

        {/* Keyboard shortcut hint */}
        <p className="hidden text-[11px] text-slate-400 sm:block">
          Keys:{' '}
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-slate-200">
            U D L R F B M E S
          </kbd>{' '}
          &bull; Hold{' '}
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-slate-200">
            Shift
          </kbd>{' '}
          for prime (&apos;)
        </p>
      </div>

      {/* Reload prompt */}
      <ReloadPrompt />

      {/* About dialog */}
      {isAboutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-dialog-title"
          onClick={() => setIsAboutOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 text-slate-200 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="about-dialog-title"
                  className="text-base font-semibold text-white"
                >
                  About this application
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  For Trey. I wish him good fortune this season and the future.
                </p>
                <p className="mt-1 text-[10px] italic text-slate-400 opacity-80">
                  &copy; {Temporal.Now.plainDateISO().year} Ashley Barnes. All rights reserved. I did not invent the Rubik's cube.
                </p>
              </div>
              <button
                onClick={() => setIsAboutOpen(false)}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-slate-400 motion-safe:transition hover:bg-white/10 hover:text-white"
              >
                &#x2715;
              </button>
            </div>

            <div className="mt-4 space-y-3 border-t border-white/10 pt-4 text-xs leading-relaxed text-slate-300">
              <div>
                <h3 className="mb-1.5 font-semibold text-slate-100">Controls</h3>
                <ul className="space-y-1 text-slate-400">
                  <li>
                    <span className="text-slate-200">Orbit / Zoom:</span> Click and drag anywhere on the background, or scroll.
                  </li>
                  <li>
                    <span className="text-slate-200">Face Turns:</span> Click any notation button (<code className="text-slate-200">U D L R F B M E S</code>) or press its matching key.
                  </li>
                  <li>
                    <span className="text-slate-200">Prime Turns (&apos;):</span> Click the prime half of a button or hold <kbd className="rounded bg-white/10 px-1 py-0.5 text-slate-200">Shift</kbd> + key.
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setIsAboutOpen(false)}
                className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white motion-safe:transition hover:bg-indigo-400 active:scale-95"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
