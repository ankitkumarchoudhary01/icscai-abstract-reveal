
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import * as CANNON from "cannon-es";
import gsap from "gsap";

const CLOTH_COLUMNS = 14;
const CLOTH_ROWS = 28;

const FIXED_STEP = 1 / 120;
const MAX_SUBSTEPS = 6;

function indexOf(column, row) {
  return row * (CLOTH_COLUMNS + 1) + column;
}

// --------------------------------------------------
// PROCEDURAL VELVET TEXTURE
// --------------------------------------------------

function createVelvetTexture() {
  const size = 1024;
  const canvas = document.createElement("canvas");

  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");

  if (!ctx) throw new Error("Unable to create velvet texture");

  // Deep burgundy base
  ctx.fillStyle = "#68101f";
  ctx.fillRect(0, 0, size, size);

  // Fine vertical velvet fibers
  for (let x = 0; x < size; x += 2) {
    const noise = Math.random() * 20;
    const brightness = 35 + noise;

    ctx.strokeStyle = `rgba(255, ${brightness}, ${brightness}, ${
      0.025 + Math.random() * 0.065
    })`;

    ctx.lineWidth = Math.random() * 2 + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + Math.random() * 2, size);
    ctx.stroke();
  }

  // Subtle fabric weave
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = `rgba(255, 180, 180, ${
      Math.random() * 0.035
    })`;
    ctx.fillRect(0, y, size, 1);
  }

  // Fine fibers and irregular texture variation
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;

    ctx.fillStyle =
      Math.random() > 0.5
        ? "rgba(255,190,190,0.07)"
        : "rgba(15,0,5,0.12)";

    ctx.fillRect(x, y, Math.random() * 2 + 1, Math.random() * 8 + 2);
  }

  const texture = new THREE.CanvasTexture(canvas);

  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;

  return texture;
}

// --------------------------------------------------
// CURTAIN PANEL
// --------------------------------------------------

function ClothPanel({ side, progress }) {
  const meshRef = useRef();
  const worldRef = useRef();
  const particlesRef = useRef([]);
  const geometryRef = useRef();
  const accumulatorRef = useRef(0);
  const timeRef = useRef(0);

  const { viewport } = useThree();

  const clothWidth = viewport.width * 0.5;
  const clothHeight = viewport.height;

  // Geometry
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(
      clothWidth,
      clothHeight,
      CLOTH_COLUMNS,
      CLOTH_ROWS
    );

    return geo;
  }, [clothWidth, clothHeight]);

  // Velvet texture
  const velvetTexture = useMemo(
    () => createVelvetTexture(),
    []
  );

  // ------------------------------------------------
  // PHYSICS INITIALIZATION
  // ------------------------------------------------

  useEffect(() => {
    const world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -1.8, 0),
    });

    world.broadphase = new CANNON.NaiveBroadphase();
    world.solver.iterations = 14;
    world.solver.tolerance = 0.001;

    world.defaultContactMaterial.friction = 0;

    const particles = [];

    // Create cloth particles
    for (let row = 0; row <= CLOTH_ROWS; row++) {
      for (let column = 0; column <= CLOTH_COLUMNS; column++) {
        const u = column / CLOTH_COLUMNS;
        const v = row / CLOTH_ROWS;

        const x =
          side * clothWidth * 0.5 +
          (u - 0.5) * clothWidth;

        const y = clothHeight * 0.5 - v * clothHeight;

        // Natural vertical velvet folds
        const fold =
          Math.sin(u * Math.PI * 10) * 0.035 +
          Math.sin(u * Math.PI * 21 + 0.8) * 0.018 +
          Math.sin(u * Math.PI * 35 + 1.4) * 0.008;

        const body = new CANNON.Body({
          mass: row === 0 ? 0 : 0.012,
          shape: new CANNON.Particle(),
          position: new CANNON.Vec3(x, y, fold),
          linearDamping: 0.55,
          angularDamping: 0.55,
        });

        body.fixedRotation = true;
        body.allowSleep = false;

        world.addBody(body);
        particles.push(body);
      }
    }

    // Structural constraints
    const addConstraint = (a, b, scale = 1) => {
      const distance = particles[a].position.distanceTo(
        particles[b].position
      );

      world.addConstraint(
        new CANNON.DistanceConstraint(
          particles[a],
          particles[b],
          distance * scale,
          1e6
        )
      );
    };

    for (let row = 0; row <= CLOTH_ROWS; row++) {
      for (let column = 0; column <= CLOTH_COLUMNS; column++) {
        const current = indexOf(column, row);

        // Horizontal constraints
        if (column < CLOTH_COLUMNS) {
          addConstraint(
            current,
            indexOf(column + 1, row)
          );
        }

        // Vertical constraints
        if (row < CLOTH_ROWS) {
          addConstraint(
            current,
            indexOf(column, row + 1)
          );
        }

        // Diagonal constraints
        if (
          column < CLOTH_COLUMNS &&
          row < CLOTH_ROWS
        ) {
          addConstraint(
            current,
            indexOf(column + 1, row + 1),
            1.002
          );

          addConstraint(
            indexOf(column + 1, row),
            indexOf(column, row + 1),
            1.002
          );
        }

        // Bending resistance
        if (column < CLOTH_COLUMNS - 1) {
          addConstraint(
            current,
            indexOf(column + 2, row),
            1.04
          );
        }

        if (row < CLOTH_ROWS - 1) {
          addConstraint(
            current,
            indexOf(column, row + 2),
            1.04
          );
        }
      }
    }

    worldRef.current = world;
    particlesRef.current = particles;
    geometryRef.current = geometry;

    accumulatorRef.current = 0;

    return () => {
      world.bodies.slice().forEach((body) => {
        world.removeBody(body);
      });

      world.constraints.slice().forEach((constraint) => {
        world.removeConstraint(constraint);
      });

      worldRef.current = null;
      particlesRef.current = [];
    };
  }, [side, clothWidth, clothHeight, geometry]);

  // ------------------------------------------------
  // REAL-TIME CLOTH SIMULATION
  // ------------------------------------------------

  useFrame((_, delta) => {
    const world = worldRef.current;
    const particles = particlesRef.current;
    const mesh = meshRef.current;

    if (!world || !mesh || !particles.length) return;

    const frameDelta = Math.min(delta, 0.05);

    timeRef.current += frameDelta;

    const opening = progress.current.value;

    const openingEase = THREE.MathUtils.smoothstep(
      opening,
      0,
      1
    );

    // Move top edge smoothly
    for (
      let column = 0;
      column <= CLOTH_COLUMNS;
      column++
    ) {
      const u = column / CLOTH_COLUMNS;

      const restX =
        side * clothWidth * 0.5 +
        (u - 0.5) * clothWidth;

      // Move panels sufficiently far outward
      const targetX =
        restX + side * openingEase * clothWidth * 1.15;

      const fold =
        Math.sin(u * Math.PI * 10) * 0.035 +
        Math.sin(u * Math.PI * 21 + 0.8) * 0.018;

      const topBody = particles[indexOf(column, 0)];

      topBody.position.set(
        targetX,
        clothHeight * 0.5,
        fold
      );

      topBody.velocity.set(0, 0, 0);
    }

    // Gentle fabric movement
    for (
      let row = 2;
      row < CLOTH_ROWS;
      row += 1
    ) {
      for (
        let column = 1;
        column < CLOTH_COLUMNS;
        column++
      ) {
        const body = particles[indexOf(column, row)];

        const u = column / CLOTH_COLUMNS;
        const v = row / CLOTH_ROWS;

        const wind =
          Math.sin(timeRef.current * 1.8 - v * 5 + u * 3) *
          0.00035;

        const ripple =
          Math.sin(timeRef.current * 2.8 - v * 8 + u * 4) *
          0.00022;

        body.applyForce(
          new CANNON.Vec3(wind, 0, ripple),
          body.position
        );
      }
    }

    // Fixed timestep simulation
    accumulatorRef.current += frameDelta;

    const steps = Math.min(
      Math.floor(accumulatorRef.current / FIXED_STEP),
      MAX_SUBSTEPS
    );

    for (let i = 0; i < steps; i++) {
      world.step(FIXED_STEP);
      accumulatorRef.current -= FIXED_STEP;
    }

    if (steps === MAX_SUBSTEPS) {
      accumulatorRef.current = 0;
    }

    // Update GPU geometry
    const position = geometryRef.current.attributes.position;

    for (
      let row = 0;
      row <= CLOTH_ROWS;
      row++
    ) {
      for (
        let column = 0;
        column <= CLOTH_COLUMNS;
        column++
      ) {
        const particle = particles[indexOf(column, row)];

        position.setXYZ(
          indexOf(column, row),
          particle.position.x,
          particle.position.y,
          particle.position.z
        );
      }
    }

    position.needsUpdate = true;

    geometryRef.current.computeVertexNormals();
  });

  // ------------------------------------------------
  // VELVET MATERIAL
  // ------------------------------------------------

  return (
    <mesh ref={meshRef} geometry={geometry}>
      <meshPhysicalMaterial
        color="#ffffff"
        map={velvetTexture}
        bumpMap={velvetTexture}
        bumpScale={0.045}
        roughness={0.78}
        metalness={0}
        sheen={1}
        sheenColor="#ff9aa5"
        sheenRoughness={0.65}
        clearcoat={0.08}
        clearcoatRoughness={0.85}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// --------------------------------------------------
// MAIN CURTAIN SCENE
// --------------------------------------------------

export default function CurtainScene({
  opening,
  onOpened,
}) {
  const progress = useRef({ value: 0 });

  useEffect(() => {
    if (!opening) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reducedMotion) {
      progress.current.value = 1;
      onOpened?.();
      return;
    }

    const timeline = gsap.timeline({
      onComplete: () => onOpened?.(),
    });

    timeline.to({}, { duration: 0.35 });

    timeline.to(progress.current, {
      value: 1,
      duration: 5,
      ease: "power3.inOut",
    });

    return () => timeline.kill();
  }, [opening, onOpened]);

  return (
    <Canvas
      orthographic
      camera={{
        position: [0, 0, 10],
        zoom: 100,
        near: 0.1,
        far: 100,
      }}
      dpr={[1, 1.75]}
      gl={{
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.15;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
      className="!absolute inset-0 pointer-events-none"
    >
      <ambientLight intensity={0.55} />

      <hemisphereLight
        args={["#ffe8d0", "#190308", 1.4]}
      />

      <directionalLight
        position={[-5, 7, 8]}
        intensity={3.5}
        color="#ffe4bd"
      />

      <directionalLight
        position={[5, -2, 5]}
        intensity={1.7}
        color="#b52c43"
      />

      <pointLight
        position={[0, 2, 6]}
        intensity={8}
        distance={15}
        color="#ffcf8a"
      />

      <pointLight
        position={[-4, 0, 4]}
        intensity={4}
        distance={12}
        color="#8e152e"
      />

      <ClothPanel side={-1} progress={progress} />
      <ClothPanel side={1} progress={progress} />
    </Canvas>
  );
}
