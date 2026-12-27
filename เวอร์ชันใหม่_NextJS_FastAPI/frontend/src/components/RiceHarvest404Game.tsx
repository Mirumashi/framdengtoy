'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import * as THREE from 'three';
import { Home, ClipboardList, Volume2, VolumeX, RotateCcw } from 'lucide-react';

type HitLabel = 'PERFECT!' | 'GOOD' | 'MISS' | '';

interface SheafEntity {
  group: THREE.Group;
  z: number;
  speed: number;
  hit: boolean;
  missed: boolean;
  swayOffset: number;
}

interface GrainParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

const HIT_Z = 2.1;
const PERFECT_WINDOW = 0.42;
const GOOD_WINDOW = 0.92;
const SPAWN_Z = -14.5;
const DESPAWN_Z = 5.0;
const HIGH_SCORE_KEY = 'thunglom_404_harvest_highscore_v1';

function createSkyTexture(isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (isDark) {
      grad.addColorStop(0.0, '#1f2340');
      grad.addColorStop(0.32, '#4a325c');
      grad.addColorStop(0.62, '#c86f54');
      grad.addColorStop(0.84, '#f4b56a');
      grad.addColorStop(1.0, '#fde29c');
    } else {
      grad.addColorStop(0.0, '#4ea8de');
      grad.addColorStop(0.45, '#9cd9e2');
      grad.addColorStop(0.76, '#f6ecc4');
      grad.addColorStop(1.0, '#ffd88a');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBambooHatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d9b161';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 12) {
      ctx.fillStyle = y % 24 === 0 ? 'rgba(138, 94, 34, 0.28)' : 'rgba(255, 238, 180, 0.22)';
      ctx.fillRect(0, y, 256, 4);
    }
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = 'rgba(110, 74, 24, 0.16)';
      ctx.fillRect(x, 0, 2, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoilTrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#7e5a38';
    ctx.fillRect(0, 0, 256, 512);
    // Subtle track edge shading
    const edgeGrad = ctx.createLinearGradient(0, 0, 256, 0);
    edgeGrad.addColorStop(0.0, 'rgba(42, 28, 16, 0.45)');
    edgeGrad.addColorStop(0.18, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(0.82, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(1.0, 'rgba(42, 28, 16, 0.45)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, 256, 512);
    // Soft golden guide dashes down the center
    ctx.fillStyle = 'rgba(253, 224, 71, 0.26)';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(122, y, 12, 28);
    }
    // Subtle organic soil pebbles
    for (let i = 0; i < 160; i++) {
      const px = (i * 73) % 256;
      const py = (i * 137) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(62, 42, 22, 0.25)' : 'rgba(180, 140, 92, 0.2)';
      ctx.fillRect(px, py, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function RiceHarvest404Game() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [harvested, setHarvested] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [muted, setMuted] = useState(false);
  const [started, setStarted] = useState(false);
  const [hitFeedback, setHitFeedback] = useState<{ label: HitLabel; key: number }>({
    label: '',
    key: 0,
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(false);
  const startedRef = useRef(false);
  const swingRef = useRef<() => void>(() => {});
  const resetRef = useRef<() => void>(() => {});

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    startedRef.current = started;
  }, [started]);

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(HIGH_SCORE_KEY) || '0');
      if (Number.isFinite(saved) && saved > 0) setHighScore(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const playTone = useCallback((kind: 'perfect' | 'good' | 'miss' | 'swish') => {
    if (mutedRef.current || typeof window === 'undefined') return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (kind === 'perfect') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (kind === 'good') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.08);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (kind === 'miss') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
      }
    } catch {
      // ignore audio errors
    }
  }, []);

  const triggerSwing = useCallback(() => {
    if (!startedRef.current) {
      setStarted(true);
      startedRef.current = true;
    }
    swingRef.current();
  }, []);

  const handleRestart = useCallback(() => {
    setScore(0);
    setCombo(0);
    setHarvested(0);
    setHitFeedback({ label: '', key: 0 });
    setStarted(true);
    startedRef.current = true;
    resetRef.current();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isDark =
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark');
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 460;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.12 : 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyTex = createSkyTexture(isDark);
    const hatTex = createBambooHatTexture();
    const soilTex = createSoilTrackTexture();
    scene.background = skyTex;

    const fogColor = isDark ? 0xd98f5e : 0xf4e4be;
    scene.fog = new THREE.Fog(fogColor, 16, 42);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 90);
    camera.position.set(0.35, 3.25, 7.6);
    camera.lookAt(0, 0.85, -3.5);

    // Warm Golden-Hour / Sunset Lighting
    const hemi = new THREE.HemisphereLight(
      isDark ? 0xffcaa0 : 0xfff5d6,
      isDark ? 0x3b5933 : 0x62853c,
      isDark ? 1.15 : 1.25
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(isDark ? 0xffcfa0 : 0xfff2cc, isDark ? 2.4 : 2.35);
    sun.position.set(-8, 9, -10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0xffe4b5, 0.9);
    rimLight.position.set(6, 5, 8);
    scene.add(rimLight);

    // Glowing Sun Disk on the horizon
    const sunDisk = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 32),
      new THREE.MeshBasicMaterial({
        color: isDark ? 0xffd089 : 0xfff3b0,
        fog: false,
      })
    );
    sunDisk.position.set(-6.5, 4.6, -29);
    scene.add(sunDisk);

    const sunHalo = new THREE.Mesh(
      new THREE.CircleGeometry(5.6, 32),
      new THREE.MeshBasicMaterial({
        color: isDark ? 0xf59e0b : 0xfde68a,
        transparent: true,
        opacity: isDark ? 0.24 : 0.28,
        fog: false,
      })
    );
    sunHalo.position.set(-6.5, 4.6, -29.2);
    scene.add(sunHalo);

    // Puffy drifting clouds
    const cloudMat = new THREE.MeshBasicMaterial({
      color: isDark ? 0xffc6a8 : 0xfffdf5,
      transparent: true,
      opacity: isDark ? 0.55 : 0.85,
      fog: false,
    });
    const clouds: THREE.Group[] = [];
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.95 + (j === 1 ? 0.45 : 0), 10, 8),
          cloudMat
        );
        puff.scale.set(1.4, 0.6, 0.7);
        puff.position.set((j - 1) * 1.1, j === 1 ? 0.25 : 0, 0);
        c.add(puff);
      }
      c.position.set(-14 + i * 6.5, 6.2 + (i % 2) * 1.4, -22 - (i % 3) * 2.5);
      scene.add(c);
      clouds.push(c);
    }

    // Shared materials
    const grassMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x4b7738 : 0x6ba541,
      roughness: 0.9,
    });
    const soilMat = new THREE.MeshStandardMaterial({
      map: soilTex,
      roughness: 0.92,
    });
    const bundMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x5c7d36 : 0x5b8f39,
      roughness: 0.88,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x698ba8 : 0x58a6c9,
      roughness: 0.16,
      metalness: 0.35,
      emissive: isDark ? 0x3a2e2e : 0x0c3c52,
      emissiveIntensity: 0.25,
    });
    const goldenMat = new THREE.MeshStandardMaterial({
      color: 0xf4c430,
      roughness: 0.48,
      metalness: 0.08,
    });
    const stalkMat = new THREE.MeshStandardMaterial({
      color: 0x84bd45,
      roughness: 0.76,
    });

    // Ground plane
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(76, 70), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Irrigation canal reflecting golden sky on the left
    const canal = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 36), waterMat);
    canal.rotation.x = -Math.PI / 2;
    canal.position.set(-3.15, 0.02, -6);
    scene.add(canal);

    // Center rhythm track (scrollable soil texture)
    const lane = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.09, 24), soilMat);
    lane.position.set(0, 0.02, -5);
    lane.receiveShadow = true;
    scene.add(lane);

    // Side embankments (คันนา) with wooden edging
    const leftBund = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 26), bundMat);
    leftBund.position.set(-1.62, 0.1, -5);
    leftBund.receiveShadow = true;
    leftBund.castShadow = true;
    scene.add(leftBund);

    const rightBund = leftBund.clone();
    rightBund.position.x = 1.62;
    scene.add(rightBund);

    // Wooden rhythm rail markers along track
    const postMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
    for (let z = -12; z <= 3; z += 3) {
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.55, 7), postMat);
      pL.position.set(-1.62, 0.35, z);
      pL.castShadow = true;
      scene.add(pL);

      const pR = pL.clone();
      pR.position.x = 1.62;
      scene.add(pR);
    }

    // Lush rolling hills in background
    const hillColors = isDark ? [0x3d5538, 0x4c4850, 0x2f4931] : [0x5d9444, 0x6ea651, 0x4d803b];
    for (let i = -3; i <= 3; i++) {
      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(5.5 + Math.abs(i) * 0.7, 20, 12),
        new THREE.MeshStandardMaterial({ color: hillColors[Math.abs(i) % hillColors.length], roughness: 0.95 })
      );
      hill.scale.set(1.9, 0.58, 0.95);
      hill.position.set(i * 6.2, -1.45, -20 - Math.abs(i) * 1.4);
      scene.add(hill);
    }

    // Dense Instanced Golden Rice Field on both sides (320 blades!)
    const bladeCount = 320;
    const stalkGeo = new THREE.ConeGeometry(0.11, 0.95, 4);
    stalkGeo.translate(0, 0.45, 0);
    const stalkInst = new THREE.InstancedMesh(stalkGeo, goldenMat, bladeCount);
    const dummy = new THREE.Object3D();
    const instData: Array<{ x: number; z: number; h: number; phase: number }> = [];
    for (let i = 0; i < bladeCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      // Leave canal space on left
      const minOffset = side === 1 ? 2.25 : 4.65;
      const spread = ((i * 2.13) % 7.5);
      const x = side * (minOffset + spread);
      const z = -16 + ((i * 1.79) % 21);
      const h = 0.72 + ((i * 0.37) % 0.65);
      instData.push({ x, z, h, phase: (x + z) * 0.45 });
      dummy.position.set(x, 0.02, z);
      dummy.scale.set(1, h, 1);
      dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
      dummy.updateMatrix();
      stalkInst.setMatrixAt(i, dummy.matrix);
    }
    stalkInst.instanceMatrix.needsUpdate = true;
    scene.add(stalkInst);

    // Cozy Thai Rice Pavilion (ศาลาทุ่งนา) on the right meadow
    const hut = new THREE.Group();
    hut.position.set(5.4, 0, -7.8);
    hut.rotation.y = -0.35;
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4e2d, roughness: 0.88 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xa64b2a, roughness: 0.82 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 2.2), woodMat);
    deck.position.y = 0.85;
    deck.castShadow = true;
    hut.add(deck);
    for (const [px, pz] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.2, 8), woodMat);
      leg.position.set(px, 1.1, pz);
      leg.castShadow = true;
      hut.add(leg);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.15, 4), roofMat);
    roof.position.y = 2.68;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.15, 1, 0.95);
    roof.castShadow = true;
    hut.add(roof);
    // Warm glowing lantern inside the pavilion
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe082 })
    );
    lantern.position.set(0, 1.85, 0);
    hut.add(lantern);
    const lanternLight = new THREE.PointLight(0xffb74d, 3.2, 9);
    lanternLight.position.set(0, 1.7, 0.5);
    hut.add(lanternLight);
    scene.add(hut);

    // Thai Sugar Palm Trees (ต้นตาล) framing the horizon
    const addPalmTree = (x: number, z: number, height: number, lean: number) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.24, height, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.92 })
      );
      trunk.position.y = height / 2;
      trunk.rotation.z = lean;
      trunk.castShadow = true;
      tree.add(trunk);

      const crownX = -Math.sin(lean) * (height / 2);
      const crownY = Math.cos(lean) * height;
      const frondMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x3b6e35 : 0x3f7d32,
        roughness: 0.85,
      });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.52, 2.0, 5), frondMat);
        frond.position.set(
          crownX + Math.cos(a) * 0.78,
          crownY - 0.1,
          Math.sin(a) * 0.78
        );
        frond.rotation.z = -Math.cos(a) * 1.15;
        frond.rotation.x = Math.sin(a) * 1.15;
        frond.castShadow = true;
        tree.add(frond);
      }
      scene.add(tree);
    };
    addPalmTree(-5.9, -11.5, 5.2, -0.06);
    addPalmTree(-7.8, -14.0, 6.1, 0.05);
    addPalmTree(7.4, -12.8, 5.6, 0.07);
    addPalmTree(9.2, -10.5, 4.6, -0.04);

    // Double-ring glowing Harvest Zone
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    const hitRing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.075, 14, 42), ringMat);
    hitRing.rotation.x = Math.PI / 2;
    hitRing.position.set(0, 0.09, HIT_Z);
    scene.add(hitRing);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.7, 0.032, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.set(0, 0.095, HIT_Z);
    scene.add(innerRing);

    const innerPad = new THREE.Mesh(
      new THREE.CircleGeometry(0.88, 36),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.34,
      })
    );
    innerPad.rotation.x = -Math.PI / 2;
    innerPad.position.set(0, 0.075, HIT_Z);
    scene.add(innerPad);

    // Floating golden pollen / fireflies
    const moteCount = 42;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 16;
      motePositions[i * 3 + 1] = 0.6 + Math.random() * 3.8;
      motePositions[i * 3 + 2] = -14 + Math.random() * 19;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffe985,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Woven Rice Basket beside the farmer that fills up as you harvest
    const basket = new THREE.Group();
    basket.position.set(2.08, 0.05, HIT_Z + 0.9);
    const basketBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.34, 0.52, 14),
      new THREE.MeshStandardMaterial({ map: hatTex, roughness: 0.85 })
    );
    basketBody.position.y = 0.26;
    basketBody.castShadow = true;
    basket.add(basketBody);
    const basketFill = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 12, 10),
      goldenMat
    );
    basketFill.scale.set(1, 0.45, 1);
    basketFill.position.y = 0.44;
    basketFill.visible = false;
    basket.add(basketFill);
    scene.add(basket);

    // Stylized Thai Farmer (More expressive & sculpted)
    const farmer = new THREE.Group();
    farmer.position.set(1.42, 0.05, HIT_Z + 0.05);
    farmer.rotation.y = -Math.PI * 0.48;

    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x244c7a, roughness: 0.78 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2d2d2d, roughness: 0.88 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdfa26c, roughness: 0.72 });
    const hatMat = new THREE.MeshStandardMaterial({ map: hatTex, roughness: 0.78 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: 0.8 });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xf3f4f6,
      metalness: 0.9,
      roughness: 0.18,
    });

    const legGeo = new THREE.CylinderGeometry(0.115, 0.095, 0.64, 10);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.15, 0.32, 0);
    leftLeg.castShadow = true;
    farmer.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.15, 0.32, 0);
    rightLeg.castShadow = true;
    farmer.add(rightLeg);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.29, 0.72, 14), shirtMat);
    torso.position.set(0, 0.96, 0);
    torso.castShadow = true;
    farmer.add(torso);

    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 8, 20), clothMat);
    sash.rotation.x = Math.PI / 2;
    sash.position.set(0, 0.68, 0);
    farmer.add(sash);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), skinMat);
    head.position.set(0, 1.5, 0);
    head.castShadow = true;
    farmer.add(head);

    // Friendly little eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1c1917 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat);
    eyeL.position.set(-0.08, 1.5, 0.2);
    farmer.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.08;
    farmer.add(eyeR);

    // Bamboo Ngob Hat with brim band
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.34, 20), hatMat);
    hat.position.set(0, 1.72, 0);
    hat.castShadow = true;
    farmer.add(hat);

    // Left resting arm
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.52, 8), shirtMat);
    leftArm.position.set(-0.32, 1.05, 0.08);
    leftArm.rotation.z = 0.32;
    farmer.add(leftArm);

    // Sickle arm pivot
    const armPivot = new THREE.Group();
    armPivot.position.set(0.26, 1.18, 0.1);
    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.56, 8), shirtMat);
    rightArm.position.set(0, -0.16, 0.22);
    rightArm.rotation.x = Math.PI * 0.42;
    armPivot.add(rightArm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), skinMat);
    hand.position.set(0, -0.22, 0.46);
    armPivot.add(hand);

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.038, 0.44, 8),
      new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.9 })
    );
    handle.position.set(0, -0.22, 0.62);
    handle.rotation.x = Math.PI * 0.5;
    armPivot.add(handle);

    const blade = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.036, 8, 22, Math.PI * 0.98),
      bladeMat
    );
    blade.position.set(-0.24, -0.22, 0.88);
    blade.rotation.x = Math.PI * 0.5;
    blade.rotation.z = -Math.PI * 0.25;
    armPivot.add(blade);

    farmer.add(armPivot);
    scene.add(farmer);

    // Slash arc flash
    const slashArc = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.065, 8, 28, Math.PI * 0.72),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
      })
    );
    slashArc.rotation.x = Math.PI / 2;
    slashArc.rotation.z = Math.PI * 0.65;
    slashArc.position.set(0, 0.75, HIT_Z - 0.15);
    scene.add(slashArc);

    // Entities
    const sheaves: SheafEntity[] = [];
    const particles: GrainParticle[] = [];
    const particleGeo = new THREE.SphereGeometry(0.07, 6, 6);
    const perfectParticleMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const goodParticleMat = new THREE.MeshBasicMaterial({ color: 0x86efac });

    let currentScore = 0;
    let currentCombo = 0;
    let currentHarvested = 0;
    let currentHighScore = 0;
    try {
      currentHighScore = Number(window.localStorage.getItem(HIGH_SCORE_KEY) || '0') || 0;
    } catch {
      currentHighScore = 0;
    }

    let spawnTimer = 0.75;
    let swingAnim = 0;
    let ringPulse = 0;
    let feedbackKey = 0;

    const createSheaf = (): SheafEntity => {
      const group = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.34, 10), stalkMat);
      base.position.y = 0.17;
      base.castShadow = true;
      group.add(base);

      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.12, 6), stalkMat);
        stalk.position.set(Math.cos(angle) * 0.19, 0.66, Math.sin(angle) * 0.19);
        stalk.rotation.z = Math.cos(angle) * 0.16;
        stalk.rotation.x = Math.sin(angle) * 0.16;
        stalk.castShadow = true;
        group.add(stalk);

        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.48, 7), goldenMat);
        ear.position.set(Math.cos(angle) * 0.28, 1.24, Math.sin(angle) * 0.28);
        ear.rotation.z = Math.cos(angle) * 0.38;
        ear.rotation.x = Math.sin(angle) * 0.38;
        ear.castShadow = true;
        group.add(ear);
      }

      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.27, 0.04, 6, 16),
        new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: 0.7 })
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.46;
      group.add(band);

      group.position.set(0, 0, SPAWN_Z);
      scene.add(group);
      const speedBoost = Math.min(2.6, currentHarvested * 0.06);
      return {
        group,
        z: SPAWN_Z,
        speed: 5.0 + speedBoost,
        hit: false,
        missed: false,
        swayOffset: Math.random() * Math.PI * 2,
      };
    };

    const spawnBurst = (zPos: number, isPerfect: boolean) => {
      const count = isPerfect ? 18 : 10;
      const mat = isPerfect ? perfectParticleMat : goodParticleMat;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(particleGeo, mat);
        mesh.position.set(0, 0.85, zPos);
        scene.add(mesh);
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.8 + Math.random() * (isPerfect ? 3.5 : 2.3);
        particles.push({
          mesh,
          vel: new THREE.Vector3(
            Math.cos(angle) * speed,
            2.4 + Math.random() * 3.0,
            Math.sin(angle) * speed
          ),
          life: 0,
          maxLife: 0.55 + Math.random() * 0.25,
        });
      }
    };

    const recordHit = (label: HitLabel) => {
      feedbackKey += 1;
      setHitFeedback({ label, key: feedbackKey });
    };

    swingRef.current = () => {
      swingAnim = 1.0;
      ringPulse = 1.0;

      let best: SheafEntity | null = null;
      let bestDist = Infinity;
      for (const s of sheaves) {
        if (s.hit || s.missed) continue;
        const d = Math.abs(s.z - HIT_Z);
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }

      if (best && bestDist <= PERFECT_WINDOW) {
        best.hit = true;
        currentCombo += 1;
        currentHarvested += 1;
        const mult = Math.min(4, 1 + Math.floor(currentCombo / 5));
        currentScore += 100 * mult;
        setCombo(currentCombo);
        setHarvested(currentHarvested);
        setScore(currentScore);
        basketFill.visible = true;
        basketFill.scale.y = Math.min(1.15, 0.35 + currentHarvested * 0.08);
        if (currentScore > currentHighScore) {
          currentHighScore = currentScore;
          setHighScore(currentScore);
          try {
            window.localStorage.setItem(HIGH_SCORE_KEY, String(currentScore));
          } catch {
            // ignore
          }
        }
        spawnBurst(best.z, true);
        scene.remove(best.group);
        recordHit('PERFECT!');
        playTone('perfect');
      } else if (best && bestDist <= GOOD_WINDOW) {
        best.hit = true;
        currentCombo += 1;
        currentHarvested += 1;
        const mult = Math.min(4, 1 + Math.floor(currentCombo / 5));
        currentScore += 50 * mult;
        setCombo(currentCombo);
        setHarvested(currentHarvested);
        setScore(currentScore);
        basketFill.visible = true;
        basketFill.scale.y = Math.min(1.15, 0.35 + currentHarvested * 0.08);
        if (currentScore > currentHighScore) {
          currentHighScore = currentScore;
          setHighScore(currentScore);
          try {
            window.localStorage.setItem(HIGH_SCORE_KEY, String(currentScore));
          } catch {
            // ignore
          }
        }
        spawnBurst(best.z, false);
        scene.remove(best.group);
        recordHit('GOOD');
        playTone('good');
      } else {
        playTone('swish');
      }
    };

    resetRef.current = () => {
      for (const s of sheaves) scene.remove(s.group);
      sheaves.length = 0;
      for (const p of particles) scene.remove(p.mesh);
      particles.length = 0;
      currentScore = 0;
      currentCombo = 0;
      currentHarvested = 0;
      basketFill.visible = false;
      spawnTimer = 0.45;
    };

    const starter = createSheaf();
    starter.z = -5.5;
    starter.group.position.z = starter.z;
    sheaves.push(starter);

    const timer = new THREE.Timer();
    timer.connect(document);

    const animate = () => {
      timer.update();
      const dt = Math.min(0.05, timer.getDelta());
      const elapsed = timer.getElapsed();

      // Scroll soil texture softly when playing
      if (startedRef.current && !prefersReducedMotion) {
        soilTex.offset.y -= dt * 0.42;
      }

      // Wind wave across instanced golden rice field
      if (!prefersReducedMotion) {
        for (let i = 0; i < bladeCount; i++) {
          const d = instData[i];
          dummy.position.set(d.x, 0.02, d.z);
          dummy.scale.set(1, d.h, 1);
          dummy.rotation.set(
            Math.sin(elapsed * 2.1 + d.phase) * 0.08,
            0,
            Math.cos(elapsed * 1.7 + d.phase) * 0.1
          );
          dummy.updateMatrix();
          stalkInst.setMatrixAt(i, dummy.matrix);
        }
        stalkInst.instanceMatrix.needsUpdate = true;

        // Drift clouds gently
        for (const c of clouds) {
          c.position.x += dt * 0.18;
          if (c.position.x > 20) c.position.x = -20;
        }

        // Bob floating pollen
        motes.position.y = Math.sin(elapsed * 1.2) * 0.16;
        motes.rotation.y = elapsed * 0.03;

        // Farmer gentle idle breathing
        farmer.position.y = 0.05 + Math.sin(elapsed * 3.1) * 0.035;
      }

      // Sickle swing
      if (swingAnim > 0) {
        swingAnim = Math.max(0, swingAnim - dt * 5.2);
        const curve = Math.sin(swingAnim * Math.PI);
        armPivot.rotation.y = curve * 1.5;
        armPivot.rotation.x = -curve * 0.35;
        (slashArc.material as THREE.MeshBasicMaterial).opacity = curve * 0.9;
        slashArc.rotation.z = Math.PI * 0.5 + (1 - swingAnim) * 0.85;
      } else {
        armPivot.rotation.y *= 0.85;
        armPivot.rotation.x *= 0.85;
        (slashArc.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      // Ring pulse
      if (ringPulse > 0) {
        ringPulse = Math.max(0, ringPulse - dt * 4.5);
        const sc = 1 + ringPulse * 0.16;
        hitRing.scale.set(sc, sc, 1);
      } else {
        hitRing.scale.set(1, 1, 1);
      }

      if (startedRef.current) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          sheaves.push(createSheaf());
          const minInterval = Math.max(0.66, 1.36 - currentHarvested * 0.02);
          spawnTimer = minInterval + Math.random() * 0.32;
        }
      }

      for (let i = sheaves.length - 1; i >= 0; i--) {
        const s = sheaves[i];
        if (s.hit) {
          sheaves.splice(i, 1);
          continue;
        }
        if (startedRef.current) {
          s.z += s.speed * dt;
          s.group.position.z = s.z;
        }
        if (!prefersReducedMotion) {
          s.group.rotation.z = Math.sin(elapsed * 2.6 + s.swayOffset) * 0.05;
        }
        if (!s.missed && s.z > HIT_Z + GOOD_WINDOW) {
          s.missed = true;
          currentCombo = 0;
          setCombo(0);
          recordHit('MISS');
          playTone('miss');
        }
        if (s.z > DESPAWN_Z) {
          scene.remove(s.group);
          sheaves.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
          continue;
        }
        p.vel.y -= 7.8 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        const sc = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(Math.max(0.1, sc));
      }

      renderer.render(scene, camera);
    };

    renderer.setAnimationLoop(animate);

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) {
          return;
        }
        e.preventDefault();
        triggerSwing();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      renderer.setAnimationLoop(null);
      timer.dispose();
      skyTex.dispose();
      hatTex.dispose();
      soilTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [playTone, triggerSwing]);

  const feedbackColor =
    hitFeedback.label === 'PERFECT!'
      ? 'text-amber-300'
      : hitFeedback.label === 'GOOD'
      ? 'text-emerald-300'
      : 'text-rose-300';

  return (
    <div className="min-h-screen bg-[var(--surface-paper)] text-[var(--ink-primary)] flex flex-col">
      <header className="w-full max-w-5xl mx-auto px-4 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
            ข้อผิดพลาด 404 • กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            ไม่พบหน้าที่คุณเปิดอยู่
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-0.5">
            พักสายตาเกี่ยวข้าวยามเย็นกันสักรอบ แล้วกดปุ่มด้านล่างกลับหน้าหลักได้เลยครับ
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-xs font-bold hover:bg-[var(--surface-subtle)]"
            aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            <span>{muted ? 'ปิดเสียง' : 'เปิดเสียง'}</span>
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-xs font-bold hover:bg-[var(--surface-subtle)]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>เริ่มใหม่</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 pb-6 flex flex-col gap-3">
        <div className="relative w-full h-[400px] sm:h-[460px] rounded-2xl overflow-hidden border border-[var(--border-hairline)] shadow-xl select-none">
          <div
            ref={containerRef}
            onPointerDown={triggerSwing}
            className="w-full h-full cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label="พื้นที่เกม 3D กดเพื่อเกี่ยวข้าว"
          />

          {/* Compact Score Chips */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <div className="rounded-xl bg-stone-950/65 px-3 py-1.5 text-white border border-white/15">
                <div className="text-[11px] opacity-80">คะแนน</div>
                <div className="font-heading text-lg font-bold leading-tight">{score}</div>
              </div>
              <div className="rounded-xl bg-stone-950/65 px-3 py-1.5 text-white border border-white/15">
                <div className="text-[11px] opacity-80">คอมโบ</div>
                <div className="font-heading text-lg font-bold leading-tight text-amber-300">
                  {combo}x
                </div>
              </div>
              <div className="rounded-xl bg-stone-950/65 px-3 py-1.5 text-white border border-white/15">
                <div className="text-[11px] opacity-80">เกี่ยวแล้ว</div>
                <div className="font-heading text-lg font-bold leading-tight text-emerald-300">
                  {harvested} กำ
                </div>
              </div>
            </div>
            <div className="rounded-xl bg-stone-950/65 px-3 py-1.5 text-white text-right border border-white/15">
              <div className="text-[11px] opacity-80">สูงสุด</div>
              <div className="font-heading text-lg font-bold leading-tight">{highScore}</div>
            </div>
          </div>

          {/* Center Feedback */}
          {hitFeedback.label && (
            <div
              key={hitFeedback.key}
              className={`pointer-events-none absolute inset-x-0 top-20 text-center font-heading text-3xl sm:text-4xl font-black drop-shadow-[0_3px_8px_rgba(0,0,0,0.6)] ${feedbackColor}`}
            >
              {hitFeedback.label}
            </div>
          )}

          {/* Start Hint */}
          {!started && (
            <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center px-4">
              <div className="rounded-xl bg-stone-950/75 px-4 py-2 text-center text-white border border-amber-300/40">
                <div className="font-heading text-sm font-bold text-amber-200">
                  แตะฉาก 3D หรือกด Space เมื่อรวงข้าวทองเข้าวงแสง
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Solid Action Bar BELOW the canvas so it NEVER covers the harvest ring */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-900 transition-colors"
            >
              <Home className="h-4 w-4" />
              <span>กลับหน้าแผนที่</span>
            </Link>
            <Link
              href="/checklists"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] px-5 py-2.5 text-sm font-bold hover:bg-[var(--surface-subtle)] transition-colors"
            >
              <ClipboardList className="h-4 w-4" />
              <span>ไปหน้าบันทึกทำนา</span>
            </Link>
          </div>

          <button
            type="button"
            onClick={triggerSwing}
            className="w-full sm:w-auto min-w-[200px] min-h-11 rounded-xl border border-amber-400 bg-amber-500 px-6 py-2.5 font-heading text-sm font-bold text-stone-950 shadow-md hover:bg-amber-400 active:scale-95 transition-transform"
          >
            {started ? 'เกี่ยวข้าว! (Space)' : 'เริ่มเล่นและเกี่ยวข้าว'}
          </button>
        </div>
      </main>
    </div>
  );
}
