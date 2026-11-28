import type { ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import type * as THREE from 'three';

export interface ARSceneCanvasProps {
  children: ReactNode;
  transparentBackground: boolean;
  onRendererReady: (gl: THREE.WebGLRenderer) => void;
}

/**
 * Shared R3F rendering surface decoupled from specific AR tracking modules.
 * Model AR, World AR (WebXR or fallback), and Object Tracking 3D layers
 * all render through this single WebGL2 canvas without rendering rewrites.
 */
export function ARSceneCanvas({
  children,
  transparentBackground,
  onRendererReady,
}: ARSceneCanvasProps) {
  return (
    <div className="canvas-wrapper">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [2.1, 1.65, 2.45], fov: 46, near: 0.05, far: 50 }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        }}
        onCreated={({ gl }) => {
          gl.xr.enabled = true;
          onRendererReady(gl);
        }}
      >
        {!transparentBackground && <color attach="background" args={['#0b1020']} />}
        {children}
      </Canvas>
    </div>
  );
}
