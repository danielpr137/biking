import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Bike } from './Bike.js';
import { Level } from './Level.js';
import { InputManager } from './InputManager.js';

export class Game {
    constructor() {
        this.container = document.getElementById('game-container');
        this.uiStart = document.getElementById('start-screen');
        this.uiGameOver = document.getElementById('game-over-screen');
        this.uiSpeed = document.getElementById('speedometer');
        this.uiDist = document.getElementById('distance');
        this.uiBest = document.getElementById('best-distance');

        this.isPlaying = false;
        this.isGameOver = false;
        this.lastTime = 0;

        this.currentDist = 0;
        this.bestDist = parseInt(localStorage.getItem('bikeSurvivalBest')) || 0;
        if (this.uiBest) this.uiBest.innerText = `Best: ${this.bestDist} m`;

        this.initThree();
        this.initPhysics();
        this.initGameObjects();
        this.initInput();
        this.initUI();

        window.addEventListener('resize', this.onWindowResize.bind(this));
    }

    initThree() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87CEEB); // Sky blue
        this.scene.fog = new THREE.Fog(0x87CEEB, 10, 50);

        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 5, 10);
        this.camera.lookAt(0, 0, 0);

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.container.appendChild(this.renderer.domElement);

        const ambientLight = new THREE.AmbientLight(0x404040);
        this.scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 1);
        dirLight.position.set(10, 20, 10);
        dirLight.castShadow = true;
        this.scene.add(dirLight);
    }

    initPhysics() {
        this.world = new CANNON.World();
        this.world.gravity.set(0, -9.82, 0);
        this.world.broadphase = new CANNON.NaiveBroadphase();
        this.world.solver.iterations = 10;

        // Default material
        const defaultMaterial = new CANNON.Material('default');
        const defaultContactMaterial = new CANNON.ContactMaterial(defaultMaterial, defaultMaterial, {
            friction: 0.5, // Increased friction
            restitution: 0.0, // Reduced bounciness
        });
        this.world.addContactMaterial(defaultContactMaterial);
    }

    initGameObjects() {
        this.level = new Level(this.scene, this.world);
        this.bike = new Bike(this.scene, this.world);
    }

    initInput() {
        this.input = new InputManager();

        // Camera Control State
        this.cameraYaw = 0; // Rotation around Y
        this.cameraPitch = 0.5; // Rotation around X (Height)
        this.isDragging = false;
        this.lastMouseX = 0;
        this.lastMouseY = 0;

        // Mouse Events for Camera
        window.addEventListener('mousedown', (e) => {
            if (e.button === 0) { // Left click
                this.isDragging = true;
                this.lastMouseX = e.clientX;
                this.lastMouseY = e.clientY;
            }
        });

        window.addEventListener('mouseup', () => {
            this.isDragging = false;
        });

        window.addEventListener('mousemove', (e) => {
            if (this.isDragging) {
                const deltaX = e.clientX - this.lastMouseX;
                const deltaY = e.clientY - this.lastMouseY;

                this.lastMouseX = e.clientX;
                this.lastMouseY = e.clientY;

                // Update angles
                const sensitivity = 0.005;
                this.cameraYaw -= deltaX * sensitivity;
                this.cameraPitch += deltaY * sensitivity;

                // Clamp Pitch to avoid flipping
                // 0.1 to PI/2 (approx 90 deg)
                this.cameraPitch = Math.max(0.1, Math.min(Math.PI / 2 - 0.1, this.cameraPitch));
            }
        });

        // Simple state machine for UI
        window.addEventListener('keydown', (e) => {
            if (!this.isPlaying && this.uiStart.style.display !== 'none') {
                this.startGame();
            }
            if (e.key.toLowerCase() === 'r') {
                this.resetGame();
            }
        });
    }

    startGame() {
        this.isPlaying = true;
        this.uiStart.style.display = 'none';
        document.getElementById('settings-screen').classList.add('hidden');
        this.animate(0);
    }

    initUI() {
        // Settings UI Logic
        const settingsBtn = document.getElementById('settings-btn');
        const closeSettingsBtn = document.getElementById('close-settings-btn');
        const settingsScreen = document.getElementById('settings-screen');
        const startScreen = document.getElementById('start-screen');

        const inThrottle = document.getElementById('in-throttle');
        const inRoll = document.getElementById('in-roll');
        const inPitch = document.getElementById('in-pitch');

        const valThrottle = document.getElementById('val-throttle');
        const valRoll = document.getElementById('val-roll');
        const valPitch = document.getElementById('val-pitch');

        // Open Settings
        settingsBtn.addEventListener('click', () => {
            startScreen.style.display = 'none';
            settingsScreen.classList.remove('hidden');
        });

        // Close Settings
        closeSettingsBtn.addEventListener('click', () => {
            settingsScreen.classList.add('hidden');
            startScreen.style.display = 'block';
        });

        // Update Values
        const updateSettings = () => {
            this.bike.settings.throttle = parseInt(inThrottle.value);
            this.bike.settings.roll = parseInt(inRoll.value);
            this.bike.settings.pitch = parseInt(inPitch.value);

            valThrottle.innerText = inThrottle.value;
            valRoll.innerText = inRoll.value;
            valPitch.innerText = inPitch.value;
        };

        inThrottle.addEventListener('input', updateSettings);
        inRoll.addEventListener('input', updateSettings);
        inPitch.addEventListener('input', updateSettings);
    }

    resetGame() {
        this.bike.reset();
        this.uiGameOver.classList.add('hidden');
        this.isGameOver = false;
        this.isPlaying = true;
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    update(dt) {
        if (!this.isPlaying) return;

        // Update entities (Apply forces)
        // Only allow control if game is not over
        if (!this.isGameOver) {
            this.bike.update(this.input);
        }

        // Update physics
        this.world.step(1 / 60, dt, 3);

        // Camera follow (Manual Orbit)
        const bikePos = this.bike.chassisBody.position;

        // Calculate camera position based on spherical coordinates (orbit)
        // Radius = 10 (distance from bike)
        const radius = 10;

        const offsetX = radius * Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch);
        const offsetY = radius * Math.sin(this.cameraPitch);
        const offsetZ = radius * Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch);

        const targetPos = new THREE.Vector3(
            bikePos.x + offsetX,
            bikePos.y + offsetY + 2, // Add some height offset relative to bike center
            bikePos.z + offsetZ
        );

        this.camera.position.lerp(targetPos, 0.1); // Smooth follow
        this.camera.lookAt(bikePos.x, bikePos.y + 1, bikePos.z); // Look slightly above bike center

        // Fall detection
        if (bikePos.y < -5 && !this.isGameOver) {
            this.gameOver();
        }

        // Update HUD only if playing
        if (!this.isGameOver) {
            // Speedometer
            const vel = this.bike.chassisBody.velocity;
            const speed = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
            const kmh = Math.round(speed * 3.6);
            if (this.uiSpeed) this.uiSpeed.innerText = `${kmh} km/h`;

            // Distance
            const dist = Math.round(Math.abs(bikePos.z));
            if (this.uiDist) this.uiDist.innerText = `${dist} m`;

            this.currentDist = dist;
        }
    }

    gameOver() {
        this.isGameOver = true;
        this.uiGameOver.classList.remove('hidden');

        // Check High Score
        if (this.currentDist > this.bestDist) {
            this.bestDist = this.currentDist;
            localStorage.setItem('bikeSurvivalBest', this.bestDist);
            if (this.uiBest) this.uiBest.innerText = `Best: ${this.bestDist} m`;
        }
    }

    animate(time) {
        requestAnimationFrame(this.animate.bind(this));

        const dt = (time - this.lastTime) / 1000;
        this.lastTime = time;

        this.update(dt);
        this.renderer.render(this.scene, this.camera);
    }
}
