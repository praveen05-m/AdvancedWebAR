export interface SceneLightingProps {
  enableShadows?: boolean;
}

export function SceneLighting({ enableShadows = true }: SceneLightingProps) {
  return (
    <>
      <hemisphereLight args={['#dbeafe', '#1e293b', 0.9]} />
      <directionalLight
        position={[3.5, 6, 3.5]}
        intensity={1.6}
        color="#ffffff"
        castShadow={enableShadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.0005}
      />
      <pointLight position={[-3, 2.5, -2.5]} intensity={0.65} color="#38bdf8" />
    </>
  );
}
