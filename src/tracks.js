import * as THREE from 'three';

export class WetTrackSystem {
  constructor(scene, maxMarks = 180) {
    this.scene = scene;
    this.maxMarks = maxMarks;
    this.marks = [];
    this.stepToggle = 1;
    this.lastPos = new THREE.Vector3();

    this.bootGeo = new THREE.PlaneGeometry(0.14, 0.30);
    this.bootGeo.rotateX(-Math.PI / 2);

    this.tireGeo = new THREE.PlaneGeometry(0.22, 0.75);
    this.tireGeo.rotateX(-Math.PI / 2);
  }

  stampBoot(x, z, yaw) {
    const side = this.stepToggle * 0.14;
    this.stepToggle *= -1;
    const mat = new THREE.MeshBasicMaterial({
      color: 0x05070b,
      transparent: true,
      opacity: 0.52,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.bootGeo, mat);
    mesh.position.set(
      x + Math.cos(yaw) * side,
      0.018,
      z - Math.sin(yaw) * side
    );
    mesh.rotation.y = yaw;
    this._push(mesh, 14.0);
  }

  stampTire(x, z, yaw) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x04060a,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.tireGeo, mat);
    mesh.position.set(x, 0.016, z);
    mesh.rotation.y = yaw;
    this._push(mesh, 18.0);
  }

  _push(mesh, life) {
    this.scene.add(mesh);
    this.marks.push({ mesh, life, maxLife: life });
    if (this.marks.length > this.maxMarks) {
      const old = this.marks.shift();
      this.scene.remove(old.mesh);
      old.mesh.material.dispose();
    }
  }

  update(dt) {
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      m.life -= dt;
      if (m.life <= 0) {
        this.scene.remove(m.mesh);
        m.mesh.material.dispose();
        this.marks.splice(i, 1);
      } else {
        m.mesh.material.opacity = (m.life / m.maxLife) * 0.48;
      }
    }
  }
}
