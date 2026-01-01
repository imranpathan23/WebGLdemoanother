var canvas = null;
var gl = null;
var bFullScreen = false;
var canvas_original_width;
var canvas_original_height;

// --- CAMERA VARIABLES ---
var cameraPos = [0, 0, 3];
var cameraFront = [0, 0, -1];
var cameraUp = [0, 1, 0];

// Mouse State
var yaw = -90.0;
var pitch = 0.0;
var lastX = 0;
var lastY = 0;
var firstMouse = true;

// Skybox Variables
var skyboxShaderProgram = null;
var skyboxVao = null;
var skyboxTexture = null;
var uniformView = null;
var uniformProj = null;
var uniformSkybox = null;

let requestAnimationFrame =
window.requestAnimationFrame ||
window.webkitRequestAnimationFrame ||
window.mozRequestAnimationFrame ||
window.oRequestAnimationFrame ||
window.msRequestAnimationFrame;

function main() {
    canvas = document.getElementById("canvas");
    if (canvas == null) {
        console.log("Error | Canvas element can't be obtained\n");
        return;
    }

    canvas_original_width = canvas.width;
    canvas_original_height = canvas.height;

    // Center mouse tracking start point
    lastX = canvas.width / 2;
    lastY = canvas.height / 2;

    // Add Event Listeners
    window.addEventListener("keydown", onKeyDown, false);
    window.addEventListener("resize", resize, false);
    window.addEventListener("mousemove", onMouseMove, false); // Mouse Look

    initialize();
    resize();
    display();
}

// --- 1. KEYBOARD MOVEMENT (WASD) ---
function onKeyDown(event) {
    var speed = 0.15; // Movement speed
    var key = event.key.toLowerCase();

    switch(key) {
        case "f":
            toggleFullScreen();
            break;
        case "q":
            window.close();
            uninitialize();
            break;
        case "w": // Forward
            cameraPos = vec3Add(cameraPos, vec3Scale(cameraFront, speed));
            break;
        case "s": // Backward
            cameraPos = vec3Sub(cameraPos, vec3Scale(cameraFront, speed));
            console.log(cameraPos.z);
            break;
        case "a": // Strafe Left
            var right = vec3Normalize(vec3Cross(cameraFront, cameraUp));
            cameraPos = vec3Sub(cameraPos, vec3Scale(right, speed));
            break;
        case "d": // Strafe Right
            var right = vec3Normalize(vec3Cross(cameraFront, cameraUp));
            cameraPos = vec3Add(cameraPos, vec3Scale(right, speed));
            break;
    }
}

// --- 2. MOUSE LOOK LOGIC ---
function onMouseMove(event) {
    // Only capture mouse if user interacts (optional check)
    // For this demo, we assume always active

    var xpos = event.clientX;
    var ypos = event.clientY;

    if (firstMouse) {
        lastX = xpos;
        lastY = ypos;
        firstMouse = false;
    }

    var xoffset = xpos - lastX;
    var yoffset = lastY - ypos; // Reversed since Y-coordinates go from bottom to top
    lastX = xpos;
    lastY = ypos;

    var sensitivity = 0.1;
    xoffset *= sensitivity;
    yoffset *= sensitivity;

    yaw += xoffset;
    pitch += yoffset;

    // Constrain pitch (stop screen flip)
    if (pitch > 89.0) pitch = 89.0;
    if (pitch < -89.0) pitch = -89.0;

    // Calculate new Front vector
    var front = [];
    front[0] = Math.cos(degToRad(yaw)) * Math.cos(degToRad(pitch));
    front[1] = Math.sin(degToRad(pitch));
    front[2] = Math.sin(degToRad(yaw)) * Math.cos(degToRad(pitch));
    cameraFront = vec3Normalize(front);
}

function onMouseDown(event) {
    // Optional: Could use this to "lock" pointer if desired
    // canvas.requestPointerLock();
}

function resize(event) {
    if(bFullScreen) {
        canvas.height = window.innerHeight;
        canvas.width = window.innerWidth;
    } else {
        canvas.width = canvas_original_width;
        canvas.height = canvas_original_height;
    }
    if(gl) {
        gl.viewport(0, 0, canvas.width, canvas.height);
    }
}

function toggleFullScreen() {
    bFullScreen = !bFullScreen;
    if(!document.fullscreenElement) {
        canvas.requestFullscreen().catch(err => {
            console.log(`Error attempting to enable full-screen mode: ${err.message}`);
        });
    } else {
        document.exitFullscreen();
    }
}

function initialize() {
    gl = canvas.getContext("webgl2");
    if (gl == null) {
        console.log("Error | Not able to get gl-context.");
        return;
    }

    gl.viewportWidth = canvas.width;
    gl.viewportHeight = canvas.height;

    // Enable Depth Test
    gl.enable(gl.DEPTH_TEST);
    // Important for Skybox: pass if depth is Less or Equal to buffer
    gl.depthFunc(gl.LEQUAL);

    initSkyboxShader();
    initSkyboxBuffer();
    initSkyboxTexture();

    resize();
}

function display() {
    gl.clearColor(0.1, 0.1, 0.1, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (skyboxShaderProgram) {
        gl.useProgram(skyboxShaderProgram);

        // 1. Projection Matrix
        var projMat = Mat4.perspective(45 * (Math.PI / 180), canvas.width / canvas.height, 0.1, 100.0);

        // 2. View Matrix
        // We calculate the LookAt matrix based on Camera Position and Front
        var viewMat = Mat4.lookAt(cameraPos, vec3Add(cameraPos, cameraFront), cameraUp);

        // 3. Skybox Trick
        // We remove the translation part (column 4) so the skybox stays centered on the user
        // This gives the illusion of infinite distance.
        viewMat[12] = 0;
        viewMat[13] = 0;
        viewMat[14] = 0;

        gl.uniformMatrix4fv(uniformProj, false, projMat);
        gl.uniformMatrix4fv(uniformView, false, viewMat);

        // Bind Cubemap
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, skyboxTexture);
        gl.uniform1i(uniformSkybox, 0);

        // Draw
        gl.bindVertexArray(skyboxVao);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
        gl.bindVertexArray(null);

        gl.useProgram(null);
    }

    requestAnimationFrame(display, canvas);
}

function uninitialize() {
    if (skyboxShaderProgram) gl.deleteProgram(skyboxShaderProgram);
    if (skyboxVao) gl.deleteVertexArray(skyboxVao);
    if (skyboxTexture) gl.deleteTexture(skyboxTexture);
    gl = null;
}

// --- SHADERS & BUFFERS ---

function initSkyboxShader() {
    var vsSource = `#version 300 es
    layout (location = 0) in vec3 aPos;

    out vec3 TexCoords;

    uniform mat4 projection;
    uniform mat4 view;

    void main() {
        TexCoords = aPos;
        vec4 pos = projection * view * vec4(aPos, 1.0);
        // Set z to w so depth becomes 1.0 (max depth)
        gl_Position = pos.xyww;
    }`;

    var fsSource = `#version 300 es
    precision highp float;

    out vec4 FragColor;
    in vec3 TexCoords;

    uniform samplerCube skybox;

    void main() {
        FragColor = texture(skybox, TexCoords);
    }`;

    var vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, vsSource);
    gl.compileShader(vs);
    if(!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(vs));

    var fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSource);
    gl.compileShader(fs);
    if(!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(fs));

    skyboxShaderProgram = gl.createProgram();
    gl.attachShader(skyboxShaderProgram, vs);
    gl.attachShader(skyboxShaderProgram, fs);
    gl.linkProgram(skyboxShaderProgram);

    uniformProj = gl.getUniformLocation(skyboxShaderProgram, "projection");
    uniformView = gl.getUniformLocation(skyboxShaderProgram, "view");
    uniformSkybox = gl.getUniformLocation(skyboxShaderProgram, "skybox");
}

function initSkyboxBuffer() {
    var vertices = new Float32Array([
        -1.0,  1.0, -1.0, -1.0, -1.0, -1.0,  1.0, -1.0, -1.0,
        1.0, -1.0, -1.0,  1.0,  1.0, -1.0, -1.0,  1.0, -1.0,
        -1.0, -1.0,  1.0, -1.0, -1.0, -1.0, -1.0,  1.0, -1.0,
        -1.0,  1.0, -1.0, -1.0,  1.0,  1.0, -1.0, -1.0,  1.0,
        1.0, -1.0, -1.0,  1.0, -1.0,  1.0,  1.0,  1.0,  1.0,
        1.0,  1.0,  1.0,  1.0,  1.0, -1.0,  1.0, -1.0, -1.0,
        -1.0, -1.0,  1.0, -1.0,  1.0,  1.0,  1.0,  1.0,  1.0,
        1.0,  1.0,  1.0,  1.0, -1.0,  1.0, -1.0, -1.0,  1.0,
        -1.0,  1.0, -1.0,  1.0,  1.0, -1.0,  1.0,  1.0,  1.0,
        1.0,  1.0,  1.0, -1.0,  1.0,  1.0, -1.0,  1.0, -1.0,
        -1.0, -1.0, -1.0, -1.0, -1.0,  1.0,  1.0, -1.0, -1.0,
        1.0, -1.0, -1.0, -1.0, -1.0,  1.0,  1.0, -1.0,  1.0
    ]);

    skyboxVao = gl.createVertexArray();
    gl.bindVertexArray(skyboxVao);

    var vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);

    gl.bindVertexArray(null);
}

function initSkyboxTexture() {
    skyboxTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, skyboxTexture);

    // List 6 files. Make sure these exist!
    var faces = [
        { target: gl.TEXTURE_CUBE_MAP_POSITIVE_X, url: 'posx.jpg' },
        { target: gl.TEXTURE_CUBE_MAP_NEGATIVE_X, url: 'negx.jpg' },
        { target: gl.TEXTURE_CUBE_MAP_POSITIVE_Y, url: 'posy.jpg' },
        { target: gl.TEXTURE_CUBE_MAP_NEGATIVE_Y, url: 'negy.jpg' },
        { target: gl.TEXTURE_CUBE_MAP_POSITIVE_Z, url: 'posz.jpg' },
        { target: gl.TEXTURE_CUBE_MAP_NEGATIVE_Z, url: 'negz.jpg' }
    ];

    faces.forEach((face) => {
        gl.texImage2D(face.target, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));

        var img = new Image();
        img.src = face.url;
        img.onload = function() {
            gl.bindTexture(gl.TEXTURE_CUBE_MAP, skyboxTexture);
            gl.texImage2D(face.target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
        };
    });

    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
}

// --- MATH HELPERS ---

function degToRad(d) { return d * Math.PI / 180; }
function vec3Add(a, b) { return [a[0]+b[0], a[1]+b[1], a[2]+b[2]]; }
function vec3Sub(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function vec3Scale(a, s) { return [a[0]*s, a[1]*s, a[2]*s]; }
function vec3Cross(a, b) { return [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]]; }
function vec3Normalize(a) {
    var len = Math.sqrt(a[0]*a[0] + a[1]*a[1] + a[2]*a[2]);
    return len > 0 ? [a[0]/len, a[1]/len, a[2]/len] : [0,0,0];
}

const Mat4 = {
    perspective: function(fovy, aspect, near, far) {
        var out = new Float32Array(16);
        var f = 1.0 / Math.tan(fovy / 2);
        var nf = 1 / (near - far);
        out[0] = f / aspect;
        out[5] = f;
        out[10] = (far + near) * nf;
        out[11] = -1;
        out[14] = (2 * far * near) * nf;
        return out;
    },
    lookAt: function(eye, center, up) {
        var z0 = eye[0] - center[0], z1 = eye[1] - center[1], z2 = eye[2] - center[2];
        var len = 1 / Math.sqrt(z0 * z0 + z1 * z1 + z2 * z2);
        z0 *= len; z1 *= len; z2 *= len;
        var x0 = up[1] * z2 - up[2] * z1, x1 = up[2] * z0 - up[0] * z2, x2 = up[0] * z1 - up[1] * z0;
        len = Math.sqrt(x0 * x0 + x1 * x1 + x2 * x2);
        if (!len) { x0 = 0; x1 = 0; x2 = 0; } else { len = 1 / len; x0 *= len; x1 *= len; x2 *= len; }
        var y0 = z1 * x2 - z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1 - z1 * x0;
        len = Math.sqrt(y0 * y0 + y1 * y1 + y2 * y2);
        if (!len) { y0 = 0; y1 = 0; y2 = 0; } else { len = 1 / len; y0 *= len; y1 *= len; y2 *= len; }
        var out = new Float32Array(16);
        out[0] = x0; out[1] = y0; out[2] = z0; out[3] = 0;
        out[4] = x1; out[5] = y1; out[6] = z1; out[7] = 0;
        out[8] = x2; out[9] = y2; out[10] = z2; out[11] = 0;
        out[12] = -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2]);
        out[13] = -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2]);
        out[14] = -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]);
        out[15] = 1;
        return out;
    }
};
