// SceneManager.js - WebGL Scene Management System

class SceneManager {
    constructor(gl) {
        this.gl = gl;
        this.currentScene = null;
        this.timeElapsed = 0; // in seconds, like your iTimeElapsed
        this.startTime = performance.now();
        this.isSkipping = false;
    }

    startWith(scene) {
        this.transitionTo(scene);
    }

    transitionTo(nextScene) {
        if (this.currentScene && this.currentScene.uninit) {
            this.currentScene.uninit();
        }

        //console.log(`Transitioning to next scene at ${this.timeElapsed.toFixed(1)} seconds`);

        this.currentScene = nextScene;
        if (this.currentScene) {
            this.currentScene.manager = this;
            this.currentScene.gl = this.gl;
            if (this.currentScene.init) {
                this.currentScene.init();
            }
        }

        // Reset timer for new scene (like in C code)
        this.startTime = performance.now();
        this.timeElapsed = 0;
    }

    update() {
        this.timeElapsed = (performance.now() - this.startTime) / 1000; // seconds

        if (this.currentScene && this.currentScene.update) {
            this.currentScene.update();
        }

        if (this.currentScene && this.currentScene.shouldTransition) {
            const shouldSkip = this.isSkipping;
            if (this.currentScene.shouldTransition(shouldSkip)) {
                if (this.currentScene.nextScene) {
                    this.transitionTo(this.currentScene.nextScene);
                }
            }
        }

        this.isSkipping = false; // reset skip flag
    }

    render() {
        if (this.currentScene && this.currentScene.render) {
            this.currentScene.render();
        }
    }

    skipCurrentScene() {
        //console.log("Scene skipping requested");
        this.isSkipping = true;
    }

    handleInput(event) {
        if (this.currentScene && this.currentScene.onKeyDown) {
            this.currentScene.onKeyDown(event);
        }
    }
}

// Base class for all scenes
class BaseScene {
    constructor() {
        this.manager = null;
        this.gl = null;
        this.nextScene = null;
        this.alphaValue;
    }

    init() { }
    update() { }
    render() { }
    uninit() { }
    shouldTransition(isSkipped = false) { return false; }
}

// Scene0
class Scene0 extends BaseScene {
    constructor() {
        super();
    }

    async init() {
        initOcean(gl, 256, 100.0);
        oceanLightInit();
        ////console.log("Scene0: init()");
        this.thresholdTime = 1;
    }

    render() {
        // call cloud effect render
        pushMatrix(modelMatrix);
        {
            displayLightning();
        }
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [0.0, 10.0, 0.0]);
            renderCloudEffect();
        }
        modelMatrix = popMatrix();
        pushMatrix(modelMatrix);

        mat4.translate(modelMatrix, modelMatrix, [0.0, 0.0, -20.0]);
        displayTornado(
            modelMatrix,
            viewMatrix,
            perspectiveProjectionMatrix
        );
        modelMatrix = popMatrix();
        oceanLightDisplay(
            [10.0, 50.0, 10.0, 1.0], // Position (x,y,z,w)
            [0.7, 0.7, 0.7],         // Ambient
            [0.7, 0.7, 0.7],         // Diffuse
            [1.0, 1.0, 1.0]          // Specular
        );

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [0.0, -2.0, 0.0]);
            displayOcean(modelMatrix, viewMatrix, perspectiveProjectionMatrix);
        }
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [0.0, boatUpDown, 0.0]);
            mat4.rotateZ(modelMatrix, modelMatrix, boatRotation);
            //g3DModelsMap.get("boat").display();
        }
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        {
            rainEffect.displayRain();
        }
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, state.Object.position);
            mat4.scale(modelMatrix, modelMatrix, state.Object.scale);
            mat4.rotateX(modelMatrix, modelMatrix, state.Object.rotate[0]);
            mat4.rotateY(modelMatrix, modelMatrix, state.Object.rotate[1]);
            mat4.rotateZ(modelMatrix, modelMatrix, state.Object.rotate[2]);
            fireEffect.displayParticleEnigine();
        }
        modelMatrix = popMatrix();
        ////console.log("Scene0: render()");
    }

    update() {
        updateLightning();
        updateTornado();
        updateOcean(globalTime / 1000.0);
        rainEffect.update_rain();
        fireEffect.updateParticleEnigine();
        updateBuoyancy();
        //console.log("Scene0: update()");
    }

    shouldTransition(isSkipped) {
        if (isSkipped || this.manager.timeElapsed >= this.thresholdTime) {
            //console.log(`Scene0 transition condition met at ${this.manager.timeElapsed.toFixed(1)} seconds`);
            return true;
        }
        return false;
    }

    uninit() {
        //console.log("Scene0: uninit()");
    }
}

class Bedroom1Scene extends BaseScene {
    constructor() {
        super();
        this.shaderProgramObjectTexture;
        this.textureShader = new TextureShader();
        this.weddingCards = null;
        this.texture_weddingCard;
        this.textureSamplerUniform;

        //this.sceneOneCameraEye = [
        //    { start: [0.0, 0.0, -2.0], mid: [0.0, 0.0, -2.0], end: [0.0, 0.0, -2.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [0.0, 0.0, -2.0], mid: [-1.0, 0.0, -2.0], end: [-2.0, 0.0, -2.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [-2.0, 0.0, -2.0], mid: [-2.0, 0.0, -0.5], end: [-2.0, 0.0, 1.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [-2.0, 0.0, 1.0], mid: [-0.5, 0.0, 1.0], end: [1.0, 0.0, 1.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [1.0, 0.0, 1.0], mid: [1.5, 0.0, 1.0], end: [2.0, 0.0, 1.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [2.0, 0.0, 1.0], mid: [4.0, 0.5, 1.0], end: [6.0, 1.0, 1.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [6.0, 1.0, 1.0], mid: [5.75, 1.25, 0.25], end: [5.5, 1.5, -0.5], speed: 0.01, numOfPoints: 3 },
        //];

        //this.sceneOneCameraCenter = [
        //    { start: [-1.0, 0.0, -2.0], mid: [-1.0, -0.5, -2.0], end: [-1.0, -1.0, -2.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [-1.0, -1.0, -2.0], mid: [-2.5, -1.0, -1.5], end: [-4.0, -1.0, -1.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [-4.0, -1.0, -1.0], mid: [-1.0, -1.0, 0.5], end: [2.0, -1.0, 2.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [2.0, -1.0, 2.0], mid: [3.0, -1.0, 2.0], end: [4.0, -1.0, 2.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [4.0, -1.0, 2.0], mid: [4.5, -0.5, 1.0], end: [5.0, 0.0, 0.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [5.0, 0.0, 0.0], mid: [5.5, 0.5, -1.0], end: [6.0, 1.0, -2.0], speed: 0.01, numOfPoints: 3 },
        //    { start: [6.0, 1.0, -2.0], mid: [4.5, 0.5, -2.5], end: [3.0, 0.0, -3.0], speed: 0.01, numOfPoints: 3 },
        //];

        this.sceneOneCameraEye = [
            { start: [1.0, 1.5, -5.5], mid: [1.0, 1.00, -5.5], end: [1.0, 0.5, -5.5], speed: 0.0015, numOfPoints: 3 },
            { start: [1.0, 0.5, -5.5], mid: [1.5, 0.25, -6.0], end: [2.0, 0.0, -6.5], speed: 0.00125, numOfPoints: 3 },
            { start: [2.0, 0.0, -6.5], mid: [3.0, 0.0, -6.5], end: [4.0, 0.0, -6.5], speed: 0.0025, numOfPoints: 3 },
            { start: [4.0, 0.0, -6.5], mid: [5.25, 0.0, -5.0], end: [6.5, 0.0, -3.5], speed: 0.002, numOfPoints: 3 },
            { start: [6.5, 0.0, -3.5], mid: [6.5, 0.5, -1.75], end: [6.5, 1.0, 0.0], speed: 0.002, numOfPoints: 3 },
            { start: [6.5, 1.0, 0.0], mid: [5.5, 1.0, 1.25], end: [4.5, 1.0, 2.5], speed: 0.0025, numOfPoints: 3 },
            { start: [4.5, 1.0, 2.5], mid: [1.0, 1.0, 2.5], end: [-2.5, 1.0, 2.5], speed: 0.003, numOfPoints: 3 },
        ];

        this.sceneOneCameraCenter = [
            { start: [2.0, -1.5, -6.0], mid: [2.0, -1.5, -6.0], end: [2.0, -1.5, -6.0], speed: 0.0015, numOfPoints: 3 },
            { start: [2.0, -1.5, -6.0], mid: [3.0, -1.25, -6.5], end: [4.0, -1.0, -7.0], speed: 0.00125, numOfPoints: 3 },
            { start: [4.0, -1.0, -7.0], mid: [5.0, -1.0, -6.0], end: [6.0, -1.0, -5.0], speed: 0.0025, numOfPoints: 3 },
            { start: [6.0, -1.0, -5.0], mid: [7.25, -0.15, 1.0], end: [8.5, 0.7, 6.0], speed: 0.002, numOfPoints: 3 },
            { start: [8.5, 0.7, 6.0], mid: [5.25, 0.7, 6.0], end: [2.0, 0.7, 6.0], speed: 0.002, numOfPoints: 3 },
            { start: [2.0, 0.7, 6.0], mid: [-3.5, -0.15, 3.75], end: [-9.0, -1.0, 1.5], speed: 0.0025, numOfPoints: 3 },
            { start: [-9.0, -1.0, 1.5], mid: [-9.0, -1.0, 1.5], end: [-9.0, -1.0, 1.5], speed: 0.003, numOfPoints: 3 },
        ];

        //this.alphaValue;
    }

    async init() {
        this.thresholdTime = 60;
        this.weddingCards = new WeddingCard();
        // Shaders
        await this.textureShader.init();
        this.shaderProgramObjectTexture = this.textureShader.shaderProgramObject;

        this.texture_weddingCard = LoadHighQualityTexture("assets/image/weddingCard.png");
        if (this.texture_weddingCard == null) {
            console.log("loadGLTexture failed for weddingCard in Initialize\n");
            uninitialize();
        }
        //enable texturing
        gl.enable(gl.TEXTURE_2D);
        var bezierB1Scene = new Bezier();
        let speed = 0.002;

        this.sceneOneCameraEye.forEach((item, index) => {
            const controlPoints3PtBz = [];
            controlPoints3PtBz.push(new vec3D(item.start[0], item.start[1], item.start[2]));
            controlPoints3PtBz.push(new vec3D(item.mid[0], item.mid[1], item.mid[2]));
            controlPoints3PtBz.push(new vec3D(item.end[0], item.end[1], item.end[2]));
            bezierB1Scene.updateBezierInput(3, item.speed, controlPoints3PtBz);
            bezierB1Scene.generateBezier();
            bezierB1Scene.clearControlPoints();
        });

        sceneOneCamEye = [...bezierB1Scene.bezierPoints];
        console.log(bezierB1Scene.bezierPoints.length);
        bezierB1Scene.clearBezier();
        console.log(sceneOneCamEye.length);

        this.sceneOneCameraCenter.forEach((item, index) => {
            const controlPoints3PtBz = [];
            controlPoints3PtBz.push(new vec3D(item.start[0], item.start[1], item.start[2]));
            controlPoints3PtBz.push(new vec3D(item.mid[0], item.mid[1], item.mid[2]));
            controlPoints3PtBz.push(new vec3D(item.end[0], item.end[1], item.end[2]));
            bezierB1Scene.updateBezierInput(3, item.speed, controlPoints3PtBz);
            bezierB1Scene.generateBezier();
            bezierB1Scene.clearControlPoints();
        });

        sceneOneCamCenter = [...bezierB1Scene.bezierPoints];
        console.log(bezierB1Scene.bezierPoints.length);
        bezierB1Scene.clearBezier();
        console.log(sceneOneCamCenter.length);

        this.alphaValue = 1.0;
        //gl.enable(gl.BLEND);
        //gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    render() {
        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [0.0, -3.5, 0.0]);
            mat4.scale(modelMatrix, modelMatrix, [3.0, 3.0, 3.0]);
            g3DModelsMap.get("bedroom").setAlphaValue(this.alphaValue);
            g3DModelsMap.get("bedroom").display();
        }
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [-9.75, -3.5, 1.5]);
            mat4.scale(modelMatrix, modelMatrix, [3.0, 3.0, 3.0]);
            mat4.rotateY(modelMatrix, modelMatrix, degToRad(90));
            g3DModelsMap.get("LuciferSitting").setAlphaValue(this.alphaValue);
            g3DModelsMap.get("LuciferSitting").display();
        }
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [9.4, 0.7, 8.1]);
            mat4.scale(modelMatrix, modelMatrix, [2.0, 2.0, 2.0]);
            mat4.rotateY(modelMatrix, modelMatrix, degToRad(150));
            g3DModelsMap.get("tuxedo").setAlphaValue(this.alphaValue);
            g3DModelsMap.get("tuxedo").display();
        }
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [5.5, -1.25, -8.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.25, 0.25, 0.25]);
            mat4.rotateY(modelMatrix, modelMatrix, degToRad(295));
            g3DModelsMap.get("Ring").setAlphaValue(this.alphaValue);
            g3DModelsMap.get("Ring").display();
        }
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [2., -1.25, -6.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.5, 0.5, 0.5]);
            mat4.rotateX(modelMatrix, modelMatrix, degToRad(260));
            mat4.rotateZ(modelMatrix, modelMatrix, degToRad(290));

            var counter = 0.00;
            for (let i = 0; i < 8; i++) {

                gl.useProgram(this.shaderProgramObjectTexture);
                gl.uniformMatrix4fv(this.textureShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
                gl.uniformMatrix4fv(this.textureShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
                gl.uniformMatrix4fv(this.textureShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

                gl.uniform1f(this.textureShader.uniformLocations["u_alpha"], this.alphaValue);

                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, this.texture_weddingCard);
                gl.uniform1i(this.textureShader.uniformLocations["u_textureSampler"], 0);
                mat4.translate(modelMatrix, modelMatrix, [0.0, counter * 3, counter]);
                this.weddingCards.draw();
                gl.bindTexture(gl.TEXTURE_2D, null);
                gl.useProgram(null);
                counter += 0.01;
            }
        }
        modelMatrix = popMatrix();
    }

    update() {
        //if ()
    }

    shouldTransition(isSkipped) {
        if (isSkipped || this.manager.timeElapsed >= this.thresholdTime) {
            //console.log(`Scene0 transition condition met at ${this.manager.timeElapsed.toFixed(1)} seconds`);
            return true;
        }
        return false;
    }

    uninit() {
        //console.log("Scene0: uninit()");
    }

    degToRad(degrees) {
        return degrees * Math.PI / 180.0;
    }
}


class Bedroom2Scene extends BaseScene {
    constructor() {
        super();
        this.shaderProgramObjectTexture;
        this.textureShader = new TextureShader();
        this.weddingCards = null;
        this.texture_weddingCard;
        this.textureSamplerUniform;

        this.sceneOneCameraEye = [
            { start: [9.75, 3.0, 9.5], mid: [-2.0, 2.0, -5.0], end: [-6.25, 1.0, 1.8], speed: 0.001, numOfPoints: 3 },
            { start: [-6.25, 1.0, 1.8], mid: [-6.25, 1.0, 2.0], end: [-6.25, 1.0, 2.2], speed: 0.05, numOfPoints: 3 },
            { start: [-6.25, 1.0, 2.2], mid: [-6.5, 1.0, 7.5], end: [8.75, 1.0, 8.2], speed: 0.001, numOfPoints: 3 },
            { start: [7.5, 1.0, -4.0], mid: [3.475, 0.50, -10.62], mid2: [3.435, 0.25, 2.76], end: [7.4, 0.05, -8.0], speed: 0.001, numOfPoints: 4 },
        ];

        this.sceneOneCameraCenter = [
            { start: [-5.0, 1.0, 3.0], mid: [-5.0, 1.0, 3.0], end: [-5.0, 1.0, 3.0], speed: 0.001, numOfPoints: 3 },
            { start: [-5.0, 1.0, 3.0], mid: [6.5, 1.0, 5.75], end: [9.2, 1.0, 8.5], speed: 0.05, numOfPoints: 3 },
            { start: [9.2, 1.0, 8.5], mid: [9.2, 1.0, 8.5], end: [9.2, 1.0, 8.5], speed: 0.001, numOfPoints: 3 },
            { start: [7.5, 1.0, -3.5], mid: [7.5, 1.5, -10.5], end: [7.4, -0.5, -8.4], speed: 0.001, numOfPoints: 3 },
        ];

        this.tuxedoShow = true;
        this.LuciferPosition = [0.0, 0.0, 0.0];
        
    }

    async init() {
        this.alphaValue = 1.0;
        this.thresholdTime = 60;
        this.weddingCards = new WeddingCard();
        // Shaders
        await this.textureShader.init();
        this.shaderProgramObjectTexture = this.textureShader.shaderProgramObject;

        this.texture_weddingCard = LoadHighQualityTexture("assets/image/weddingCard.png");
        if (this.texture_weddingCard == null) {
            console.log("loadGLTexture failed for weddingCard in Initialize\n");
            uninitialize();
        }
        //enable texturing
        gl.enable(gl.TEXTURE_2D);
        var bezierB1Scene = new Bezier();
        let speed = 0.002;

        this.sceneOneCameraEye.forEach((item, index) => {
            const controlPoints3PtBz = [];
            controlPoints3PtBz.push(new vec3D(item.start[0], item.start[1], item.start[2]));
            controlPoints3PtBz.push(new vec3D(item.mid[0], item.mid[1], item.mid[2]));
            if (item.numOfPoints === 4) {
                controlPoints3PtBz.push(new vec3D(item.mid2[0], item.mid2[1], item.mid2[2]));
            }
            controlPoints3PtBz.push(new vec3D(item.end[0], item.end[1], item.end[2]));

            bezierB1Scene.updateBezierInput(item.numOfPoints, item.speed, controlPoints3PtBz);
            bezierB1Scene.generateBezier();
            bezierB1Scene.clearControlPoints();
            if (item.numOfPoints === 4) {
                console.log(bezierB1Scene.bezierPoints);
            }
        });
        sceneOneCamEye = [];
        sceneOneCamEye.length = 0;
        sceneOneCamEye = [...bezierB1Scene.bezierPoints];
        console.log(bezierB1Scene.bezierPoints.length);
        bezierB1Scene.clearBezier();
        console.log(sceneOneCamEye.length);

        this.sceneOneCameraCenter.forEach((item, index) => {
            const controlPoints3PtBz = [];
            controlPoints3PtBz.push(new vec3D(item.start[0], item.start[1], item.start[2]));
            controlPoints3PtBz.push(new vec3D(item.mid[0], item.mid[1], item.mid[2]));
            controlPoints3PtBz.push(new vec3D(item.end[0], item.end[1], item.end[2]));
            bezierB1Scene.updateBezierInput(item.numOfPoints, item.speed, controlPoints3PtBz);
            bezierB1Scene.generateBezier();
            bezierB1Scene.clearControlPoints();
        });

        sceneOneCamCenter = [];
        sceneOneCamCenter.length = 0;
        sceneOneCamCenter = [...bezierB1Scene.bezierPoints];
        console.log(bezierB1Scene.bezierPoints.length);
        bezierB1Scene.clearBezier();
        console.log(sceneOneCamCenter.length);
        timer = 0;
    }

    render() {
        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [0.0, -3.5, 0.0]);
            mat4.scale(modelMatrix, modelMatrix, [3.0, 3.0, 3.0]);
            g3DModelsMap.get("Ring").setAlphaValue(this.alphaValue);
            g3DModelsMap.get("bedroom").display();
        }
        modelMatrix = popMatrix();

        //if (this.tuxedoShow === true) {
            pushMatrix(modelMatrix);
            {
                mat4.translate(modelMatrix, modelMatrix, [9.4, 0.7, 8.1]);
                mat4.scale(modelMatrix, modelMatrix, [2.0, 2.0, 2.0]);
            mat4.rotateY(modelMatrix, modelMatrix, degToRad(150));
            g3DModelsMap.get("Ring").setAlphaValue(this.alphaValue);
                g3DModelsMap.get("tuxedo").display();
            }
            modelMatrix = popMatrix();

            pushMatrix(modelMatrix);
            {
                mat4.translate(modelMatrix, modelMatrix, [-4, -3.5, 3.]); //Pos1
                //mat4.translate(modelMatrix, modelMatrix, [7.5, -3.5, -3.5]); pos 2
                mat4.translate(modelMatrix, modelMatrix, state.Object.position);
                mat4.scale(modelMatrix, modelMatrix, [3.0, 3.0, 3.0]);
            mat4.rotateY(modelMatrix, modelMatrix, degToRad(70));
            g3DModelsMap.get("Ring").setAlphaValue(this.alphaValue);
                g3DModelsMap.get("LuciferStandingNormalDress").display();
            }
            modelMatrix = popMatrix();
        //}
        //else {
            pushMatrix(modelMatrix);
            {
                //mat4.translate(modelMatrix, modelMatrix, [-4, -3.5, 3.]); Pos1
                mat4.translate(modelMatrix, modelMatrix, [7.5, -3.5, -3.5]); //pos 2
                //mat4.translate(modelMatrix, modelMatrix, state.Object.position);
                mat4.scale(modelMatrix, modelMatrix, [3.0, 3.0, 3.0]);
            mat4.rotateY(modelMatrix, modelMatrix, degToRad(180));
            g3DModelsMap.get("Ring").setAlphaValue(this.alphaValue);
                g3DModelsMap.get("LuciferStandingWithSuit").display();
            }
            modelMatrix = popMatrix();
        //}

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [5.5, -1.25, -8.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.25, 0.25, 0.25]);
            mat4.rotateY(modelMatrix, modelMatrix, degToRad(295));
            g3DModelsMap.get("Ring").setAlphaValue(this.alphaValue);
            g3DModelsMap.get("Ring").display();
        }
        modelMatrix = popMatrix();

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [2., -1.25, -6.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.5, 0.5, 0.5]);
            mat4.rotateX(modelMatrix, modelMatrix, degToRad(260));
            mat4.rotateZ(modelMatrix, modelMatrix, degToRad(290));

            var counter = 0.00;
            for (let i = 0; i < 8; i++) {

                gl.useProgram(this.shaderProgramObjectTexture);
                gl.uniformMatrix4fv(this.textureShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
                gl.uniformMatrix4fv(this.textureShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
                gl.uniformMatrix4fv(this.textureShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

                gl.uniform1f(this.textureShader.uniformLocations["u_alpha"], 1.0);

                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, this.texture_weddingCard);
                gl.uniform1i(this.textureShader.uniformLocations["u_textureSampler"], 0);
                mat4.translate(modelMatrix, modelMatrix, [0.0, counter * 3, counter]);
                this.weddingCards.draw();
                gl.bindTexture(gl.TEXTURE_2D, null);
                gl.useProgram(null);
                counter += 0.01;
            }
        }
        modelMatrix = popMatrix();
    }

    update() {
    }

    shouldTransition(isSkipped) {
        if (isSkipped || this.manager.timeElapsed >= this.thresholdTime) {
            //console.log(`Scene0 transition condition met at ${this.manager.timeElapsed.toFixed(1)} seconds`);
            return true;
        }
        return false;
    }

    uninit() {
        //console.log("Scene0: uninit()");
    }

    degToRad(degrees) {
        return degrees * Math.PI / 180.0;
    }
}


// Scene1
class Scene1 extends BaseScene {
    constructor() {
        super();
    }

    async init() {
        initBetterOcean(gl);
        initSky(gl);
        // initOcean(gl, 256, 100.0);
        // oceanLightInit();
        //console.log("Scene1: init()");
        this.thresholdTime = 600000;
    }

    render() {
        pushMatrix(modelMatrix);
        renderSky(viewMatrix, perspectiveProjectionMatrix);
        modelMatrix = popMatrix();
        pushMatrix(modelMatrix);
        {
            // Render ocean first
            mat4.translate(modelMatrix, modelMatrix, [0.0, -2.0, 0.0]);
            renderBetterOcean(modelMatrix, viewMatrix, perspectiveProjectionMatrix, camera.position);
            // displayOcean(modelMatrix, viewMatrix, perspectiveProjectionMatrix);
        }
        modelMatrix = popMatrix();

        // Render sky last (as background)


        //console.log("Scene1: render()");
    }

    update() {
        var t = globalTime / 1000.0;

        // Use state.Sky parameters
        if (state.Sky.animate) {
            state.Sky.angle += state.Sky.speed * 0.1; // Slow down slightly for better control feel
            if (state.Sky.angle > Math.PI * 2) state.Sky.angle -= Math.PI * 2;
        }

        var sunX = Math.cos(state.Sky.angle) * state.Sky.radius;
        var sunY = Math.sin(state.Sky.angle) * state.Sky.radius;
        var sunZ = state.Sky.sunZ;

        // Clamp Y to be above horizon for now to avoid pitch black ocean reflections if not handled
        if (sunY < -10.0) sunY = -10.0;

        var sunPos = [sunX, sunY, sunZ];



        // Sync Ocean light
        if (typeof bo_lightPosition !== 'undefined') {
            bo_lightPosition[0] = sunPos[0];
            bo_lightPosition[1] = sunPos[1];
            bo_lightPosition[2] = sunPos[2];
        }

        updateBetterOcean(t);
        updateDynamicSky(gl, sunPos);
        //console.log("Scene1: update()");
    }

    shouldTransition(isSkipped) {
        if (isSkipped || this.manager.timeElapsed >= this.thresholdTime) {
            //console.log(`Scene0 transition condition met at ${this.manager.timeElapsed.toFixed(1)} seconds`);
            return true;
        }
        return false;
    }

    uninit() {
        //console.log("Scene1: uninit()");
    }
}


// // Example usage in main.js
// function main() {

//     gl.clearColor(0.0, 0.0, 0.0, 1.0);
//     gl.enable(gl.BLEND);
//     gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

//     const manager = new SceneManager(gl);

//     const scene0 = new Scene0();
//     // const scene1 = new Scene1();
//     // const sceneLast = new SceneLast();

//     // scene0.nextScene = scene1;
//     // scene1.nextScene = sceneLast;

//     // For now, just run scene0
//     manager.startWith(scene0);
// }
