class DOFTestScene extends BaseScene {
    constructor() {
        super();
        this.thresholdTime = 6000; // Longer duration to test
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

        this.dofParams = {
            enabled: true,
            focusDistance: 200.0,
            fStop: 2.8,
            focalLength: 50.0,
            near: 1.0,
            far: 2000.0
        };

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

        const fDOF = this.gui.addFolder("Depth of Field");
        fDOF.add(this.dofParams, "enabled");
        fDOF.add(this.dofParams, "focusDistance", 10.0, 1000.0).onChange(v => updateDOF({ focusDistance: v }));
        fDOF.add(this.dofParams, "fStop", 0.1, 32.0).onChange(v => updateDOF({ fStop: v }));
        fDOF.add(this.dofParams, "focalLength", 10.0, 300.0).onChange(v => updateDOF({ focalLength: v }));
        fDOF.open();

        initDOF();
        updateDOF(this.dofParams);
    }

    onKeyDown(e) {
        // Input handling if needed
    }

    update() {

    }

    render() {
        const renderSceneContent = () => {
            gl.clearColor(0.1, 0.1, 0.1, 1.0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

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

            const lightPos = [x2, y1, z2];

            const model = g3DModelsMap.get("church");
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
                        -310.0, 1.0, -265.0 // Hardcoded for simplified test
                    ]);

                    mat4.scale(modelMatrix, modelMatrix, [
                        17.0, 17.0, 17.0
                    ]);

                    mat4.rotateY(modelMatrix, modelMatrix, -3.1);

                    man.display(
                        lightPos,
                        [this.lightState.ambient, this.lightState.ambient, this.lightState.ambient],
                        [this.lightState.diffuse, this.lightState.diffuse, this.lightState.diffuse]
                    );
                }
                modelMatrix = popMatrix();
            }
        };

        if (this.dofParams.enabled) {
            renderDOF(renderSceneContent);
        } else {
            renderSceneContent();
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
