import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class Level {
    constructor(scene, world) {
        this.scene = scene;
        this.world = world;
        this.bodies = [];
        this.meshes = [];

        this.createStartPlatform();
        this.createPath();
    }

    createStartPlatform() {
        const shape = new CANNON.Box(new CANNON.Vec3(5, 0.5, 5));
        const body = new CANNON.Body({ mass: 0 }); // Static
        body.addShape(shape);
        body.position.set(0, -1, 0);
        this.world.addBody(body);
        this.bodies.push(body);

        const geometry = new THREE.BoxGeometry(10, 1, 10);
        const material = new THREE.MeshStandardMaterial({ color: 0x555555 });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(body.position);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.meshes.push(mesh);
    }

    createPath() {
        const numSegments = 100; // Longer level for progression
        const segmentLength = 15;

        // Start at the end of the platform
        let currentPos = new CANNON.Vec3(0, -1, -5 - segmentLength / 2);
        let currentQuat = new CANNON.Quaternion();

        for (let i = 0; i < numSegments; i++) {
            // Difficulty Progression
            // 0-10: Easy (Straight, Flat)
            // 10-30: Medium (Add Turns)
            // 30-60: Hard (Add Slopes/Ramps)
            // 60+: Expert (Add Obstacles)

            const allowTurns = i > 10;
            const allowSlopes = i > 30;
            const allowObstacles = i > 50;

            // 1. Determine segment parameters
            const width = 4;

            // Curvature (Yaw)
            let turnAngle = 0;
            if (allowTurns) {
                // Increase turn sharpness as we go further
                const difficulty = Math.min(1, (i - 10) / 50);
                const maxTurn = 0.3 + (difficulty * 0.3); // 0.3 to 0.6 radians
                // Bias towards straight, but occasional turns
                if (Math.random() < 0.6) {
                    turnAngle = (Math.random() - 0.5) * maxTurn;
                }
            }
            const yawDelta = new CANNON.Quaternion();
            yawDelta.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), turnAngle);
            currentQuat = currentQuat.mult(yawDelta);

            // Slope (Pitch)
            let pitchAngle = 0;
            if (allowSlopes) {
                // Increase slope steepness
                const difficulty = Math.min(1, (i - 30) / 50);
                const maxSlope = 0.2 + (difficulty * 0.2);
                if (Math.random() < 0.4) {
                    pitchAngle = (Math.random() - 0.5) * maxSlope;
                }
            }
            const pitchDelta = new CANNON.Quaternion();
            pitchDelta.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), pitchAngle);

            // Combine orientation
            const segmentQuat = currentQuat.mult(pitchDelta);

            // 2. Create Physics Body
            const shape = new CANNON.Box(new CANNON.Vec3(width, 0.5, segmentLength / 2));
            const body = new CANNON.Body({ mass: 0 });
            body.addShape(shape);
            body.position.copy(currentPos);
            body.quaternion.copy(segmentQuat);
            this.world.addBody(body);
            this.bodies.push(body);

            // 3. Create Visual Mesh
            const geometry = new THREE.BoxGeometry(width * 2, 1, segmentLength);
            const material = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.copy(body.position);
            mesh.quaternion.copy(body.quaternion);
            mesh.receiveShadow = true;
            this.scene.add(mesh);
            this.meshes.push(mesh);

            // 4. Add Obstacles
            if (allowObstacles && Math.random() < 0.5) {
                this.createObstacle(currentPos, segmentQuat, width);
            }

            // 5. Advance Position
            const forward = new CANNON.Vec3(0, 0, -segmentLength);
            const worldForward = segmentQuat.vmult(forward);
            currentPos = currentPos.vadd(worldForward);
        }
    }

    createObstacle(pos, quat, pathWidth) {
        const type = Math.random();

        if (type < 0.5) {
            // Bump (Box across path)
            const bumpShape = new CANNON.Box(new CANNON.Vec3(pathWidth, 0.3, 0.3));
            const bumpBody = new CANNON.Body({ mass: 0 });
            bumpBody.addShape(bumpShape);

            // Position relative to segment center
            const localOffset = new CANNON.Vec3(0, 0.8, 0); // On top of the 1-unit high segment (0.5 half extents)
            const worldOffset = quat.vmult(localOffset);
            bumpBody.position.copy(pos.vadd(worldOffset));
            bumpBody.quaternion.copy(quat);

            this.world.addBody(bumpBody);
            this.bodies.push(bumpBody);

            const geom = new THREE.BoxGeometry(pathWidth * 2, 0.6, 0.6);
            const mat = new THREE.MeshStandardMaterial({ color: 0x555555 });
            const mesh = new THREE.Mesh(geom, mat);
            mesh.position.copy(bumpBody.position);
            mesh.quaternion.copy(bumpBody.quaternion);
            mesh.castShadow = true;
            this.scene.add(mesh);
            this.meshes.push(mesh);
        } else {
            // Block Obstacle
            const bumpShape = new CANNON.Box(new CANNON.Vec3(1, 0.5, 1));
            const bumpBody = new CANNON.Body({ mass: 0 });
            bumpBody.addShape(bumpShape);

            // Random lateral offset
            const latOffset = (Math.random() - 0.5) * (pathWidth * 1.5);
            const localOffset = new CANNON.Vec3(latOffset, 1, 0);
            const worldOffset = quat.vmult(localOffset);

            bumpBody.position.copy(pos.vadd(worldOffset));
            bumpBody.quaternion.copy(quat);
            this.world.addBody(bumpBody);
            this.bodies.push(bumpBody);

            const geom = new THREE.BoxGeometry(2, 1, 2);
            const mat = new THREE.MeshStandardMaterial({ color: 0x888888 });
            const mesh = new THREE.Mesh(geom, mat);
            mesh.position.copy(bumpBody.position);
            mesh.quaternion.copy(bumpBody.quaternion);
            mesh.castShadow = true;
            this.scene.add(mesh);
            this.meshes.push(mesh);
        }
    }
}
