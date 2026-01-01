"use strict";
var canvas = null;
// OpenGL Variables
/** @type {WebGLRenderingContext} */

var gl = null;
var bFullScreen = false;
var canvas_original_width;
var canvas_original_height;

/////////////////////////////// Camera
let camera = null;
let then = 0; // Used to display FPS
/////////////////////////////// Objects
//var lightShapes = new LightShapes();

var requestAnimationFrame = window.requestAnimationFrame || // SwapBuffer / glxSwapBuffer / 
    window.mozRequestAnimationFrame ||
    window.webkitRequestAnimationFrame ||
    window.oRequestAnimationFrame ||
    window.msRequestAnimationFrame;

var points = [[0.0, 0.0, 0.0], [0.0, 1.0, 0.0]];

var sceneManager;
var rainEffect = new RainEffect();
var fireEffect = new ParticleEngine();

//camera variables
var bezier = new Bezier();
let bezierPoints = [];
var timer = 0;
var tryBezier = 0;
var camEye = new vec3D();
var camCen = new vec3D();

var mm = true;

//for ImGUI
const state = {
    Object: {
        position: [0.0, 0.0, 0.0],
        scale: [1.0, 1.0, 1.0],
        rotate: [0.0, 0.0, 0.0],
    },
    General: {
        useMouse: false
    },
    Sky: {
        animate: true,
        speed: 0.02,
        angle: 0.0,
        radius: 100.0,
        sunZ: -50.0
    }
};

const g3DModelsMap = new Map();

//g3DModelsMap.set("boat", new MeshLoading());
g3DModelsMap.set("churchInner", new MeshLoading());
g3DModelsMap.set("churchOuter", new MeshLoading());
g3DModelsMap.set("car", new MeshLoading());
g3DModelsMap.set("manIdle", new MeshLoading());
g3DModelsMap.set("bedroom", new MeshLoading());
g3DModelsMap.set("LuciferSitting", new MeshLoading());
g3DModelsMap.set("Ring", new MeshLoading());
g3DModelsMap.set("tuxedo", new MeshLoading());
g3DModelsMap.set("LuciferStandingNormalDress", new MeshLoading());
g3DModelsMap.set("LuciferStandingWithSuit", new MeshLoading());


var sceneOneCamEye = null;
var sceneOneCamCenter = null;

// const audioButton = document.getElementById("audioBtn");
// audioButton.addEventListener("click", () => {
//     audioElement_Matrix.pause()
// });
async function main() {
    console.clear();
    // 1. Get canvas
    canvas = document.getElementById("PERSPECTIVE");
    if (!canvas)
        console.error("Obtaining Canvas Failed\n");
    else
        console.log("Obtaining canvas succeeded\n");

    // Backup canvas dimensions
    canvas_original_width = canvas.width;
    canvas_original_height = canvas.height;

    sceneManager = new SceneManager(gl);



    const gui = new dat.GUI();

    //gui.addColor(state, 'bgColor');

    const f1 = gui.addFolder("Object");
    f1.add(state.Object.position, '0', -15.0, 15.0).name("Translate X");
    f1.add(state.Object.position, '1', -15.0, 15.0).name("Translate Y");
    f1.add(state.Object.position, '2', -15.0, 15.0).name("Translate Z");
    f1.add(state.Object.scale, '0', -15.0, 15.0).name("Scale X");
    f1.add(state.Object.scale, '1', -15.0, 15.0).name("Scale Y");
    f1.add(state.Object.scale, '2', -15.0, 15.0).name("Scale Z");
    f1.add(state.Object.rotate, '0', 0, 6.28).name("Rotate X");
    f1.add(state.Object.rotate, '1', 0, 6.28).name("Rotate Y");
    f1.add(state.Object.rotate, '2', 0, 6.28).name("Rotate Z");
    f1.open();

    const fOcean = gui.addFolder("Ocean Params");

    // Helper object for GUI to interface with arrays
    const oceanGui = {
        lightAmbient: [bo_lightAmbient[0] * 255, bo_lightAmbient[1] * 255, bo_lightAmbient[2] * 255],
        lightDiffuse: [bo_lightDiffuse[0] * 255, bo_lightDiffuse[1] * 255, bo_lightDiffuse[2] * 255],
        lightSpecular: [bo_lightSpecular[0] * 255, bo_lightSpecular[1] * 255, bo_lightSpecular[2] * 255],
        materialAmbient: [bo_materialAmbient[0] * 255, bo_materialAmbient[1] * 255, bo_materialAmbient[2] * 255],
        materialDiffuse: [bo_materialDiffuse[0] * 255, bo_materialDiffuse[1] * 255, bo_materialDiffuse[2] * 255],
        materialSpecular: [bo_materialSpecular[0] * 255, bo_materialSpecular[1] * 255, bo_materialSpecular[2] * 255],
        shininess: bo_materialShininess
    };

    fOcean.addColor(oceanGui, 'lightAmbient').onChange(function (v) {
        bo_lightAmbient[0] = v[0] / 255; bo_lightAmbient[1] = v[1] / 255; bo_lightAmbient[2] = v[2] / 255;
    });
    fOcean.addColor(oceanGui, 'lightDiffuse').onChange(function (v) {
        bo_lightDiffuse[0] = v[0] / 255; bo_lightDiffuse[1] = v[1] / 255; bo_lightDiffuse[2] = v[2] / 255;
    });
    fOcean.addColor(oceanGui, 'lightSpecular').onChange(function (v) {
        bo_lightSpecular[0] = v[0] / 255; bo_lightSpecular[1] = v[1] / 255; bo_lightSpecular[2] = v[2] / 255;
    });

    fOcean.add(bo_lightPosition, '0', -500, 500).name("Light X");
    fOcean.add(bo_lightPosition, '1', -500, 500).name("Light Y");
    fOcean.add(bo_lightPosition, '2', -500, 500).name("Light Z");

    fOcean.addColor(oceanGui, 'materialAmbient').onChange(function (v) {
        bo_materialAmbient[0] = v[0] / 255; bo_materialAmbient[1] = v[1] / 255; bo_materialAmbient[2] = v[2] / 255;
    });
    fOcean.addColor(oceanGui, 'materialDiffuse').onChange(function (v) {
        bo_materialDiffuse[0] = v[0] / 255; bo_materialDiffuse[1] = v[1] / 255; bo_materialDiffuse[2] = v[2] / 255;
    });
    fOcean.addColor(oceanGui, 'materialSpecular').onChange(function (v) {
        bo_materialSpecular[0] = v[0] / 255; bo_materialSpecular[1] = v[1] / 255; bo_materialSpecular[2] = v[2] / 255;
    });

    fOcean.add(oceanGui, 'shininess', 1.0, 500.0).onChange(function (v) {
        bo_materialShininess = v;
    });

    fOcean.open();

    const fSpectrum = gui.addFolder("Wave Spectrum");

    // Use an object to hold the values for the GUI
    const spectrumGui = {
        windSpeed: bo_windSpeed,
        phillipsConstant: bo_phillipsConstant,
        peakEnhancement: bo_peakEnhancement,
        gravity: bo_gravity
    };

    fSpectrum.add(spectrumGui, 'windSpeed', 0.0, 50.0).name("Wind Speed").onChange(function (v) {
        bo_windSpeed = v;
        bo_generateWaves();
    });

    fSpectrum.add(spectrumGui, 'phillipsConstant', 0.0001, 0.05).name("Phillips (Alpha)").onChange(function (v) {
        bo_phillipsConstant = v;
        bo_generateWaves();
    });

    fSpectrum.add(spectrumGui, 'peakEnhancement', 1.0, 10.0).name("Peak (Gamma)").onChange(function (v) {
        bo_peakEnhancement = v;
        bo_generateWaves();
    });

    fSpectrum.add(spectrumGui, 'gravity', 1.0, 20.0).name("Gravity").onChange(function (v) {
        bo_gravity = v;
        bo_generateWaves();
    });

    fSpectrum.open();

    const fGeneral = gui.addFolder("Controls");
    const mouseToggle = fGeneral.add(state.General, 'useMouse').name("Mouse Camera Control").onChange(function (v) {
        mm = v;
    });
    fGeneral.open();

    const fSky = gui.addFolder("Sky Controls");
    fSky.add(state.Sky, 'animate').name("Animate Sun");
    fSky.add(state.Sky, 'speed', 0.0, 0.2).name("Sun Speed");
    fSky.add(state.Sky, 'angle', 0.0, 6.28).name("Sun Angle").listen();
    fSky.add(state.Sky, 'radius', 10.0, 500.0).name("Sun Radius");
    fSky.add(state.Sky, 'sunZ', -500.0, 500.0).name("Sun Z");
    fSky.open();

    // initialize
    await initialize();

    // resize
    resize();

    // display
    display();

    window.addEventListener("resize", resize, false);
    // EVENT HANDLING
    // Adding keyboard and mouse event handlers
    window.addEventListener("keydown", keyDown, false);
    window.addEventListener("click", mouseDown, false);

    window.addEventListener("keyup", keyUp, false);

    // Adding this event only to the canvas
    canvas.addEventListener("mousemove", mouseMove, false);
    canvas.addEventListener("wheel", wheelMove, false);

}

function toggleFullScreen() {
    // Code
    var fullScreen_Element = document.fullscreenElement ||
        document.mozFullScreenElement ||
        document.webkitFullscreenElement ||
        document.msFullscreenElement ||
        null;

    if (fullScreen_Element == null) // If Not full Screen
    {
        if (canvas.requestFullscreen)
            canvas.requestFullscreen();
        else if (canvas.mozRequestFullScreen)
            canvas.mozRequestFullScreen();
        else if (canvas.webkitRequestFullscreen)
            canvas.webkitRequestFullscreen();
        else if (canvas.msRequestFullscreen)
            canvas.msRequestFullscreen();

        bFullScreen = true;
    }
    else {
        if (document.exitFullscreen)
            document.exitFullscreen();
        else if (document.mozExitFullScreen)
            document.mozExitFullScreen();
        else if (document.webkitExitFullscreen)
            document.webkitExitFullscreen();
        else if (document.msExitFullscreen)
            document.msExitFullscreen();

        bFullScreen = false;
    }
}

////////////////////////////////////////// OpenGLES
async function initialize() {
    // code
    gl = canvas.getContext("webgl2");
    if (!gl)
        console.error("Obtaining webgl2 context Failed\n");
    else
        console.log("Obtaining webgl2 context succeeded\n");

    defaultSampler = gl.createSampler();
    gl.samplerParameteri(defaultSampler, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
    gl.samplerParameteri(defaultSampler, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.samplerParameteri(defaultSampler, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.samplerParameteri(defaultSampler, gl.TEXTURE_WRAP_T, gl.REPEAT);

    // Initializing GLTFLoader
    glTFLoader = new MyMinimalGLTFLoader(gl);
    ////////////////////////////// initializing Object

    //await Promise.all([
    //    lightShapes.initialize(),
    //    // lightShapes.initialize(), // call more functions here

    //]);

    //await g3DModelsMap.get("boat").initialize('assets/model/test/Cog/Cog'); //make sure this model is unzipped
    await g3DModelsMap.get("churchInner").initialize('assets/model/test/church/church_inner/church_inner');
    await g3DModelsMap.get("churchOuter").initialize('assets/model/test/church/church_outer/churchOuter');
    await g3DModelsMap.get("car").initialize('assets/model/test/car/temp/car');
    await g3DModelsMap.get("manIdle").initialize('assets/model/test/LuciferIdle/LuciferBreathing');
    await g3DModelsMap.get("bedroom").initialize('assets/model/test/bedroom/bedroom'); //make sure this model is unzipped
    await g3DModelsMap.get("LuciferSitting").initialize('assets/model/test/LuciferSitting/LuciferSitting');
    await g3DModelsMap.get("Ring").initialize('assets/model/test/Ring/Ring');
    await g3DModelsMap.get("tuxedo").initialize('assets/model/test/tuxedo/tuxedo_on_hanger');
    await g3DModelsMap.get("LuciferStandingNormalDress").initialize('assets/model/test/LuciferStandingNormalDress/LuciferStandingNormalDress');
    await g3DModelsMap.get("LuciferStandingWithSuit").initialize('assets/model/test/LuciferStandingWithSuit/LuciferStandngWithSuit');

    const controlPoints4PtBz = [];
    controlPoints4PtBz.push(new vec3D(0.0, 0.0, 50.0));
    controlPoints4PtBz.push(new vec3D(30.0, 0.0, 25.0));
    controlPoints4PtBz.push(new vec3D(-50.0, 0.0, -25.0));
    controlPoints4PtBz.push(new vec3D(0.0, 0.0, -50.0));

    bezier.updateBezierInput(4, 0.001, controlPoints4PtBz);

    bezier.generateBezier();

    initializeLightning();
    initCloudEffect();
    initializeTornado();

    rainEffect.initializeRain();
    rainEffect.updateRainDimentions(100.0, 50, 100.0);
    fireEffect.initializeParticleEngine("assets/image/Fire/Fire.png", 20);



    gl.clearDepth(1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    // Disable blending by default (enable for clouds only)
    gl.disable(gl.BLEND);

    ////////// Initializing camera
    camera = new Camera(canvas.width, canvas.height, [0.0, 0.0, 10.0]);
    // Clear the screen by blue color
    gl.clearColor(0.0, 0.0, 0.0, 1.0); // blue

    perspectiveProjectionMatrix = mat4.create();

    initSceneManager();
    initMusic("song.mp3");
}

function initSceneManager() {

    var scene0 = new Scene0();
    var bedroom1 = new Bedroom1Scene();
    var bedroom2 = new Bedroom2Scene();
    var scene1 = new Scene1();
    var ghazalScene = new GhazalScene();
    var churchInnerScene = new ChurchInnerScene();
    var churchOuterScene = new ChurchOuterScene();
    var dofTestScene = new DOFTestScene();

    scene0.nextScene = bedroom1;
    bedroom1.nextScene = bedroom2;
    bedroom2.nextScene = scene1;
    scene1.nextScene = ghazalScene;
    ghazalScene.nextScene = churchInnerScene;
    churchInnerScene.nextScene = dofTestScene;
    dofTestScene.nextScene = churchOuterScene;
    churchOuterScene.nextScene = null;

    sceneManager.startWith(bedroom1);

}

function resize() {
    // code
    if (bFullScreen) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    else {
        canvas.width = canvas_original_width;
        canvas.height = canvas_original_height;
    }

    if (canvas.height == 0)
        canvas.height = 1;

    camera.updateResolution(canvas.width, canvas.height);

    gl.viewport(0, 0, canvas.width, canvas.height);

    // this is also updated in camera.js
    mat4.perspective(
        perspectiveProjectionMatrix,
        45.0,
        parseFloat(canvas.width) / parseFloat(canvas.height),
        1.0,
        1000.0);

    if (typeof resizeDOF === "function") {
        resizeDOF();
    }
}

function display(now) {
    globalTime = now;
    displayFPS(now);

    // code
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    modelMatrix = mat4.create();

    if (tryBezier === 1) {
        camEye.x = sceneOneCamEye[timer].x;
        camEye.y = sceneOneCamEye[timer].y;
        camEye.z = sceneOneCamEye[timer].z;

        camCen.x = sceneOneCamCenter[timer].x;
        camCen.y = sceneOneCamCenter[timer].y;
        camCen.z = sceneOneCamCenter[timer].z;

        mat4.lookAt(viewMatrix,
            [camEye.x, camEye.y, camEye.z],
            [camCen.x, camCen.y, camCen.z],
            [0.0, 1.0, 0.0]
        );
    }
    else {
        viewMatrix = camera.getViewMatrix();
    }
    pushMatrix(modelMatrix);

    sceneManager.render();

    modelMatrix = popMatrix();

    update();

    // Double Buffering emulation
    requestAnimationFrame(display, canvas);
}

function update() {
    sceneManager.update();
    if (tryBezier === 1) {
        if ((timer + 3) < sceneOneCamEye.length) {
            timer = timer + 1;
        }
        else {
            timer = 0;
        }
    }
}


////////////////////////////////////////// Event Handlers
// Keyboard handler
function keyDown(event) {
    // Code
    switch (event.keyCode) {
        case 70:
            toggleFullScreen();
            break;
        case 69:
            uninitialize();
            window.close(); // Not all browsers will follow this
            break;
        case 76:
            //lightShapes.isLight = !lightShapes.isLight;
            break;
        case 77:
            toggleMusic();
            break;
        case 78:
            tryBezier = 1;
            timer = 0;
            console.log("n Is Pressed, Disable Keyboard & mouse functions in Camera.js");
            break;
        case 79:
            mm = !mm;
            state.General.useMouse = mm;
            // Update the GUI display to reflect the key change
            for (let i in gui.__folders.Controls.__controllers) {
                if (gui.__folders.Controls.__controllers[i].property == 'useMouse') {
                    gui.__folders.Controls.__controllers[i].updateDisplay();
                }
            }
            break;
        case 66:
            sceneManager.skipCurrentScene();
            console.log("b Is Pressed, Skip Current Scene");
            break;
    }

    if (sceneManager) {
        sceneManager.handleInput(event);
    }

    switch (event.key) {
        case 'ArrowLeft':
            scaleX -= scaleIncrement;
            break;
        case 'ArrowRight':
            scaleX += scaleIncrement;
            break;
        case 'ArrowUp':
            scaleY += scaleIncrement;
            break;
        case 'ArrowDown':
            scaleY -= scaleIncrement;
            break;
        case '+':
            scaleZ += scaleIncrement;
            break;
        case '-':
            scaleZ -= scaleIncrement;
            break;
        case '8':
            objY += objIncrement;
            break;
        case '5':
            objY -= objIncrement;
            break;
        case '4':
            objX -= objIncrement;
            break;
        case '6':
            objX += objIncrement;
            break;
        case '7':
            objZ -= objIncrement;
            break;
        case '1':
            objZ += objIncrement;
            break;
    }

    // Passing key input to camera
    camera.keyboardInputs(event);

    // Printing values in p tag
    let printString = `objX = ${objX} objY = ${objY} objZ = ${objZ} <br> scaleX = ${scaleX} scaleY = ${scaleY} scaleZ = ${scaleZ}`
    document.getElementById("variableValues").innerHTML = printString;
}

// Detects ShiftKey up to decrease camera speed
function keyUp(event) {
    camera.inputOnKeyUp(event);
}

// Passing mouse input to camera
function mouseMove(event) {
    if (mm === true) {
     //   camera.mouseInputs(event);
    }
}

// Passing mouse input to camera
function wheelMove(event) {
    camera.mouseScroll(event);
}

// Mouse handler
function mouseDown() {
    // code 
}

function displayFPS(now) {
    now *= 0.001;                          // convert to seconds
    const deltaTime = now - then;          // compute time since last frame
    then = now;                            // remember time for next frame
    const fps = 1 / deltaTime;             // compute frames per second
    fpsElem.textContent = `${fps.toFixed(1)} FPS`;
}
////////////////////////////////////////// Uninitialize
function uninitialize() {
    // code
    //lightShapes.uninitialize();
    rainEffect.uninitializeRain();
    fireEffect.uninitializeParticleEngine();
    uninitializeLightning();
}
