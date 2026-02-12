// ═══════════════════════════════════════════════════════════════════════
// App.tsx — Animal Crossing-style 3D Simulation Prototype
// React Native (Expo) + @react-three/fiber  •  All Three.js primitives
// ═══════════════════════════════════════════════════════════════════════

import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  StatusBar as RNStatusBar,
} from "react-native";
import { Canvas, useFrame, useThree } from "@react-three/fiber/native";
import * as THREE from "three";

/* ──────────────────────── CONSTANTS ──────────────────────── */

const GRASS_SIZE = 28;
const SEA_SIZE = 60;
const HALF_GRASS = GRASS_SIZE / 2 - 1;
const PLAYER_SPEED = 5; // units per second
const INTERACT_DIST_SQ = 3.2 * 3.2; // squared — avoid sqrt every frame
const COLLECT_DIST_SQ = 1.0 * 1.0;

const NPC_POS: [number, number, number] = [6, 0, 5];

// 10 hand-placed trees scattered across the island
const TREE_DATA: [number, number, number][] = [
  [-9, 0, -7],
  [4, 0, -10],
  [-5, 0, 8],
  [10, 0, 2],
  [-11, 0, -3],
  [7, 0, -5],
  [-3, 0, 5],
  [1, 0, 12],
  [8, 0, 9],
  [-7, 0, -11],
];

/* ───────────────────────── TYPES ─────────────────────────── */

interface AppleData {
  id: number;
  x: number;
  z: number;
}

/* ───── SHARED MUTABLE STORE (bridges RN UI ↔ R3F scene) ─── */

const store = {
  px: 0,
  pz: 0,
  mx: 0,
  mz: 0,
};

/* ════════════════════ 3D SCENE COMPONENTS ════════════════════ */

// ──── Ground planes ────────────────────────────────────────
function Ground() {
  return (
    <>
      {/* Ocean */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]}>
        <planeGeometry args={[SEA_SIZE, SEA_SIZE]} />
        <meshStandardMaterial color="#1a8fd1" />
      </mesh>
      {/* Grass island */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[GRASS_SIZE, GRASS_SIZE]} />
        <meshStandardMaterial color="#5cb85c" />
      </mesh>
      {/* Sand border (thin strip to soften the edge) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <planeGeometry args={[GRASS_SIZE + 3, GRASS_SIZE + 3]} />
        <meshStandardMaterial color="#e8d68e" />
      </mesh>
    </>
  );
}

// ──── Tree (Cylinder trunk + two Cone foliage layers) ──────
function TreeMesh({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Trunk */}
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.1, 0.18, 1.2, 6]} />
        <meshStandardMaterial color="#6d4c2a" />
      </mesh>
      {/* Lower canopy */}
      <mesh position={[0, 1.5, 0]}>
        <coneGeometry args={[0.8, 1.3, 6]} />
        <meshStandardMaterial color="#2e7d32" />
      </mesh>
      {/* Upper canopy */}
      <mesh position={[0, 2.3, 0]}>
        <coneGeometry args={[0.55, 0.9, 6]} />
        <meshStandardMaterial color="#43a047" />
      </mesh>
    </group>
  );
}

// ──── Apple (red sphere with bobbing animation) ────────────
function AppleMesh({ x, z }: { x: number; z: number }) {
  const ref = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y =
        0.25 + Math.sin(clock.elapsedTime * 3 + x * 10) * 0.07;
    }
  });
  return (
    <mesh ref={ref} position={[x, 0.25, z]}>
      <sphereGeometry args={[0.2, 10, 10]} />
      <meshStandardMaterial color="#e53935" />
    </mesh>
  );
}

// ──── Player character ─────────────────────────────────────
function PlayerMesh() {
  const group = useRef<THREE.Group>(null!);

  useFrame(() => {
    if (group.current) {
      group.current.position.set(store.px, 0, store.pz);
    }
  });

  return (
    <group ref={group}>
      {/* Body */}
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[0.5, 0.7, 0.5]} />
        <meshStandardMaterial color="#ffb74d" />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.1, 0]}>
        <sphereGeometry args={[0.25, 12, 12]} />
        <meshStandardMaterial color="#ffe0b2" />
      </mesh>
      {/* Left eye */}
      <mesh position={[-0.08, 1.15, 0.22]}>
        <sphereGeometry args={[0.035, 8, 8]} />
        <meshBasicMaterial color="#333" />
      </mesh>
      {/* Right eye */}
      <mesh position={[0.08, 1.15, 0.22]}>
        <sphereGeometry args={[0.035, 8, 8]} />
        <meshBasicMaterial color="#333" />
      </mesh>
      {/* Hat */}
      <mesh position={[0, 1.38, 0]}>
        <cylinderGeometry args={[0.28, 0.28, 0.12, 8]} />
        <meshStandardMaterial color="#e65100" />
      </mesh>
    </group>
  );
}

// ──── NPC (blue villager with idle sway) ───────────────────
function NPCMesh() {
  const group = useRef<THREE.Group>(null!);

  useFrame(({ clock }) => {
    if (group.current) {
      group.current.rotation.y =
        Math.sin(clock.elapsedTime * 0.6) * 0.25;
    }
  });

  return (
    <group ref={group} position={NPC_POS}>
      {/* Body */}
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[0.6, 0.8, 0.6]} />
        <meshStandardMaterial color="#1565c0" />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.2, 0]}>
        <sphereGeometry args={[0.28, 12, 12]} />
        <meshStandardMaterial color="#64b5f6" />
      </mesh>
      {/* Hat brim */}
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.08, 8]} />
        <meshStandardMaterial color="#0d47a1" />
      </mesh>
      {/* Hat top */}
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.22, 0.25, 0.2, 8]} />
        <meshStandardMaterial color="#0d47a1" />
      </mesh>
      {/* NPC marker (floating ring) */}
      <mesh position={[0, 2.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.2, 0.04, 8, 16]} />
        <meshBasicMaterial color="#ffeb3b" />
      </mesh>
    </group>
  );
}

// ──── Isometric camera rig (smooth follow) ─────────────────
function CameraRig() {
  const { camera } = useThree();
  const offset = useRef(new THREE.Vector3(10, 12, 10));
  const desired = useRef(new THREE.Vector3());
  const lookTarget = useRef(new THREE.Vector3());

  useFrame(() => {
    desired.current.set(
      store.px + offset.current.x,
      offset.current.y,
      store.pz + offset.current.z
    );
    camera.position.lerp(desired.current, 0.07);
    lookTarget.current.set(store.px, 0, store.pz);
    camera.lookAt(lookTarget.current);
  });

  return null;
}

// ──── Core game loop (movement + apple collection) ─────────
function GameLoop({
  applesRef,
  onCollect,
}: {
  applesRef: React.MutableRefObject<AppleData[]>;
  onCollect: (ids: number[]) => void;
}) {
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1); // cap to avoid jumps

    // — Player movement —
    const { mx, mz } = store;
    if (mx !== 0 || mz !== 0) {
      // Normalize diagonal so it's not faster
      const len = Math.sqrt(mx * mx + mz * mz);
      store.px += (mx / len) * PLAYER_SPEED * dt;
      store.pz += (mz / len) * PLAYER_SPEED * dt;
      // Clamp to island
      store.px = THREE.MathUtils.clamp(store.px, -HALF_GRASS, HALF_GRASS);
      store.pz = THREE.MathUtils.clamp(store.pz, -HALF_GRASS, HALF_GRASS);
    }

    // — Apple collection —
    const px = store.px;
    const pz = store.pz;
    const collected: number[] = [];
    for (const a of applesRef.current) {
      const dx = a.x - px;
      const dz = a.z - pz;
      if (dx * dx + dz * dz < COLLECT_DIST_SQ) {
        collected.push(a.id);
      }
    }
    if (collected.length > 0) onCollect(collected);
  });

  return null;
}

// ──── Scene wrapper ────────────────────────────────────────
function Scene({
  apples,
  applesRef,
  onCollect,
}: {
  apples: AppleData[];
  applesRef: React.MutableRefObject<AppleData[]>;
  onCollect: (ids: number[]) => void;
}) {
  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[8, 15, 8]} intensity={0.9} />
      <hemisphereLight args={["#b3e5fc", "#81c784", 0.35]} />

      {/* Sky-colored fog */}
      <fog attach="fog" args={["#87ceeb", 25, 55]} />

      <CameraRig />
      <GameLoop applesRef={applesRef} onCollect={onCollect} />

      <Ground />
      {TREE_DATA.map((pos, i) => (
        <TreeMesh key={`t${i}`} position={pos} />
      ))}
      {apples.map((a) => (
        <AppleMesh key={a.id} x={a.x} z={a.z} />
      ))}
      <PlayerMesh />
      <NPCMesh />
    </>
  );
}

/* ═══════════════════ MAIN APP COMPONENT ══════════════════════ */

let nextId = 1;

export default function App() {
  /* ---- state ---- */
  const [apples, setApples] = useState<AppleData[]>([]);
  const [score, setScore] = useState(0);
  const [dialog, setDialog] = useState(false);

  // Keep a ref that's always in sync so useFrame can read latest apples
  const applesRef = useRef<AppleData[]>([]);
  applesRef.current = apples;

  /* ---- collection callback (called from GameLoop useFrame) ---- */
  const onCollect = useCallback((ids: number[]) => {
    setApples((prev) => prev.filter((a) => !ids.includes(a.id)));
    setScore((s) => s + ids.length);
  }, []);

  /* ---- action button ---- */
  const onAction = useCallback(() => {
    const px = store.px;
    const pz = store.pz;

    // Check NPC distance
    const ndx = NPC_POS[0] - px;
    const ndz = NPC_POS[2] - pz;
    if (ndx * ndx + ndz * ndz < INTERACT_DIST_SQ) {
      setDialog((d) => !d);
      return;
    }

    // Dismiss dialog if open
    setDialog(false);

    // Check trees — shake nearest → drop apple
    for (const t of TREE_DATA) {
      const dx = t[0] - px;
      const dz = t[2] - pz;
      if (dx * dx + dz * dz < INTERACT_DIST_SQ) {
        setApples((prev) => [
          ...prev,
          {
            id: nextId++,
            x: t[0] + (Math.random() - 0.5) * 1.4,
            z: t[2] + (Math.random() - 0.5) * 1.4,
          },
        ]);
        return;
      }
    }
  }, []);

  /* ---- D-pad helpers ---- */
  const press = useCallback((x: number, z: number) => {
    store.mx = x;
    store.mz = z;
  }, []);

  const release = useCallback(() => {
    store.mx = 0;
    store.mz = 0;
  }, []);

  /* ---- render ---- */
  return (
    <View style={S.root}>
      <RNStatusBar barStyle="light-content" />

      {/* ═══ 3D Canvas ═══ */}
      <Canvas
        camera={{ position: [10, 12, 10], fov: 45, near: 0.1, far: 200 }}
        style={S.canvas}
      >
        <Scene apples={apples} applesRef={applesRef} onCollect={onCollect} />
      </Canvas>

      {/* ═══ HUD — Apple counter (top-left) ═══ */}
      <View style={S.hud}>
        <View style={S.hudIcon}>
          <View style={S.hudDot} />
        </View>
        <Text style={S.hudText}> Apples: {score}</Text>
      </View>

      {/* ═══ NPC Dialog (bottom overlay) ═══ */}
      {dialog && (
        <View style={S.dialogWrap}>
          <View style={S.dialogBox}>
            <Text style={S.dialogName}>Villager</Text>
            <Text style={S.dialogMsg}>
              Hello! Welcome to the village!
            </Text>
            <Text style={S.dialogHint}>(press A to close)</Text>
          </View>
        </View>
      )}

      {/* ═══ D-Pad (bottom-left) ═══ */}
      <View style={S.dpad}>
        {/* Up */}
        <View style={S.dpadRow}>
          <TouchableOpacity
            style={[S.dBtn, S.dBtnUp]}
            onPressIn={() => press(0, -1)}
            onPressOut={release}
            activeOpacity={0.6}
          >
            <Text style={S.dTxt}>▲</Text>
          </TouchableOpacity>
        </View>

        {/* Left / Center / Right */}
        <View style={S.dpadRow}>
          <TouchableOpacity
            style={S.dBtn}
            onPressIn={() => press(-1, 0)}
            onPressOut={release}
            activeOpacity={0.6}
          >
            <Text style={S.dTxt}>◀</Text>
          </TouchableOpacity>
          <View style={S.dCenter} />
          <TouchableOpacity
            style={S.dBtn}
            onPressIn={() => press(1, 0)}
            onPressOut={release}
            activeOpacity={0.6}
          >
            <Text style={S.dTxt}>▶</Text>
          </TouchableOpacity>
        </View>

        {/* Down */}
        <View style={S.dpadRow}>
          <TouchableOpacity
            style={[S.dBtn, S.dBtnDown]}
            onPressIn={() => press(0, 1)}
            onPressOut={release}
            activeOpacity={0.6}
          >
            <Text style={S.dTxt}>▼</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ═══ Action Button (bottom-right) ═══ */}
      <TouchableOpacity
        style={S.actionBtn}
        onPress={onAction}
        activeOpacity={0.7}
      >
        <Text style={S.actionTxt}>A</Text>
      </TouchableOpacity>

      {/* ═══ Hint text ═══ */}
      <View style={S.hint}>
        <Text style={S.hintTxt}>
          Walk near trees & press A to shake apples
        </Text>
      </View>
    </View>
  );
}

/* ══════════════════════ STYLES ═══════════════════════════════ */

const SAFE_TOP = Platform.OS === "android" ? (RNStatusBar.currentHeight ?? 40) : 50;

const S = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#87ceeb",
  },
  canvas: {
    flex: 1,
  },

  /* HUD */
  hud: {
    position: "absolute",
    top: SAFE_TOP + 4,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  hudIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#e53935",
    alignItems: "center",
    justifyContent: "center",
  },
  hudDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#ffcdd2",
    marginTop: -2,
  },
  hudText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "700",
  },

  /* Dialog */
  dialogWrap: {
    position: "absolute",
    bottom: 160,
    left: 24,
    right: 24,
  },
  dialogBox: {
    backgroundColor: "#ffffffee",
    borderRadius: 16,
    padding: 18,
    borderWidth: 3,
    borderColor: "#66bb6a",
  },
  dialogName: {
    fontWeight: "800",
    fontSize: 15,
    color: "#1b5e20",
    marginBottom: 4,
  },
  dialogMsg: {
    fontSize: 15,
    color: "#333",
    lineHeight: 22,
  },
  dialogHint: {
    fontSize: 11,
    color: "#999",
    marginTop: 8,
    textAlign: "right",
  },

  /* D-Pad */
  dpad: {
    position: "absolute",
    bottom: 36,
    left: 24,
    alignItems: "center",
  },
  dpadRow: {
    flexDirection: "row",
    justifyContent: "center",
  },
  dBtn: {
    width: 54,
    height: 54,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    margin: 2,
  },
  dBtnUp: {},
  dBtnDown: {},
  dCenter: {
    width: 54,
    height: 54,
  },
  dTxt: {
    fontSize: 22,
    color: "#444",
  },

  /* Action button */
  actionBtn: {
    position: "absolute",
    bottom: 56,
    right: 32,
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: "#e53935",
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    borderWidth: 3,
    borderColor: "#c62828",
  },
  actionTxt: {
    fontSize: 30,
    fontWeight: "900",
    color: "#fff",
  },

  /* Hint */
  hint: {
    position: "absolute",
    top: SAFE_TOP + 48,
    left: 16,
    right: 16,
  },
  hintTxt: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    fontStyle: "italic",
  },
});
