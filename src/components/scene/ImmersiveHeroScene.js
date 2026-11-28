import React, {useMemo, useRef, Suspense} from "react";
import {Canvas, useFrame} from "@react-three/fiber";
import "./ImmersiveHeroScene.scss";

const STAR_COUNT = 280;

function StarField() {
  const positions = useMemo(() => {
    const values = new Float32Array(STAR_COUNT * 3);
    let seed = 41;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let index = 0; index < STAR_COUNT; index += 1) {
      values[index * 3] = (random() - 0.5) * 10;
      values[index * 3 + 1] = (random() - 0.5) * 7;
      values[index * 3 + 2] = (random() - 0.5) * 5 - 1;
    }

    return values;
  }, []);

  const pointsRef = useRef(null);

  useFrame(({clock}) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = clock.elapsedTime * 0.012;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#8beaff"
        size={0.018}
        transparent
        opacity={0.62}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

function OrbitingNodes() {
  const orbitOneRef = useRef(null);
  const orbitTwoRef = useRef(null);

  useFrame(({clock}, delta) => {
    if (orbitOneRef.current) {
      orbitOneRef.current.rotation.z += delta * 0.16;
      orbitOneRef.current.rotation.x = Math.sin(clock.elapsedTime * 0.18) * 0.08;
    }

    if (orbitTwoRef.current) {
      orbitTwoRef.current.rotation.y -= delta * 0.12;
      orbitTwoRef.current.rotation.x = 0.9 + Math.sin(clock.elapsedTime * 0.14) * 0.06;
    }
  });

  return (
    <>
      <group ref={orbitOneRef}>
        <mesh position={[1.58, 0, 0]}>
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial
            color="#d8fbff"
            emissive="#20c9ed"
            emissiveIntensity={1.8}
            metalness={0.65}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[-1.58, 0, 0]}>
          <octahedronGeometry args={[0.08, 0]} />
          <meshStandardMaterial
            color="#b5f3ff"
            emissive="#22d3ee"
            emissiveIntensity={1.5}
          />
        </mesh>
        <mesh>
          <torusGeometry args={[1.58, 0.008, 8, 160]} />
          <meshBasicMaterial color="#35d9fa" transparent opacity={0.72} />
        </mesh>
      </group>

      <group ref={orbitTwoRef}>
        <mesh position={[1.84, 0, 0]}>
          <sphereGeometry args={[0.055, 16, 16]} />
          <meshBasicMaterial color="#c4a7ff" />
        </mesh>
        <mesh position={[-1.84, 0, 0]}>
          <sphereGeometry args={[0.045, 16, 16]} />
          <meshBasicMaterial color="#7cecff" />
        </mesh>
        <mesh>
          <torusGeometry args={[1.84, 0.006, 8, 160]} />
          <meshBasicMaterial color="#9674ff" transparent opacity={0.58} />
        </mesh>
      </group>
    </>
  );
}

function AICore() {
  const coreRef = useRef(null);

  useFrame(({clock, pointer}) => {
    if (!coreRef.current) return;

    coreRef.current.rotation.y = clock.elapsedTime * 0.12 + pointer.x * 0.12;
    coreRef.current.rotation.x =
      Math.sin(clock.elapsedTime * 0.16) * 0.07 - pointer.y * 0.1;
    coreRef.current.position.y = Math.sin(clock.elapsedTime * 0.55) * 0.07;
  });

  return (
    <group ref={coreRef}>
      <mesh>
        <icosahedronGeometry args={[1.03, 2]} />
        <meshPhysicalMaterial
          color="#09213a"
          metalness={0.78}
          roughness={0.23}
          clearcoat={0.85}
          emissive="#063b57"
          emissiveIntensity={1.05}
        />
      </mesh>

      <mesh scale={1.035}>
        <icosahedronGeometry args={[1.03, 2]} />
        <meshBasicMaterial
          color="#25d8f5"
          wireframe
          transparent
          opacity={0.32}
        />
      </mesh>

      <mesh scale={0.58}>
        <sphereGeometry args={[1, 40, 40]} />
        <meshBasicMaterial color="#12aeca" transparent opacity={0.42} />
      </mesh>

      <mesh rotation={[Math.PI / 2.4, 0.3, 0.2]}>
        <torusGeometry args={[1.31, 0.012, 8, 160]} />
        <meshBasicMaterial color="#75eaff" transparent opacity={0.75} />
      </mesh>

      <OrbitingNodes />
    </group>
  );
}

function SceneContents() {
  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight position={[3, 4, 5]} intensity={1.4} color="#b9f5ff" />
      <pointLight position={[-3, -1, 2]} intensity={2.2} color="#287dff" />
      <pointLight position={[2, 2, -3]} intensity={1.8} color="#8f65ff" />
      <StarField />
      <AICore />
      <gridHelper
        args={[12, 40, "#17425a", "#0b2336"]}
        position={[0, -2.25, 0]}
      />
    </>
  );
}

export default function ImmersiveHeroScene({isDark = true}) {
  return (
    <div
      className={`immersive-hero-scene ${isDark ? "is-dark" : "is-light"}`}
      role="img"
      aria-label="Animated three-dimensional AI core surrounded by orbiting technology nodes"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{position: [0, 0, 6.2], fov: 38}}
        gl={{alpha: true, antialias: true, powerPreference: "low-power"}}
        onCreated={({gl}) => gl.setClearColor("#000000", 0)}
        fallback={
          <div className="hero-3d-fallback">
            Interactive 3D preview is unavailable in this browser.
          </div>
        }
      >
        <Suspense fallback={null}>
          <SceneContents />
        </Suspense>
      </Canvas>

      <div className="hero-scene-glow" aria-hidden="true" />
      <div className="hero-scene-hud hero-scene-hud-top" aria-hidden="true">
        <span className="hero-scene-dot" /> AI SYSTEMS / 3D INTERFACE
      </div>
      <div className="hero-scene-hud hero-scene-hud-left" aria-hidden="true">
        LANGGRAPH · RAG · AGENTS
      </div>
      <div className="hero-scene-hud hero-scene-hud-right" aria-hidden="true">
        VECTOR MEMORY / VOICE AI
      </div>
      <div className="hero-scene-status" aria-hidden="true">
        <span /> SYSTEMS THINKING IN 3D
      </div>
    </div>
  );
}
