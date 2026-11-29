import * as THREE from 'three';
import { GoalChoice } from '../types/app';
import {
  createFootballTexture,
  createGoalSignTexture,
  createScoreboardPanelTexture,
  createStrikerJerseyBackTexture,
} from './proceduralTextures';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

export interface StrikerRig {
  group: THREE.Group;
  torso: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

export function createStrikerModel(maxAnisotropy = 4): StrikerRig {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a78b, roughness: 0.72, metalness: 0.02 });
  const jerseyTex = createStrikerJerseyBackTexture(maxAnisotropy);
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    roughness: 0.85,
    metalness: 0.03,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3f3730, roughness: 0.75, metalness: 0.1 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0xc2b9aa, roughness: 0.88, metalness: 0.02 });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xcfc7b8, roughness: 0.85, metalness: 0.02 });
  const cleatMat = new THREE.MeshStandardMaterial({ color: 0x110e0d, roughness: 0.42, metalness: 0.35 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x16110e, roughness: 0.9, metalness: 0.02 });

  const buildLeg = (xOffset: number): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.92, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.44, 12), shortsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.42, 12), sockMat);
    shin.position.y = -0.63;
    shin.castShadow = true;
    hip.add(shin);

    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.28), cleatMat);
    cleat.position.set(0, -0.87, -0.05);
    cleat.castShadow = true;
    hip.add(cleat);

    return hip;
  };

  const leftLeg = buildLeg(-0.16);
  const rightLeg = buildLeg(0.16);
  group.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.set(0, 0.94, 0);
  group.add(torso);

  // Pelvis / waist
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.16, 12), shortsMat);
  waist.position.y = 0.04;
  waist.castShadow = true;
  torso.add(waist);

  // Dirty white #1 jersey chest (CylinderGeometry back face faces +Z when rotated 0? Wait: UV u=0.5 is at +Z!)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.22, 0.56, 14), jerseyMat);
  chest.position.y = 0.38;
  chest.castShadow = true;
  torso.add(chest);

  // Collar trim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 8, 16), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.66;
  torso.add(collar);

  // Neck & Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10), skinMat);
  neck.position.y = 0.72;
  torso.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), skinMat);
  head.position.y = 0.91;
  head.castShadow = true;
  torso.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 0.93, 0.02);
  hair.rotation.x = 0.25;
  torso.add(hair);

  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xcbc3b6, roughness: 0.85, metalness: 0.02 });
  const buildArm = (xOffset: number): THREE.Group => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 0.6, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.22, 10), sleeveMat);
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.052, 0.34, 10), skinMat);
    forearm.position.y = -0.35;
    forearm.castShadow = true;
    shoulder.add(forearm);

    return shoulder;
  };

  const leftArm = buildArm(-0.33);
  const rightArm = buildArm(0.33);
  leftArm.rotation.z = 0.18;
  rightArm.rotation.z = -0.18;
  torso.add(leftArm, rightArm);

  // Ground contact shadow
  const shadowGeo = new THREE.CircleGeometry(0.5, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  group.add(contactShadow);

  return { group, torso, leftLeg, rightLeg, leftArm, rightArm };
}

export interface DemonRig {
  group: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

export function createDemonModel(options?: {
  crouch?: boolean;
  scale?: number;
  glowHex?: number;
  jerseyAccentHex?: number;
}): DemonRig {
  const crouch = options?.crouch ?? false;
  const scale = options?.scale ?? 1;
  const glowHex = options?.glowHex ?? 0xff4500;
  const jerseyAccentHex = options?.jerseyAccentHex ?? 0x450a0a;

  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x1a1212,
    roughness: 0.78,
    metalness: 0.16,
    emissive: new THREE.Color(glowHex),
    emissiveIntensity: 0.18,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: jerseyAccentHex,
    roughness: 0.65,
    metalness: 0.28,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xd6c7b0,
    roughness: 0.55,
    metalness: 0.1,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: glowHex });

  const hipY = crouch ? 0.66 : 0.92;

  // Muscular wide-stance demon legs
  [-0.24, 0.24].forEach((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, hipY, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.45, 9), skinMat);
    thigh.position.set(lx * 0.25, -0.2, crouch ? -0.1 : 0);
    thigh.rotation.z = lx > 0 ? -0.22 : 0.22;
    thigh.rotation.x = crouch ? -0.45 : 0;

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.42, 9), skinMat);
    shin.position.set(lx * 0.45, -hipY + 0.22, 0.05);
    leg.add(thigh, shin);
    group.add(leg);
  });

  const torso = new THREE.Group();
  torso.position.set(0, hipY, 0);
  if (crouch) torso.rotation.x = 0.35;
  group.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.21, 0.64, 10), armorMat);
  chest.position.y = 0.36;
  chest.castShadow = true;
  torso.add(chest);

  // Bone rib/shoulder spikes
  [-0.36, 0.36].forEach((sx) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 6), hornMat);
    spike.position.set(sx, 0.66, 0);
    spike.rotation.z = sx > 0 ? -0.55 : 0.55;
    torso.add(spike);
  });

  // Horned Skull Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skinMat);
  head.position.set(0, 0.85, 0.04);
  torso.add(head);

  // Glowing Demon Eyes (both faces visible from +Z or -Z depending on orientation; default looks toward +Z)
  [-0.075, 0.075].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    eye.position.set(ex, 0.87, 0.2);
    torso.add(eye);
  });

  // Twin curved demon horns
  [-1, 1].forEach((dir) => {
    const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.44, 7), hornMat);
    hornBase.position.set(dir * 0.16, 1.06, 0.02);
    hornBase.rotation.z = dir * -0.52;
    hornBase.rotation.x = 0.22;
    torso.add(hornBase);

    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.28, 6), hornMat);
    hornTip.position.set(dir * 0.28, 1.24, 0.08);
    hornTip.rotation.z = dir * 0.15;
    torso.add(hornTip);
  });

  // Clawed Arms
  const buildDemonArm = (xOffset: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(xOffset, 0.6, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.36, 8), skinMat);
    upper.position.y = -0.16;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.045, 0.38, 8), skinMat);
    fore.position.set(0, -0.45, 0.12);
    fore.rotation.x = -0.45;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 5), hornMat);
    claw.position.set(0, -0.64, 0.22);
    claw.rotation.x = Math.PI - 0.35;
    arm.add(upper, fore, claw);
    return arm;
  };

  const leftArm = buildDemonArm(-0.37);
  const rightArm = buildDemonArm(0.37);
  leftArm.rotation.z = 0.24;
  rightArm.rotation.z = -0.24;
  torso.add(leftArm, rightArm);

  return { group, torso, leftArm, rightArm };
}

export function createBonePileGroup(glowHex = 0xff5e14): THREE.Group {
  const g = new THREE.Group();
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xd9cfb8,
    roughness: 0.72,
    metalness: 0.05,
  });
  const socketGlowMat = new THREE.MeshBasicMaterial({ color: glowHex });

  // Skull
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), boneMat);
  cranium.position.y = 0.26;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.22), boneMat);
  jaw.position.set(0, 0.12, 0.06);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), socketGlowMat);
  eyeL.position.set(-0.08, 0.27, 0.21);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), socketGlowMat);
  eyeR.position.set(0.08, 0.27, 0.21);
  g.add(cranium, jaw, eyeL, eyeR);

  // Crossed femurs
  [-0.55, 0.55].forEach((rot) => {
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 7), boneMat);
    bone.position.set(0, 0.08, 0.02);
    bone.rotation.z = rot;
    bone.rotation.x = Math.PI / 2 - 0.18;
    g.add(bone);
  });

  return g;
}

export function createFootballModel(maxAnisotropy: number): {
  group: THREE.Group;
  sphere: THREE.Mesh;
  aura: THREE.Mesh;
} {
  const group = new THREE.Group();
  const tex = createFootballTexture(maxAnisotropy);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.45,
    metalness: 0.1,
    emissive: new THREE.Color(0x3a1204),
    emissiveIntensity: 0.3,
  });

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 20), mat);
  sphere.castShadow = true;
  group.add(sphere);

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xff6a1a,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const aura = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), auraMat);
  group.add(aura);

  return { group, sphere, aura };
}

export interface GoalStructure {
  id: GoalChoice;
  group: THREE.Group;
  hitbox: THREE.Mesh;
  netMesh: THREE.Mesh;
  targetWorldPos: THREE.Vector3;
  signMesh: THREE.Mesh;
}

export function createBurningGoal(
  id: GoalChoice,
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number
): GoalStructure {
  const group = new THREE.Group();
  const width = 5.4;
  const height = 2.7;
  const depth = 2.0;

  const postMat = new THREE.MeshStandardMaterial({
    color: 0xc2bcb4,
    roughness: 0.38,
    metalness: 0.72,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.22,
  });

  const postGeo = new THREE.CylinderGeometry(0.09, 0.09, height, 12);
  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(-width / 2, height / 2, 0);
  leftPost.castShadow = true;

  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(width / 2, height / 2, 0);
  rightPost.castShadow = true;

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, width + 0.18, 12), postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, height, 0);
  crossbar.castShadow = true;

  const braceGeo = new THREE.CylinderGeometry(0.055, 0.055, depth, 8);
  const leftTopBrace = new THREE.Mesh(braceGeo, postMat);
  leftTopBrace.rotation.x = Math.PI / 2;
  leftTopBrace.position.set(-width / 2, height, -depth / 2);

  const rightTopBrace = new THREE.Mesh(braceGeo, postMat);
  rightTopBrace.rotation.x = Math.PI / 2;
  rightTopBrace.position.set(width / 2, height, -depth / 2);

  const leftBackPost = new THREE.Mesh(postGeo, postMat);
  leftBackPost.position.set(-width / 2, height / 2, -depth);

  const rightBackPost = new THREE.Mesh(postGeo, postMat);
  rightBackPost.position.set(width / 2, height / 2, -depth);

  const backBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, width, 8), postMat);
  backBar.rotation.z = Math.PI / 2;
  backBar.position.set(0, 0.08, -depth);

  group.add(
    leftPost,
    rightPost,
    crossbar,
    leftTopBrace,
    rightTopBrace,
    leftBackPost,
    rightBackPost,
    backBar
  );

  // Tattered cobwebbed net mesh
  const netGeo = new THREE.BoxGeometry(width - 0.1, height - 0.1, depth, 14, 7, 5);
  const netMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentHex),
    wireframe: true,
    transparent: true,
    opacity: 0.46,
  });
  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.position.set(0, height / 2, -depth / 2);
  group.add(netMesh);

  // Brazier flame pots at base of posts
  const brazierMat = new THREE.MeshStandardMaterial({ color: 0x261d1a, roughness: 0.7, metalness: 0.65 });
  const flameConeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentHex),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  [-width / 2 - 0.45, width / 2 + 0.45].forEach((bx) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.45, 10), brazierMat);
    pot.position.set(bx, 0.225, 0.15);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.9, 8), flameConeMat);
    flame.position.set(bx, 0.82, 0.15);
    group.add(pot, flame);
  });

  // Overhead illuminated signboard
  const signTex = createGoalSignTexture(title, subtitle, accentHex, maxAnisotropy);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.25), signMat);
  signMesh.position.set(0, height + 1.05, 0);
  group.add(signMesh);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.8, height + 1.8, depth + 1.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.set(0, (height + 1.4) / 2, -depth * 0.35);
  hitbox.userData.goalId = id;
  group.add(hitbox);

  return {
    id,
    group,
    hitbox,
    netMesh,
    targetWorldPos: new THREE.Vector3(),
    signMesh,
  };
}

export function createScoreboard404(maxAnisotropy: number): THREE.Group {
  const group = new THREE.Group();

  const gantryMat = new THREE.MeshStandardMaterial({
    color: 0x1e1916,
    roughness: 0.6,
    metalness: 0.72,
  });

  [-5.6, 5.6].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9.2, 0.5), gantryMat);
    pillar.position.set(px, 4.6, 0);
    group.add(pillar);
  });

  const backing = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4.1, 0.45), gantryMat);
  backing.position.set(0, 7.6, -0.1);
  group.add(backing);

  const screenTex = createScoreboardPanelTexture(maxAnisotropy);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 3.6), screenMat);
  screen.position.set(0, 7.6, 0.16);
  group.add(screen);

  // Twin overhead marquee lamps matching the reference photo
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd18a });
  [-3.8, 3.8].forEach((lx) => {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.5), gantryMat);
    fixture.position.set(lx, 9.8, 0.45);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lampGlowMat);
    bulb.position.set(lx, 9.65, 0.52);
    group.add(fixture, bulb);
  });

  // Actual 3D glowing football in center "0" slot
  const centerBallTex = createFootballTexture(maxAnisotropy);
  const centerBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 20, 16),
    new THREE.MeshStandardMaterial({
      map: centerBallTex,
      emissive: new THREE.Color(0xff7718),
      emissiveIntensity: 0.48,
      roughness: 0.4,
    })
  );
  centerBall.position.set(0, 7.35, 0.42);
  group.add(centerBall);

  return group;
}

export interface SkeletonAudienceSystem {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createSkeletonAudience(): SkeletonAudienceSystem {
  const group = new THREE.Group();

  const standMat = new THREE.MeshStandardMaterial({
    color: 0x191513,
    roughness: 0.9,
    metalness: 0.12,
  });
  const archStoneMat = new THREE.MeshStandardMaterial({
    color: 0x221d1a,
    roughness: 0.92,
    metalness: 0.08,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0x5c1111,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  const standConfigs = [
    { pos: [0, 0, -25], rotY: 0, width: 46 },
    { pos: [-27, 0, -2], rotY: Math.PI / 2, width: 42 },
    { pos: [27, 0, -2], rotY: -Math.PI / 2, width: 42 },
    { pos: [0, 0, 22], rotY: Math.PI, width: 46 },
  ];

  interface Seat {
    x: number;
    y: number;
    z: number;
    rotY: number;
    phase: number;
  }

  const seats: Seat[] = [];

  standConfigs.forEach((cfg) => {
    const standGroup = new THREE.Group();
    standGroup.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    standGroup.rotation.y = cfg.rotY;

    for (let tier = 0; tier < 4; tier++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, 1.1, 2.2), standMat);
      const localY = 0.55 + tier * 1.1;
      const localZ = -tier * 2.0;
      step.position.set(0, localY, localZ);
      standGroup.add(step);

      const count = Math.floor(cfg.width / 2.2);
      for (let i = 0; i < count; i++) {
        if (Math.random() < 0.12) continue;
        const lx = -cfg.width / 2 + 1.4 + i * 2.2 + (Math.random() - 0.5) * 0.4;
        const worldPos = new THREE.Vector3(lx, localY + 0.55, localZ + 0.2);
        worldPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), cfg.rotY);
        worldPos.add(new THREE.Vector3(cfg.pos[0], cfg.pos[1], cfg.pos[2]));
        seats.push({
          x: worldPos.x,
          y: worldPos.y,
          z: worldPos.z,
          rotY: cfg.rotY + (Math.random() - 0.5) * 0.35,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    // Gothic colosseum colonnade arches & hanging crimson banners behind bleachers
    const pillarCount = Math.floor(cfg.width / 5.5);
    for (let p = 0; p <= pillarCount; p++) {
      const px = -cfg.width / 2 + p * (cfg.width / pillarCount);
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.5, 1.1), archStoneMat);
      col.position.set(px, 4.75, -7.8);
      standGroup.add(col);

      if (p % 2 === 1) {
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 3.8), bannerMat);
        banner.position.set(px, 6.2, -7.15);
        standGroup.add(banner);
      }
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(cfg.width + 1, 1.4, 1.4), archStoneMat);
    lintel.position.set(0, 9.8, -7.8);
    standGroup.add(lintel);

    group.add(standGroup);
  });

  const count = seats.length;
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xe2d8c5,
    roughness: 0.72,
    metalness: 0.05,
  });
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff5e14,
  });

  const skullGeo = new THREE.SphereGeometry(0.2, 8, 8);
  const ribGeo = new THREE.CylinderGeometry(0.16, 0.11, 0.55, 7);
  const armGeo = new THREE.CylinderGeometry(0.04, 0.035, 0.55, 6);
  const eyeGeo = new THREE.BoxGeometry(0.18, 0.05, 0.08);

  const skulls = new THREE.InstancedMesh(skullGeo, boneMat, count);
  const ribs = new THREE.InstancedMesh(ribGeo, boneMat, count);
  const leftArms = new THREE.InstancedMesh(armGeo, boneMat, count);
  const rightArms = new THREE.InstancedMesh(armGeo, boneMat, count);
  const eyes = new THREE.InstancedMesh(eyeGeo, eyeGlowMat, count);

  skulls.frustumCulled = false;
  ribs.frustumCulled = false;
  leftArms.frustumCulled = false;
  rightArms.frustumCulled = false;
  eyes.frustumCulled = false;

  group.add(ribs, skulls, eyes, leftArms, rightArms);

  const update = (elapsed: number) => {
    for (let i = 0; i < count; i++) {
      const s = seats[i];
      const cheer = Math.sin(elapsed * 4.2 + s.phase);
      const bob = Math.max(0, cheer) * 0.14;

      _pos.set(s.x, s.y + 0.35 + bob, s.z);
      _euler.set(cheer * 0.08, s.rotY, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      ribs.setMatrixAt(i, _mat4);

      _pos.set(s.x, s.y + 0.8 + bob, s.z);
      _euler.set(Math.sin(elapsed * 3 + s.phase) * 0.14, s.rotY, Math.cos(elapsed * 2.5 + s.phase) * 0.1);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      skulls.setMatrixAt(i, _mat4);

      const eyeOffsetZ = Math.cos(s.rotY) * 0.16;
      const eyeOffsetX = Math.sin(s.rotY) * 0.16;
      _pos.set(s.x + eyeOffsetX, s.y + 0.82 + bob, s.z + eyeOffsetZ);
      _mat4.compose(_pos, _quat, _scale);
      eyes.setMatrixAt(i, _mat4);

      const armWave = Math.sin(elapsed * 6.5 + s.phase) * 0.55;
      const lx = s.x - Math.cos(s.rotY) * 0.24;
      const lz = s.z + Math.sin(s.rotY) * 0.24;
      _pos.set(lx, s.y + 0.72 + bob, lz);
      _euler.set(0, s.rotY, 2.3 + armWave);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      leftArms.setMatrixAt(i, _mat4);

      const rx = s.x + Math.cos(s.rotY) * 0.24;
      const rz = s.z - Math.sin(s.rotY) * 0.24;
      _pos.set(rx, s.y + 0.72 + bob, rz);
      _euler.set(0, s.rotY, -2.3 - armWave);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      rightArms.setMatrixAt(i, _mat4);
    }

    ribs.instanceMatrix.needsUpdate = true;
    skulls.instanceMatrix.needsUpdate = true;
    eyes.instanceMatrix.needsUpdate = true;
    leftArms.instanceMatrix.needsUpdate = true;
    rightArms.instanceMatrix.needsUpdate = true;
  };

  update(0);

  const dispose = () => {
    skullGeo.dispose();
    ribGeo.dispose();
    armGeo.dispose();
    eyeGeo.dispose();
    boneMat.dispose();
    eyeGlowMat.dispose();
    standMat.dispose();
    archStoneMat.dispose();
    bannerMat.dispose();
  };

  return { group, update, dispose };
}

export interface FlyingBatsSystem {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createFlyingBats(batCount = 38): FlyingBatsSystem {
  const group = new THREE.Group();

  const batMat = new THREE.MeshStandardMaterial({
    color: 0x110e12,
    roughness: 0.75,
    metalness: 0.1,
    emissive: 0x220505,
    emissiveIntensity: 0.25,
    side: THREE.DoubleSide,
  });

  const bodyGeo = new THREE.ConeGeometry(0.11, 0.42, 6);
  bodyGeo.rotateX(Math.PI / 2);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.12);
  wingShape.lineTo(0.55, 0.26);
  wingShape.lineTo(0.42, -0.14);
  wingShape.lineTo(0.18, -0.06);
  wingShape.lineTo(0, -0.18);
  wingShape.closePath();
  const wingGeo = new THREE.ShapeGeometry(wingShape);
  wingGeo.rotateX(-Math.PI / 2);

  const bodies = new THREE.InstancedMesh(bodyGeo, batMat, batCount);
  const leftWings = new THREE.InstancedMesh(wingGeo, batMat, batCount);
  const rightWings = new THREE.InstancedMesh(wingGeo, batMat, batCount);

  bodies.frustumCulled = false;
  leftWings.frustumCulled = false;
  rightWings.frustumCulled = false;

  group.add(bodies, leftWings, rightWings);

  interface BatOrbit {
    radiusX: number;
    radiusZ: number;
    baseY: number;
    speed: number;
    phase: number;
    flapSpeed: number;
    scale: number;
  }

  const orbits: BatOrbit[] = [];
  for (let i = 0; i < batCount; i++) {
    orbits.push({
      radiusX: 7 + Math.random() * 17,
      radiusZ: 7 + Math.random() * 15,
      baseY: 4.5 + Math.random() * 7.5,
      speed: (0.35 + Math.random() * 0.45) * (i % 2 === 0 ? 1 : -1),
      phase: Math.random() * Math.PI * 2,
      flapSpeed: 9 + Math.random() * 5,
      scale: 0.75 + Math.random() * 0.65,
    });
  }

  const update = (elapsed: number) => {
    for (let i = 0; i < batCount; i++) {
      const o = orbits[i];
      const angle = elapsed * o.speed + o.phase;
      const x = Math.cos(angle) * o.radiusX;
      const z = Math.sin(angle) * o.radiusZ - 4;
      const y = o.baseY + Math.sin(elapsed * 2.2 + o.phase) * 0.9;

      const vx = -Math.sin(angle) * o.radiusX * o.speed;
      const vz = Math.cos(angle) * o.radiusZ * o.speed;
      const yaw = Math.atan2(vx, vz);

      _pos.set(x, y, z);
      _scale.setScalar(o.scale);

      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      bodies.setMatrixAt(i, _mat4);

      const flap = Math.sin(elapsed * o.flapSpeed + o.phase) * 0.85;

      _euler.set(0, yaw, flap);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      rightWings.setMatrixAt(i, _mat4);

      _euler.set(0, yaw, -flap);
      _quat.setFromEuler(_euler);
      _scale.set(-o.scale, o.scale, o.scale);
      _mat4.compose(_pos, _quat, _scale);
      leftWings.setMatrixAt(i, _mat4);
    }

    bodies.instanceMatrix.needsUpdate = true;
    leftWings.instanceMatrix.needsUpdate = true;
    rightWings.instanceMatrix.needsUpdate = true;
  };

  update(0);

  const dispose = () => {
    bodyGeo.dispose();
    wingGeo.dispose();
    batMat.dispose();
  };

  return { group, update, dispose };
}

export interface StadiumFireSystem {
  group: THREE.Group;
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

export function createStadiumFires(): StadiumFireSystem {
  const group = new THREE.Group();

  const flameCount = 96;
  const outerGeo = new THREE.ConeGeometry(0.5, 1.9, 7);
  const innerGeo = new THREE.ConeGeometry(0.28, 1.3, 6);

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xff4500,
    transparent: true,
    opacity: 0.74,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffb703,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const outerFlames = new THREE.InstancedMesh(outerGeo, outerMat, flameCount);
  const innerFlames = new THREE.InstancedMesh(innerGeo, innerMat, flameCount);
  outerFlames.frustumCulled = false;
  innerFlames.frustumCulled = false;
  group.add(outerFlames, innerFlames);

  interface FlameSpot {
    x: number;
    y: number;
    z: number;
    scale: number;
    phase: number;
  }

  const spots: FlameSpot[] = [];
  for (let i = 0; i < flameCount; i++) {
    const t = i / flameCount;
    const angle = t * Math.PI * 2;
    const rx = 18.5 + (Math.random() - 0.5) * 2.5;
    const rz = 17.5 + (Math.random() - 0.5) * 2.5;
    spots.push({
      x: Math.cos(angle) * rx,
      y: 0.65,
      z: Math.sin(angle) * rz - 1.5,
      scale: 0.7 + Math.random() * 1.15,
      phase: Math.random() * Math.PI * 2,
    });
  }

  const emberCount = 360;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSpeeds = new Float32Array(emberCount);

  for (let i = 0; i < emberCount; i++) {
    emberPositions[i * 3] = (Math.random() - 0.5) * 44;
    emberPositions[i * 3 + 1] = Math.random() * 16;
    emberPositions[i * 3 + 2] = (Math.random() - 0.5) * 42 - 2;
    emberSpeeds[i] = 1.6 + Math.random() * 2.8;
  }

  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xff8822,
    size: 0.16,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  group.add(embers);

  const update = (elapsed: number, delta: number) => {
    for (let i = 0; i < flameCount; i++) {
      const s = spots[i];
      const flicker = 0.8 + Math.sin(elapsed * 11 + s.phase) * 0.25 + Math.cos(elapsed * 17 + s.phase) * 0.15;
      const sway = Math.sin(elapsed * 6 + s.phase) * 0.14;

      _pos.set(s.x, s.y * flicker, s.z);
      _euler.set(sway, s.phase, sway * 0.8);
      _quat.setFromEuler(_euler);
      _scale.set(s.scale, s.scale * flicker, s.scale);
      _mat4.compose(_pos, _quat, _scale);
      outerFlames.setMatrixAt(i, _mat4);

      _scale.set(s.scale * 0.85, s.scale * flicker * 0.9, s.scale * 0.85);
      _mat4.compose(_pos, _quat, _scale);
      innerFlames.setMatrixAt(i, _mat4);
    }
    outerFlames.instanceMatrix.needsUpdate = true;
    innerFlames.instanceMatrix.needsUpdate = true;

    const posAttr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < emberCount; i++) {
      arr[i * 3 + 1] += emberSpeeds[i] * delta;
      arr[i * 3] += Math.sin(elapsed * 1.5 + i) * 0.35 * delta;
      if (arr[i * 3 + 1] > 17) {
        arr[i * 3 + 1] = 0.2;
        arr[i * 3] = (Math.random() - 0.5) * 42;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 40 - 2;
      }
    }
    posAttr.needsUpdate = true;
  };

  update(0, 0.016);

  const dispose = () => {
    outerGeo.dispose();
    innerGeo.dispose();
    outerMat.dispose();
    innerMat.dispose();
    emberGeo.dispose();
    emberMat.dispose();
  };

  return { group, update, dispose };
}
