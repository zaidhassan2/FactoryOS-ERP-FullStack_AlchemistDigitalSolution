"use client";

import { useGLTF } from "@react-three/drei";
import {
  PLANT_GROUP_Y,
  PlantOverlays,
  ProceduralFactoryGeometry,
  type NodeId,
} from "./ProceduralFactory";

interface FactoryModelProps {
  hasCustomModel: boolean;
  activeNode: NodeId | null;
  hoveredNode: NodeId | null;
  onHoverNode: (node: NodeId | null) => void;
  reducedMotion: boolean;
  smokeParticles: number;
}

function GlbFactory({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  return <primitive object={scene} />;
}

export function FactoryModel(props: FactoryModelProps) {
  return (
    <group position={[0, PLANT_GROUP_Y, 0]}>
      {props.hasCustomModel ? (
        <GlbFactory url="/models/factory.glb" />
      ) : (
        <ProceduralFactoryGeometry />
      )}
      <PlantOverlays
        activeNode={props.activeNode}
        hoveredNode={props.hoveredNode}
        onHoverNode={props.onHoverNode}
        reducedMotion={props.reducedMotion}
        smokeParticles={props.smokeParticles}
      />
    </group>
  );
}
