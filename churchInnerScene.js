class ChurchInnerScene extends BaseScene {
    constructor() {
        super();
        this.thresholdTime = 60;
        this.gui = null;

        this.lightState = {
            ambient: 0.0,
            diffuse: 2.0,
            specular: 0.8
        };

        this.lightControl = {
            posX: -1056.0,
            posY: -2000.0,
            posZ: -1144.0,
            rotX: -0.2,
            rotY: 0.0
        };

        this.cameraStart = {
            x: -310.0,
            y: 65.0,
            z: -305.0,
            yaw: -91.0,
            pitch: 0.0
        };

        this.cameraMid = {
            x: -310.0,
            y: 14.0,
            z: -228.0
        };

        this.cameraEnd = {
            x: -310.0,
            y: 14.0,
            z: -37.0
        };

        this.manControl = {
            x: -310.0,
            y: 1.0,
            z: -265.0,
            rotY: -3.1,
            scale: 17.0
        };

        this.waitTime = 1.0;
        this.moveDownTime = 4.0;
        this.moveForwardTime = 6.0;

        this.cameraStarted = false;
        this.cameraStartTime = 0;

        this.lightFollowCamera = false;
        this.onKeyDown = this.onKeyDown.bind(this);
    }

    init() {
        camera.position = [
            this.cameraStart.x,
            this.cameraStart.y,
            this.cameraStart.z
        ];
        camera.yaw = this.cameraStart.yaw;
        camera.pitch = this.cameraStart.pitch;
        camera.updateCameraVectors();

        window.addEventListener("keydown", this.onKeyDown);

        if (this.gui) this.gui.destroy();
        this.gui = new dat.GUI();

        const fCamera = this.gui.addFolder("Camera");
        fCamera.add(this.cameraStart, "x", -1000, 1000).onChange(v => { camera.position[0] = v; });
        fCamera.add(this.cameraStart, "y", -1000, 1000).onChange(v => { camera.position[1] = v; });
        fCamera.add(this.cameraStart, "z", -1000, 1000).onChange(v => { camera.position[2] = v; });
        fCamera.add(this.cameraStart, "yaw", -180, 180).onChange(v => { camera.yaw = v; camera.updateCameraVectors(); });
        fCamera.add(this.cameraStart, "pitch", -89, 89).onChange(v => { camera.pitch = v; camera.updateCameraVectors(); });
        fCamera.open();

        const fLightPos = this.gui.addFolder("Light Position");
        fLightPos.add(this.lightControl, "posX", -2000, 2000);
        fLightPos.add(this.lightControl, "posY", -2000, 2000);
        fLightPos.add(this.lightControl, "posZ", -2000, 2000);
        fLightPos.open();

        const fLight = this.gui.addFolder("Light Intensity");
        fLight.add(this.lightState, "ambient", 0.0, 2.0);
        fLight.add(this.lightState, "diffuse", 0.0, 10.0);
        fLight.add(this.lightState, "specular", 0.0, 5.0);
        fLight.open();

        const fLightRot = this.gui.addFolder("Light Rotation");
        fLightRot.add(this.lightControl, "rotX", -Math.PI, Math.PI).name("Rotate X");
        fLightRot.add(this.lightControl, "rotY", -Math.PI, Math.PI).name("Rotate Y");
        fLightRot.open();

        const fMan = this.gui.addFolder("Man");
        fMan.add(this.manControl, "x", -1000, 1000);
        fMan.add(this.manControl, "y", -500, 500);
        fMan.add(this.manControl, "z", -1000, 1000);
        fMan.add(this.manControl, "rotY", -Math.PI * 2, Math.PI * 2);
        fMan.add(this.manControl, "scale", 0.1, 20.0);
        fMan.open();
    }

    onKeyDown(e) {
        if ((e.key === "p" || e.key === "P") && !this.cameraStarted) {
            this.cameraStarted = true;
            this.cameraStartTime = this.manager.timeElapsed;
        }
    }

    smooth(t) {
        return t * t * t * (t * (6 * t - 15) + 10);
    }

    update() {
        if (!this.cameraStarted) return;

        let elapsed = this.manager.timeElapsed - this.cameraStartTime;

        if (elapsed < this.waitTime) return;

        let t;

        if (elapsed < this.waitTime + this.moveDownTime) {
            t = (elapsed - this.waitTime) / this.moveDownTime;
            t = this.smooth(Math.min(t, 1.0));

            camera.position[0] =
                this.cameraStart.x + (this.cameraMid.x - this.cameraStart.x) * t;
            camera.position[1] =
                this.cameraStart.y + (this.cameraMid.y - this.cameraStart.y) * t;
            camera.position[2] =
                this.cameraStart.z + (this.cameraMid.z - this.cameraStart.z) * t;

            camera.updateCameraVectors();
            return;
        }

        let moveElapsed = elapsed - (this.waitTime + this.moveDownTime);
        t = moveElapsed / this.moveForwardTime;
        t = this.smooth(Math.min(t, 1.0));

        camera.position[0] =
            this.cameraMid.x + (this.cameraEnd.x - this.cameraMid.x) * t;
        camera.position[1] =
            this.cameraMid.y + (this.cameraEnd.y - this.cameraMid.y) * t;
        camera.position[2] =
            this.cameraMid.z + (this.cameraEnd.z - this.cameraMid.z) * t;

        camera.updateCameraVectors();
    }

    render() {
        gl.clearColor(0.1, 0.1, 0.1, 1.0);

        let lx = this.lightControl.posX;
        let ly = this.lightControl.posY;
        let lz = this.lightControl.posZ;

        // rotate around X
        let cosX = Math.cos(this.lightControl.rotX);
        let sinX = Math.sin(this.lightControl.rotX);
        let y1 = ly * cosX - lz * sinX;
        let z1 = ly * sinX + lz * cosX;

        // rotate around Y
        let cosY = Math.cos(this.lightControl.rotY);
        let sinY = Math.sin(this.lightControl.rotY);
        let x2 = lx * cosY + z1 * sinY;
        let z2 = -lx * sinY + z1 * cosY;

        const lightPos = this.lightFollowCamera
            ? [
                camera.position[0] + camera.front[0] * 20.0,
                camera.position[1] + camera.front[1] * 20.0,
                camera.position[2] + camera.front[2] * 20.0
            ]
            : [x2, y1, z2];

        const model = g3DModelsMap.get("churchInner");
        const man = g3DModelsMap.get("manIdle");
        if (!model) return;

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [
                state.Object.position[0] * 100.0,
                state.Object.position[1] * 100.0,
                state.Object.position[2] * 100.0
            ]);

            mat4.scale(modelMatrix, modelMatrix, [
                state.Object.scale[0] * 20.0,
                state.Object.scale[1] * 20.0,
                state.Object.scale[2] * 20.0
            ]);

            model.display(
                lightPos,
                [this.lightState.ambient, this.lightState.ambient, this.lightState.ambient],
                [this.lightState.diffuse, this.lightState.diffuse, this.lightState.diffuse]
            );
        }
        modelMatrix = popMatrix();

        if (man) {
            pushMatrix(modelMatrix);
            {
                mat4.translate(modelMatrix, modelMatrix, [
                    this.manControl.x,
                    this.manControl.y,
                    this.manControl.z
                ]);

                mat4.scale(modelMatrix, modelMatrix, [
                    this.manControl.scale,
                    this.manControl.scale,
                    this.manControl.scale
                ]);

                mat4.rotateY(modelMatrix, modelMatrix, this.manControl.rotY);

                man.display(
                    lightPos,
                    [this.lightState.ambient, this.lightState.ambient, this.lightState.ambient],
                    [this.lightState.diffuse, this.lightState.diffuse, this.lightState.diffuse]
                );
            }
            modelMatrix = popMatrix();
        }
    }

    shouldTransition(isSkipped) {
        return isSkipped || this.manager.timeElapsed >= this.thresholdTime;
    }

    uninit() {
        window.removeEventListener("keydown", this.onKeyDown);
        if (this.gui) { this.gui.destroy(); this.gui = null; }
    }
}
