"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ChimneySmoke, type StackConfig } from "./ChimneySmoke";

export type NodeId = "tank" | "foundry" | "assembly" | "control";

export const PLANT_GROUP_Y = -0.55;

export const PLANT_ANCHORS: Record<"tank" | "foundry" | "assembly", [number, number, number]> = {
  tank: [-1.55, 2.0 + PLANT_GROUP_Y, -1.78],
  foundry: [1.95, 1.25 + PLANT_GROUP_Y, 0.55],
  assembly: [-1.85, 0.72 + PLANT_GROUP_Y, 1.5],
};

// Three tall slim smokestacks — clearly spaced in isometric view with ratios 1.00 / 0.88 / 0.95
const FOUNDRY_ROOF_Y = 1.48;
export const FOUNDRY_STACKS: StackConfig[] = [
  {
    id: "stack-tall",
    position: [1.48, FOUNDRY_ROOF_Y + 2.94, -0.68],
    stackHeight: 2.9,
    rimRadius: 0.16,
    seed: 101,
    speed: 1.0,
    scaleFactor: 1.06,
  },
  {
    id: "stack-short",
    position: [2.02, FOUNDRY_ROOF_Y + 2.59, -0.18],
    stackHeight: 2.55,
    rimRadius: 0.15,
    seed: 207,
    speed: 1.18,
    scaleFactor: 0.95,
  },
  {
    id: "stack-mid",
    position: [2.52, FOUNDRY_ROOF_Y + 2.79, 0.34],
    stackHeight: 2.75,
    rimRadius: 0.155,
    seed: 313,
    speed: 0.88,
    scaleFactor: 1.0,
  },
];

const ENERGY_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ENERGY_FRAGMENT = `
  uniform float uProgress;
  uniform float uTime;
  uniform float uPhase;
  uniform float uHighlight;
  uniform vec3 uBaseColor;
  uniform vec3 uPulseColor;
  varying vec2 vUv;

  void main() {
    float x = vUv.x;
    if (x > uProgress) discard;

    float edgeFade = smoothstep(uProgress, max(0.0, uProgress - 0.08), x);
    float drawTip = smoothstep(0.08, 0.0, abs(x - uProgress)) * step(uProgress, 0.99);

    float pulsePos = fract(uTime * 0.44 + uPhase);
    float dist = min(abs(x - pulsePos), 1.0 - abs(x - pulsePos));
    float pulse = exp(-dist * dist * 40.0);

    float center = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float core = pow(max(0.0, center), 1.4);

    vec3 col = mix(uBaseColor, uPulseColor, clamp(pulse * 0.95 + drawTip * 0.9 + uHighlight * 0.35, 0.0, 1.0));
    float intensity = (0.85 + core * 0.65 + pulse * 1.2 + drawTip * 1.35 + uHighlight * 0.55) * edgeFade;
    gl_FragColor = vec4(col * intensity, 0.96 * edgeFade);
  }
`;

function EnergyConduit({
  points,
  phase,
  radius = 0.068,
  highlighted = false,
  reducedMotion,
}: {
  points: [number, number, number][];
  phase: number;
  radius?: number;
  highlighted?: boolean;
  reducedMotion: boolean;
}) {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  const startRef = useRef(0);

  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
      false,
      "catmullrom",
      0.08,
    );
    return new THREE.TubeGeometry(curve, 64, radius, 8, false);
  }, [points, radius]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: reducedMotion ? 1.0 : 0.0 },
        uTime: { value: 0.0 },
        uPhase: { value: phase },
        uHighlight: { value: 0.0 },
        uBaseColor: { value: new THREE.Color("#22E5E5") },
        uPulseColor: { value: new THREE.Color("#c8ffff") },
      },
      vertexShader: ENERGY_VERTEX,
      fragmentShader: ENERGY_FRAGMENT,
      transparent: true,
      depthWrite: true,
      toneMapped: false,
    });
  }, [phase, reducedMotion]);

  useEffect(() => {
    matRef.current = material;
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    const m = matRef.current;
    if (!m) return;
    if (reducedMotion) {
      m.uniforms.uProgress.value = 1.0;
      m.uniforms.uHighlight.value = highlighted ? 1.0 : 0.0;
      return;
    }
    startRef.current += Math.min(delta, 0.05);
    const drawRaw = Math.min(1.0, startRef.current / 1.5);
    const eased = 1 - Math.pow(1 - drawRaw, 3);
    m.uniforms.uProgress.value = eased;
    m.uniforms.uTime.value = startRef.current;
    m.uniforms.uHighlight.value = THREE.MathUtils.lerp(
      m.uniforms.uHighlight.value,
      highlighted ? 1.0 : 0.0,
      0.1,
    );
  });

  return <mesh geometry={geometry} material={material} />;
}

function LimeNode({
  id,
  position,
  phase = 0,
  active,
  hovered,
  onHover,
  reducedMotion,
}: {
  id: NodeId;
  position: [number, number, number];
  phase?: number;
  active: boolean;
  hovered: boolean;
  onHover: (id: NodeId | null) => void;
  reducedMotion: boolean;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const clockRef = useRef(0);

  useFrame((_, delta) => {
    if (!ringRef.current || !coreRef.current) return;
    if (reducedMotion) {
      ringRef.current.scale.setScalar(active || hovered ? 1.18 : 1.0);
      return;
    }
    clockRef.current += Math.min(delta, 0.05);
    // Soft pulse scale 1 to 1.25 over 2 s
    const wave = 0.5 + 0.5 * Math.sin(clockRef.current * Math.PI + phase);
    const boost = active || hovered ? 0.14 : 0;
    ringRef.current.scale.setScalar(1.0 + wave * 0.25 + boost);
    coreRef.current.scale.setScalar(1.0 + wave * 0.1 + boost * 0.45);
  });

  const emissiveIntensity = active || hovered ? 1.45 : 1.1;

  return (
    <group
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
        onHover(id);
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
        onHover(null);
      }}
    >
      <mesh visible={false}>
        <sphereGeometry args={[0.38, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <torusGeometry args={[0.21, 0.038, 12, 32]} />
        <meshStandardMaterial
          color="#7cd617"
          emissive="#A3E635"
          emissiveIntensity={emissiveIntensity}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.28, 24]} />
        <meshBasicMaterial
          color="#A3E635"
          transparent
          opacity={active || hovered ? 0.34 : 0.2}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={coreRef} position={[0, 0.08, 0]}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshStandardMaterial
          color="#b8f552"
          emissive="#84cc16"
          emissiveIntensity={emissiveIntensity + 0.15}
          roughness={0.1}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function Smokestack({
  x,
  z,
  height,
  baseRadius,
  topRadius,
}: {
  x: number;
  z: number;
  height: number;
  baseRadius: number;
  topRadius: number;
}) {
  return (
    <group position={[x, FOUNDRY_ROOF_Y, z]}>
      {/* Base flange collar */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[baseRadius * 1.32, baseRadius * 1.48, 0.16, 20]} />
        <meshStandardMaterial color="#516070" metalness={0.42} roughness={0.48} />
      </mesh>
      {/* Main tall slim light steel-grey stack */}
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[topRadius, baseRadius, height, 24]} />
        <meshStandardMaterial color="#95a1af" metalness={0.36} roughness={0.48} />
      </mesh>
      {/* Mid reinforcement ring */}
      <mesh position={[0, height * 0.56, 0]}>
        <cylinderGeometry args={[topRadius * 1.15, topRadius * 1.15, 0.06, 24]} />
        <meshStandardMaterial color="#677586" metalness={0.42} roughness={0.44} />
      </mesh>
      {/* Thin darker band right below the top rim */}
      <mesh position={[0, height - 0.19, 0]}>
        <cylinderGeometry args={[topRadius * 1.07, topRadius * 1.07, 0.1, 24]} />
        <meshStandardMaterial color="#343f4d" metalness={0.45} roughness={0.45} />
      </mesh>
      {/* Wider flanged rim at top */}
      <mesh position={[0, height - 0.05, 0]} castShadow>
        <cylinderGeometry args={[topRadius * 1.36, topRadius * 1.14, 0.14, 24]} />
        <meshStandardMaterial color="#b2bdc9" metalness={0.38} roughness={0.4} />
      </mesh>
      {/* Dark interior bore */}
      <mesh position={[0, height + 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[topRadius * 0.92, 20]} />
        <meshBasicMaterial color="#101826" />
      </mesh>
    </group>
  );
}

function LowPolyTree({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.048, 0.24, 7]} />
        <meshStandardMaterial color="#403730" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow>
        <coneGeometry args={[0.2, 0.36, 8]} />
        <meshStandardMaterial color="#2a4c50" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.56, 0]} castShadow>
        <coneGeometry args={[0.15, 0.29, 8]} />
        <meshStandardMaterial color="#366266" roughness={0.8} />
      </mesh>
    </group>
  );
}

function SmallTank({
  position,
  height = 0.62,
  radius = 0.2,
}: {
  position: [number, number, number];
  height?: number;
  radius?: number;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.035, 0]} receiveShadow>
        <cylinderGeometry args={[radius * 1.12, radius * 1.16, 0.07, 14]} />
        <meshStandardMaterial color="#404c5b" roughness={0.62} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.07 + height / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, height, 18]} />
        <meshStandardMaterial color="#7e8b9a" metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.07 + height + 0.025, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.86, radius * 1.04, 0.06, 18]} />
        <meshStandardMaterial color="#9aa6b4" metalness={0.42} roughness={0.42} />
      </mesh>
    </group>
  );
}

function RooftopFan({
  position,
  radius = 0.14,
}: {
  position: [number, number, number];
  radius?: number;
}) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.08, 0.12, 16]} />
        <meshStandardMaterial color="#5E6B7A" metalness={0.38} roughness={0.48} />
      </mesh>
      <mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius * 0.72, 16]} />
        <meshStandardMaterial color="#253142" roughness={0.78} />
      </mesh>
    </group>
  );
}

/**
 * Shared emissive overlays (conduits, lime nodes, and smoke plumes).
 * Rendered on top of both the procedural plant and an optional custom factory.glb.
 */
export function PlantOverlays({
  activeNode,
  hoveredNode,
  onHoverNode,
  reducedMotion,
  smokeParticles,
}: {
  activeNode: NodeId | null;
  hoveredNode: NodeId | null;
  onHoverNode: (node: NodeId | null) => void;
  reducedMotion: boolean;
  smokeParticles: number;
}) {
  const highlighted = (id: NodeId) => activeNode === id || hoveredNode === id;

  return (
    <group name="factoryos-overlays">
      {/* Energy conduits: Glass Tank → Foundry, Foundry → Control, Control → Assembly */}
      <EnergyConduit
        points={[
          [-1.12, 0.26, -1.18],
          [-0.22, 0.26, -0.92],
          [0.75, 0.26, -0.72],
          [1.3, 0.26, -0.58],
        ]}
        phase={0.0}
        radius={0.072}
        highlighted={highlighted("tank") || highlighted("foundry")}
        reducedMotion={reducedMotion}
      />
      <EnergyConduit
        points={[
          [1.22, 0.26, -0.18],
          [0.88, 0.26, -0.06],
          [0.52, 0.26, 0.1],
        ]}
        phase={0.32}
        radius={0.078}
        highlighted={highlighted("foundry") || highlighted("control")}
        reducedMotion={reducedMotion}
      />
      <EnergyConduit
        points={[
          [1.22, 0.26, 0.06],
          [0.9, 0.26, 0.16],
          [0.52, 0.26, 0.28],
        ]}
        phase={0.4}
        radius={0.056}
        highlighted={highlighted("foundry") || highlighted("control")}
        reducedMotion={reducedMotion}
      />
      <EnergyConduit
        points={[
          [-0.78, 0.26, 0.34],
          [-1.08, 0.26, 0.34],
          [-1.32, 0.26, 0.34],
        ]}
        phase={0.62}
        radius={0.078}
        highlighted={highlighted("assembly") || highlighted("control")}
        reducedMotion={reducedMotion}
      />
      {/* Bright front-side feeder conduit visibly connecting Control → Front Node */}
      <EnergyConduit
        points={[
          [0.24, 0.26, 0.88],
          [0.58, 0.26, 1.28],
          [0.9, 0.26, 1.62],
          [1.12, 0.26, 1.88],
        ]}
        phase={0.82}
        radius={0.072}
        highlighted={highlighted("assembly")}
        reducedMotion={reducedMotion}
      />

      {/* Four softly pulsing lime-green ring nodes (#A3E635) */}
      <LimeNode
        id="tank"
        position={[-1.12, 0.18, -1.18]}
        phase={0}
        active={activeNode === "tank"}
        hovered={hoveredNode === "tank"}
        onHover={onHoverNode}
        reducedMotion={reducedMotion}
      />
      <LimeNode
        id="foundry"
        position={[2.35, 0.18, -1.12]}
        phase={1.1}
        active={activeNode === "foundry"}
        hovered={hoveredNode === "foundry"}
        onHover={onHoverNode}
        reducedMotion={reducedMotion}
      />
      <LimeNode
        id="assembly"
        position={[1.12, 0.18, 1.88]}
        phase={2.2}
        active={activeNode === "assembly"}
        hovered={hoveredNode === "assembly"}
        onHover={onHoverNode}
        reducedMotion={reducedMotion}
      />
      <LimeNode
        id="control"
        position={[0.78, 0.18, -0.24]}
        phase={3.1}
        active={activeNode === "control"}
        hovered={hoveredNode === "control"}
        onHover={onHoverNode}
        reducedMotion={reducedMotion}
      />

      {/* Volumetric smoke plumes from all three stacks */}
      <ChimneySmoke
        stacks={FOUNDRY_STACKS}
        particlesPerStack={smokeParticles}
        reducedMotion={reducedMotion}
      />
    </group>
  );
}

export function ProceduralFactoryGeometry() {
  const slabSize = 6.7;
  const deckHeight = 0.32;

  return (
    <group name="factoryos-procedural-buildings">
      {/* Compact diorama ground slab (#0F1726) with thin glowing cyan rim */}
      <mesh position={[0, 0, 0]} receiveShadow castShadow>
        <boxGeometry args={[slabSize, deckHeight, slabSize]} />
        <meshStandardMaterial color="#0F1726" metalness={0.32} roughness={0.62} />
      </mesh>
      <mesh position={[0, -deckHeight / 2 - 0.1, 0]} receiveShadow>
        <boxGeometry args={[slabSize + 0.18, 0.2, slabSize + 0.18]} />
        <meshStandardMaterial color="#0a111d" metalness={0.38} roughness={0.68} />
      </mesh>

      {/* Thin glowing cyan edge line around slab perimeter */}
      {[
        {
          pos: [0, deckHeight / 2 + 0.01, slabSize / 2] as [number, number, number],
          size: [slabSize, 0.032, 0.038] as [number, number, number],
        },
        {
          pos: [0, deckHeight / 2 + 0.01, -slabSize / 2] as [number, number, number],
          size: [slabSize, 0.032, 0.038] as [number, number, number],
        },
        {
          pos: [slabSize / 2, deckHeight / 2 + 0.01, 0] as [number, number, number],
          size: [0.038, 0.032, slabSize] as [number, number, number],
        },
        {
          pos: [-slabSize / 2, deckHeight / 2 + 0.01, 0] as [number, number, number],
          size: [0.038, 0.032, slabSize] as [number, number, number],
        },
      ].map((edge, idx) => (
        <mesh key={idx} position={edge.pos}>
          <boxGeometry args={edge.size} />
          <meshStandardMaterial
            color="#22E5E5"
            emissive="#22E5E5"
            emissiveIntensity={1.25}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Lighter road lanes (#1E2B3F) + tiny edge marker dots */}
      <group position={[0, deckHeight / 2 + 0.01, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.1, 0, 0.3]} receiveShadow>
          <planeGeometry args={[6.4, 0.68]} />
          <meshStandardMaterial color="#1E2B3F" roughness={0.82} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.42, 0, 0]} receiveShadow>
          <planeGeometry args={[0.72, 6.4]} />
          <meshStandardMaterial color="#1E2B3F" roughness={0.82} />
        </mesh>
        {[
          [-2.8, 0.018, 0.62],
          [-1.7, 0.018, 0.62],
          [0.78, 0.018, 1.05],
          [0.78, 0.018, 2.0],
          [1.65, 0.018, 0.62],
          [2.65, 0.018, 0.62],
        ].map((pos, i) => (
          <mesh key={i} position={pos as [number, number, number]}>
            <sphereGeometry args={[0.03, 8, 8]} />
            <meshBasicMaterial color={i % 2 === 0 ? "#22E5E5" : "#FFB347"} />
          </mesh>
        ))}
      </group>

      {/* ==================== TOP-LEFT: CYAN GLASS STORAGE TANK & SILO ==================== */}
      <group position={[-1.55, deckHeight / 2, -1.78]}>
        <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.72, 0.78, 0.14, 24]} />
          <meshStandardMaterial color="#465363" roughness={0.6} metalness={0.35} />
        </mesh>
        {/* Glowing cyan liquid core */}
        <mesh position={[0, 1.24, 0]}>
          <cylinderGeometry args={[0.48, 0.48, 2.15, 32]} />
          <meshStandardMaterial
            color="#22E5E5"
            emissive="#19dce0"
            emissiveIntensity={1.55}
            roughness={0.2}
            transparent
            opacity={0.93}
            toneMapped={false}
          />
        </mesh>
        {/* Translucent outer glass cylinder */}
        <mesh position={[0, 1.38, 0]}>
          <cylinderGeometry args={[0.56, 0.56, 2.52, 32]} />
          <meshPhysicalMaterial
            color="#c3f7fa"
            transparent
            opacity={0.28}
            roughness={0.14}
            metalness={0.08}
            depthWrite={false}
          />
        </mesh>
        {/* Bright liquid meniscus ring */}
        <mesh position={[0, 2.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.49, 0.03, 10, 32]} />
          <meshStandardMaterial
            color="#b8fcff"
            emissive="#22E5E5"
            emissiveIntensity={1.85}
            toneMapped={false}
          />
        </mesh>
        {/* Top metal cap */}
        <mesh position={[0, 2.66, 0]} castShadow>
          <cylinderGeometry args={[0.6, 0.62, 0.13, 28]} />
          <meshStandardMaterial color="#8D99A8" metalness={0.4} roughness={0.42} />
        </mesh>
        <mesh position={[0, 2.78, 0]}>
          <cylinderGeometry args={[0.25, 0.34, 0.12, 20]} />
          <meshStandardMaterial color="#5E6B7A" metalness={0.38} roughness={0.46} />
        </mesh>
        {/* Vertical cage ribs */}
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const angle = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(angle) * 0.57, 1.38, Math.sin(angle) * 0.57]}>
              <boxGeometry args={[0.034, 2.52, 0.034]} />
              <meshStandardMaterial color="#5E6B7A" metalness={0.42} roughness={0.45} />
            </mesh>
          );
        })}
        {/* Cyan tank glow lighting neighboring silo & back-lighting smoke */}
        <pointLight
          position={[0.4, 2.2, 0.4]}
          color="#22E5E5"
          intensity={3.4}
          distance={6.5}
          decay={2}
        />
      </group>

      {/* Slim silver silo beside the cyan tank */}
      <group position={[-0.48, deckHeight / 2, -2.02]}>
        <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.54, 0.58, 0.14, 24]} />
          <meshStandardMaterial color="#465363" roughness={0.6} metalness={0.35} />
        </mesh>
        <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.42, 2.38, 28]} />
          <meshStandardMaterial color="#a4b0be" metalness={0.42} roughness={0.38} />
        </mesh>
        <mesh position={[0, 2.5, 0]} castShadow>
          <sphereGeometry args={[0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#bdc7d4" metalness={0.42} roughness={0.35} />
        </mesh>
        {[0.68, 1.4, 2.1].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[0.445, 0.445, 0.05, 28]} />
            <meshStandardMaterial color="#5E6B7A" metalness={0.42} roughness={0.44} />
          </mesh>
        ))}
      </group>

      {/* Secondary chiller & pipe rack behind */}
      <group position={[0.92, deckHeight / 2, -1.85]}>
        <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.68, 0.76, 1.05]} />
          <meshStandardMaterial color="#5E6B7A" metalness={0.35} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.81, 0]} castShadow>
          <boxGeometry args={[1.76, 0.1, 1.12]} />
          <meshStandardMaterial color="#8D99A8" metalness={0.38} roughness={0.46} />
        </mesh>
        {[-0.22, 0, 0.22].map((dz, i) => (
          <mesh key={i} position={[0, 0.94, dz]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 1.5, 12]} />
            <meshStandardMaterial color="#a4b0be" metalness={0.45} roughness={0.38} />
          </mesh>
        ))}
        <RooftopFan position={[-0.5, 0.92, 0]} radius={0.16} />
        <RooftopFan position={[0.5, 0.92, 0]} radius={0.16} />
      </group>

      {/* ==================== CENTER-RIGHT: MAIN FOUNDRY / POWER PLANT ==================== */}
      <group name="main-foundry">
        {/* Annex turbine/intake hall */}
        <mesh position={[1.18, deckHeight / 2 + 0.46, -0.68]} castShadow receiveShadow>
          <boxGeometry args={[1.1, 0.92, 1.28]} />
          <meshStandardMaterial color="#5E6B7A" metalness={0.35} roughness={0.55} />
        </mesh>
        <mesh position={[1.18, deckHeight / 2 + 0.96, -0.68]} castShadow>
          <boxGeometry args={[1.18, 0.1, 1.36]} />
          <meshStandardMaterial color="#8D99A8" metalness={0.38} roughness={0.46} />
        </mesh>
        <RooftopFan position={[1.12, deckHeight / 2 + 1.07, -0.92]} radius={0.14} />
        <RooftopFan position={[1.12, deckHeight / 2 + 1.07, -0.42]} radius={0.14} />

        {/* Main heavy foundry block */}
        <mesh position={[2.0, deckHeight / 2 + 0.62, -0.15]} castShadow receiveShadow>
          <boxGeometry args={[1.64, 1.24, 1.66]} />
          <meshStandardMaterial color="#5E6B7A" metalness={0.35} roughness={0.55} />
        </mesh>
        {/* Stepped roof deck (#8D99A8) */}
        <mesh position={[2.0, deckHeight / 2 + 1.28, -0.15]} castShadow>
          <boxGeometry args={[1.74, 0.1, 1.76]} />
          <meshStandardMaterial color="#8D99A8" metalness={0.38} roughness={0.46} />
        </mesh>
        <mesh position={[2.0, deckHeight / 2 + 1.4, -0.15]} castShadow>
          <boxGeometry args={[1.28, 0.14, 1.28]} />
          <meshStandardMaterial color="#768494" metalness={0.38} roughness={0.48} />
        </mesh>

        {/* Small glowing teal screen panels */}
        <mesh position={[1.17, deckHeight / 2 + 0.72, -0.02]}>
          <boxGeometry args={[0.04, 0.34, 0.56]} />
          <meshStandardMaterial
            color="#22E5E5"
            emissive="#19dbe0"
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[1.88, deckHeight / 2 + 0.72, 0.69]}>
          <boxGeometry args={[0.56, 0.34, 0.04]} />
          <meshStandardMaterial
            color="#22E5E5"
            emissive="#19dbe0"
            emissiveIntensity={1.55}
            toneMapped={false}
          />
        </mesh>

        {/* Warm-lit lower foundry windows */}
        {[1.48, 1.82, 2.16, 2.5].map((wx, i) => (
          <mesh key={i} position={[wx, deckHeight / 2 + 0.3, 0.69]}>
            <boxGeometry args={[0.2, 0.22, 0.03]} />
            <meshStandardMaterial
              color="#FFE0A3"
              emissive="#FFB347"
              emissiveIntensity={1.5}
              toneMapped={false}
            />
          </mesh>
        ))}
        <pointLight
          position={[2.0, 0.65, 1.15]}
          color="#FFB347"
          intensity={2.4}
          distance={3.8}
          decay={2}
        />

        {/* Rooftop equipment details */}
        <mesh
          position={[1.48, deckHeight / 2 + 1.48, 0.22]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.06, 0.06, 0.72, 12]} />
          <meshStandardMaterial color="#a4b0be" metalness={0.44} roughness={0.4} />
        </mesh>
        <mesh position={[2.5, deckHeight / 2 + 1.48, -0.68]} castShadow>
          <boxGeometry args={[0.38, 0.22, 0.3]} />
          <meshStandardMaterial color="#6e7c8c" metalness={0.38} roughness={0.48} />
        </mesh>

        {/* THREE tall slim smokestacks (1.0 / 0.88 / 0.95 height ratios) */}
        <Smokestack x={1.48} z={-0.68} height={2.9} baseRadius={0.145} topRadius={0.105} />
        <Smokestack x={2.02} z={-0.18} height={2.55} baseRadius={0.135} topRadius={0.098} />
        <Smokestack x={2.52} z={0.34} height={2.75} baseRadius={0.14} topRadius={0.102} />
      </group>

      {/* ==================== CENTER: CONTROL BUILDING WITH GLOWING BLUE SKYLIGHT ==================== */}
      <group position={[-0.18, deckHeight / 2, 0.22]}>
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.28, 0.72, 1.28]} />
          <meshStandardMaterial color="#5E6B7A" metalness={0.35} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.75, 0]} castShadow>
          <boxGeometry args={[1.38, 0.08, 1.38]} />
          <meshStandardMaterial color="#8D99A8" metalness={0.38} roughness={0.46} />
        </mesh>
        {/* Bright glowing blue square skylight */}
        <mesh position={[0, 0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.68, 0.68]} />
          <meshStandardMaterial
            color="#a6ecff"
            emissive="#25b8ff"
            emissiveIntensity={1.95}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.815, 0]}>
          <boxGeometry args={[0.72, 0.025, 0.032]} />
          <meshStandardMaterial color="#374352" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.815, 0]}>
          <boxGeometry args={[0.032, 0.025, 0.72]} />
          <meshStandardMaterial color="#374352" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.4, 0.65]}>
          <boxGeometry args={[0.54, 0.18, 0.03]} />
          <meshStandardMaterial
            color="#7af0f7"
            emissive="#22E5E5"
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </mesh>
        <pointLight
          position={[0, 1.2, 0]}
          color="#38bdf8"
          intensity={2.2}
          distance={3.8}
          decay={2}
        />
      </group>

      {/* ==================== LEFT: ASSEMBLY LINE BUILDING ==================== */}
      <group position={[-1.92, deckHeight / 2, 0.45]}>
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.66, 0.88, 2.28]} />
          <meshStandardMaterial color="#5E6B7A" metalness={0.35} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.91, 0]} castShadow>
          <boxGeometry args={[1.76, 0.09, 2.38]} />
          <meshStandardMaterial color="#8D99A8" metalness={0.38} roughness={0.46} />
        </mesh>
        {/* Rooftop fans & HVAC units */}
        <RooftopFan position={[-0.42, 1.01, -0.68]} radius={0.17} />
        <RooftopFan position={[0.36, 1.01, -0.68]} radius={0.17} />
        <RooftopFan position={[-0.42, 1.01, 0.0]} radius={0.15} />
        <RooftopFan position={[0.36, 1.01, 0.0]} radius={0.15} />
        <RooftopFan position={[-0.42, 1.01, 0.66]} radius={0.14} />
        <RooftopFan position={[0.36, 1.01, 0.66]} radius={0.14} />
        <mesh position={[0, 1.04, -0.34]} castShadow>
          <boxGeometry args={[0.34, 0.18, 0.5]} />
          <meshStandardMaterial color="#6e7c8c" metalness={0.38} roughness={0.46} />
        </mesh>
        <mesh position={[0, 1.02, 0.4]} castShadow>
          <boxGeometry args={[0.42, 0.14, 0.34]} />
          <meshStandardMaterial color="#637181" metalness={0.38} roughness={0.48} />
        </mesh>

        {/* Warm-lit assembly bay windows */}
        {[-0.5, -0.17, 0.17, 0.5].map((wx, i) => (
          <mesh key={i} position={[wx, 0.34, 1.15]}>
            <boxGeometry args={[0.24, 0.34, 0.03]} />
            <meshStandardMaterial
              color="#FFE2AD"
              emissive="#FFB347"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
        ))}
        {[-0.72, -0.36, 0, 0.36, 0.72].map((wz, i) => (
          <mesh key={i} position={[-0.84, 0.34, wz]}>
            <boxGeometry args={[0.03, 0.3, 0.24]} />
            <meshStandardMaterial
              color="#FFE0A3"
              emissive="#FFB347"
              emissiveIntensity={1.45}
              toneMapped={false}
            />
          </mesh>
        ))}

        <pointLight
          position={[0, 0.55, 1.5]}
          color="#FFB347"
          intensity={2.6}
          distance={4.2}
          decay={2}
        />
        <pointLight
          position={[-1.2, 0.55, 0]}
          color="#FFB347"
          intensity={2.0}
          distance={3.5}
          decay={2}
        />
      </group>

      {/* ==================== FRONT: TANKS & TRANSFORMERS CLUSTER ==================== */}
      <group position={[-0.18, deckHeight / 2, 2.0]}>
        <SmallTank position={[-0.72, 0, -0.26]} height={0.62} radius={0.2} />
        <SmallTank position={[-0.24, 0, -0.26]} height={0.56} radius={0.19} />
        <SmallTank position={[0.24, 0, -0.26]} height={0.68} radius={0.2} />
        <SmallTank position={[-0.72, 0, 0.34]} height={0.5} radius={0.19} />
        <SmallTank position={[-0.24, 0, 0.34]} height={0.6} radius={0.19} />
        {[0.24, 0.72].map((tx, i) => (
          <group key={i} position={[tx, 0, 0.34]}>
            <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.34, 0.48, 0.36]} />
              <meshStandardMaterial color="#6e7c8c" metalness={0.4} roughness={0.46} />
            </mesh>
            <mesh position={[0, 0.51, 0]} castShadow>
              <boxGeometry args={[0.38, 0.07, 0.4]} />
              <meshStandardMaterial color="#8D99A8" metalness={0.42} roughness={0.42} />
            </mesh>
            <mesh position={[0.08, 0.58, 0]}>
              <cylinderGeometry args={[0.032, 0.032, 0.12, 10]} />
              <meshStandardMaterial color="#b0bcc9" metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[-0.08, 0.58, 0]}>
              <cylinderGeometry args={[0.032, 0.032, 0.12, 10]} />
              <meshStandardMaterial color="#b0bcc9" metalness={0.5} roughness={0.35} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Low-poly trees tucked cleanly around compact diorama corners */}
      <LowPolyTree position={[-2.82, deckHeight / 2, -2.55]} scale={0.96} />
      <LowPolyTree position={[-2.42, deckHeight / 2, -2.8]} scale={0.78} />
      <LowPolyTree position={[-2.82, deckHeight / 2, 2.2]} scale={0.92} />
      <LowPolyTree position={[2.75, deckHeight / 2, -2.45]} scale={0.86} />
      <LowPolyTree position={[2.65, deckHeight / 2, 2.25]} scale={0.94} />
    </group>
  );
}
