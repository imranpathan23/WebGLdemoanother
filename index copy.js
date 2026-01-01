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
var lightShapes = new LightShapes();

var requestAnimationFrame = window.requestAnimationFrame || // SwapBuffer / glxSwapBuffer / 
    window.mozRequestAnimationFrame ||
    window.webkitRequestAnimationFrame ||
    window.oRequestAnimationFrame ||
    window.msRequestAnimationFrame;

var points = [[0.0, 0.0, 0.0], [0.0, 1.0, 0.0]];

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

    await Promise.all([
        lightShapes.initialize(),
        // lightShapes.initialize(), // call more functions here

    ]);

    gl.clearDepth(1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    ////////// Initializing camera
    camera = new Camera(canvas.width, canvas.height, [0.0, 0.0, 10.0]);
    // Clear the screen by blue color
    gl.clearColor(0.5, 0.5, 0.5, 1.0); // blue

    perspectiveProjectionMatrix = mat4.create();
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
        1000.0)
}

function display(now) {
    globalTime = now;
    displayFPS(now);

    // code
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    modelMatrix = mat4.create();
    viewMatrix = camera.getViewMatrix();

    ///////////////////////// Drawing objects

    pushMatrix(modelMatrix);
    {
        lightShapes.display();
    }
    modelMatrix = popMatrix();

    // Double Buffering emulation
    requestAnimationFrame(display, canvas);

    update();
}

function update() {
    lightShapes.update();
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
            lightShapes.isLight = !lightShapes.isLight;
            break;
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
    camera.mouseInputs(event);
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
    lightShapes.uninitialize();

}
