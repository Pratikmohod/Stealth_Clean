import * as THREE from "three";
import { createMascotVisorTexture, createSoapFaceTexture } from "./textures";

export interface MascotRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  mopArm: THREE.Group;
  starArm: THREE.Group;
  starMesh: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  visorMat: THREE.MeshBasicMaterial;
  visorTextures: Record<"happy" | "mop" | "caught" | "win", THREE.CanvasTexture>;
  setMood: (mood: "happy" | "mop" | "caught" | "win") => void;
}

export function createFourPointStarGeometry(outerR = 0.22, innerR = 0.075, depth = 0.05): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI * i) / 4;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

// Helper to add crisp cartoon dark outline (Hunter Assassin comic pop!)
function addOutline(mesh: THREE.Mesh, scale = 1.09, color = 0x0b0f19) {
  const outline = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  );
  outline.scale.setScalar(scale);
  mesh.add(outline);
}

// Cute Royal-Blue Cleaner Mascot inspired directly by the user's mascot image
export function createCleanerMascot(): MascotRig {
  const root = new THREE.Group();
  root.scale.setScalar(1.18);
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Bright cyan player halo ring on the floor so mascot ALWAYS stands out
  const footRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.54, 28),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      toneMapped: false,
    })
  );
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.035;
  root.add(footRing);

  const blueSuitMat = new THREE.MeshStandardMaterial({
    color: 0x1d68ff,
    emissive: 0x0a2e8a,
    emissiveIntensity: 0.2,
    roughness: 0.24,
    metalness: 0.14,
  });
  const silverTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.22,
    metalness: 0.6,
  });
  const whiteCapMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.1,
    roughness: 0.26,
    metalness: 0.05,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.45,
  });

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.085, 0.12, 6, 10);
  const leftLeg = new THREE.Mesh(legGeo, blueSuitMat);
  leftLeg.position.set(-0.11, 0.14, 0);
  leftLeg.castShadow = true;
  addOutline(leftLeg, 1.12);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, blueSuitMat);
  rightLeg.position.set(0.11, 0.14, 0);
  rightLeg.castShadow = true;
  addOutline(rightLeg, 1.12);
  bodyGroup.add(rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.24, 8, 16), blueSuitMat);
  torso.position.y = 0.44;
  torso.castShadow = true;
  addOutline(torso, 1.09);
  bodyGroup.add(torso);

  // Diagonal white/silver sash across chest
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.46), silverTrimMat);
  sash.position.set(0, 0.5, 0.03);
  sash.rotation.z = 0.55;
  bodyGroup.add(sash);

  // Belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.09, 18), beltMat);
  belt.position.y = 0.33;
  bodyGroup.add(belt);

  // Glowing star buckle
  const buckle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.04, 14),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  buckle.rotation.x = Math.PI / 2;
  buckle.position.set(0, 0.33, 0.25);
  bodyGroup.add(buckle);

  // Head Group (oversized cute mascot proportions!)
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.88;
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), blueSuitMat);
  head.scale.set(1.06, 0.96, 1.0);
  head.castShadow = true;
  addOutline(head, 1.08);
  headGroup.add(head);

  // Visor face (LED curved panel on front +Z)
  const visorTextures = {
    happy: createMascotVisorTexture("happy"),
    mop: createMascotVisorTexture("mop"),
    caught: createMascotVisorTexture("caught"),
    win: createMascotVisorTexture("win"),
  };
  const visorMat = new THREE.MeshBasicMaterial({
    map: visorTextures.happy,
    toneMapped: false,
  });
  const visor = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.27), visorMat);
  visor.position.set(0, -0.02, 0.34);
  headGroup.add(visor);

  // White hard-hat / cap
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.375, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    whiteCapMat
  );
  capDome.position.set(0, 0.06, -0.01);
  capDome.rotation.x = -0.14;
  capDome.scale.set(1.05, 0.95, 1.02);
  capDome.castShadow = true;
  addOutline(capDome, 1.06);
  headGroup.add(capDome);

  // Cap brim facing +Z
  const brim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.045, 20, 1, false, -Math.PI * 0.55, Math.PI * 1.1),
    whiteCapMat
  );
  brim.position.set(0, 0.14, 0.2);
  brim.rotation.x = 0.12;
  brim.castShadow = true;
  headGroup.add(brim);

  // Left Arm (holding spinning silver Clean Star!)
  const starArm = new THREE.Group();
  starArm.position.set(-0.31, 0.54, 0.05);
  bodyGroup.add(starArm);

  const armGeo = new THREE.CapsuleGeometry(0.075, 0.2, 6, 10);
  const leftArmMesh = new THREE.Mesh(armGeo, blueSuitMat);
  leftArmMesh.position.set(-0.08, 0.02, 0.08);
  leftArmMesh.rotation.z = 1.1;
  leftArmMesh.rotation.x = 0.4;
  leftArmMesh.castShadow = true;
  starArm.add(leftArmMesh);

  const cuffL = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.05, 10), silverTrimMat);
  cuffL.position.set(-0.18, 0.06, 0.12);
  cuffL.rotation.z = 1.1;
  starArm.add(cuffL);

  const starMesh = new THREE.Mesh(
    createFourPointStarGeometry(0.24, 0.075, 0.045),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.6,
      metalness: 0.85,
      roughness: 0.12,
    })
  );
  addOutline(starMesh, 1.12);
  starMesh.position.set(-0.3, 0.16, 0.22);
  starArm.add(starMesh);

  // Right Arm (holding gleaming Mop!)
  const mopArm = new THREE.Group();
  mopArm.position.set(0.31, 0.52, 0.08);
  bodyGroup.add(mopArm);

  const rightArmMesh = new THREE.Mesh(armGeo, blueSuitMat);
  rightArmMesh.position.set(0.06, -0.02, 0.12);
  rightArmMesh.rotation.x = 1.15;
  rightArmMesh.castShadow = true;
  mopArm.add(rightArmMesh);

  // Mop handle
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.92, 10),
    silverTrimMat
  );
  handle.position.set(0.08, -0.1, 0.36);
  handle.rotation.x = Math.PI / 2 - 0.18;
  mopArm.add(handle);

  // Glowing cyan/white microfiber mop head
  const mopHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.12, 0.2),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.35,
      roughness: 0.7,
    })
  );
  mopHead.position.set(0.08, -0.2, 0.82);
  mopHead.castShadow = true;
  mopArm.add(mopHead);

  let currentMood: "happy" | "mop" | "caught" | "win" = "happy";
  const setMood = (mood: "happy" | "mop" | "caught" | "win") => {
    if (currentMood === mood) return;
    currentMood = mood;
    visorMat.map = visorTextures[mood];
    visorMat.needsUpdate = true;
  };

  return {
    root,
    bodyGroup,
    headGroup,
    mopArm,
    starArm,
    starMesh,
    leftLeg,
    rightLeg,
    visorMat,
    visorTextures,
    setMood,
  };
}

export interface GuardRig {
  root: THREE.Group;
  body: THREE.Group;
  reticle: THREE.Group;
  senseRing: THREE.Mesh;
  uniformMat: THREE.MeshStandardMaterial;
  flashlightBeam: THREE.Mesh;
}

export function createGuardModel(): GuardRig {
  const root = new THREE.Group();
  root.scale.setScalar(1.16);
  const body = new THREE.Group();
  root.add(body);

  // Dark charcoal tactical suit with crisp bold shoulders (matching ref images 1 & 2!)
  const uniformMat = new THREE.MeshStandardMaterial({
    color: 0x2b303a,
    roughness: 0.48,
    metalness: 0.18,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    roughness: 0.42,
    metalness: 0.25,
  });
  const shoulderPadMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.4,
    metalness: 0.35,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf1c27d,
    roughness: 0.62,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.4,
  });

  // Torso & tactical vest
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.28, 8, 14), vestMat);
  torso.position.y = 0.4;
  torso.castShadow = true;
  addOutline(torso, 1.09);
  body.add(torso);

  // Armored wide shoulders (super readable top-down silhouette!)
  const shoulderGeo = new THREE.SphereGeometry(0.16, 12, 10);
  const sL = new THREE.Mesh(shoulderGeo, shoulderPadMat);
  sL.position.set(-0.27, 0.5, 0.04);
  addOutline(sL, 1.11);
  const sR = new THREE.Mesh(shoulderGeo, shoulderPadMat);
  sR.position.set(0.27, 0.5, 0.04);
  addOutline(sR, 1.11);
  body.add(sL, sR);

  // Bent arms holding heavy flashlight forward (ref image 1 pose)
  const armGeo = new THREE.CapsuleGeometry(0.075, 0.24, 6, 10);
  const aL = new THREE.Mesh(armGeo, skinMat);
  aL.position.set(-0.22, 0.5, 0.26);
  aL.rotation.x = Math.PI / 2;
  aL.rotation.z = -0.35;
  addOutline(aL, 1.12);
  const aR = new THREE.Mesh(armGeo, skinMat);
  aR.position.set(0.22, 0.5, 0.26);
  aR.rotation.x = Math.PI / 2;
  aR.rotation.z = 0.35;
  addOutline(aR, 1.12);
  body.add(aL, aR);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), skinMat);
  head.position.y = 0.8;
  head.castShadow = true;
  addOutline(head, 1.1);
  body.add(head);

  // Tactical black cap with red accent band (clear enemy cue!)
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.16, 14), hatMat);
  cap.position.y = 0.9;
  addOutline(cap, 1.07);
  body.add(cap);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.245, 0.03, 6, 18),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false })
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.86;
  body.add(band);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.17), hatMat);
  visor.position.set(0, 0.84, 0.21);
  body.add(visor);

  // Heavy tactical flashlight barrel
  const light = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.068, 0.44, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.25 })
  );
  light.rotation.x = Math.PI / 2;
  light.position.set(0, 0.52, 0.46);
  addOutline(light, 1.12);
  body.add(light);

  const flashlightBeam = new THREE.Mesh(
    new THREE.CircleGeometry(0.095, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false })
  );
  flashlightBeam.position.set(0, 0.52, 0.69);
  body.add(flashlightBeam);

  // Bold pulsing 4-triangle orange target reticle on floor (matching ref image 1!)
  const reticle = new THREE.Group();
  reticle.position.y = 0.045;
  const triGeo = new THREE.ConeGeometry(0.19, 0.28, 3);
  triGeo.rotateX(Math.PI / 2);
  const triMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
  });
  for (let i = 0; i < 4; i++) {
    const tri = new THREE.Mesh(triGeo, triMat);
    const a = (Math.PI / 2) * i + Math.PI / 4;
    tri.position.set(Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68);
    tri.rotation.y = -a + Math.PI / 2;
    reticle.add(tri);
  }
  root.add(reticle);

  // Subtle 360° close-range awareness ring so player can read guard's surrounding sense
  const senseRing = new THREE.Mesh(
    new THREE.RingGeometry(1.72, 1.82, 42),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  senseRing.rotation.x = -Math.PI / 2;
  senseRing.position.y = 0.032;
  root.add(senseRing);

  return { root, body, reticle, senseRing, uniformMat, flashlightBeam };
}

export function createDiamondGem(): THREE.Group {
  const group = new THREE.Group();

  // Glowing pink-cyan circular pedestal
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.44, 0.08, 22),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 })
  );
  pedestal.position.y = 0.04;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.35, 0.036, 8, 26),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, toneMapped: false })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.085;
  group.add(ring);

  // Cute Pink Soap Bar Collectible (matching user's soap reference!)
  const soapHolder = new THREE.Group();
  soapHolder.position.y = 0.42;
  soapHolder.name = "gemMesh";

  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xff6b9d,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.28,
    roughness: 0.2,
    metalness: 0.05,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: createSoapFaceTexture(),
    emissive: 0xff7aa2,
    emissiveIntensity: 0.18,
    roughness: 0.2,
  });

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.22), [
    pinkMat,
    pinkMat,
    pinkMat,
    pinkMat,
    faceMat,
    pinkMat,
  ]);
  bar.castShadow = true;
  soapHolder.add(bar);

  // Rounded glossy top/side soap cap trim for plump cute silhouette
  const topCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.32, 6, 12), pinkMat);
  topCap.rotation.z = Math.PI / 2;
  topCap.position.y = 0.27;
  soapHolder.add(topCap);

  const botCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.32, 6, 12), pinkMat);
  botCap.rotation.z = Math.PI / 2;
  botCap.position.y = -0.27;
  soapHolder.add(botCap);

  // Orbiting translucent cyan bubbles around the soap bar
  const bubbleMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 0.78,
    roughness: 0.08,
  });
  const bubbleOffsets: [number, number, number, number][] = [
    [-0.3, 0.22, 0.1, 0.085],
    [0.32, -0.18, 0.12, 0.095],
    [0.24, 0.28, -0.06, 0.065],
    [-0.26, -0.24, 0.05, 0.06],
    [0.02, 0.38, 0.08, 0.055],
  ];
  for (const [bx, by, bz, br] of bubbleOffsets) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 10), bubbleMat);
    b.position.set(bx, by, bz);
    soapHolder.add(b);
  }

  group.add(soapHolder);
  return group;
}

// Multi-puff swirling comic Dust Cloud (matching user's dust reference!)
export function createDustCloudModel(): THREE.Group {
  const grp = new THREE.Group();

  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xf1e3c6,
    emissive: 0xd6b981,
    emissiveIntensity: 0.2,
    roughness: 0.92,
  });
  const tanMat = new THREE.MeshStandardMaterial({
    color: 0xcab087,
    emissive: 0x9c7b4a,
    emissiveIntensity: 0.12,
    roughness: 0.95,
  });
  const shadowMat = new THREE.MeshStandardMaterial({
    color: 0x8c7355,
    roughness: 0.95,
    transparent: true,
    opacity: 0.7,
  });

  // Dusty ground smear base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.03, 14), shadowMat);
  base.position.y = 0.015;
  grp.add(base);

  // Overlapping fluffy cartoon puffs
  const puffs: [number, number, number, number, boolean][] = [
    [0, 0.22, 0, 0.24, true],
    [-0.22, 0.16, 0.08, 0.18, false],
    [0.22, 0.15, -0.06, 0.19, true],
    [-0.08, 0.16, -0.2, 0.16, false],
    [0.1, 0.15, 0.2, 0.16, true],
    [-0.14, 0.3, -0.02, 0.13, true],
    [0.14, 0.27, 0.06, 0.12, false],
  ];
  for (const [px, py, pz, pr, light] of puffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 12, 10), light ? creamMat : tanMat);
    puff.scale.set(1.12, 0.86, 1.05);
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    grp.add(puff);
  }

  return grp;
}

export function createLaserEmitter(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
  );
  base.position.y = 0.225;
  g.add(base);
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false })
  );
  lens.position.y = 0.42;
  g.add(lens);
  return g;
}
