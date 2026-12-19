"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

export interface StackConfig {
  id: string;
  position: [number, number, number];
  stackHeight: number;
  rimRadius: number;
  seed: number;
  speed: number;
  scaleFactor: number;
}

interface ChimneySmokeProps {
  stacks: StackConfig[];
  particlesPerStack: number;
  reducedMotion: boolean;
}

interface PuffState {
  phase: number;
  lifetime: number;
  baseScale: number;
  rotSpeed: number;
  rotOffset: number;
  wobbleAmp: number;
  wobbleFreq: number;
  wobblePhase: number;
  driftJitterX: number;
  driftJitterZ: number;
  baseOpacity: number;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createNoiseSmokeTexture(size = 192): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  const image = ctx.createImageData(size, size);
  const data = image.data;

  const hash = (ix: number, iy: number) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  const smoothstep = (t: number) => t * t * (3 - 2 * t);

  const valueNoise = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smoothstep(x - ix);
    const fy = smoothstep(y - iy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };

  const fbm = (x: number, y: number) => {
    let val = 0;
    let amp = 0.54;
    let freq = 1;
    for (let i = 0; i < 4; i++) {
      val += amp * valueNoise(x * freq, y * freq);
      freq *= 2.02;
      amp *= 0.48;
    }
    return val;
  };

  const half = size * 0.5;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px - half) / half;
      const dy = (py - half) / half;
      const dist = Math.sqrt(dx * dx + dy * dy);

      const n1 = fbm(px * 0.04 + 2.3, py * 0.04 + 7.1);
      const n2 = fbm(px * 0.078 + 11.4, py * 0.078 + 4.9);
      const noise = n1 * 0.65 + n2 * 0.35;

      // Soft wispy lobes with zero hard circular rim
      const warpedDist = dist + (noise - 0.5) * 0.38;
      const edge = Math.max(0, 1 - Math.max(0, warpedDist) / 0.94);
      const softRadial = Math.pow(edge, 1.55);

      const alpha = Math.min(1, Math.max(0, softRadial * (0.68 + noise * 0.58)));

      // Light cool grey #D5DAE2 (213, 218, 226) with slightly darker core
      const coreFactor = Math.min(1, dist * 0.9);
      const shade = 0.78 + coreFactor * 0.24 + (noise - 0.5) * 0.1;

      const r = Math.round(Math.min(255, Math.max(0, 213 * shade)));
      const g = Math.round(Math.min(255, Math.max(0, 218 * shade)));
      const b = Math.round(Math.min(255, Math.max(0, 226 * shade)));

      const idx = (py * size + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const SMOKE_VERTEX = `
  attribute float aOpacity;
  attribute float aTint;
  attribute float aBacklight;
  varying vec2 vUv;
  varying float vOpacity;
  varying float vTint;
  varying float vBacklight;

  void main() {
    vUv = uv;
    vOpacity = aOpacity;
    vTint = aTint;
    vBacklight = aBacklight;
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const SMOKE_FRAGMENT = `
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying float vOpacity;
  varying float vTint;
  varying float vBacklight;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float alpha = tex.a * vOpacity;
    if (alpha < 0.004) discard;

    // Soft slate-grey shading so smoke stays visible against the cream background
    vec3 baseCol = tex.rgb * mix(0.46, 0.72, vTint);
    // Faint cyan back-light from the glowing storage tank on the left side of puffs
    float leftEdge = smoothstep(0.68, 0.14, vUv.x);
    vec3 cyanRim = vec3(0.45, 0.85, 0.92);
    vec3 col = mix(baseCol, cyanRim, leftEdge * vBacklight * 0.2);

    gl_FragColor = vec4(col, alpha);
  }
`;

function SingleStackPlume({
  stack,
  count,
  texture,
  reducedMotion,
}: {
  stack: StackConfig;
  count: number;
  texture: THREE.CanvasTexture;
  reducedMotion: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const elapsedRef = useRef(0);
  const { camera } = useThree();

  const tempObj = useMemo(() => new THREE.Object3D(), []);
  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const camDir = useMemo(() => new THREE.Vector3(), []);

  const puffs = useMemo<PuffState[]>(() => {
    const rand = seededRandom(stack.seed);
    return Array.from({ length: count }, (_, i) => ({
      phase: (i / count + rand() * (0.4 / count)) % 1,
      lifetime: 4.0 + rand() * 2.0, // 4–6 seconds
      baseScale: (0.94 + rand() * 0.26) * stack.scaleFactor,
      rotSpeed: (rand() > 0.5 ? 1 : -1) * (0.16 + rand() * 0.26),
      rotOffset: rand() * Math.PI * 2,
      wobbleAmp: 0.09 + rand() * 0.11,
      wobbleFreq: 1.35 + rand() * 0.95,
      wobblePhase: rand() * Math.PI * 2,
      driftJitterX: (rand() - 0.5) * 0.16,
      driftJitterZ: (rand() - 0.5) * 0.16,
      baseOpacity: 0.52 + rand() * 0.08, // 0.52–0.60 core base opacity
    }));
  }, [count, stack.scaleFactor, stack.seed]);

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.setAttribute("aOpacity", new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
    geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
    geo.setAttribute("aBacklight", new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
    return geo;
  }, [count]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: texture },
      },
      vertexShader: SMOKE_VERTEX,
      fragmentShader: SMOKE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
  }, [texture]);

  const sortEntries = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        depth: 0,
        x: 0,
        y: 0,
        z: 0,
        scale: 1,
        rot: 0,
        opacity: 0,
        tint: 0.5,
        backlight: 0.3,
      })),
    [count]
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const applyFrame = (t: number) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    camera.getWorldDirection(camDir);

    // Ramp up smoothly from faint wisps to full plumes over ~2 seconds
    const rampRaw = reducedMotion ? 0.45 : Math.min(1, 0.22 + (t / 2.0) * 0.78);
    const ramp = rampRaw * rampRaw * (3 - 2 * rampRaw);

    // Keep plume height ~2.0–2.25x stack height so all three read crisply & fade out inside headroom
    const maxRise = stack.stackHeight * 2.1;
    const stackDiameter = stack.rimRadius * 2.0;

    for (let i = 0; i < count; i++) {
      const p = puffs[i];
      const u = reducedMotion
        ? p.phase * 0.68
        : ((t * stack.speed) / p.lifetime + p.phase) % 1;

      // Vertical rise
      const riseCurve = Math.pow(u, 0.84);
      const y = riseCurve * maxRise;

      // Gentle S-curve wobble + distinct upper-left wind drift so the 3 plumes stay separate
      const curlWave = Math.sin(
        u * Math.PI * 2 * p.wobbleFreq + p.wobblePhase + (reducedMotion ? 0 : t * 0.6)
      );
      const driftCurve = Math.pow(u, 1.12);
      const driftX =
        -driftCurve * 1.18 +
        curlWave * p.wobbleAmp * (0.18 + u * 0.85) +
        p.driftJitterX * u;
      const driftZ =
        -driftCurve * 0.86 +
        Math.cos(u * Math.PI * 1.65 + p.wobblePhase) * p.wobbleAmp * 0.45 * u +
        p.driftJitterZ * u;

      const x = stack.position[0] + driftX;
      const z = stack.position[2] + driftZ;
      const wy = stack.position[1] + y;

      // Starts at stack width, widens to ~2.75x at top
      const widthMult = 1.0 + Math.pow(u, 0.85) * 1.95;
      const scale = stackDiameter * widthMult * p.baseScale * 1.92;

      // Opacity curve: quick fade in 0–6%, rich wispy core, smooth fade to 0 at 100%
      let alphaCurve: number;
      if (u < 0.06) {
        const k = u / 0.06;
        alphaCurve = k * k * (3 - 2 * k);
      } else {
        const k = (u - 0.06) / 0.94;
        alphaCurve = Math.pow(1 - k, 1.25);
      }

      // Calibrated so 80 overlapping puffs render clearly at first glance (~0.5–0.6 core opacity at base)
      const countScale = Math.sqrt(40 / Math.max(24, count));
      const opacity =
        alphaCurve *
        p.baseOpacity *
        (0.32 + 0.46 * countScale) *
        ramp *
        (reducedMotion ? 0.55 : 1);

      tempPos.set(x, wy, z);
      const depth = tempPos.dot(camDir);

      const entry = sortEntries[i];
      entry.depth = depth;
      entry.x = x;
      entry.y = wy;
      entry.z = z;
      entry.scale = scale;
      entry.rot = p.rotOffset + (reducedMotion ? 0 : t * p.rotSpeed);
      entry.opacity = opacity;
      entry.tint = 0.22 + u * 0.78;
      // Stronger faint cyan backlight near lower-mid plume facing the glowing tank
      entry.backlight = Math.max(0.18, 1.0 - Math.abs(u - 0.35) * 1.35);
    }

    // Back-to-front sorting
    sortEntries.sort((a, b) => b.depth - a.depth);

    const opacityAttr = geometry.getAttribute("aOpacity") as THREE.InstancedBufferAttribute;
    const tintAttr = geometry.getAttribute("aTint") as THREE.InstancedBufferAttribute;
    const backAttr = geometry.getAttribute("aBacklight") as THREE.InstancedBufferAttribute;
    const opacityArr = opacityAttr.array as Float32Array;
    const tintArr = tintAttr.array as Float32Array;
    const backArr = backAttr.array as Float32Array;

    for (let i = 0; i < count; i++) {
      const e = sortEntries[i];
      tempObj.position.set(e.x, e.y, e.z);
      tempObj.quaternion.copy(camera.quaternion);
      tempObj.rotateZ(e.rot);
      tempObj.scale.setScalar(e.scale);
      tempObj.updateMatrix();
      mesh.setMatrixAt(i, tempObj.matrix);
      opacityArr[i] = e.opacity;
      tintArr[i] = e.tint;
      backArr[i] = e.backlight;
    }

    mesh.instanceMatrix.needsUpdate = true;
    opacityAttr.needsUpdate = true;
    tintAttr.needsUpdate = true;
    backAttr.needsUpdate = true;
  };

  useEffect(() => {
    applyFrame(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, count]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    elapsedRef.current += Math.min(delta, 0.05);
    applyFrame(elapsedRef.current);
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, count]}
      frustumCulled={false}
      renderOrder={15}
    />
  );
}

export function ChimneySmoke({
  stacks,
  particlesPerStack,
  reducedMotion,
}: ChimneySmokeProps) {
  const texture = useMemo(() => createNoiseSmokeTexture(192), []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <group name="chimney-smoke-group">
      {stacks.map((stack) => (
        <SingleStackPlume
          key={stack.id}
          stack={stack}
          count={particlesPerStack}
          texture={texture}
          reducedMotion={reducedMotion}
        />
      ))}
    </group>
  );
}
