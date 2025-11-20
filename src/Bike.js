import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class Bike {
    constructor(scene, world) {
        this.scene = scene;
        this.world = world;
        this.settings = {
            throttle: 20,
            roll: 500,
            pitch: 1500
        };

        this.createChassis();
        this.createWheels();
    }

    createChassis() {
        const chassisShape = new CANNON.Box(new CANNON.Vec3(0.25, 0.5, 1));
        this.chassisBody = new CANNON.Body({ mass: 150 });
        this.chassisBody.addShape(chassisShape);
        this.chassisBody.position.set(0, 2, 0);
        this.world.addBody(this.chassisBody);

        const geometry = new THREE.BoxGeometry(0.5, 1, 2);
        const material = new THREE.MeshStandardMaterial({ color: 0xff0000 });
        this.chassisMesh = new THREE.Mesh(geometry, material);
        this.scene.add(this.chassisMesh);
    }

    createWheels() {
        this.wheels = [];
        this.wheelMeshes = [];

        // Front Wheel
        this.addWheel(0, -0.5, -1.2);
        // Back Wheel
        this.addWheel(0, -0.5, 1.2);
    }

    addWheel(x, y, z) {
        const wheelBody = new CANNON.Body({ mass: 50 });
        const q = new CANNON.Quaternion();
        q.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.PI / 2);

        // Use a Sphere for physics collision - it rolls perfectly smooth in all directions
        // We can still use the cylinder visual
        const radius = 0.6;
        wheelBody.addShape(new CANNON.Sphere(radius));

        wheelBody.position.set(x, 2 + y, z);
        this.world.addBody(wheelBody);

        // Hinge constraint
        const constraint = new CANNON.HingeConstraint(this.chassisBody, wheelBody, {
            pivotA: new CANNON.Vec3(x, y, z),
            axisA: new CANNON.Vec3(1, 0, 0), // Axle is X-axis
            pivotB: new CANNON.Vec3(0, 0, 0),
            axisB: new CANNON.Vec3(1, 0, 0), // Axle is X-axis
        });
        this.world.addConstraint(constraint);

        // Visual
        const geometry = new THREE.CylinderGeometry(0.6, 0.6, 0.2, 32);
        geometry.rotateZ(Math.PI / 2); // Rotate visual to align with X axis
        const material = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const mesh = new THREE.Mesh(geometry, material);
        this.scene.add(mesh);

        this.wheels.push({ body: wheelBody, constraint: constraint });
        this.wheelMeshes.push(mesh);
    }

    update(input) {
        // Sync visuals
        this.chassisMesh.position.copy(this.chassisBody.position);
        this.chassisMesh.quaternion.copy(this.chassisBody.quaternion);

        for (let i = 0; i < this.wheels.length; i++) {
            this.wheelMeshes[i].position.copy(this.wheels[i].body.position);
            this.wheelMeshes[i].quaternion.copy(this.wheels[i].body.quaternion);
        }

        // Controls
        // Use settings if available, otherwise defaults
        const targetSpeed = 40;
        const maxForce = this.settings ? this.settings.throttle : 20;
        const torque = this.settings ? this.settings.roll : 500;
        const pitchTorque = this.settings ? this.settings.pitch : 1500;

        // Throttle (W/S) - AWD
        if (input.isDown('w')) {
            this.wheels.forEach(w => {
                w.constraint.enableMotor();
                w.constraint.setMotorSpeed(targetSpeed);
                w.constraint.setMotorMaxForce(maxForce);
            });
        } else if (input.isDown('s')) {
            this.wheels.forEach(w => {
                w.constraint.enableMotor();
                w.constraint.setMotorSpeed(-targetSpeed);
                w.constraint.setMotorMaxForce(maxForce);
            });
        } else {
            this.wheels.forEach(w => w.constraint.disableMotor());
        }

        // Lean Left/Right (Roll) - A/D
        if (input.isDown('a')) {
            this.chassisBody.torque.z = torque;
        } else if (input.isDown('d')) {
            this.chassisBody.torque.z = -torque;
        }

        // Lean Forward/Back (Pitch) - Up/Down Arrows
        if (input.isDown('arrowdown')) {
            this.chassisBody.torque.x = pitchTorque; // Lean Back
        } else if (input.isDown('arrowup')) {
            this.chassisBody.torque.x = -pitchTorque; // Lean Forward
        }
    }

    reset() {
        this.chassisBody.position.set(0, 2, 0);
        this.chassisBody.quaternion.set(0, 0, 0, 1);
        this.chassisBody.velocity.set(0, 0, 0);
        this.chassisBody.angularVelocity.set(0, 0, 0);

        this.wheels[0].body.position.set(0, 1.5, -1.2);
        this.wheels[1].body.position.set(0, 1.5, 1.2);

        this.wheels.forEach(w => {
            w.body.velocity.set(0, 0, 0);
            w.body.angularVelocity.set(0, 0, 0);
            w.body.quaternion.set(0, 0, 0, 1);
        });
    }
}
