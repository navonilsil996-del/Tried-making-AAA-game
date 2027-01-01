import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const gltfLoader = new GLTFLoader();

async function tryLoadGLB(path, targetHeight) {
  try {
    const res = await fetch(path, { method: 'HEAD' });
    if (!res.ok) return null;
    return await new Promise((resolve) => {
      gltfLoader.load(
        path,
        (gltf) => {
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          box.getSize(size);
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const scale = targetHeight / maxDim;
          model.scale.setScalar(scale);
          // Center bottom at y=0
          const box2 = new THREE.Box3().setFromObject(model);
          const center = new THREE.Vector3();
          box2.getCenter(center);
          model.position.x -= center.x;
          model.position.z -= center.z;
          model.position.y -= box2.min.y;
          model.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          resolve(model);
        },
        undefined,
        () => resolve(null)
      );
    });
  } catch {
    return null;
  }
}

export async function createDetectiveModel() {
  const glb = await tryLoadGLB('assets/models/detective.glb', 1.78);
  const root = new THREE.Group();
  if (glb) {
    root.add(glb);
    root.userData.isCustomGLB = true;
    return root;
  }

  // Stylized Noir Detective (trench coat + fedora + collar)
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x262320, roughness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99c7a, roughness: 0.7 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x992525, roughness: 0.6 });

  // Legs (animated)
  const legGeo = new THREE.CylinderGeometry(0.09, 0.08, 0.78, 8);
  const leftLeg = new THREE.Mesh(legGeo, darkMat);
  leftLeg.position.set(-0.14, 0.39, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, darkMat);
  rightLeg.position.set(0.14, 0.39, 0);
  rightLeg.castShadow = true;

  // Trench coat torso + flared lower coat
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.92, 10), coatMat);
  torso.position.y = 1.02;
  torso.castShadow = true;

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 10), coatMat);
  collar.position.y = 1.48;

  // Arms
  const armGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.64, 8);
  const leftArm = new THREE.Mesh(armGeo, coatMat);
  leftArm.position.set(-0.31, 1.12, 0);
  leftArm.castShadow = true;
  const rightArm = new THREE.Mesh(armGeo, coatMat);
  rightArm.position.set(0.31, 1.12, 0);
  rightArm.castShadow = true;

  // Head + Fedora
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skinMat);
  head.position.y = 1.62;
  head.castShadow = true;

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.03, 14), darkMat);
  brim.position.y = 1.72;
  brim.castShadow = true;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.14, 12), darkMat);
  crown.position.y = 1.80;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.174, 0.035, 12), bandMat);
  band.position.y = 1.75;

  root.add(leftLeg, rightLeg, torso, collar, leftArm, rightArm, head, brim, crown, band);
  root.userData = { leftLeg, rightLeg, leftArm, rightArm, isCustomGLB: false };
  return root;
}

export async function createGlockViewmodel() {
  const glb = await tryLoadGLB('assets/models/glock.glb', 0.24);
  const root = new THREE.Group();
  if (glb) {
    glb.rotation.y = Math.PI;
    root.add(glb);
    return root;
  }

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, metalness: 0.72, roughness: 0.32 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.85 });
  const sightMat = new THREE.MeshBasicMaterial({ color: 0x7ef5a8 });

  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.044, 0.22), metalMat);
  slide.position.set(0, 0.025, -0.04);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.04, 8), metalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.025, -0.155);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.056), gripMat);
  grip.position.set(0, -0.042, 0.038);
  grip.rotation.x = 0.24;

  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.006), sightMat);
  frontSight.position.set(0, 0.05, -0.14);

  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0 });
  const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), flashMat);
  muzzleFlash.rotation.x = -Math.PI / 2;
  muzzleFlash.position.set(0, 0.025, -0.23);

  root.add(slide, barrel, grip, frontSight, muzzleFlash);
  root.userData = { slide, muzzleFlash };
  return root;
}

export async function createMotorcycleModel() {
  const glb = await tryLoadGLB('assets/models/motorcycle.glb', 2.2);
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  if (glb) {
    leanGroup.add(glb);
    root.userData = { leanGroup, isCustomGLB: true };
    return root;
  }

  const paintMat = new THREE.MeshStandardMaterial({ color: 0x151820, metalness: 0.65, roughness: 0.28 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b5, metalness: 0.85, roughness: 0.22 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.9 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3b2518, roughness: 0.85 });

  // Wheels
  const wheelGeo = new THREE.TorusGeometry(0.32, 0.09, 10, 22);
  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.rotation.y = Math.PI / 2;
  frontWheel.position.set(0, 0.36, -0.78);
  frontWheel.castShadow = true;

  const rearWheel = new THREE.Mesh(wheelGeo, tireMat);
  rearWheel.rotation.y = Math.PI / 2;
  rearWheel.position.set(0, 0.36, 0.72);
  rearWheel.castShadow = true;

  // Frame & Engine block
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 1.15), paintMat);
  frame.position.set(0, 0.56, 0);
  frame.castShadow = true;

  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.58), paintMat);
  tank.position.set(0, 0.84, -0.22);
  tank.castShadow = true;

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.12, 0.68), leatherMat);
  seat.position.set(0, 0.78, 0.38);

  // Forks & Handlebars
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.86, 8), chromeMat);
  fork.position.set(0, 0.74, -0.62);
  fork.rotation.x = 0.38;

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.74, 8), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.08, -0.46);

  // Exhaust pipes
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 8), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.22, 0.36, 0.28);

  // Headlight & Tail-light emissive lenses
  const headLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe8b0 })
  );
  headLens.rotation.x = Math.PI / 2;
  headLens.position.set(0, 0.94, -0.76);

  const tailLens = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.07, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xff2b2b })
  );
  tailLens.position.set(0, 0.78, 0.96);

  leanGroup.add(frontWheel, rearWheel, frame, tank, seat, fork, handlebar, exhaust, headLens, tailLens);
  root.userData = { leanGroup, frontWheel, rearWheel, isCustomGLB: false };
  return root;
}
