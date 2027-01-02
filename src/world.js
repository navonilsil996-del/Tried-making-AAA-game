import * as THREE from 'three';
import {
  createWetCobblestoneMaps,
  createColonialFacadeTexture,
  createConcreteTexture,
  createSignTexture
} from './textures.js';

export class KolkataWorld {
  constructor(scene) {
    this.scene = scene;
    this.colliders = []; // { minX, maxX, minZ, maxZ, id?, active? }
    this.interactables = []; // { id, label, pos, radius, type, data }
    this.landmarks = []; // for minimap & district detection
    this.dynamicProps = []; // bumpable props
    this.cellGate = null;
    this.cellGateOpen = false;
    this.cellGateAngle = 0;
    this.cellGateCollider = null;
    this.flickerLight = null;
    this.rainSystem = null;
    this.rainPositions = null;
    this.rainCount = 2600;
    this.build();
  }

  addBoxCollider(x, z, w, d, id = null) {
    const col = {
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      id,
      active: true
    };
    this.colliders.push(col);
    return col;
  }

  build() {
    // 1. Rain-slicked wet cobblestone ground
    const cobble = createWetCobblestoneMaps();
    const groundMat = new THREE.MeshStandardMaterial({
      map: cobble.map,
      roughnessMap: cobble.roughnessMap,
      bumpMap: cobble.bumpMap,
      bumpScale: 0.04,
      roughness: 0.42,
      metalness: 0.22
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Hooghly River water strip at West edge (near Kidderpore Dockyard)
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x07131e,
      roughness: 0.12,
      metalness: 0.78
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(90, 360), waterMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(-145, -0.15, 0);
    this.scene.add(river);

    // 2. Presidency Lockup (Enterable Interior — Cell 4 + Corridor + Duty Room)
    this._buildPresidencyLockup();

    // 3. Key Kolkata Final Verdict Landmarks (Enterable Alcoves / Foyers)
    this._buildHeritageVault(0, -54);
    this._buildHowrahBookstall(46, -12);
    this._buildHowrahTenement(58, -56);
    this._buildKidderporeShed(-72, -32);
    this._buildEsplanadeTramDepot(-36, 48);
    this._buildCalcuttaHighCourt(42, 62);

    // 4. Perimeter & Atmospheric Kolkata City Blocks (with narrow bike alleys)
    this._buildCityBlocks();

    // 5. Sodium Streetlamps with volumetric-style fog cones
    const lampCoords = [
      [-14, 22], [14, 22], [-14, -10], [14, -10],
      [-14, -36], [14, -36], [34, -12], [34, -44],
      [-42, -20], [-56, -32], [-22, 34], [24, 42],
      [40, 20], [-32, 12], [0, 36]
    ];
    lampCoords.forEach(([x, z], idx) => this._addStreetLamp(x, z, idx % 2 === 0));

    // 6. Interactive bumpable props (crates, dustbins, lockup stool)
    this._addBumpableProp(11.5, 16.5, 0x3b2d1f, 0.7, 0.7, 0.7);
    this._addBumpableProp(12.4, 17.2, 0x2a2f38, 0.55, 0.85, 0.55);
    this._addBumpableProp(-65, -24, 0x4a3822, 0.9, 0.9, 0.9);
    this._addBumpableProp(40, -14, 0x3a2e22, 0.7, 0.65, 0.7);

    // 7. Monsoon 3D Rain
    this._buildRain(this.rainCount);
  }

  _buildPresidencyLockup() {
    const concTex = createConcreteTexture();
    const wallMat = new THREE.MeshStandardMaterial({ map: concTex, roughness: 0.88 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.75 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.8, roughness: 0.35 });

    // Lockup footprint: x in [-10, 10], z in [0, 14]
    // Cell 4 is x in [-9.5, -2.5], z in [1, 7.5]
    // Corridor & Duty Desk is x in [-2.5, 9.5], z in [1, 13.5], exit door at x=0, z=14
    const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.12, 14), floorMat);
    floor.position.set(0, 0.06, 7);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.4, 14.4), wallMat);
    roof.position.set(0, 4.4, 7);
    roof.castShadow = true;
    this.scene.add(roof);

    const addWall = (x, z, w, d, h = 4.2, skipCollider = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
      if (!skipCollider) this.addBoxCollider(x, z, w, d);
      return m;
    };

    // Outer walls (leave front exit opening x in [-2, 2] at z=14)
    addWall(0, 0.2, 20, 0.4);       // North back wall
    addWall(-9.8, 7, 0.4, 14);      // West wall
    addWall(9.8, 7, 0.4, 14);       // East wall
    addWall(-6, 13.8, 8, 0.4);      // South-West front wall
    addWall(6, 13.8, 8, 0.4);       // South-East front wall

    // Cell 4 internal concrete divider wall (South side of Cell 4: z=7.5, x from -9.5 to -2.5)
    addWall(-6.0, 7.5, 7.2, 0.35);

    // Cell 4 Iron Bars facing East (x = -2.5, z from 0.4 to 7.5, with swinging gate z in [3.2, 5.4])
    for (let z = 0.8; z <= 7.2; z += 0.35) {
      if (z > 3.15 && z < 5.45) continue; // Gate opening
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.2, 8), ironMat);
      bar.position.set(-2.5, 2.1, z);
      bar.castShadow = true;
      this.scene.add(bar);
    }
    this.addBoxCollider(-2.5, 1.8, 0.35, 2.7);
    this.addBoxCollider(-2.5, 6.45, 0.35, 2.1);

    // Swinging Iron Cell Gate (pivoted at x=-2.5, z=3.2)
    this.cellGate = new THREE.Group();
    this.cellGate.position.set(-2.5, 0, 3.2);
    const gateFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.2), ironMat);
    gateFrameTop.position.set(0, 3.4, 1.1);
    const gateFrameMid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.2), ironMat);
    gateFrameMid.position.set(0, 1.35, 1.1);
    this.cellGate.add(gateFrameTop, gateFrameMid);
    for (let gz = 0.15; gz <= 2.05; gz += 0.31) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 8), ironMat);
      b.position.set(0, 1.7, gz);
      b.castShadow = true;
      this.cellGate.add(b);
    }
    // Brass lock box on gate
    const lockBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.22, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xc59332, metalness: 0.8, roughness: 0.3 })
    );
    lockBox.position.set(0.02, 1.35, 1.95);
    this.cellGate.add(lockBox);
    this.scene.add(this.cellGate);
    this.cellGateCollider = this.addBoxCollider(-2.5, 4.3, 0.35, 2.25, 'cell_gate');

    // Cell 4 Cot + Pre-Signed Warrant Paper
    const cot = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.55, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x3a2e25, roughness: 0.9 })
    );
    cot.position.set(-7.6, 0.35, 2.2);
    cot.castShadow = true;
    this.scene.add(cot);
    this.addBoxCollider(-7.6, 2.2, 2.1, 0.95);

    const warrantPaper = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.02, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xede2c8, emissive: 0x3b2c12, roughness: 0.8 })
    );
    warrantPaper.position.set(-7.3, 0.65, 2.2);
    warrantPaper.rotation.y = 0.2;
    this.scene.add(warrantPaper);

    // Volumetric-style rain light shaft inside Cell 4
    const shaft = new THREE.Mesh(
      new THREE.ConeGeometry(2.0, 5.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x6ea0d4,
        transparent: true,
        opacity: 0.065,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    shaft.position.set(-6.8, 2.4, 3.8);
    shaft.rotation.z = -0.35;
    this.scene.add(shaft);

    // Flickering corridor bulb
    this.flickerLight = new THREE.PointLight(0xffb454, 6.5, 16, 1.5);
    this.flickerLight.position.set(0.5, 3.7, 5.2);
    this.flickerLight.castShadow = true;
    this.scene.add(this.flickerLight);

    // Duty Desk with Service Glock & Trenchcoat Evidence Bag
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.9, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x332419, roughness: 0.82 })
    );
    desk.position.set(5.4, 0.45, 5.2);
    desk.castShadow = true;
    this.scene.add(desk);
    this.addBoxCollider(5.4, 5.2, 2.4, 1.1);

    const evidenceCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.16, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x181c24, emissive: 0x402908, metalness: 0.6, roughness: 0.4 })
    );
    evidenceCase.position.set(5.3, 0.98, 5.2);
    evidenceCase.name = 'gear_case';
    this.scene.add(evidenceCase);

    // Sign above exterior exit
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.3),
      new THREE.MeshBasicMaterial({ map: createSignTexture('PRESIDENCY LOCKUP', 'LALBAZAR ANNEX • CELL BLOCK B') })
    );
    sign.position.set(0, 3.5, 14.08);
    this.scene.add(sign);

    // Register Interactables inside Presidency Lockup
    this.interactables.push(
      {
        id: 'warrant',
        label: 'Inspect Pre-Signed Arrest Warrant',
        pos: new THREE.Vector3(-7.3, 0.7, 2.2),
        radius: 2.3,
        type: 'warrant'
      },
      {
        id: 'cell_latch',
        label: 'Pick Cell 4 Iron Latch',
        pos: new THREE.Vector3(-2.5, 1.35, 4.9),
        radius: 2.3,
        type: 'lockpick'
      },
      {
        id: 'gear_bag',
        label: 'Recover Glock 19 (6 Rounds) & Evidence Bag',
        pos: new THREE.Vector3(5.3, 1.0, 5.2),
        radius: 2.5,
        type: 'gear',
        mesh: evidenceCase
      }
    );

    this.landmarks.push({
      id: 'lockup',
      name: 'PRESIDENCY LOCKUP',
      x: 0,
      z: 7,
      color: '#daa540',
      radius: 14
    });
  }

  _buildEnterableHall(x, z, w, d, h, title, sub, signColor, facadeColor, landmarkId, interactDef = null) {
    const facade = createColonialFacadeTexture(facadeColor, '#141210', true);
    const mat = new THREE.MeshStandardMaterial({ map: facade, roughness: 0.78 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.85 });

    // Floor & Roof
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), innerMat);
    floor.position.set(x, 0.07, z);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.6, d + 0.6), mat);
    roof.position.set(x, h, z);
    roof.castShadow = true;
    this.scene.add(roof);

    const wallT = 0.6;
    const addW = (wx, wz, ww, wd) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, h, wd), mat);
      m.position.set(wx, h / 2, wz);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
      this.addBoxCollider(wx, wz, ww, wd);
    };

    // Back, Left, Right walls
    addW(x, z - d / 2, w, wallT);
    addW(x - w / 2, z, wallT, d);
    addW(x + w / 2, z, wallT, d);
    // Front walls leaving a wide 4m doorway facing +Z
    const sideW = (w - 4.2) / 2;
    if (sideW > 0.4) {
      addW(x - w / 2 + sideW / 2, z + d / 2, sideW, wallT);
      addW(x + w / 2 - sideW / 2, z + d / 2, sideW, wallT);
    }

    // Interior warm light
    const light = new THREE.PointLight(signColor, 5.5, 18, 1.4);
    light.position.set(x, h - 1.2, z);
    this.scene.add(light);

    // Neon/Colonial Sign
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(w - 1, 7.5), 1.5),
      new THREE.MeshBasicMaterial({ map: createSignTexture(title, sub, signColor) })
    );
    sign.position.set(x, h - 1.2, z + d / 2 + 0.36);
    this.scene.add(sign);

    this.landmarks.push({ id: landmarkId, name: title, x, z, color: signColor, radius: Math.max(w, d) * 0.75 });

    if (interactDef) {
      this.interactables.push({
        ...interactDef,
        pos: new THREE.Vector3(x, 1.1, z)
      });
    }
  }

  _buildHeritageVault(x, z) {
    this._buildEnterableHall(
      x, z, 18, 14, 7.5,
      'NATIONAL HERITAGE VAULT', 'ACT 2 • ARCHIVE WING',
      '#f2b84b', '#382e25', 'vault',
      { id: 'vault_desk', label: 'Inspect Vault Security Log (Act 2 Preview)', radius: 3.0, type: 'doc',
        docTitle: 'HERITAGE VAULT — NIGHT SHIFT LOG',
        docBody: 'Sovereign Star Ruby vault seal broken at 10:18 PM.\nGuard Bikram Pal submitted an unsigned resignation slip 40 minutes prior.\nResidence on file: Howrah Tenement #14.' }
    );
  }

  _buildHowrahBookstall(x, z) {
    this._buildEnterableHall(
      x, z, 9, 8, 4.4,
      'HOWRAH BOOKSTALL', 'SAFE DEAD-DROP • LOCKER #7',
      '#68d89b', '#222a26', 'bookstall',
      { id: 'locker_7', label: 'Open Dead-Drop Locker #7', radius: 2.8, type: 'doc',
        docTitle: 'DEAD-DROP LOCKER #7 — SAFE STASH',
        docBody: 'Abandoned railway bookstall locker.\nStatus: SECURE. Spare 9mm clip (3 rounds) taped beneath shelf.\nUse this locker in Milestones 3–4 to back up evidence before Halder burns scenes overnight.' }
    );
  }

  _buildHowrahTenement(x, z) {
    this._buildEnterableHall(
      x, z, 14, 12, 9.5,
      'HOWRAH TENEMENT #14', 'ACT 3 • BIKRAM PAL FLAT',
      '#e58b52', '#352620', 'tenement',
      { id: 'tenement_clue', label: 'Check Bikram Pal Mail Slot', radius: 2.8, type: 'doc',
        docTitle: 'TORN COAT-CHECK STUB',
        docBody: 'Found wedged inside Apartment 14B door frame.\nStamped: KIDDERPORE DOCKYARD — SHED 9.\nSmells faintly of diesel and calcium carbide.' }
    );
  }

  _buildKidderporeShed(x, z) {
    this._buildEnterableHall(
      x, z, 18, 16, 6.8,
      'KIDDERPORE SHED 9', 'ACT 4 • DOCKYARD WAREHOUSE',
      '#5fb3f6', '#212932', 'shed9',
      { id: 'shed_crate', label: 'Inspect Smuggled Dock Crate', radius: 3.2, type: 'doc',
        docTitle: 'WARD C COURIER MANIFEST',
        docBody: 'Crate #09-K stamped for Alipore Medical Archive.\nInside: empty velvet lining matching the Heritage Vault ruby cradle.' }
    );
  }

  _buildEsplanadeTramDepot(x, z) {
    this._buildEnterableHall(
      x, z, 16, 14, 6.2,
      'ESPLANADE TRAM DEPOT', 'ACT 9 • DAYLIGHT ESCAPE ROUTE',
      '#f07167', '#2f2424', 'esplanade',
      { id: 'tram_board', label: 'Read Tram Route Schedule', radius: 3.0, type: 'doc',
        docTitle: 'ESPLANADE TRAMWAY DISPATCH',
        docBody: 'Route 25 passes directly beside Calcutta High Court at 3:15 PM.\nNarrow tram lanes block police cruisers—ideal for motorcycle evasion.' }
    );
    // Vintage Kolkata Tram Car parked outside
    const tram = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 3.1, 11.5),
      new THREE.MeshStandardMaterial({ color: 0x2a455e, roughness: 0.55, metalness: 0.3 })
    );
    tram.position.set(x + 11, 1.65, z + 2);
    tram.castShadow = true;
    this.scene.add(tram);
    this.addBoxCollider(x + 11, z + 2, 2.7, 11.6);
  }

  _buildCalcuttaHighCourt(x, z) {
    this._buildEnterableHall(
      x, z, 24, 16, 11.0,
      'CALCUTTA HIGH COURT', 'ACT 10 • THE FINAL VERDICT',
      '#f5c25c', '#4a2320', 'highcourt',
      { id: 'court_steps', label: 'Inspect High Court Docket Board', radius: 3.4, type: 'doc',
        docTitle: 'HIGH COURT — SPECIAL HEARING 3:30 PM',
        docBody: 'Case No. 409/S3: Sovereign Star Ruby Conspiracy.\nPresent the real ruby and four-block syndicate indictment here in Act 10.' }
    );
  }

  _buildCityBlocks() {
    const texA = createColonialFacadeTexture('#2b2620', '#161310', true);
    const texB = createColonialFacadeTexture('#21262e', '#111419', true);
    const texC = createColonialFacadeTexture('#362321', '#1a1110', true);
    const mats = [
      new THREE.MeshStandardMaterial({ map: texA, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ map: texB, roughness: 0.82 }),
      new THREE.MeshStandardMaterial({ map: texC, roughness: 0.78 })
    ];

    // Carefully placed city blocks leaving wide main roads + narrow motorcycle alleys
    const blocks = [
      [-32, -2, 16, 18, 12],
      [-32, -32, 14, 16, 14],
      [-34, -64, 18, 16, 11],
      [26, 20, 14, 16, 13],
      [26, -30, 12, 14, 10],
      [78, 14, 18, 22, 15],
      [78, -28, 18, 20, 12],
      [-68, 22, 16, 22, 11],
      [-68, 62, 18, 18, 13],
      [-4, 68, 20, 14, 12],
      [82, 58, 16, 20, 14],
      [-74, -68, 20, 18, 10]
    ];

    blocks.forEach(([x, z, w, d, h], i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats[i % mats.length]);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
      this.addBoxCollider(x, z, w, d);
    });
  }

  _addStreetLamp(x, z, castLight = true) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x181c22, metalness: 0.7, roughness: 0.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8), poleMat);
    pole.position.set(x, 3.1, z);
    this.scene.add(pole);
    this.addBoxCollider(x, z, 0.35, 0.35);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc66e })
    );
    bulb.position.set(x, 6.1, z);
    this.scene.add(bulb);

    // Volumetric-style sodium fog cone
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(3.2, 6.0, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffb84d,
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    cone.position.set(x, 3.0, z);
    this.scene.add(cone);

    if (castLight) {
      const pl = new THREE.PointLight(0xffa940, 11, 28, 1.5);
      pl.position.set(x, 5.7, z);
      this.scene.add(pl);
    }
  }

  _addBumpableProp(x, z, color, w, h, d) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
    );
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.dynamicProps.push({
      mesh,
      vel: new THREE.Vector3(),
      radius: Math.max(w, d) * 0.65
    });
  }

  _buildRain(count) {
    if (this.rainSystem) {
      this.scene.remove(this.rainSystem);
      this.rainSystem.geometry.dispose();
    }
    this.rainCount = count;
    const positions = new Float32Array(count * 6); // line segments
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 75;
      const ry = Math.random() * 34;
      const rz = (Math.random() - 0.5) * 75;
      positions[i * 6 + 0] = rx;
      positions[i * 6 + 1] = ry;
      positions[i * 6 + 2] = rz;
      positions[i * 6 + 3] = rx - 0.08;
      positions[i * 6 + 4] = ry - 0.65;
      positions[i * 6 + 5] = rz;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x99b8dc,
      transparent: true,
      opacity: 0.34
    });
    this.rainSystem = new THREE.LineSegments(geo, mat);
    this.rainPositions = positions;
    this.scene.add(this.rainSystem);
  }

  setRainDensity(count) {
    this._buildRain(count);
  }

  openCellGate() {
    this.cellGateOpen = true;
    if (this.cellGateCollider) this.cellGateCollider.active = false;
  }

  isIndoor(pos) {
    return pos.x > -10 && pos.x < 10 && pos.z > 0 && pos.z < 14;
  }

  getDistrictName(pos) {
    if (pos.x > -10 && pos.x < -2.3 && pos.z > 0 && pos.z < 7.6) return 'PRESIDENCY LOCKUP — CELL 4';
    if (pos.x > -10 && pos.x < 10 && pos.z > 0 && pos.z < 14) return 'PRESIDENCY LOCKUP — CORRIDOR';
    for (const lm of this.landmarks) {
      if (Math.hypot(pos.x - lm.x, pos.z - lm.z) < lm.radius) return lm.name;
    }
    return 'CENTRAL KOLKATA — MONSOON STREETS';
  }

  resolveCollision(pos, radius) {
    for (const c of this.colliders) {
      if (!c.active) continue;
      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
    // Keep within map bounds
    pos.x = Math.max(-105, Math.min(105, pos.x));
    pos.z = Math.max(-105, Math.min(105, pos.z));
  }

  update(dt, time, focusPos, playerVel) {
    // Flickering lockup bulb
    if (this.flickerLight) {
      const f = Math.sin(time * 23) * Math.sin(time * 7.3);
      this.flickerLight.intensity = f > 0.72 ? 1.8 : 6.5;
    }

    // Smoothly swing open Cell 4 iron gate
    if (this.cellGateOpen && this.cellGateAngle < 1.75) {
      this.cellGateAngle = Math.min(1.75, this.cellGateAngle + dt * 2.1);
      this.cellGate.rotation.y = this.cellGateAngle;
    }

    // Update rain around player
    if (this.rainSystem) {
      const arr = this.rainPositions;
      const fall = 28 * dt;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        arr[idx + 1] -= fall;
        arr[idx + 4] -= fall;
        if (arr[idx + 1] < 0) {
          const rx = focusPos.x + (Math.random() - 0.5) * 70;
          const ry = 22 + Math.random() * 14;
          const rz = focusPos.z + (Math.random() - 0.5) * 70;
          arr[idx] = rx;
          arr[idx + 1] = ry;
          arr[idx + 2] = rz;
          arr[idx + 3] = rx - 0.1;
          arr[idx + 4] = ry - 0.7;
          arr[idx + 5] = rz;
        }
      }
      this.rainSystem.geometry.attributes.position.needsUpdate = true;
    }

    // Bumpable dynamic props
    for (const p of this.dynamicProps) {
      const dx = p.mesh.position.x - focusPos.x;
      const dz = p.mesh.position.z - focusPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < p.radius + 0.55 && dist > 0.01) {
        const push = (playerVel ? playerVel.length() : 3) * 0.7 + 1.8;
        p.vel.x += (dx / dist) * push * dt * 10;
        p.vel.z += (dz / dist) * push * dt * 10;
      }
      p.mesh.position.x += p.vel.x * dt;
      p.mesh.position.z += p.vel.z * dt;
      p.mesh.rotation.y += (p.vel.x - p.vel.z) * dt * 0.5;
      p.vel.multiplyScalar(Math.pow(0.08, dt));
    }
  }
}
