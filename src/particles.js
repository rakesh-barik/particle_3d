import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.count = 15000;
    this.particles = null;
    this.geometry = null;
    this.material = null;

    // State
    this.currentShape = 'heart';
    this.targetPositions = new Float32Array(this.count * 3);
    this.baseScale = 1.0;
    this.expansion = 0.0; // Controlled by hand tension
    this.color = new THREE.Color('#ff0055');

    // Physics for explosion
    this.velocities = new Float32Array(this.count * 3);
    this.isExploding = false;
    this.explosionTime = 0;

    this.init();
  }

  init() {
    this.geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(this.count * 3);

    // Initial random positions
    for (let i = 0; i < this.count * 3; i++) {
      positions[i] = (Math.random() - 0.5) * 10;
      this.velocities[i] = 0;
    }

    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Create texture for particles
    const sprite = new THREE.TextureLoader().load('https://threejs.org/examples/textures/sprites/disc.png');

    this.material = new THREE.PointsMaterial({
      size: 0.1,
      color: this.color,
      map: sprite,
      transparent: true,
      alphaTest: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.particles = new THREE.Points(this.geometry, this.material);
    this.scene.add(this.particles);

    this.setShape('heart');
  }

  setShape(shape) {
    this.currentShape = shape;
    // Reset explosion if shape changes
    this.isExploding = false;

    const positions = this.targetPositions;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      let x, y, z;

      if (shape === 'heart') {
        // Heart shape formula
        const t = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()); // Uniform distribution in circle
        // 3D Heart approximation
        x = 16 * Math.pow(Math.sin(t), 3);
        y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        z = (Math.random() - 0.5) * 5;

        // Scale down
        x *= 0.15;
        y *= 0.15;
      } else if (shape === 'flower') {
        const t = Math.random() * Math.PI * 2;
        const r = Math.sin(5 * t) * 2 + 1; // 5 petals
        const h = Math.random() * 2;
        x = r * Math.cos(t) * h;
        y = r * Math.sin(t) * h;
        z = (Math.random() - 0.5) * 2;
      } else if (shape === 'saturn') {
        // Planet + Ring
        if (i < this.count * 0.3) {
          // Planet
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const r = 1.5;
          x = r * Math.sin(phi) * Math.cos(theta);
          y = r * Math.sin(phi) * Math.sin(theta);
          z = r * Math.cos(phi);
        } else {
          // Ring
          const angle = Math.random() * Math.PI * 2;
          const dist = 2.5 + Math.random() * 1.5;
          x = dist * Math.cos(angle);
          y = (Math.random() - 0.5) * 0.2;
          z = dist * Math.sin(angle);

          // Tilt ring
          const tempY = y;
          const tempZ = z;
          const tilt = 0.4;
          y = tempY * Math.cos(tilt) - tempZ * Math.sin(tilt);
          z = tempY * Math.sin(tilt) + tempZ * Math.cos(tilt);
        }
      } else if (shape === 'spiral') {
        // Torus Knot / Complex Spiral (Statue placeholder)
        const t = Math.random() * 100;
        const p = 2, q = 3;
        const r = 0.5 * (2 + Math.cos(q * t));
        x = r * Math.cos(p * t);
        y = r * Math.sin(p * t);
        z = 0.5 * Math.sin(q * t);

        // Add volume
        x += (Math.random() - 0.5) * 0.5;
        y += (Math.random() - 0.5) * 0.5;
        z += (Math.random() - 0.5) * 0.5;

        x *= 2; y *= 2; z *= 2;
      } else if (shape === 'fireworks') {
        // Explosion sphere
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const r = Math.random() * 4;
        x = r * Math.sin(phi) * Math.cos(theta);
        y = r * Math.sin(phi) * Math.sin(theta);
        z = r * Math.cos(phi);
      }

      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
    }
  }

  setColor(hex) {
    this.color.set(hex);
    this.material.color = this.color;
  }

  explode() {
    this.isExploding = true;
    this.explosionTime = 0;

    // Assign random outward velocities
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      // Random direction
      const vx = (Math.random() - 0.5) * 15;
      const vy = (Math.random() - 0.5) * 15;
      const vz = (Math.random() - 0.5) * 15;

      this.velocities[i3] = vx;
      this.velocities[i3 + 1] = vy;
      this.velocities[i3 + 2] = vz;
    }
  }

  update(deltaTime, handFactor) {
    // handFactor: 0.0 (relaxed) to 1.0 (tense/closed)
    // Map hand factor to expansion/scale

    const positions = this.geometry.attributes.position.array;
    const target = this.targetPositions;

    // Smooth transition speed
    let lerpFactor = 3.0 * deltaTime;

    // Expansion effect based on hand
    // If hand is closed (factor 1), particles expand outward
    const expansionScale = 1.0 + (handFactor * 1.5);

    if (this.isExploding) {
      this.explosionTime += deltaTime;

      // Apply velocity
      for (let i = 0; i < this.count; i++) {
        const i3 = i * 3;

        positions[i3] += this.velocities[i3] * deltaTime;
        positions[i3 + 1] += this.velocities[i3 + 1] * deltaTime;
        positions[i3 + 2] += this.velocities[i3 + 2] * deltaTime;

        // Drag / Deceleration
        this.velocities[i3] *= 0.95;
        this.velocities[i3 + 1] *= 0.95;
        this.velocities[i3 + 2] *= 0.95;
      }

      // Stop exploding after some time and return to shape
      if (this.explosionTime > 1.5) {
        this.isExploding = false;
      }

    } else {
      // Normal shape maintenance
      for (let i = 0; i < this.count; i++) {
        const i3 = i * 3;

        // Get target position
        let tx = target[i3];
        let ty = target[i3 + 1];
        let tz = target[i3 + 2];

        // Apply expansion
        tx *= expansionScale;
        ty *= expansionScale;
        tz *= expansionScale;

        // Lerp current position to target
        positions[i3] += (tx - positions[i3]) * lerpFactor;
        positions[i3 + 1] += (ty - positions[i3 + 1]) * lerpFactor;
        positions[i3 + 2] += (tz - positions[i3 + 2]) * lerpFactor;

        // Add some noise/jitter for "alive" feel
        if (this.currentShape === 'fireworks') {
          positions[i3 + 1] -= 0.5 * deltaTime; // Gravity
          if (positions[i3 + 1] < -5) positions[i3 + 1] = 5;
        }
      }
    }

    this.geometry.attributes.position.needsUpdate = true;

    // Rotate entire system slowly
    this.particles.rotation.y += 0.1 * deltaTime;
  }
}
