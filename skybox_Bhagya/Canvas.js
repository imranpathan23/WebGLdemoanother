/*
Face indices considered like below
0 means Front
1 means Right
2 -	Back
3 -	Left
4 -	Top
5 -	Bottom
*/


var canvas = null;
var context = null;
var bFullScreen = false;
var canvas;
var gl;
var shaderProgram;
var vao;
var vbo_texcoord_cube = 0;
var vbo_position_cube = 0;
var angleCube = 0.0;
var uMVPMatrix;
var uTextureSampler;
var texture_kundali;
var perspectiveMatrix = mat4.create();
var textures = {};

const SkyBoxAttributes =
{
    AMC_ATTRIBUTE_POSITION: 0,
    AMC_ATTRIBUTE_TEXCORDS: 1
};

function main() {
    //get canvas
    canvas = document.getElementById("CUBETEXTURE");
    if (!canvas == null) {
        console.log("\nCanvas element can not be obtained...\n");
    }
    else {
        console.log("\nCanvas element successfully obtained...\n");
    }


    //get 2D context from canvas

    gl = canvas.getContext("webgl");
    if (!gl) {
        console.log("\nContext element can not be obtained...\n");
    }
    else {
        console.log("\nContext element successfully obtained...\n");
    }

    //Tell the context to make canvas background color black


    resize();
    initShaders();
    initBuffers();
    //initTexture();

    // Load textures
    //texture_kundali = loadGLTexture("left.jpg");
    textures = {
        front: loadGLTexture("front.jpg"),
        back: loadGLTexture("back.jpg"),
        right: loadGLTexture("right.jpg"),
        left: loadGLTexture("left.jpg"),
        top: loadGLTexture("top.jpg"),
        bottom: loadGLTexture("bottom.jpg")
    };


    //if (texture_kundali == null) {
    //    console.log("Error in loadGLTexture() for file myTexture.bmp\n");
    //}
    //else {
    //    console.log("myTexture.png texture created successfully\n");
    //}


    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 1);

    requestAnimationFrame(render);

    //register our callback function as event listeners

    window.addEventListener("keydown", keyDown, false);
    window.addEventListener("click", mouseDown, false);
}



function keyDown(event) {
    //code
    switch (event.keyCode) {
        case 70: //F
        case 102: //f
            if (bFullScreen == false) {
                toggleFullScreen();
                drawText("Hello World ... !!!");

                bFullScreen = true;
            }
            else {
                toggleFullScreen();
                drawText("Hello World ... !!!");
                bFullScreen = false;
            }
            break;
    }
}


function mouseDown() {
    //code

}

function toggleFullScreen() {
    //code
    var fullscreen_element =
        document.fullscreenElement ||
        document.mozFullScreenElement ||
        document.webkitFullscreenElement ||
        document.msFullscreenElement ||
        null;

    if (fullscreen_element == null) {
        //Google chrome, Opera
        if (canvas.requestFullscreen)  // canvas.requestFullscreen is function pointer 
        {
            canvas.requestFullscreen();    // if true, means function pointer aahe - then call canvas.requestFullscreen()
        }
        //Mozilla firefox
        else if (canvas.mozRequestFullScreen) {
            canvas.mozRequestFullScreen();
        }
        //Safari
        else if (canvas.webkitRequestFullscreen) {
            canvas.webkitRequestFullscreen();
        }
        //Edge / internet explorer
        else if (canvas.msRequestFullscreen) {
            canvas.msRequestFullscreen();
        }
    }
    else {
        if (document.exitFullscreen) {
            document.exitFullscreen();
        }
        else if (document.mozExitFullScreen) {
            document.mozExitFullScreen();
        }
        else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        }
        else if (document.msExitFullscreen) {
            document.msExitFullscreen();
        }
    }
}


function drawText(text) {
    //code
    //To show the text centrally set context attributes accordingly
    context.textAlign = "center";   //this sets text horizontalyy
    context.textBaseline = "middle";

    //set Text font
    context.font = "48px sans-serif";
    context.fillStyle = "#00FF00"; //lime

    //set the text
    context.fillText(text, canvas.width / 2, canvas.height / 2);

}

window.onresize = resize;

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);

    mat4.perspective(
        perspectiveMatrix,
        45 * Math.PI / 180,
        canvas.width / canvas.height,
        0.1,
        100.0
    );
}

function initShaders() {
    const vsSource = `
        attribute vec4 aPosition;
        attribute vec2 aTexCoord;
        uniform mat4 uMVPMatrix;
        varying vec2 vTexCoord;
        void main(void) {
            gl_Position = uMVPMatrix * aPosition;
            vTexCoord = aTexCoord;
        }
    `;

    const fsSource = `
        precision mediump float;
        varying vec2 vTexCoord;
        uniform sampler2D uTextureSampler;
        void main(void) {
            gl_FragColor = texture2D(uTextureSampler, vTexCoord);
        }
    `;

    const vs = compileShader(gl.VERTEX_SHADER, vsSource);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);

    shaderProgram = gl.createProgram();
    gl.attachShader(shaderProgram, vs);
    gl.attachShader(shaderProgram, fs);

    gl.bindAttribLocation(shaderProgram, SkyBoxAttributes.AMC_ATTRIBUTE_POSITION, "aPosition");
    gl.bindAttribLocation(shaderProgram, SkyBoxAttributes.AMC_ATTRIBUTE_TEXCORDS, "aTexCoord");

    gl.linkProgram(shaderProgram);

    if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
        console.error("Shader link failed");
    }

    uMVPMatrix = gl.getUniformLocation(shaderProgram, "uMVPMatrix");
    uTextureSampler = gl.getUniformLocation(shaderProgram, "uTextureSampler");
}

function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(shader));
    }
    return shader;
}

function initBuffers() {
    const cubePositions = new Float32Array([
        // front
        1, 1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1,
        // right
        1, 1, -1, 1, 1, 1, 1, -1, 1, 1, -1, -1,
        // back
        1, 1, -1, -1, 1, -1, -1, -1, -1, 1, -1, -1,
        // left
        -1, 1, 1, -1, 1, -1, -1, -1, -1, -1, -1, 1,
        // top
        1, 1, -1, -1, 1, -1, -1, 1, 1, 1, 1, 1,
        // bottom
        1, -1, 1, -1, -1, 1, -1, -1, -1, 1, -1, -1
    ]);

    const cubeTexcoords = new Float32Array([
        1, 1, 0, 1, 0, 0, 1, 0,
        1, 1, 0, 1, 0, 0, 1, 0,
        1, 1, 0, 1, 0, 0, 1, 0,
        1, 1, 0, 1, 0, 0, 1, 0,
        1, 1, 0, 1, 0, 0, 1, 0,
        1, 1, 0, 1, 0, 0, 1, 0
    ]);

    vbo_position_cube = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_position_cube);
    gl.bufferData(gl.ARRAY_BUFFER, cubePositions, gl.STATIC_DRAW);

    vbo_texcoord_cube = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_texcoord_cube);
    gl.bufferData(gl.ARRAY_BUFFER, cubeTexcoords, gl.STATIC_DRAW);
}

function loadGLTexture(imageFileName) {
    // Code

    var tex = gl.createTexture();

    tex.image = new Image();
    tex.image.crossOrigin = "anonymous";
    tex.image.src = imageFileName;

    tex.image.onload = function ()      // Lambda / closure
    {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

        gl.bindTexture(gl.TEXTURE_2D, tex);

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex.image);

        gl.generateMipmap(gl.TEXTURE_2D);

        gl.bindTexture(gl.TEXTURE_2D, null);

    }

    return tex;
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(shaderProgram);

    let modelView = mat4.create();
    let rotation = mat4.create();
    let mvp = mat4.create();

    mat4.translate(modelView, modelView, [0, 0, -6]);
    mat4.scale(modelView, modelView, [0.7, 0.7, 0.7]);

    mat4.rotateX(rotation, rotation, angleCube);
    mat4.rotateY(rotation, rotation, angleCube);
    mat4.rotateZ(rotation, rotation, angleCube);

    mat4.multiply(modelView, modelView, rotation);
    mat4.multiply(mvp, perspectiveMatrix, modelView);

    gl.uniformMatrix4fv(uMVPMatrix, false, mvp);

    //gl.activeTexture(gl.TEXTURE0);
    //gl.bindTexture(gl.TEXTURE_2D, texture_kundali);
    //gl.uniform1i(uTextureSampler, 0);

    const faceTextures = [
        textures.front,   // front
        textures.right,   // right
        textures.back,    // back
        textures.left,    // left
        textures.top,     // top
        textures.bottom   // bottom
    ];

    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(uTextureSampler, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_position_cube);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);

    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_texcoord_cube);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(1);

    for (var i = 0; i < 6; i++) {
        gl.bindTexture(gl.TEXTURE_2D, faceTextures[i]);
        gl.drawArrays(gl.TRIANGLE_FAN, i * 4, 4);
    }

    angleCube -= 0.01;
    if (angleCube > Math.PI * 2) angleCube = 0;

    requestAnimationFrame(render);
}
