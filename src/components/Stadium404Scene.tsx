import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Volume2, VolumeX, RotateCcw, ArrowLeft, ArrowUp, ArrowRight } from 'lucide-react';
import { BrokenUrlContext, GoalChoice } from '../types/app';
import { horrorAudio } from '../audio/horrorAudio';
import { createScorchedPitchTexture } from '../three/proceduralTextures';
import {
  createBurningGoal,
  createDemonModel,
  createFlyingBats,
  createFootballModel,
  createScoreboard404,
  createSkeletonAudience,
  createStadiumFires,
  createStrikerModel,
  DemonRig,
  GoalStructure,
} from '../three/stadiumModels';

interface Stadium404SceneProps {
  brokenContext: BrokenUrlContext;
  onGoalScored: (goal: GoalChoice) => void;
}

interface ProjectedGoalBadge {
  id: GoalChoice;
  x: number;
  y: number;
  visible: boolean;
}

const _projVec = new THREE.Vector3();
const _dirVec = new THREE.Vector3();

const GOAL_META: Record<
  GoalChoice,
  { label: string; sub: string; keyHint: string; hex: string }
> = {
  'crypt-run': {
    label: 'Crypt Run',
    sub: 'Horror Runner Game',
    keyHint: '1',
    hex: '#34d399',
  },
  home: {
    label: 'Back to Home Page',
    sub: 'Haunted Return',
    keyHint: '2',
    hex: '#fbbf24',
  },
  'inferno-run': {
    label: 'Inferno Run',
    sub: 'Horror Runner Game',
    keyHint: '3',
    hex: '#fb923c',
  },
};

function createMistTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  g.addColorStop(0, 'rgba(210, 195, 185, 0.25)');
  g.addColorStop(0.5, 'rgba(130, 110, 105, 0.1)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Stadium404Scene: React.FC<Stadium404SceneProps> = ({
  onGoalScored,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [aimedGoal, setAimedGoal] = useState<GoalChoice>('home');
  const [isKicking, setIsKicking] = useState(false);
  const [scoredBanner, setScoredBanner] = useState<string | null>(null);
  const [portalBlackout, setPortalBlackout] = useState(false);
  const [lightningUiFlash, setLightningUiFlash] = useState(false);
  const [muted, setMuted] = useState(() => horrorAudio.isMuted());
  const [cameraMode, setCameraMode] = useState<'pitch' | 'broadcast'>('pitch');
  const [webglError, setWebglError] = useState(false);
  const [badges, setBadges] = useState<ProjectedGoalBadge[]>([]);

  const aimedGoalRef = useRef<GoalChoice>('home');
  const cameraModeRef = useRef<'pitch' | 'broadcast'>('pitch');
  const kickTriggerRef = useRef<((goal: GoalChoice) => void) | null>(null);
  const onGoalScoredRef = useRef(onGoalScored);
  onGoalScoredRef.current = onGoalScored;

  useEffect(() => {
    aimedGoalRef.current = aimedGoal;
  }, [aimedGoal]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    horrorAudio.startStadiumAmbience();
    return () => {
      horrorAudio.stopAmbience();
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const baseFogColor = new THREE.Color(0x0a0505);
    const lightningBgColor = new THREE.Color(0x28354a);
    scene.background = baseFogColor.clone();
    scene.fog = new THREE.FogExp2(0x0a0505, 0.02);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      54,
      container.clientWidth / container.clientHeight,
      0.1,
      140
    );
    // Start high & wide for dramatic cinematic swoop down onto the striker + ball
    camera.position.set(0, 8.2, 22.8);
    camera.lookAt(0, 1.45, -3.5);

    const hemiLight = new THREE.HemisphereLight(0x3a4a6b, 0x3b1508, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xff8e42, 1.85);
    keyLight.position.set(12, 22, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 22;
    keyLight.shadow.camera.bottom = -22;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6366f1, 0.72);
    rimLight.position.set(-14, 12, -18);
    scene.add(rimLight);

    const lightningLight = new THREE.DirectionalLight(0xcbd5e1, 0);
    lightningLight.position.set(-18, 28, -10);
    scene.add(lightningLight);

    const fireLightLeft = new THREE.PointLight(0xff5511, 32, 32, 1.6);
    fireLightLeft.position.set(-14, 3.5, -5);
    const fireLightRight = new THREE.PointLight(0xff5511, 32, 32, 1.6);
    fireLightRight.position.set(14, 3.5, -5);
    scene.add(fireLightLeft, fireLightRight);

    // Outer Ground
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ color: 0x080504, roughness: 0.96 })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.05;
    scene.add(outerGround);

    // Scorched Pitch
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const pitchTex = createScorchedPitchTexture(maxAniso);
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 42),
      new THREE.MeshStandardMaterial({
        map: pitchTex,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    scene.add(pitch);

    // Drifting Ground Mist
    const mistTex = createMistTexture();
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const mistGeo = new THREE.PlaneGeometry(9.5, 9.5);
    const mistPlanes: { mesh: THREE.Mesh; speed: number; phase: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(mistGeo, mistMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(
        (Math.random() - 0.5) * 32,
        0.16 + Math.random() * 0.28,
        (Math.random() - 0.5) * 26 - 2
      );
      scene.add(m);
      mistPlanes.push({
        mesh: m,
        speed: 0.45 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Floodlight Towers + Atmospheric Volumetric Light Cones
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.5, metalness: 0.75 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffedd5 });
    const beamGeo = new THREE.ConeGeometry(4.6, 22, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffb36b,
      transparent: true,
      opacity: 0.055,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lightBeams: THREE.Mesh[] = [];
    [
      [-21, -20],
      [21, -20],
      [-21, 18],
      [21, 18],
    ].forEach(([tx, tz]) => {
      const tower = new THREE.Group();
      tower.position.set(tx, 0, tz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 16, 8), towerMat);
      pole.position.y = 8;
      const head = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 0.6), towerMat);
      head.position.y = 16;
      head.lookAt(0, 0, 0);
      const bulb = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.85), lampMat);
      bulb.position.set(0, 0, 0.34);
      head.add(bulb);
      tower.add(pole, head);
      scene.add(tower);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      const startVec = new THREE.Vector3(tx, 16, tz);
      const endVec = new THREE.Vector3(tx * 0.25, 0, tz * 0.25);
      beam.position.copy(startVec).lerp(endVec, 0.5);
      beam.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        startVec.clone().sub(endVec).normalize()
      );
      scene.add(beam);
      lightBeams.push(beam);
    });

    // Stormy Silver-Blue Full Moon in Upper-Right Sky (matching reference colosseum)
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, fog: false });
    const moonMesh = new THREE.Mesh(new THREE.CircleGeometry(6.6, 32), moonMat);
    moonMesh.position.set(14, 18.5, -48);
    const moonHaloMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const moonHalo = new THREE.Mesh(new THREE.CircleGeometry(12.2, 32), moonHaloMat);
    moonHalo.position.set(14, 18.5, -48.2);
    scene.add(moonMesh, moonHalo);

    // Giant 4 [⚽] 4 Scoreboard
    const scoreboard = createScoreboard404(maxAniso);
    scoreboard.position.set(0, 0, -21);
    scene.add(scoreboard);

    // 3 Burning Goals
    const goals: Record<GoalChoice, GoalStructure> = {
      'crypt-run': createBurningGoal(
        'crypt-run',
        'CRYPT RUN',
        '1 · ENDLESS HORROR CHASE',
        '#34d399',
        maxAniso
      ),
      home: createBurningGoal(
        'home',
        'BACK TO HOME PAGE',
        '2 · HAUNTED RETURN',
        '#fbbf24',
        maxAniso
      ),
      'inferno-run': createBurningGoal(
        'inferno-run',
        'INFERNO RUN',
        '3 · ENDLESS HORROR CHASE',
        '#fb923c',
        maxAniso
      ),
    };

    goals['crypt-run'].group.position.set(-10.8, 0, -9.2);
    goals['crypt-run'].group.rotation.y = 0.52;

    goals.home.group.position.set(0, 0, -13.2);
    goals.home.group.rotation.y = 0;

    goals['inferno-run'].group.position.set(10.8, 0, -9.2);
    goals['inferno-run'].group.rotation.y = -0.52;

    Object.values(goals).forEach((g) => {
      scene.add(g.group);
      g.group.updateMatrixWorld(true);
      g.targetWorldPos.set(0, 1.3, -0.7).applyMatrix4(g.group.matrixWorld);
    });

    // Striker #1 standing in center circle in weathered white kit
    const striker = createStrikerModel(maxAniso);
    const strikerPos = new THREE.Vector3(0, 0, 4.4);
    striker.group.position.copy(strikerPos);
    scene.add(striker.group);

    // Football directly in front of the striker's feet
    const ball = createFootballModel(maxAniso);
    const ballRestPos = new THREE.Vector3(0, 0.28, 3.25);
    ball.group.position.set(0, 2.2, 3.25);
    scene.add(ball.group);

    // Demon FC Horned Defenders & Towering Goalkeeper (framing pitch without blocking arrows)
    const demonTeam: { rig: DemonRig; baseY: number; phase: number }[] = [];
    const demonSpots = [
      { x: -13.2, z: -2.2, crouch: true, scale: 1.02 },
      { x: -6.8, z: -4.2, crouch: true, scale: 1.0 },
      { x: -3.6, z: -7.5, crouch: true, scale: 0.98 },
      { x: 3.6, z: -7.5, crouch: true, scale: 0.98 },
      { x: 6.8, z: -4.2, crouch: true, scale: 1.0 },
      { x: 13.2, z: -2.2, crouch: true, scale: 1.02 },
      { x: 0, z: -13.5, crouch: false, scale: 1.32 }, // Towering Demon Goalkeeper
    ];
    demonSpots.forEach((ds, idx) => {
      const rig = createDemonModel({
        crouch: ds.crouch,
        scale: ds.scale,
        glowHex: 0xff5514,
        jerseyAccentHex: 0x5c1111,
      });
      rig.group.position.set(ds.x, 0, ds.z);
      rig.group.lookAt(0, 0, 4.4);
      scene.add(rig.group);
      demonTeam.push({ rig, baseY: 0, phase: idx * 1.1 });
    });

    // Visible 3-Way Directional Kick Paths & Ground Arrows on the Pitch
    const chevronGeo = new THREE.ConeGeometry(0.32, 0.65, 4);
    chevronGeo.rotateX(Math.PI / 2);
    chevronGeo.scale(1.1, 0.22, 1.0);

    const pathDotGeo = new THREE.CircleGeometry(0.16, 12);
    pathDotGeo.rotateX(-Math.PI / 2);

    interface DirectionalLane {
      id: GoalChoice;
      dots: THREE.Mesh[];
      arrowHead: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      hitbox: THREE.Mesh;
    }

    const directionalLanes: DirectionalLane[] = [];
    const laneHitGeo = new THREE.BoxGeometry(2.4, 0.6, 13.5);

    (['crypt-run', 'home', 'inferno-run'] as GoalChoice[]).forEach((id) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(GOAL_META[id].hex),
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });

      const target = goals[id].targetWorldPos;
      const dots: THREE.Mesh[] = [];
      const dotCount = 8;

      for (let i = 0; i < dotCount; i++) {
        const t = (i + 1) / (dotCount + 1);
        const dot = new THREE.Mesh(pathDotGeo, mat);
        dot.position.set(
          THREE.MathUtils.lerp(ballRestPos.x, target.x, t * 0.85),
          0.04,
          THREE.MathUtils.lerp(ballRestPos.z, target.z, t * 0.85)
        );
        scene.add(dot);
        dots.push(dot);
      }

      const arrowHead = new THREE.Mesh(chevronGeo, mat);
      const arrowT = 0.88;
      arrowHead.position.set(
        THREE.MathUtils.lerp(ballRestPos.x, target.x, arrowT),
        0.08,
        THREE.MathUtils.lerp(ballRestPos.z, target.z, arrowT)
      );
      _dirVec.set(target.x - ballRestPos.x, 0, target.z - ballRestPos.z).normalize();
      arrowHead.rotation.y = Math.atan2(_dirVec.x, _dirVec.z);
      scene.add(arrowHead);

      // Clickable ground strip along each directional arrow
      const laneHit = new THREE.Mesh(laneHitGeo, new THREE.MeshBasicMaterial({ visible: false }));
      laneHit.position.set(
        (ballRestPos.x + target.x) * 0.5,
        0.25,
        (ballRestPos.z + target.z) * 0.5
      );
      laneHit.rotation.y = Math.atan2(_dirVec.x, _dirVec.z);
      laneHit.userData.goalId = id;
      scene.add(laneHit);

      directionalLanes.push({ id, dots, arrowHead, mat, hitbox: laneHit });
    });

    // Comet spark trail for ball flight
    const trailCount = 26;
    const trailPositions = new Float32Array(trailCount * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    const trailMat = new THREE.PointsMaterial({
      color: 0xff922b,
      size: 0.24,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ballTrail = new THREE.Points(trailGeo, trailMat);
    ballTrail.visible = false;
    scene.add(ballTrail);

    // Airborne trajectory arc dots for currently aimed goal
    const arcDotCount = 12;
    const arcDots: THREE.Mesh[] = [];
    const arcDotGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const arcDotMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
    });
    for (let i = 0; i < arcDotCount; i++) {
      const dot = new THREE.Mesh(arcDotGeo, arcDotMat);
      scene.add(dot);
      arcDots.push(dot);
    }

    const audience = createSkeletonAudience();
    scene.add(audience.group);

    const bats = createFlyingBats(42);
    scene.add(bats.group);

    const fires = createStadiumFires();
    scene.add(fires.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let kickPhase: 'idle' | 'windup' | 'flight' | 'impact' = 'idle';
    let activeGoalId: GoalChoice = 'home';
    let phaseTime = 0;
    let ballDropProgress = 0;
    let strikerYaw = 0;
    let nextLightningAt = 3.5;
    let lightningIntensity = 0;
    let camShake = 0;
    const flightStart = new THREE.Vector3();
    const flightEnd = new THREE.Vector3();
    const cameraTargetLook = new THREE.Vector3(0, 1.45, -3.5);
    const cameraGoalPos = new THREE.Vector3(0, 5.4, 15.8);

    const triggerKick = (goalId: GoalChoice) => {
      if (kickPhase !== 'idle') return;
      horrorAudio.unlock();
      activeGoalId = goalId;
      aimedGoalRef.current = goalId;
      setAimedGoal(goalId);
      setIsKicking(true);
      kickPhase = 'windup';
      phaseTime = 0;
      ballDropProgress = 1;
      ball.group.position.copy(ballRestPos);
    };
    kickTriggerRef.current = triggerKick;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const hitboxes = [
      ...Object.values(goals).map((g) => g.hitbox),
      ...directionalLanes.map((l) => l.hitbox),
    ];
    let lastMoveCheck = 0;

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (kickPhase !== 'idle') return;
      const now = performance.now();
      if (now - lastMoveCheck < 40) return;
      lastMoveCheck = now;

      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitboxes, false);
      if (hits.length > 0) {
        const gId = hits[0].object.userData.goalId as GoalChoice;
        if (gId && gId !== aimedGoalRef.current) {
          aimedGoalRef.current = gId;
          setAimedGoal(gId);
        }
        renderer.domElement.style.cursor = 'pointer';
      } else {
        renderer.domElement.style.cursor = 'default';
      }
    };

    const onPointerClick = (e: MouseEvent) => {
      if (kickPhase !== 'idle') return;
      horrorAudio.unlock();
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitboxes, false);
      if (hits.length > 0) {
        const gId = hits[0].object.userData.goalId as GoalChoice;
        if (gId) {
          triggerKick(gId);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onPointerClick);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let badgeFrameCounter = 0;
    let disposed = false;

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

      audience.update(elapsed);
      bats.update(elapsed);
      fires.update(elapsed, delta);

      for (const d of demonTeam) {
        d.rig.torso.position.y =
          (d.rig.torso.rotation.x > 0.1 ? 0.66 : 0.92) + Math.sin(elapsed * 3.1 + d.phase) * 0.03;
        d.rig.leftArm.rotation.z = 0.24 + Math.sin(elapsed * 2.5 + d.phase) * 0.08;
        d.rig.rightArm.rotation.z = -0.24 - Math.sin(elapsed * 2.5 + d.phase) * 0.08;
      }

      for (let i = 0; i < mistPlanes.length; i++) {
        const mp = mistPlanes[i];
        mp.mesh.position.x += mp.speed * delta;
        mp.mesh.rotation.z = Math.sin(elapsed * 0.25 + mp.phase) * 0.35;
        if (mp.mesh.position.x > 20) mp.mesh.position.x = -20;
      }

      if (elapsed >= nextLightningAt) {
        lightningIntensity = 4.8;
        camShake = 0.14;
        nextLightningAt = elapsed + 5.5 + Math.random() * 5;
        horrorAudio.playThunderCrack();
        setLightningUiFlash(true);
        window.setTimeout(() => !disposed && setLightningUiFlash(false), 180);
      }
      if (lightningIntensity > 0.01) {
        lightningIntensity = THREE.MathUtils.damp(lightningIntensity, 0, 10, delta);
        lightningLight.intensity = lightningIntensity;
        const flashFactor = Math.min(1, lightningIntensity / 4.8);
        (scene.background as THREE.Color).lerpColors(baseFogColor, lightningBgColor, flashFactor * 0.55);
        beamMat.opacity = 0.055 + flashFactor * 0.06;
      } else {
        lightningLight.intensity = 0;
        (scene.background as THREE.Color).copy(baseFogColor);
        beamMat.opacity = 0.05 + Math.sin(elapsed * 3.2) * 0.008;
      }

      fireLightLeft.intensity = 28 + Math.sin(elapsed * 13) * 8 + Math.cos(elapsed * 21) * 4;
      fireLightRight.intensity = 28 + Math.cos(elapsed * 11) * 8 + Math.sin(elapsed * 19) * 4;

      if (ballDropProgress < 1 && kickPhase === 'idle') {
        ballDropProgress = Math.min(1, ballDropProgress + delta * 0.95);
        const eased = 1 - Math.pow(1 - ballDropProgress, 3);
        ball.group.position.y = THREE.MathUtils.lerp(2.2, ballRestPos.y, eased);
        ball.sphere.rotation.y += delta * 2.5;
      }

      const targetGoal = goals[aimedGoalRef.current];
      const dx = targetGoal.targetWorldPos.x - strikerPos.x;
      const dz = targetGoal.targetWorldPos.z - strikerPos.z;
      const desiredYaw = Math.atan2(-dx, -dz);
      strikerYaw = THREE.MathUtils.damp(strikerYaw, desiredYaw, 8, delta);
      striker.group.rotation.y = strikerYaw;

      // Animate all 3 ground directional arrow lanes
      for (const lane of directionalLanes) {
        const isActive = lane.id === aimedGoalRef.current;
        const vis = kickPhase === 'idle';
        lane.arrowHead.visible = vis;
        lane.mat.opacity = isActive ? 0.95 : 0.42;
        const pulse = isActive ? 1.15 + Math.sin(elapsed * 7) * 0.14 : 0.85;
        lane.arrowHead.scale.setScalar(pulse);
        for (let i = 0; i < lane.dots.length; i++) {
          lane.dots[i].visible = vis;
          const dotPulse = isActive ? 1.1 + Math.sin(elapsed * 8 - i * 0.7) * 0.25 : 0.78;
          lane.dots[i].scale.setScalar(dotPulse);
        }
      }

      const showArc = kickPhase === 'idle' && ballDropProgress >= 0.85;
      arcDotMat.color.set(GOAL_META[aimedGoalRef.current].hex);
      for (let i = 0; i < arcDotCount; i++) {
        const dot = arcDots[i];
        dot.visible = showArc;
        if (showArc) {
          const t = ((i + 1) / (arcDotCount + 1) + ((elapsed * 0.45) % (1 / (arcDotCount + 1)))) % 1;
          dot.position.lerpVectors(ballRestPos, targetGoal.targetWorldPos, t);
          dot.position.y += Math.sin(t * Math.PI) * 2.6;
          dot.scale.setScalar(0.75 + 0.35 * Math.sin(elapsed * 6 - i * 0.5));
        }
      }

      if (kickPhase === 'idle') {
        striker.torso.position.y = 0.94 + Math.sin(elapsed * 2.4) * 0.02;
        striker.rightLeg.rotation.x = THREE.MathUtils.damp(striker.rightLeg.rotation.x, 0, 8, delta);
        striker.leftArm.rotation.x = Math.sin(elapsed * 2.4) * 0.06;
        striker.rightArm.rotation.x = -Math.sin(elapsed * 2.4) * 0.06;
      } else if (kickPhase === 'windup') {
        phaseTime += delta;
        const p = Math.min(1, phaseTime / 0.22);
        striker.rightLeg.rotation.x = -p * 0.95;
        striker.torso.rotation.x = -p * 0.14;
        striker.leftArm.rotation.x = p * 0.55;
        if (p >= 1) {
          kickPhase = 'flight';
          phaseTime = 0;
          flightStart.copy(ball.group.position);
          flightEnd.copy(goals[activeGoalId].targetWorldPos);
          ballTrail.visible = true;
          const posAttr = trailGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < trailCount; i++) {
            arr[i * 3] = flightStart.x;
            arr[i * 3 + 1] = flightStart.y;
            arr[i * 3 + 2] = flightStart.z;
          }
          posAttr.needsUpdate = true;
          horrorAudio.playKickSound();
        }
      } else if (kickPhase === 'flight') {
        phaseTime += delta;
        const p = Math.min(1, phaseTime / 0.6);
        striker.rightLeg.rotation.x = THREE.MathUtils.lerp(-0.95, 1.05, Math.min(1, p * 3.5));
        striker.torso.rotation.x = THREE.MathUtils.lerp(-0.14, 0.2, Math.min(1, p * 3));

        ball.group.position.lerpVectors(flightStart, flightEnd, p);
        ball.group.position.y += Math.sin(p * Math.PI) * 3.0;
        ball.sphere.rotation.x -= delta * 20;
        ball.sphere.rotation.z += delta * 7;
        ball.aura.scale.setScalar(1.3 + Math.sin(elapsed * 25) * 0.22);

        const posAttr = trailGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = trailCount - 1; i > 0; i--) {
          arr[i * 3] = arr[(i - 1) * 3] + (Math.random() - 0.5) * 0.08;
          arr[i * 3 + 1] = arr[(i - 1) * 3 + 1] + (Math.random() - 0.5) * 0.08;
          arr[i * 3 + 2] = arr[(i - 1) * 3 + 2] + (Math.random() - 0.5) * 0.08;
        }
        arr[0] = ball.group.position.x;
        arr[1] = ball.group.position.y;
        arr[2] = ball.group.position.z;
        posAttr.needsUpdate = true;

        if (p >= 1) {
          kickPhase = 'impact';
          phaseTime = 0;
          ballTrail.visible = false;
          const isHome = activeGoalId === 'home';
          horrorAudio.playGoalImpact(isHome);
          setScoredBanner(
            isHome
              ? 'GOAL! THE PITCH SWALLOWS YOU...'
              : `GOAL! PLUNGING INTO ${GOAL_META[activeGoalId].label.toUpperCase()}...`
          );
          window.setTimeout(() => !disposed && setPortalBlackout(true), 420);
        }
      } else if (kickPhase === 'impact') {
        phaseTime += delta;
        const hitGoal = goals[activeGoalId];
        hitGoal.netMesh.scale.z = 1 + Math.sin(phaseTime * 30) * 0.18 * Math.max(0, 1 - phaseTime);
        ball.group.position.y = Math.max(0.28, ball.group.position.y - delta * 2.2);

        camera.fov = THREE.MathUtils.damp(camera.fov, 82, 5.5, delta);
        camera.updateProjectionMatrix();

        if (phaseTime >= 0.88) {
          kickPhase = 'idle';
          onGoalScoredRef.current(activeGoalId);
          return;
        }
      }

      if (kickPhase === 'flight') {
        cameraGoalPos.set(
          ball.group.position.x * 0.55,
          3.1 + ball.group.position.y * 0.25,
          ball.group.position.z + 7.2
        );
        cameraTargetLook.lerp(ball.group.position, 0.2);
      } else if (kickPhase === 'impact') {
        camShake = Math.max(camShake, 0.2);
        cameraGoalPos.copy(goals[activeGoalId].targetWorldPos);
        cameraGoalPos.y += 0.35;
        cameraTargetLook.lerp(goals[activeGoalId].targetWorldPos, 0.25);
      } else if (cameraModeRef.current === 'broadcast') {
        cameraGoalPos.set(15.5, 11.2, 17.5);
        cameraTargetLook.set(0, 1.5, -4);
      } else {
        // Subtle cinematic handheld breathing sway
        cameraGoalPos.set(Math.sin(elapsed * 0.55) * 0.16, 5.4 + Math.cos(elapsed * 0.7) * 0.06, 15.8);
        cameraTargetLook.set(targetGoal.targetWorldPos.x * 0.14, 1.45, -3.5);
      }

      const camDamp = kickPhase === 'impact' ? 6.5 : elapsed < 2.5 ? 2.8 : 4.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraGoalPos.x, camDamp, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraGoalPos.y, camDamp, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraGoalPos.z, camDamp, delta);
      if (camShake > 0.002) {
        camera.position.x += (Math.random() - 0.5) * camShake;
        camera.position.y += (Math.random() - 0.5) * camShake;
        camShake = THREE.MathUtils.damp(camShake, 0, 8, delta);
      }
      camera.lookAt(cameraTargetLook);

      renderer.render(scene, camera);

      badgeFrameCounter++;
      if (badgeFrameCounter % 2 === 0 && container) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const nextBadges: ProjectedGoalBadge[] = (['crypt-run', 'home', 'inferno-run'] as GoalChoice[]).map(
          (id) => {
            const g = goals[id];
            _projVec.set(0, 5.15, 0).applyMatrix4(g.group.matrixWorld);
            _projVec.project(camera);
            const visible = _projVec.z < 1 && _projVec.z > -1;
            return {
              id,
              x: ((_projVec.x + 1) / 2) * w,
              y: ((-_projVec.y + 1) / 2) * h,
              visible,
            };
          }
        );
        setBadges(nextBadges);
      }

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
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onPointerClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      audience.dispose();
      bats.dispose();
      fires.dispose();
      pitchTex.dispose();
      mistTex.dispose();
      mistGeo.dispose();
      mistMat.dispose();
      chevronGeo.dispose();
      pathDotGeo.dispose();
      laneHitGeo.dispose();
      directionalLanes.forEach((l) => l.mat.dispose());
      trailGeo.dispose();
      trailMat.dispose();
      arcDotGeo.dispose();
      arcDotMat.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      moonMat.dispose();
      moonHaloMat.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isKicking) return;
      if (e.key === '1' || e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        setAimedGoal('crypt-run');
      } else if (e.key === '2' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        setAimedGoal('home');
      } else if (e.key === '3' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        setAimedGoal('inferno-run');
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        kickTriggerRef.current?.(aimedGoalRef.current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isKicking]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    horrorAudio.setMuted(next);
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0a0505] text-stone-100 select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Atmospheric Vignette & Lightning Overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-150"
        style={{
          boxShadow: 'inset 0 0 140px 42px rgba(0,0,0,0.88)',
          backgroundColor: lightningUiFlash ? 'rgba(203, 213, 225, 0.16)' : 'transparent',
        }}
      />

      {/* Cinematic 2.39:1 Letterbox Framing */}
      <div
        className={`pointer-events-none fixed top-0 inset-x-0 z-20 bg-black/95 transition-all duration-500 ${
          isKicking ? 'h-6 sm:h-9' : 'h-2.5 sm:h-3.5'
        }`}
      />
      <div
        className={`pointer-events-none fixed bottom-0 inset-x-0 z-20 bg-black/95 transition-all duration-500 ${
          isKicking ? 'h-6 sm:h-9' : 'h-2.5 sm:h-3.5'
        }`}
      />

      {/* Portal Dive Blackout Curtain */}
      <div
        className={`pointer-events-none fixed inset-0 z-30 bg-black transition-opacity duration-500 ${
          portalBlackout ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-950 p-6 text-center z-20">
          <h2 className="font-display text-5xl font-bold text-orange-400 mb-3">4 ⚽ 4</h2>
          <p className="text-stone-300 max-w-md mb-6">
            WebGL rendering is unavailable in this browser context. Choose a direction to kick.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            {(['crypt-run', 'home', 'inferno-run'] as GoalChoice[]).map((g) => (
              <button
                key={g}
                onClick={() => onGoalScored(g)}
                className="px-5 py-2.5 rounded-lg bg-orange-600 text-white font-semibold hover:bg-orange-500 transition-colors"
              >
                {GOAL_META[g].label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Top Match Scoreboard Header: 4 - (Ball 0) - 4 (No error strip!) */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-10 flex items-start justify-between px-4 pt-3">
        <div className="w-24 hidden sm:block" />

        <div className="pointer-events-auto flex items-center gap-5 px-6 py-2 rounded-xl bg-[#100a08]/90 border border-orange-500/35 shadow-2xl">
          <div className="text-right">
            <div className="text-[10px] font-mono tracking-wider text-stone-300">MY TEAM</div>
            <div className="font-display text-3xl font-bold text-amber-300 tabular-nums leading-none">
              4
            </div>
          </div>

          <div className="flex flex-col items-center px-2">
            <div className="w-9 h-9 rounded-full border-2 border-orange-400/70 bg-stone-900 flex items-center justify-center shadow-[0_0_16px_rgba(249,115,22,0.45)]">
              <span className="text-lg leading-none" aria-label="Ball as 0">
                ⚽
              </span>
            </div>
            <span className="text-[10px] font-mono text-orange-300/80 mt-0.5 tabular-nums">
              404
            </span>
          </div>

          <div className="text-left">
            <div className="text-[10px] font-mono tracking-wider text-red-300">DEMON FC</div>
            <div className="font-display text-3xl font-bold text-amber-300 tabular-nums leading-none">
              4
            </div>
          </div>
        </div>

        {/* Compact top-right camera & audio icons so bottom pitch stays 100% clear for the striker + ball */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCameraMode((m) => (m === 'pitch' ? 'broadcast' : 'pitch'))}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#100a08]/90 border border-stone-800 text-stone-300 hover:text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            title="Toggle Camera View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{cameraMode === 'pitch' ? 'High Cam' : 'Pitch Cam'}</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#100a08]/90 border border-stone-800 text-stone-300 hover:text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-orange-400" />}
          </button>
        </div>
      </header>

      {/* Projected Directional Goal Kick Buttons Directly Over Each of the 3 Goals */}
      {!webglError &&
        !isKicking &&
        badges.map((b) => {
          if (!b.visible) return null;
          const meta = GOAL_META[b.id];
          const isAimed = aimedGoal === b.id;
          const DirIcon =
            b.id === 'crypt-run' ? ArrowLeft : b.id === 'home' ? ArrowUp : ArrowRight;
          return (
            <button
              key={b.id}
              type="button"
              onMouseEnter={() => setAimedGoal(b.id)}
              onClick={() => kickTriggerRef.current?.(b.id)}
              style={{
                transform: `translate(-50%, -50%) translate(${b.x}px, ${b.y}px)`,
              }}
              className={`absolute top-0 left-0 z-10 px-3.5 py-2 rounded-lg border transition-colors cursor-pointer min-h-[44px] ${
                isAimed
                  ? 'bg-[#1a110e]/95 border-orange-400 text-white shadow-[0_0_22px_rgba(249,115,22,0.45)]'
                  : 'bg-[#100a08]/88 border-stone-700/80 text-stone-200 hover:border-orange-400/80'
              }`}
            >
              <div className="flex items-center gap-2 whitespace-nowrap">
                <DirIcon className="w-4 h-4 text-orange-400 shrink-0" />
                <span className="font-display text-sm tracking-wide font-semibold">{meta.label}</span>
              </div>
              <div className="text-[10px] font-mono text-stone-400 text-center">
                {meta.sub} · Key {meta.keyHint}
              </div>
            </button>
          );
        })}

      {/* Goal Impact Banner */}
      {scoredBanner && (
        <div className="pointer-events-none absolute inset-x-0 top-1/3 z-20 flex justify-center px-4">
          <div className="px-6 py-3 rounded-xl bg-black/90 border border-red-500/70 font-display text-2xl sm:text-3xl tracking-wide text-orange-300 haunted-flicker shadow-2xl">
            {scoredBanner}
          </div>
        </div>
      )}

      {/* Slim Single-Line Direction Hint at Bottom Edge (Never covers the striker or football!) */}
      {!isKicking && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-10 max-w-[95vw]">
          <div className="pointer-events-auto flex items-center gap-3 px-4 py-1.5 rounded-lg bg-[#100a08]/90 border border-stone-800 text-xs text-stone-300 whitespace-nowrap">
            <span>Click any goal or arrow on the pitch to kick</span>
            <span className="text-stone-600 hidden sm:inline">|</span>
            <span className="font-mono text-orange-300 hidden sm:inline">← 1 Crypt · ↑ 2 Home · → 3 Inferno · Space Kick</span>
          </div>
        </div>
      )}
    </div>
  );
};
