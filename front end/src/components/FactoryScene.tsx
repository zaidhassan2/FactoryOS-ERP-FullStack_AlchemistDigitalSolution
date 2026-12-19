"use client";

import { useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import { FactoryModel } from "./FactoryModel";
import type { NodeId } from "./ProceduralFactory";

interface FactorySceneProps {
  hasCustomModel: boolean;
  activeNode: NodeId | null;
  hoveredNode: NodeId | null;
  onHoverNode: (id: NodeId | null) => void;
  paused: boolean;
  lowPower: boolean;
  reducedMotion: boolean;
  onContextLost: () => void;
}

const BASE_CAM_POS = new THREE.Vector3(12.2, 9.6, 12.2);
const BASE_TARGET = new THREE.Vector3(0.05, 1.55, -0.05);

function IsometricCameraFraming() {
  const { camera, size } = useThree();

  // Frame compact diorama nicely with generous headroom for smoke plumes across all 360° angles
  useEffect(() => {
    const zoomByWidth = (size.width * 0.78) / 9.5;
    const zoomByHeight = (size.height * 0.92) / 10.6;
    const zoom = THREE.MathUtils.clamp(Math.min(zoomByWidth, zoomByHeight), 34, 62);
    camera.zoom = zoom;
    camera.position.copy(BASE_CAM_POS);
    camera.lookAt(BASE_TARGET);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
}

export default function FactoryScene({
  hasCustomModel,
  activeNode,
  hoveredNode,
  onHoverNode,
  paused,
  lowPower,
  reducedMotion,
  onContextLost,
}: FactorySceneProps) {
  const [canvasReady, setCanvasReady] = useState(false);
  const smokeParticles = lowPower ? 28 : 80;

  return (
    <div
      className={`h-full w-full cursor-grab transition-opacity duration-700 active:cursor-grabbing ${
        canvasReady ? "opacity-100" : "opacity-0"
      }`}
    >
      <Canvas
        orthographic
        shadows="soft"
        dpr={[1, 1.5]}
        frameloop={paused ? "never" : "always"}
        camera={{ position: [12.2, 9.6, 12.2], zoom: 50, near: 0.1, far: 100 }}
        gl={{
          antialias: !lowPower,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.3,
        }}
        onCreated={({ gl }) => {
          setCanvasReady(true);
          gl.setClearColor(0x000000, 0);
          const el = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            onContextLost();
          };
          el.addEventListener("webglcontextlost", handleLost, false);
        }}
      >
        {/* Balanced lighting rig so every side reads clearly during 360° rotation */}
        <hemisphereLight args={["#6F8FB8", "#0B1220", 0.95]} />
        <directionalLight
          position={[-9, 14, 10]}
          color="#AFC8FF"
          intensity={2.2}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={7}
          shadow-camera-bottom={-6}
          shadow-bias={-0.0005}
        />
        <directionalLight position={[8, 7, -11]} color="#4DE1E1" intensity={1.35} />

        <IsometricCameraFraming />

        {/* Full 360° continuous auto-rotation + drag-to-orbit */}
        <OrbitControls
          makeDefault
          target={[BASE_TARGET.x, BASE_TARGET.y, BASE_TARGET.z]}
          enableZoom={false}
          enablePan={false}
          enableRotate
          enableDamping
          dampingFactor={0.05}
          autoRotate={!reducedMotion && !paused}
          autoRotateSpeed={1.1}
          minPolarAngle={Math.PI * 0.22}
          maxPolarAngle={Math.PI * 0.44}
        />

        <FactoryModel
          hasCustomModel={hasCustomModel}
          activeNode={activeNode}
          hoveredNode={hoveredNode}
          onHoverNode={onHoverNode}
          reducedMotion={reducedMotion}
          smokeParticles={smokeParticles}
        />

        <ContactShadows
          position={[0, -0.72, 0]}
          opacity={0.48}
          scale={11}
          blur={2.2}
          far={4.5}
          color="#02050a"
        />

        {!lowPower && !reducedMotion && (
          <EffectComposer multisampling={0} frameBufferType={THREE.HalfFloatType}>
            <Bloom
              mipmapBlur
              luminanceThreshold={0.75}
              intensity={0.85}
              radius={0.55}
            />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
