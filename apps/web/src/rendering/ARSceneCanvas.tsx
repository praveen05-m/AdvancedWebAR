import { useEffect, type ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface ARSceneCanvasProps {
  children: ReactNode;
  transparentBackground: boolean;
  onRendererReady: (gl: THREE.WebGLRenderer, scene: THREE.Scene) => void;
}

const STAGE_BG_COLOR = new THREE.Color('#0b1020');

function CanvasBackgroundController({
  transparentBackground,
}: {
  transparentBackground: boolean;
}) {
  const { gl, scene } = useThree();

  useEffect(() => {
    if (transparentBackground) {
      scene.background = null;
      gl.setClearColor(0x000000, 0);
    } else {
      scene.background = STAGE_BG_COLOR;
      gl.setClearColor(STAGE_BG_COLOR, 1);
    }
  }, [transparentBackground, gl, scene]);

  return null;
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
          xrCompatible: true,
        } as unknown as Record<string, unknown>}
        onCreated={({ gl, scene }) => {
          gl.xr.enabled = true;
          onRendererReady(gl, scene);
        }}
      >
        <CanvasBackgroundController
          transparentBackground={transparentBackground}
        />
        {children}
      </Canvas>
    </div>
  );
}
