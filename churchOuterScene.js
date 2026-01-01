class ChurchOuterScene extends BaseScene {
    constructor() {
        super();
        this.thresholdTime = 30;
        this.gui = null;

        // CAMERA
        this.cameraControl = {
            x: 0.0,
            y: 70.0,
            z: -480.0,
            yaw: -93.0,
            pitch: 0.0
        };

        // LIGHT
        this.lightState = {
            ambient: 0.0,
            diffuse: 1.5,
            specular: 0.0
        };

        this.lightControl = {
            posX: 0.0,
            posY: 300.0,
            posZ: 200.0,
            rotX: -0.35,
            rotY: 0.0
        };

        // CHURCH
        this.modelControl = {
            x: 0.0,
            y: 0.0,
            z: -920.0
        };

        // CAR
        this.carControl = {
            x: -55.0,
            y: 20.0,
            z: -676.0,
            scale: 6.0,
            rotX: 0.04,
            rotY: -1.5,
            rotZ: 0.0
        };
    }

    init() {
        camera.position = [
            this.cameraControl.x,
            this.cameraControl.y,
            this.cameraControl.z
        ];
        camera.yaw = this.cameraControl.yaw;
        camera.pitch = this.cameraControl.pitch;
        camera.updateCameraVectors();

        if (this.gui) this.gui.destroy();
        this.gui = new dat.GUI();

        // CAMERA GUI
        const fCamera = this.gui.addFolder("Camera");
        fCamera.add(this.cameraControl, "x", -5000, 5000).onChange(v => camera.position[0] = v);
        fCamera.add(this.cameraControl, "y", -5000, 5000).onChange(v => camera.position[1] = v);
        fCamera.add(this.cameraControl, "z", -5000, 5000).onChange(v => camera.position[2] = v);
        fCamera.add(this.cameraControl, "yaw", -180, 180).onChange(v => { camera.yaw = v; camera.updateCameraVectors(); });
        fCamera.add(this.cameraControl, "pitch", -89, 89).onChange(v => { camera.pitch = v; camera.updateCameraVectors(); });
        fCamera.open();

        // CHURCH GUI
        const fChurch = this.gui.addFolder("Church Position");
        fChurch.add(this.modelControl, "x", -5000, 5000);
        fChurch.add(this.modelControl, "y", -5000, 5000);
        fChurch.add(this.modelControl, "z", -5000, 5000);
        fChurch.open();

        const fCar = this.gui.addFolder("Car");
        fCar.add(this.carControl, "x", -2000, 2000);
        fCar.add(this.carControl, "y", -2000, 2000);
        fCar.add(this.carControl, "z", -2000, 2000);
        fCar.add(this.carControl, "scale", 0.1, 10.0);
        fCar.add(this.carControl, "rotX", -Math.PI, Math.PI).name("rotateX");
        fCar.add(this.carControl, "rotY", -Math.PI, Math.PI).name("rotateY");
        fCar.add(this.carControl, "rotZ", -Math.PI, Math.PI).name("rotateZ");
        fCar.open();

        // LIGHT GUI
        const fLightPos = this.gui.addFolder("Light Position");
        fLightPos.add(this.lightControl, "posX", -5000, 5000);
        fLightPos.add(this.lightControl, "posY", -5000, 5000);
        fLightPos.add(this.lightControl, "posZ", -5000, 5000);
        fLightPos.open();

        const fLight = this.gui.addFolder("Light Intensity");
        fLight.add(this.lightState, "ambient", 0.0, 2.0);
        fLight.add(this.lightState, "diffuse", 0.0, 5.0);
        fLight.open();

        const fLightRot = this.gui.addFolder("Light Rotation");
        fLightRot.add(this.lightControl, "rotX", -Math.PI, Math.PI);
        fLightRot.add(this.lightControl, "rotY", -Math.PI, Math.PI);
        fLightRot.open();
    }

    render() {
        gl.clearColor(0.0, 0.0, 0.0, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);

        const church = g3DModelsMap.get("churchOuter");
        const car = g3DModelsMap.get("car");
        if (!church || !car) return;

        // LIGHT ROTATION
        let lx = this.lightControl.posX;
        let ly = this.lightControl.posY;
        let lz = this.lightControl.posZ;

        let cosX = Math.cos(this.lightControl.rotX);
        let sinX = Math.sin(this.lightControl.rotX);
        let y1 = ly * cosX - lz * sinX;
        let z1 = ly * sinX + lz * cosX;

        let cosY = Math.cos(this.lightControl.rotY);
        let sinY = Math.sin(this.lightControl.rotY);
        let x2 = lx * cosY + z1 * sinY;
        let z2 = -lx * sinY + z1 * cosY;

        const lightPos = [x2, y1, z2];

        pushMatrix(modelMatrix);
        mat4.translate(modelMatrix, modelMatrix, [
            this.modelControl.x,
            this.modelControl.y,
            this.modelControl.z
        ]);
        mat4.scale(modelMatrix, modelMatrix, [8.0, 8.0, 8.0]);
        church.display(lightPos,
            [this.lightState.ambient, this.lightState.ambient, this.lightState.ambient],
            [this.lightState.diffuse, this.lightState.diffuse, this.lightState.diffuse]
        );
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        mat4.translate(modelMatrix, modelMatrix, [
            this.carControl.x,
            this.carControl.y,
            this.carControl.z
        ]);
        mat4.rotateX(modelMatrix, modelMatrix, this.carControl.rotX);
        mat4.rotateY(modelMatrix, modelMatrix, this.carControl.rotY);
        mat4.rotateZ(modelMatrix, modelMatrix, this.carControl.rotZ);
        mat4.scale(modelMatrix, modelMatrix, [
            this.carControl.scale,
            this.carControl.scale,
            this.carControl.scale
        ]);
        car.display(lightPos,
            [this.lightState.ambient, this.lightState.ambient, this.lightState.ambient],
            [this.lightState.diffuse, this.lightState.diffuse, this.lightState.diffuse]
        );
        modelMatrix = popMatrix();
    }

    update() { }

    uninit() {
        if (this.gui) {
            this.gui.destroy();
            this.gui = null;
        }
    }
}
