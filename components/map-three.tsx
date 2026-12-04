"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import {
  ExtrudeGeometry,
  Group,
  Path,
  Shape,
  Vector3,
  BufferGeometry,
  MathUtils,
} from "three";
import type { OrbitControls as Orbit } from "three-stdlib";
import { path, projection } from "../lib/geometry";
import type { MapItem, MapProps } from "./map-types";

const world = ([x, y]: number[]) => [(x - 600) / 110, (330 - y) / 110] as const;
const point = (coordinates: number[]) =>
  world(projection([coordinates[0], coordinates[1]])!);

function Surface({
  item,
  props,
  label,
}: {
  item: MapItem;
  props: MapProps;
  label: boolean;
}) {
  const mesh = useRef<Group>(null);
  const elevated = props.hovered === item.id;
  const highlighted = elevated || props.selected === item.id;
  const geometry = useMemo(() => {
    const polygons =
      item.boundary.geometry.type === "Polygon"
        ? [item.boundary.geometry.coordinates]
        : item.boundary.geometry.coordinates;
    const shapes = polygons.map(([outer, ...holes]) => {
      const trace = (ring: number[][], shape: Path) => {
        ring.forEach((coordinate, i) => {
          const [x, y] = point(coordinate);
          if (i === 0) shape.moveTo(x, y);
          else shape.lineTo(x, y);
        });
        return shape;
      };
      const shape = new Shape();
      trace(outer, shape);
      shape.holes = holes.map((hole) => trace(hole, new Path()));
      return shape;
    });
    const lines = polygons.flatMap((polygon) =>
      polygon.flatMap((ring) =>
        ring.slice(1).flatMap((current, i) =>
          [ring[i], current].map((coordinate) => {
            const [x, y] = point(coordinate);
            return new Vector3(x, y, 0.122);
          }),
        ),
      ),
    );
    return {
      surface: new ExtrudeGeometry(shapes, {
        depth: 0.12,
        bevelEnabled: false,
      }),
      edges: new BufferGeometry().setFromPoints(lines),
    };
  }, [item.boundary]);
  useEffect(
    () => () => {
      geometry.surface.dispose();
      geometry.edges.dispose();
    },
    [geometry],
  );
  useFrame((_, dt) => {
    if (mesh.current)
      mesh.current.position.y = MathUtils.damp(
        mesh.current.position.y,
        (item.district ? 0.13 : 0) + (elevated ? 0.16 : 0),
        12,
        dt,
      );
  });
  const [x, y] = world(path.centroid(item.boundary));
  return (
    <group ref={mesh}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh
          geometry={geometry.surface}
          castShadow
          receiveShadow
          onPointerOver={(e) => {
            e.stopPropagation();
            if (e.pointerType !== "touch")
              props.onHover(item.id, e.clientX, e.clientY);
          }}
          onPointerOut={() => props.onHover()}
          onClick={(e) => {
            e.stopPropagation();
            if (e.delta < 5)
              props.onPick(
                item.id,
                e.clientX,
                e.clientY,
                (e.nativeEvent as PointerEvent).pointerType === "touch",
              );
          }}
        >
          <meshStandardMaterial
            color={elevated ? "#8bd5ee" : item.muted ? "#b8d4df" : item.color}
            roughness={0.86}
          />
        </mesh>
        {(props.borders || highlighted) && (
          <lineSegments geometry={geometry.edges}>
            <lineBasicMaterial color={highlighted ? "#007aa7" : "#f4fcff"} />
          </lineSegments>
        )}
      </group>
      {label && (
        <Html center position={[x, 0.2, -y]} style={{ pointerEvents: "none" }}>
          <span className="three-label">{item.name}</span>
        </Html>
      )}
    </group>
  );
}

const major = new Set([
  "İstanbul",
  "Ankara",
  "İzmir",
  "Antalya",
  "Konya",
  "Samsun",
  "Trabzon",
  "Van",
  "Erzurum",
  "Diyarbakır",
  "Gaziantep",
  "Bursa",
  "Adana",
]);
const compactMajor = new Set([
  "İstanbul",
  "Ankara",
  "İzmir",
  "Konya",
  "Trabzon",
  "Van",
]);
function Scene(props: MapProps) {
  const { focus, items, command, panel } = props;
  const { fit } = command;
  const orbit = useRef<Orbit>(null);
  const animation = useRef<{ target: Vector3; position: Vector3 } | null>(null);
  const framed = useRef(false);
  const camera = useThree((state) => state.camera);
  const picked = items.find((item) => item.id === focus)?.boundary;
  const { width, height } = useThree((state) => state.size);
  useEffect(() => {
    const [[left, top], [right, bottom]] = picked
      ? path.bounds(picked)
      : [
          [25, 85],
          [1175, 560],
        ];
    const [x, y] = world([(left + right) / 2, (top + bottom) / 2]);
    const aspect = Math.max(
      0.36,
      (width - (panel && width >= 800 ? 380 : 0)) / height,
    );
    const distance = Math.max(
      0.65,
      (Math.max(
        (right - left) / aspect,
        (bottom - top) * (panel && width < 800 ? 1.9 : 1.12),
      ) /
        110) *
        1.28,
    );
    if (!width || !height) return;
    const target = new Vector3(
      x + (panel && width >= 800 ? distance * 0.16 : 0),
      0,
      -y + (panel && width < 800 ? distance * 0.19 : 0),
    );
    const position = target
      .clone()
      .add(new Vector3(0, distance * 0.83, distance * 0.56));
    const controls = orbit.current;
    if (!framed.current && controls) {
      framed.current = true;
      camera.position.copy(position);
      controls.target.copy(target);
      controls.update();
    } else {
      animation.current = { target, position };
    }
  }, [camera, picked, width, height, panel, fit]);
  useEffect(() => {
    const controls = orbit.current;
    if (!controls || command.type === "fit") return;
    const delta = camera.position.clone().sub(controls.target);
    if (command.type === "in" || command.type === "out")
      delta
        .multiplyScalar(command.type === "in" ? 0.76 : 1.32)
        .clampLength(0.35, 52);
    if (command.type === "rotate")
      delta.applyAxisAngle(new Vector3(0, 1, 0), -Math.PI / 6);
    if (command.type === "north")
      delta.set(0, delta.y, Math.hypot(delta.x, delta.z));
    animation.current = {
      target: controls.target.clone(),
      position: controls.target.clone().add(delta),
    };
  }, [camera, command]);
  useFrame((_, dt) => {
    const controls = orbit.current;
    const goal = animation.current;
    if (!controls || !goal) return;
    const step = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 1
      : 1 - Math.exp(-dt * 9);
    camera.position.lerp(goal.position, step);
    controls.target.lerp(goal.target, step);
    if (
      camera.position.distanceTo(goal.position) < 0.005 &&
      controls.target.distanceTo(goal.target) < 0.005
    )
      animation.current = null;
  });
  return (
    <>
      <ambientLight intensity={1.6} />
      <directionalLight
        position={[-5, 9, 5]}
        intensity={1.5}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.001}
      />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.025, 0]}
        receiveShadow
      >
        <planeGeometry args={[160, 160]} />
        <shadowMaterial transparent opacity={0.2} />
      </mesh>
      {items.map((item) => (
        <Surface
          key={item.id}
          item={item}
          props={props}
          label={
            !item.muted &&
            (item.district
              ? props.districtLabels &&
                (item.id === focus ||
                  items.filter((a) => a.district).length < 20)
              : props.provinceLabels &&
                ((width < 800 ? compactMajor : major).has(item.name) ||
                  item.id === focus))
          }
        />
      ))}
      {props.seas &&
        [
          [34, 42.45],
          width < 800 ? [25.5, 35.2] : [26, 37.1],
          [32.3, 35.3],
        ].map((coordinate, i) => {
          const [x, y] = point(coordinate);
          return (
            <Html
              key={i}
              center
              position={[x, 0.15, -y]}
              style={{ pointerEvents: "none" }}
            >
              <span className="three-label sea">{props.seaNames[i]}</span>
            </Html>
          );
        })}
      <OrbitControls
        ref={orbit}
        makeDefault
        minDistance={0.35}
        maxDistance={52}
        minPolarAngle={0.12}
        maxPolarAngle={Math.PI * 0.45}
        enableDamping
        onStart={() => {
          animation.current = null;
        }}
      />
    </>
  );
}

export default function MapThree(props: MapProps) {
  const { onScale } = props;
  useEffect(() => {
    onScale(null);
  }, [onScale]);
  return (
    <Canvas
      className="atlas-three"
      shadows
      dpr={[1, 1.65]}
      camera={{ position: [0, 10, 7], fov: 36, near: 0.02, far: 165 }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
