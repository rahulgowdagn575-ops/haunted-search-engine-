import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Home, Volume2, VolumeX } from 'lucide-react';
import { RunnerVariant } from '../types/app';
import { horrorAudio } from '../audio/horrorAudio';
import { createRunnerTrackTexture } from '../three/proceduralTextures';
import {
  createBonePileGroup,
  createDemonModel,
  createFlyingBats,
  createStrikerModel,
} from '../three/stadiumModels';

interface HorrorRunnerGameProps {
  variant: RunnerVariant;
  onDiedReturnHome: () => void;
}

type ObstacleKind = 'low-barrier' | 'high-scythe' | 'pillar' | 'pit';

interface ActiveObstacle {
  kind: ObstacleKind;
  lane: number; // -1, 0, 1
  z: number;
  mesh: THREE.Group;
  passed: boolean;
}

interface ActiveSoul {
  lane: number;
  z: number;
  y: number;
  mesh: THREE.Mesh;
  collected: boolean;
}

const LANE_X = [-2.35, 0, 2.35];
const SEGMENT_LENGTH = 12;
const SEGMENT_COUNT = 10;

export const HorrorRunnerGame: React.FC<HorrorRunnerGameProps> = ({
  variant,
  onDiedReturnHome,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [distance, setDistance] = useState(0);
  const [souls, setSouls] = useState(0);
  const [isDead, setIsDead] = useState(false);
  const [countdown, setCountdown] = useState(2);
  const [lightningFlash, setLightningFlash] = useState(false);
  const [muted, setMuted] = useState(() => horrorAudio.isMuted());

  const inputQueueRef = useRef<{
    moveLane: (delta: number) => void;
    jump: () => void;
    slide: () => void;
  } | null>(null);

  const onDiedRef = useRef(onDiedReturnHome);
  onDiedRef.current = onDiedReturnHome;

  useEffect(() => {
    horrorAudio.startRunnerAmbience();
    return () => {
      horrorAudio.stopAmbience();
    };
  }, []);

  useEffect(() => {
    if (!isDead) return;
    setCountdown(2);
    const interval = window.setInterval(() => {
      setCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    const timer = window.setTimeout(() => {
      onDiedRef.current();
    }, 2400);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, [isDead]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const isCrypt = variant === 'crypt';
    const bgHex = isCrypt ? 0x040908 : 0x0e0504;
    const accentHex = isCrypt ? 0x34d399 : 0xf97316;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.036);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / container.clientHeight,
      0.1,
      120
    );
    camera.position.set(0, 3.8, 6.2);

    const hemi = new THREE.HemisphereLight(isCrypt ? 0x3b6e5c : 0x5c2b1e, 0x090707, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(isCrypt ? 0x99f6e4 : 0xff8c42, 1.65);
    keyLight.position.set(8, 16, 10);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const runnerLightning = new THREE.DirectionalLight(0xcbd5e1, 0);
    runnerLightning.position.set(-12, 22, -8);
    scene.add(runnerLightning);

    const runnerLight = new THREE.PointLight(accentHex, 14, 18, 1.5);
    runnerLight.position.set(0, 2.5, 1);
    scene.add(runnerLight);

    // Abyssal chasm floor below the elevated cursed bridge
    const abyssMat = new THREE.MeshBasicMaterial({
      color: isCrypt ? 0x03140e : 0x260803,
    });
    const abyss = new THREE.Mesh(new THREE.PlaneGeometry(160, 240), abyssMat);
    abyss.rotation.x = -Math.PI / 2;
    abyss.position.set(0, -6.5, -50);
    scene.add(abyss);

    // Pooled Track Segments
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const trackTex = createRunnerTrackTexture(variant, maxAniso);
    const trackMat = new THREE.MeshStandardMaterial({
      map: trackTex,
      roughness: 0.85,
      metalness: 0.08,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: isCrypt ? 0x1e2925 : 0x261513,
      roughness: 0.9,
      metalness: 0.1,
    });
    const torchFlameMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
    });

    const bannerMat = new THREE.MeshStandardMaterial({
      color: 0x5c1111,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xd9cfb8,
      roughness: 0.72,
      metalness: 0.05,
    });
    const sidelineFireMat = new THREE.MeshBasicMaterial({
      color: 0xff5a14,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const segments: THREE.Group[] = [];
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();
      seg.position.z = -i * SEGMENT_LENGTH;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.6, SEGMENT_LENGTH), trackMat);
      deck.position.y = -0.3;
      deck.receiveShadow = true;
      seg.add(deck);

      // Low ruined stone side curbs + sideline fire strips + scattered skulls/bones
      [-4.25, 4.25].forEach((sx) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, SEGMENT_LENGTH), wallMat);
        curb.position.set(sx, 0.3, 0);
        seg.add(curb);

        // Side pillar + burning torch every segment
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.8, 0.65), wallMat);
        pillar.position.set(sx, 2.4, 0);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.05, 7), torchFlameMat);
        flame.position.set(sx, 5.1, 0);
        seg.add(pillar, flame);

        // Burning pitch sideline flames & scattered skull/bone piles along the edges
        for (let f = -4; f <= 4; f += 4) {
          const edgeFlame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.78, 6), sidelineFireMat);
          edgeFlame.position.set(sx * 0.88, 0.36, f);
          seg.add(edgeFlame);
        }

        const bonePile = createBonePileGroup(accentHex);
        bonePile.position.set(sx * 0.82, 0.02, (i % 2 === 0 ? 1 : -1) * 2.8);
        bonePile.rotation.y = (Math.random() - 0.5) * 1.4;
        bonePile.scale.setScalar(0.85);
        seg.add(bonePile);
      });

      // Gothic archway lintel + hanging tattered crimson colosseum banners
      if (i % 2 === 0) {
        const archBeam = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.75, 0.9), wallMat);
        archBeam.position.set(0, 5.0, 0);
        seg.add(archBeam);

        [-3.4, 3.4].forEach((bx) => {
          const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.2), bannerMat);
          banner.position.set(bx, 3.6, 0.48);
          seg.add(banner);
        });
      }

      scene.add(seg);
      segments.push(seg);
    }

    // Stormy Silver-Blue Full Moon in Upper-Right Sky (matching colosseum photo)
    const runnerMoonMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      fog: false,
    });
    const runnerMoon = new THREE.Mesh(new THREE.CircleGeometry(7.2, 32), runnerMoonMat);
    runnerMoon.position.set(14, 15, -95);
    const runnerMoonHaloMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const runnerMoonHalo = new THREE.Mesh(new THREE.CircleGeometry(13, 32), runnerMoonHaloMat);
    runnerMoonHalo.position.set(14, 15, -95.2);
    scene.add(runnerMoon, runnerMoonHalo);

    // Swooping Horror Bats Above Track
    const runnerBats = createFlyingBats(26);
    runnerBats.group.position.set(0, 2.2, -24);
    scene.add(runnerBats.group);

    // Rising Abyssal Embers
    const emberCount = 140;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 26;
      emberPos[i * 3 + 1] = -4 + Math.random() * 11;
      emberPos[i * 3 + 2] = -Math.random() * 75;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      color: accentHex,
      size: 0.2,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const embers = new THREE.Points(emberGeo, emberMat);
    scene.add(embers);

    // Runner Character (#1 striker in weathered white kit facing away into -Z)
    const runner = createStrikerModel(maxAniso);
    runner.group.position.set(0, 0, 0);
    scene.add(runner.group);

    // Chasing Giant Horned Demon Overlord directly behind the player
    const demonPursuer = createDemonModel({
      crouch: false,
      scale: 1.25,
      glowHex: isCrypt ? 0x10b981 : 0xff3b14,
      jerseyAccentHex: 0x2b0909,
    });
    // Face toward the runner (-Z)
    demonPursuer.group.rotation.y = Math.PI;
    demonPursuer.group.position.set(0, 0, 3.6);
    scene.add(demonPursuer.group);
    const wraith = demonPursuer.group;

    // Obstacle factory (Demons + Bones + Flaming Crypt Pits)
    const obsMat = new THREE.MeshStandardMaterial({
      color: isCrypt ? 0x26312d : 0x321814,
      roughness: 0.78,
      metalness: 0.25,
    });
    const hazardGlowMat = new THREE.MeshBasicMaterial({
      color: isCrypt ? 0x10b981 : 0xff4d14,
    });
    const pitVoidMat = new THREE.MeshBasicMaterial({ color: 0x020202 });

    function spawnObstacleGroup(kind: ObstacleKind): THREE.Group {
      const g = new THREE.Group();
      if (kind === 'low-barrier') {
        // Crossed Femurs + Spiked Skull Bone Barricade (JUMP over!)
        const beam = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.45), obsMat);
        beam.position.y = 0.36;
        beam.castShadow = true;
        const boneCross1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.05, 7), boneMat);
        boneCross1.position.y = 0.56;
        boneCross1.rotation.z = Math.PI / 2 - 0.14;
        const boneCross2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.05, 7), boneMat);
        boneCross2.position.y = 0.56;
        boneCross2.rotation.z = Math.PI / 2 + 0.14;
        const skullCenter = createBonePileGroup(isCrypt ? 0x34d399 : 0xff5514);
        skullCenter.position.set(0, 0.55, 0.12);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.1, 0.48), hazardGlowMat);
        stripe.position.y = 0.74;
        g.add(beam, boneCross1, boneCross2, skullCenter, stripe);
      } else if (kind === 'high-scythe') {
        // Bone-topped Posts + Hanging Skull & Demon Scythe Blade (SLIDE under!)
        const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.9, 8), boneMat);
        postL.position.set(-0.95, 1.45, 0);
        const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.9, 8), boneMat);
        postR.position.set(0.95, 1.45, 0);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.15, 0.45), obsMat);
        blade.position.y = 2.05; // clear crouch slide gap from y=0..1.47
        const edge = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.12, 0.48), hazardGlowMat);
        edge.position.y = 1.48;
        const hangingSkull = createBonePileGroup(isCrypt ? 0x34d399 : 0xff5514);
        hangingSkull.position.set(0, 1.68, 0.25);
        g.add(postL, postR, blade, edge, hangingSkull);
      } else if (kind === 'pillar') {
        // Towering Horned Demon Guard blocking the lane (DODGE around!)
        const demonGuard = createDemonModel({
          crouch: false,
          scale: 1.15,
          glowHex: isCrypt ? 0x34d399 : 0xff4500,
          jerseyAccentHex: isCrypt ? 0x064e3b : 0x5c1111,
        });
        const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.12, 12), hazardGlowMat);
        baseRing.position.y = 0.06;
        g.add(demonGuard.group, baseRing);
      } else {
        // Flaming Crypt Chasm lined with skulls (JUMP over!)
        const pit = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 3.8), pitVoidMat);
        pit.position.y = -0.25;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.08, 3.86), hazardGlowMat);
        rim.position.y = 0.03;
        const pitSkullL = createBonePileGroup(isCrypt ? 0x34d399 : 0xff5514);
        pitSkullL.position.set(-0.78, 0.02, 1.65);
        pitSkullL.scale.setScalar(0.75);
        const pitSkullR = createBonePileGroup(isCrypt ? 0x34d399 : 0xff5514);
        pitSkullR.position.set(0.78, 0.02, -1.65);
        pitSkullR.scale.setScalar(0.75);
        g.add(pit, rim, pitSkullL, pitSkullR);
      }
      return g;
    }

    const soulGeo = new THREE.OctahedronGeometry(0.32, 0);
    const soulMat = new THREE.MeshBasicMaterial({
      color: isCrypt ? 0x6ee7b7 : 0xfbbf24,
    });

    const obstacles: ActiveObstacle[] = [];
    const soulOrbs: ActiveSoul[] = [];

    let nextSpawnZ = -26;
    const populateAhead = () => {
      while (nextSpawnZ > -105) {
        const kinds: ObstacleKind[] = ['low-barrier', 'high-scythe', 'pillar', 'pit'];
        const kind = kinds[Math.floor(Math.random() * kinds.length)];
        const lane = Math.floor(Math.random() * 3) - 1; // -1, 0, 1

        const mesh = spawnObstacleGroup(kind);
        mesh.position.set(LANE_X[lane + 1], 0, nextSpawnZ);
        scene.add(mesh);
        obstacles.push({ kind, lane, z: nextSpawnZ, mesh, passed: false });

        // Spawn 2 soul orbs in an adjacent safe lane or above low-barrier
        const soulLane = (lane + 2) % 3 - 1;
        for (let k = 0; k < 2; k++) {
          const sMesh = new THREE.Mesh(soulGeo, soulMat);
          const sy = kind === 'low-barrier' && Math.random() < 0.35 ? 1.85 : 0.95;
          const sLaneUsed = sy > 1.5 ? lane : soulLane;
          sMesh.position.set(LANE_X[sLaneUsed + 1], sy, nextSpawnZ - k * 2.4);
          scene.add(sMesh);
          soulOrbs.push({
            lane: sLaneUsed,
            z: nextSpawnZ - k * 2.4,
            y: sy,
            mesh: sMesh,
            collected: false,
          });
        }

        nextSpawnZ -= 14 + Math.random() * 6;
      }
    };
    populateAhead();

    // Runner Game Physics State
    let targetLane = 0; // -1, 0, 1
    let currentX = 0;
    let playerY = 0;
    let velocityY = 0;
    let isJumping = false;
    let slideTimer = 0;
    let speed = 15.5;
    let totalDist = 0;
    let soulCount = 0;
    let dead = false;
    let deathTimer = 0;
    let hudSyncCounter = 0;

    inputQueueRef.current = {
      moveLane: (deltaLane: number) => {
        if (dead) return;
        targetLane = THREE.MathUtils.clamp(targetLane + deltaLane, -1, 1);
      },
      jump: () => {
        if (dead || isJumping) return;
        isJumping = true;
        slideTimer = 0;
        velocityY = 11.4;
        horrorAudio.playRunnerJump();
      },
      slide: () => {
        if (dead) return;
        if (isJumping) {
          velocityY = -14; // fast-drop into slide
        }
        slideTimer = 0.68;
        horrorAudio.playRunnerSlide();
      },
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let nextLightningAt = 3.2;
    let lightningIntensity = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      runnerBats.update(elapsed);

      const eAttr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
      const eArr = eAttr.array as Float32Array;
      for (let i = 0; i < emberCount; i++) {
        eArr[i * 3 + 1] += delta * 2.4;
        eArr[i * 3 + 2] += delta * (dead ? 1.5 : 14);
        if (eArr[i * 3 + 1] > 8 || eArr[i * 3 + 2] > 8) {
          eArr[i * 3] = (Math.random() - 0.5) * 26;
          eArr[i * 3 + 1] = -4.5;
          eArr[i * 3 + 2] = -Math.random() * 75;
        }
      }
      eAttr.needsUpdate = true;

      if (elapsed >= nextLightningAt) {
        lightningIntensity = 4.6;
        nextLightningAt = elapsed + 5 + Math.random() * 5;
        horrorAudio.playThunderCrack();
        setLightningFlash(true);
        window.setTimeout(() => !disposed && setLightningFlash(false), 160);
      }
      if (lightningIntensity > 0.01) {
        lightningIntensity = THREE.MathUtils.damp(lightningIntensity, 0, 10, delta);
        runnerLightning.intensity = lightningIntensity;
      } else {
        runnerLightning.intensity = 0;
      }

      if (!dead) {
        speed = Math.min(27, speed + delta * 0.28);
        const dz = speed * delta;
        totalDist += dz;

        // Scroll track segments forward (+Z) and recycle behind
        for (const seg of segments) {
          seg.position.z += dz;
          if (seg.position.z > SEGMENT_LENGTH) {
            seg.position.z -= SEGMENT_COUNT * SEGMENT_LENGTH;
          }
        }

        // Smooth lane X movement
        const desiredX = LANE_X[targetLane + 1];
        currentX = THREE.MathUtils.damp(currentX, desiredX, 14, delta);
        runner.group.position.x = currentX;

        // Vertical jump physics
        if (isJumping) {
          playerY += velocityY * delta;
          velocityY -= 29 * delta;
          if (playerY <= 0) {
            playerY = 0;
            velocityY = 0;
            isJumping = false;
          }
        }
        runner.group.position.y = playerY;

        // Slide crouch deformation
        if (slideTimer > 0) {
          slideTimer = Math.max(0, slideTimer - delta);
          runner.group.scale.y = THREE.MathUtils.damp(runner.group.scale.y, 0.52, 18, delta);
          runner.torso.rotation.x = THREE.MathUtils.damp(runner.torso.rotation.x, -0.65, 16, delta);
        } else {
          runner.group.scale.y = THREE.MathUtils.damp(runner.group.scale.y, 1, 16, delta);
          runner.torso.rotation.x = THREE.MathUtils.damp(runner.torso.rotation.x, 0.18, 12, delta);
        }

        // Running limb stride animation
        const stride = elapsed * (speed * 0.75);
        if (isJumping) {
          runner.leftLeg.rotation.x = 0.55;
          runner.rightLeg.rotation.x = -0.45;
        } else if (slideTimer > 0) {
          runner.leftLeg.rotation.x = -0.8;
          runner.rightLeg.rotation.x = -0.4;
        } else {
          runner.leftLeg.rotation.x = Math.sin(stride) * 0.85;
          runner.rightLeg.rotation.x = -Math.sin(stride) * 0.85;
          runner.leftArm.rotation.x = -Math.sin(stride) * 0.75;
          runner.rightArm.rotation.x = Math.sin(stride) * 0.75;
        }

        // Move & check obstacles
        nextSpawnZ += dz;
        for (let i = obstacles.length - 1; i >= 0; i--) {
          const ob = obstacles[i];
          ob.z += dz;
          ob.mesh.position.z = ob.z;

          const obX = LANE_X[ob.lane + 1];
          const xClose = Math.abs(currentX - obX) < 0.92;
          const zRange = ob.kind === 'pit' ? 1.55 : 0.65;
          const zClose = Math.abs(ob.z) < zRange;

          if (xClose && zClose) {
            let hit = false;
            if (ob.kind === 'low-barrier') {
              hit = playerY < 0.85;
            } else if (ob.kind === 'high-scythe') {
              hit = slideTimer <= 0 && playerY < 2.4;
            } else if (ob.kind === 'pillar') {
              hit = true;
            } else if (ob.kind === 'pit') {
              hit = playerY < 0.25;
            }

            if (hit) {
              dead = true;
              deathTimer = 0;
              horrorAudio.playRunnerDeath();
              setDistance(Math.floor(totalDist));
              setSouls(soulCount);
              setIsDead(true);
              break;
            }
          }

          if (ob.z > 10) {
            scene.remove(ob.mesh);
            obstacles.splice(i, 1);
          }
        }

        // Move & collect soul orbs
        for (let i = soulOrbs.length - 1; i >= 0; i--) {
          const s = soulOrbs[i];
          s.z += dz;
          s.mesh.position.z = s.z;
          s.mesh.rotation.y += delta * 3.5;

          if (!s.collected) {
            const sx = LANE_X[s.lane + 1];
            if (
              Math.abs(currentX - sx) < 1.05 &&
              Math.abs(s.z) < 0.95 &&
              Math.abs(playerY + 0.9 - s.y) < 1.25
            ) {
              s.collected = true;
              s.mesh.visible = false;
              soulCount += 1;
              horrorAudio.playSoulCollect();
            }
          }

          if (s.z > 10) {
            scene.remove(s.mesh);
            soulOrbs.splice(i, 1);
          }
        }

        populateAhead();

        // Chasing wraith sways & follows lane
        wraith.position.x = THREE.MathUtils.damp(wraith.position.x, currentX * 0.75, 4, delta);
        wraith.position.y = Math.sin(elapsed * 5) * 0.22;
        wraith.position.z = 3.6 + Math.sin(elapsed * 2.5) * 0.35;

        // Smooth camera follow + cinematic speed FOV surge + lane banking
        const camY = slideTimer > 0 ? 3.1 : 3.85 + playerY * 0.45;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, currentX * 0.65, 8, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camY, 8, delta);
        const targetFov = THREE.MathUtils.clamp(62 + (speed - 15.5) * 1.1, 62, 76);
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4, delta);
        camera.updateProjectionMatrix();
        camera.lookAt(currentX * 0.5, 1.3 + playerY * 0.35, -9);
        const targetRoll = THREE.MathUtils.clamp((currentX - desiredX) * 0.045, -0.09, 0.09);
        camera.rotation.z = THREE.MathUtils.damp(camera.rotation.z, targetRoll, 10, delta);

        runnerLight.position.set(currentX, 2.5 + playerY, -1);

        hudSyncCounter++;
        if (hudSyncCounter % 6 === 0) {
          setDistance(Math.floor(totalDist));
          setSouls(soulCount);
        }
      } else {
        // Death camera shake & Wraith lunge!
        deathTimer += delta;
        wraith.position.z = THREE.MathUtils.damp(wraith.position.z, 0.75, 10, delta);
        wraith.position.x = THREE.MathUtils.damp(wraith.position.x, currentX, 10, delta);
        const shake = Math.max(0, 0.35 - deathTimer * 0.45);
        camera.position.x = currentX * 0.65 + (Math.random() - 0.5) * shake;
        camera.position.y = 3.4 + (Math.random() - 0.5) * shake;
        camera.lookAt(currentX, 1.5, -2);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      trackTex.dispose();
      trackMat.dispose();
      wallMat.dispose();
      torchFlameMat.dispose();
      obsMat.dispose();
      hazardGlowMat.dispose();
      pitVoidMat.dispose();
      soulGeo.dispose();
      soulMat.dispose();
      abyssMat.dispose();
      bannerMat.dispose();
      boneMat.dispose();
      sidelineFireMat.dispose();
      runnerMoonMat.dispose();
      runnerMoonHaloMat.dispose();
      runnerBats.dispose();
      emberGeo.dispose();
      emberMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [variant]);

  // Keyboard & Swipe Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!inputQueueRef.current) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        inputQueueRef.current.moveLane(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        inputQueueRef.current.moveLane(1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        e.preventDefault();
        inputQueueRef.current.jump();
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        inputQueueRef.current.slide();
      }
    };

    let touchStartX = 0;
    let touchStartY = 0;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!inputQueueRef.current || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        inputQueueRef.current.moveLane(dx > 0 ? 1 : -1);
      } else {
        if (dy < 0) inputQueueRef.current.jump();
        else inputQueueRef.current.slide();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    horrorAudio.setMuted(next);
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black text-stone-100 select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Atmospheric vignette + crimson stalker edge + lightning flash */}
      <div
        className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-150"
        style={{
          boxShadow: 'inset 0 0 135px 38px rgba(18,0,0,0.88)',
          backgroundColor: lightningFlash ? 'rgba(203, 213, 225, 0.16)' : 'transparent',
        }}
      />

      {/* Cinematic 2.39:1 Letterbox Framing */}
      <div className="pointer-events-none fixed top-0 inset-x-0 z-20 h-2.5 sm:h-3.5 bg-black/95" />
      <div className="pointer-events-none fixed bottom-0 inset-x-0 z-20 h-2.5 sm:h-3.5 bg-black/95" />

      {/* Top HUD */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 sm:px-6 pt-4">
        <div className="pointer-events-auto flex items-center gap-4 px-4 py-2 rounded-xl bg-[#0e0a09]/90 border border-stone-800">
          <div>
            <div className="text-[11px] font-mono text-stone-400">
              {variant === 'crypt' ? 'CRYPT RUN' : 'INFERNO RUN'}
            </div>
            <div className="font-display text-2xl font-bold tabular-nums text-white leading-tight">
              {distance}m
            </div>
          </div>
          <div className="h-7 w-px bg-stone-800" />
          <div>
            <div className="text-[11px] font-mono text-stone-400">SOULS</div>
            <div className="font-display text-2xl font-bold tabular-nums text-orange-400 leading-tight">
              {souls}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className="px-3 py-2 rounded-lg bg-[#0e0a09]/90 border border-stone-800 text-xs font-medium text-stone-300 hover:text-white flex items-center gap-1.5 min-h-[40px]"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-orange-400" />}
            <span>{muted ? 'Muted' : 'Audio'}</span>
          </button>

          <button
            type="button"
            onClick={onDiedReturnHome}
            className="px-3.5 py-2 rounded-lg bg-[#0e0a09]/90 border border-stone-800 text-xs font-medium text-stone-200 hover:border-orange-500/60 flex items-center gap-1.5 min-h-[40px]"
          >
            <Home className="w-4 h-4 text-orange-400" />
            <span>Exit to Search</span>
          </button>
        </div>
      </header>

      {/* Bottom Controls Dock */}
      {!isDead && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0e0a09]/90 border border-stone-800">
            <button
              type="button"
              onClick={() => inputQueueRef.current?.moveLane(-1)}
              className="p-2.5 rounded-lg bg-stone-900 border border-stone-700 hover:border-orange-400 text-stone-200 min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Dodge Left"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => inputQueueRef.current?.jump()}
              className="p-2.5 rounded-lg bg-stone-900 border border-stone-700 hover:border-orange-400 text-stone-200 min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Jump"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => inputQueueRef.current?.slide()}
              className="p-2.5 rounded-lg bg-stone-900 border border-stone-700 hover:border-orange-400 text-stone-200 min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Slide"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => inputQueueRef.current?.moveLane(1)}
              className="p-2.5 rounded-lg bg-stone-900 border border-stone-700 hover:border-orange-400 text-stone-200 min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Dodge Right"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] font-mono text-stone-400 bg-[#0e0a09]/85 px-3 py-1 rounded">
            WASD / Arrow Keys / Swipe · Dodge Demons, Jump Bone Traps, Slide Under Scythes
          </p>
        </div>
      )}

      {/* Death Overlay -> Returns to Home Page */}
      {isDead && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-6 horror-jolt overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at center, rgba(127, 29, 29, 0.52) 0%, rgba(12, 3, 3, 0.94) 70%, #000 100%)',
          }}
        >
          <img
            src="/src/assets/images/ghost_close_apparition_1795962478371.jpg"
            alt=""
            referrerPolicy="no-referrer"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-lighten"
          />
          <div className="relative z-10 max-w-md w-full rounded-2xl bg-[#0b0505]/95 border border-red-700/70 p-8 text-center shadow-2xl">
            <div className="font-display text-5xl sm:text-6xl font-bold text-red-500 tracking-wider haunted-flicker">
              CONSUMED
            </div>
            <p className="mt-2 text-sm text-stone-300">
              The stalker caught you on the cursed track. Returning to the home page in{' '}
              <span className="font-mono text-orange-400 tabular-nums">{countdown}s</span>.
            </p>

            <div className="mt-6 flex items-center justify-center gap-6 py-3 border-y border-stone-800 text-sm">
              <div>
                <div className="text-xs font-mono text-stone-400">DISTANCE</div>
                <div className="font-display text-2xl font-bold text-white tabular-nums">{distance}m</div>
              </div>
              <div className="h-8 w-px bg-stone-800" />
              <div>
                <div className="text-xs font-mono text-stone-400">SOULS</div>
                <div className="font-display text-2xl font-bold text-orange-400 tabular-nums">{souls}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onDiedReturnHome}
              className="mt-6 w-full px-5 py-3 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold transition-colors cursor-pointer"
            >
              Return to Home Page Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
