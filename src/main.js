import * as THREE from 'three';
import { ParticleSystem } from './particles.js';
import { HandTracker } from './handTracker.js';

// Scene Setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 20;

const renderer = new THREE.WebGLRenderer({
    canvas: document.querySelector('#canvas'),
    antialias: true,
    alpha: true
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

// Components
const particleSystem = new ParticleSystem(scene);

// UI Elements
const shapeButtons = document.querySelectorAll('.shape-buttons button');
const colorPicker = document.querySelector('#colorPicker');
const handStatus = document.querySelector('#handStatus');
const webcamVideo = document.querySelector('#webcam');

// Event Listeners
shapeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        // Update active class
        shapeButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        // Set shape
        const shape = btn.dataset.shape;
        particleSystem.setShape(shape);
    });
});

colorPicker.addEventListener('input', (e) => {
    particleSystem.setColor(e.target.value);
});

// Hand Tracking
let currentHandFactor = 0;

const tracker = new HandTracker(webcamVideo, (factor) => {
    currentHandFactor = factor;

    // Update status text
    if (factor < 0.2) {
        handStatus.textContent = "Hand: Closed (Relaxed)";
        handStatus.style.color = "#aaa";
    } else if (factor > 0.8) {
        handStatus.textContent = "Hand: Open (Expanded)";
        handStatus.style.color = "#fff";
    } else {
        handStatus.textContent = "Hand: Tracking...";
        handStatus.style.color = "#ddd";
    }
}, () => {
    // On Snap
    particleSystem.explode();
    handStatus.textContent = "SNAP DETECTED! Bursting...";
    handStatus.style.color = "#ff0";
    setTimeout(() => {
        handStatus.style.color = "#ddd";
    }, 1000);
});

// Resize Handler
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation Loop
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const deltaTime = clock.getDelta();

    particleSystem.update(deltaTime, currentHandFactor);

    renderer.render(scene, camera);
}

animate();
