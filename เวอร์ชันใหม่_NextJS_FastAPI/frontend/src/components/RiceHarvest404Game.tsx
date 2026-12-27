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
const GOOD_WINDOW = 0.9;
const SPAWN_Z = -13;
const DESPAWN_Z = 4.8;
const HIGH_SCORE_KEY = 'thunglom_404_harvest_highscore_v1';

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
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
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
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
        gain.gain.setValueAtTime(0.06, now);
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
    const height = container.clientHeight || 420;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 0.95 : 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = isDark ? 0x101c15 : 0xeef3df;
    scene.background = new THREE.Color(skyColor);
    scene.fog = new THREE.Fog(skyColor, 14, 34);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 80);
    camera.position.set(0, 3.6, 7.6);
    camera.lookAt(0, 0.6, -1.5);

    // Lighting: warm golden-hour rice field
    const hemi = new THREE.HemisphereLight(
      isDark ? 0xa3c9b0 : 0xfff8dc,
      isDark ? 0x1c2b20 : 0x5d7a3c,
      isDark ? 0.9 : 1.15
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(isDark ? 0xd9e8b8 : 0xfff0c2, isDark ? 1.5 : 2.1);
    sun.position.set(6, 10, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    scene.add(sun);

    // Shared materials
    const groundMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x1e3325 : 0x6ea04c,
      roughness: 0.92,
    });
    const soilMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x3b2f24 : 0x8b6b45,
      roughness: 0.96,
    });
    const bundMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x2c3e26 : 0x5a853c,
      roughness: 0.9,
    });
    const goldenMat = new THREE.MeshStandardMaterial({
      color: 0xe7b93c,
      roughness: 0.55,
      metalness: 0.08,
    });
    const stalkMat = new THREE.MeshStandardMaterial({
      color: 0x7cb342,
      roughness: 0.78,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });

    // Ground plane
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Muddy rice track lane
    const lane = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 22), soilMat);
    lane.position.set(0, 0.02, -4.5);
    lane.receiveShadow = true;
    scene.add(lane);

    // Side embankments (คันนา)
    const leftBund = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 24), bundMat);
    leftBund.position.set(-1.58, 0.1, -4.5);
    leftBund.receiveShadow = true;
    leftBund.castShadow = true;
    scene.add(leftBund);

    const rightBund = leftBund.clone();
    rightBund.position.x = 1.58;
    scene.add(rightBund);

    // Glowing Harvest Zone Ring
    const hitRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 12, 36), ringMat);
    hitRing.rotation.x = Math.PI / 2;
    hitRing.position.set(0, 0.09, HIT_Z);
    scene.add(hitRing);

    const innerPad = new THREE.Mesh(
      new THREE.CircleGeometry(0.86, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: isDark ? 0.22 : 0.32,
      })
    );
    innerPad.rotation.x = -Math.PI / 2;
    innerPad.position.set(0, 0.075, HIT_Z);
    scene.add(innerPad);

    // Background hills
    const hillMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x16281c : 0x5c8f47,
      roughness: 0.95,
    });
    for (let i = -2; i <= 2; i++) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(5 + Math.abs(i) * 0.8, 18, 12), hillMat);
      hill.scale.set(1.8, 0.55, 0.9);
      hill.position.set(i * 6.5, -1.3, -18 - Math.abs(i) * 1.6);
      scene.add(hill);
    }

    // Background decorative rice tufts on both sides
    const tuftGeo = new THREE.ConeGeometry(0.22, 0.9, 5);
    for (let i = 0; i < 36; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tuft = new THREE.Mesh(tuftGeo, i % 3 === 0 ? goldenMat : stalkMat);
      const x = side * (2.4 + ((i * 1.37) % 6.2));
      const z = -15 + ((i * 1.91) % 20);
      tuft.position.set(x, 0.42, z);
      tuft.rotation.z = side * 0.08;
      scene.add(tuft);
    }

    // Stylized 3D Thai Farmer with งอบ (conical bamboo hat) & เคียว (sickle)
    const farmer = new THREE.Group();
    farmer.position.set(1.35, 0, HIT_Z + 0.1);
    farmer.rotation.y = -Math.PI * 0.42;

    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.9 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a06c, roughness: 0.78 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xdcb466, roughness: 0.82 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.85 });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      metalness: 0.85,
      roughness: 0.22,
    });

    const legGeo = new THREE.CylinderGeometry(0.11, 0.1, 0.62, 10);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.15, 0.31, 0);
    leftLeg.castShadow = true;
    farmer.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.15, 0.31, 0);
    rightLeg.castShadow = true;
    farmer.add(rightLeg);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.68, 12), shirtMat);
    torso.position.set(0, 0.92, 0);
    torso.castShadow = true;
    farmer.add(torso);

    // ผ้าขาวม้า waist sash
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 8, 18), clothMat);
    sash.rotation.x = Math.PI / 2;
    sash.position.set(0, 0.66, 0);
    farmer.add(sash);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
    head.position.set(0, 1.44, 0);
    head.castShadow = true;
    farmer.add(head);

    // หมวกงอบ (conical bamboo hat)
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.32, 16), hatMat);
    hat.position.set(0, 1.66, 0);
    hat.castShadow = true;
    farmer.add(hat);

    // Sickle arm pivot
    const armPivot = new THREE.Group();
    armPivot.position.set(0.24, 1.15, 0.1);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.56, 8), shirtMat);
    arm.position.set(0, -0.18, 0.2);
    arm.rotation.x = Math.PI * 0.42;
    armPivot.add(arm);

    // Wooden handle + curved sickle blade
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.9 })
    );
    handle.position.set(0, -0.22, 0.55);
    handle.rotation.x = Math.PI * 0.5;
    armPivot.add(handle);

    const blade = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.032, 8, 18, Math.PI * 0.95),
      bladeMat
    );
    blade.position.set(-0.22, -0.22, 0.78);
    blade.rotation.x = Math.PI * 0.5;
    blade.rotation.z = -Math.PI * 0.25;
    armPivot.add(blade);

    farmer.add(armPivot);
    scene.add(farmer);

    // Slash arc flash
    const slashArc = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.055, 8, 24, Math.PI * 0.7),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
      })
    );
    slashArc.rotation.x = Math.PI / 2;
    slashArc.rotation.z = Math.PI * 0.65;
    slashArc.position.set(0, 0.72, HIT_Z - 0.15);
    scene.add(slashArc);

    // Game state refs inside Three loop
    const sheaves: SheafEntity[] = [];
    const particles: GrainParticle[] = [];
    const particleGeo = new THREE.SphereGeometry(0.065, 6, 6);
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

    let spawnTimer = 0.8;
    let swingAnim = 0;
    let ringPulse = 0;
    let feedbackKey = 0;

    const createSheaf = (): SheafEntity => {
      const group = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.32, 8), stalkMat);
      base.position.y = 0.16;
      base.castShadow = true;
      group.add(base);

      // 5 golden rice stalks bundled
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.05, 6), stalkMat);
        stalk.position.set(Math.cos(angle) * 0.16, 0.62, Math.sin(angle) * 0.16);
        stalk.rotation.z = Math.cos(angle) * 0.14;
        stalk.rotation.x = Math.sin(angle) * 0.14;
        stalk.castShadow = true;
        group.add(stalk);

        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 7), goldenMat);
        ear.position.set(Math.cos(angle) * 0.24, 1.15, Math.sin(angle) * 0.24);
        ear.rotation.z = Math.cos(angle) * 0.35;
        ear.rotation.x = Math.sin(angle) * 0.35;
        ear.castShadow = true;
        group.add(ear);
      }

      // Red tie band
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.23, 0.035, 6, 14),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.45;
      group.add(band);

      group.position.set(0, 0, SPAWN_Z);
      scene.add(group);
      const speedBoost = Math.min(2.6, currentHarvested * 0.06);
      return {
        group,
        z: SPAWN_Z,
        speed: 4.9 + speedBoost,
        hit: false,
        missed: false,
        swayOffset: Math.random() * Math.PI * 2,
      };
    };

    const spawnBurst = (zPos: number, isPerfect: boolean) => {
      const count = isPerfect ? 14 : 8;
      const mat = isPerfect ? perfectParticleMat : goodParticleMat;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(particleGeo, mat);
        mesh.position.set(0, 0.75, zPos);
        scene.add(mesh);
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * (isPerfect ? 3.2 : 2.1);
        particles.push({
          mesh,
          vel: new THREE.Vector3(
            Math.cos(angle) * speed,
            2.2 + Math.random() * 2.8,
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

      // Find closest unhit sheaf near HIT_Z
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
      spawnTimer = 0.45;
    };

    // Spawn 1 initial sheaf right away so the scene looks alive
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

      // Gentle farmer idle bounce
      if (!prefersReducedMotion) {
        farmer.position.y = Math.sin(elapsed * 3.2) * 0.035;
      }

      // Sickle swing animation
      if (swingAnim > 0) {
        swingAnim = Math.max(0, swingAnim - dt * 5.2);
        const curve = Math.sin(swingAnim * Math.PI);
        armPivot.rotation.y = curve * 1.45;
        armPivot.rotation.x = -curve * 0.35;
        (slashArc.material as THREE.MeshBasicMaterial).opacity = curve * 0.85;
        slashArc.rotation.z = Math.PI * 0.5 + (1 - swingAnim) * 0.85;
      } else {
        armPivot.rotation.y *= 0.85;
        armPivot.rotation.x *= 0.85;
        (slashArc.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      // Harvest ring pulse
      if (ringPulse > 0) {
        ringPulse = Math.max(0, ringPulse - dt * 4.5);
        const sc = 1 + ringPulse * 0.16;
        hitRing.scale.set(sc, sc, 1);
      } else {
        hitRing.scale.set(1, 1, 1);
      }

      // Spawner
      if (startedRef.current) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          sheaves.push(createSheaf());
          const minInterval = Math.max(0.68, 1.38 - currentHarvested * 0.02);
          spawnTimer = minInterval + Math.random() * 0.35;
        }
      }

      // Update sheaves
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
          s.group.rotation.z = Math.sin(elapsed * 2.6 + s.swayOffset) * 0.045;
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

      // Update burst particles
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
        const s = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(Math.max(0.1, s));
      }

      renderer.render(scene, camera);
    };

    renderer.setAnimationLoop(animate);

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 420;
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
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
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
      {/* Top 404 header */}
      <header className="w-full max-w-5xl mx-auto px-4 pt-6 pb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
            ข้อผิดพลาด 404 • กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            ไม่พบหน้าที่คุณเปิดอยู่
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-0.5">
            ลองกดเกี่ยวข้าวให้ตรงวงแสงสีทองระหว่างพักสายตา หรือกดปุ่มด้านล่างเพื่อกลับหน้าหลักครับ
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

      {/* 3D Canvas Stage */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 pb-6 flex flex-col gap-4">
        <div className="relative w-full h-[380px] sm:h-[440px] rounded-2xl overflow-hidden border border-[var(--border-hairline)] shadow-lg select-none">
          <div
            ref={containerRef}
            onPointerDown={triggerSwing}
            className="w-full h-full cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label="พื้นที่เกม 3D กดเพื่อเกี่ยวข้าว"
          />

          {/* Compact HUD */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <div className="rounded-xl bg-black/55 px-3 py-1.5 text-white backdrop-blur-sm">
                <div className="text-[11px] opacity-80">คะแนน</div>
                <div className="font-heading text-lg font-bold leading-tight">{score}</div>
              </div>
              <div className="rounded-xl bg-black/55 px-3 py-1.5 text-white backdrop-blur-sm">
                <div className="text-[11px] opacity-80">คอมโบ</div>
                <div className="font-heading text-lg font-bold leading-tight text-amber-300">
                  {combo}x
                </div>
              </div>
              <div className="rounded-xl bg-black/55 px-3 py-1.5 text-white backdrop-blur-sm">
                <div className="text-[11px] opacity-80">เกี่ยวแล้ว</div>
                <div className="font-heading text-lg font-bold leading-tight text-emerald-300">
                  {harvested} กำ
                </div>
              </div>
            </div>
            <div className="rounded-xl bg-black/55 px-3 py-1.5 text-white text-right backdrop-blur-sm">
              <div className="text-[11px] opacity-80">สูงสุด</div>
              <div className="font-heading text-lg font-bold leading-tight">{highScore}</div>
            </div>
          </div>

          {/* Center Feedback */}
          {hitFeedback.label && (
            <div
              key={hitFeedback.key}
              className={`pointer-events-none absolute inset-x-0 top-20 text-center font-heading text-3xl sm:text-4xl font-black drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] ${feedbackColor}`}
            >
              {hitFeedback.label}
            </div>
          )}

          {/* Start Overlay */}
          {!started && (
            <div className="pointer-events-none absolute inset-0 flex items-end justify-center pb-20">
              <div className="rounded-2xl bg-black/65 px-5 py-3 text-center text-white">
                <div className="font-heading text-lg font-bold">แตะหน้าจอ หรือกด Space เพื่อเริ่มเกี่ยวข้าว!</div>
                <div className="text-xs opacity-85 mt-0.5">
                  กดตอนรวงข้าวทองเข้ามาในวงแสงด้านหน้าชาวนา
                </div>
              </div>
            </div>
          )}

          {/* Big Tactile Harvest Button */}
          <div className="absolute bottom-4 inset-x-0 flex justify-center px-4">
            <button
              type="button"
              onClick={triggerSwing}
              className="w-full max-w-xs min-h-12 rounded-2xl border-2 border-amber-300 bg-amber-500 px-6 py-2.5 font-heading text-base font-bold text-stone-950 shadow-xl active:scale-95 transition-transform"
            >
              {started ? 'เกี่ยวข้าว! (Space)' : 'เริ่มเล่นและเกี่ยวข้าว'}
            </button>
          </div>
        </div>

        {/* Clear recovery navigation */}
        <div className="flex flex-wrap items-center justify-center gap-3">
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
      </main>
    </div>
  );
}
