////////////////////////////////////////////////////////
// GPU OCEAN SIMULATION (FBO Ping-Pong / Chained)
////////////////////////////////////////////////////////

var canvas = null;
var gl = null;
var bFullScreen = false;
var canvas_original_width;
var canvas_original_height;
var requestAnimationFrame =
    window.requestAnimationFrame ||
    window.webkitRequestAnimationFrame ||
    window.mozRequestAnimationFrame ||
    window.oRequestAnimationFrame ||
    window.msRequestAnimationFrame;

// WebGL related Variables
const MyAttributes = {
    AMC_ATTRIBUTE_POSITION: 0,
    AMC_ATTRIBUTE_NORMAL: 1,
    AMC_ATTRIBUTE_TEXCOORD: 2
};

// Shader Programs
var renderProgram = null;   // Final rendering
var heightProgram = null;   // Generates height map
var normalProgram = null;   // Generates normal map

// Matrices
var modelMatrixUniform, viewMatrixUniform, projectionMatrixUniform;
var perspectiveProjectionMatrix;

// Lighting Uniforms (Render Program)
var laUniform, ldUniform, lsUniform, lightPositionUniform;
var kaUniform, kdUniform, ksUniform, materialShininessUniform;
var LKeyPressedUniform;
var bLightingEnabled = true;

// Texture Uniforms
var heightMapLocation, normalMapLocation;
var timeUniformHeight;

// Light Properties (Sunlight)
var lightAmbient = [0.15, 0.15, 0.2];
var lightDiffuse = [1.0, 0.95, 0.8];
var lightSpecular = [1.0, 1.0, 1.0];
var lightPosition = [50.0, 200.0, 0.0, 1.0];

// Material Properties (Ocean blue)
var materialAmbient = [0.0, 0.1, 0.2];
var materialDiffuse = [0.0, 0.3, 0.6];
var materialSpecular = [1.0, 1.0, 1.0];
var materialShininess = 250.0;

// Grid Mesh
var vao_grid = null;
var vbo_grid_position = null;
var vbo_grid_index = null;
var vbo_grid_texcoord = null;
var grid_index_count = 0;

// Quad Mesh (for FBO passes)
var vao_quad = null;

// FBOs and Textures
var heightFBO, heightTexture;
var normalFBO, normalTexture;
var fboSize = 512; // Resolution of simulation textures

// Ocean Physics Parameters
var numWaves = 60; // Number of waves to sum in shader
var waveData = []; // Flat array: [amp, freq, speed, dirX, dirY, 0, 0, 0]...

// Camera
var cameraPos = [0.0, 20.0, 120.0];
var cameraTarget = [0.0, 0.0, 0.0];
var cameraUp = [0.0, 1.0, 0.0];
var cameraSpeed = 5.0;

function main() {
    canvas = document.getElementById("canvas");
    if (canvas == null) {
        console.log("Error | Canvas element can't be obtained");
        return;
    }

    canvas_original_width = canvas.width;
    canvas_original_height = canvas.height;

    window.addEventListener("keydown", onKeyDown, false);
    window.addEventListener("resize", resize, false);

    initialize();
    resize();
    display();
}

function onKeyDown(event) {
    switch (event.keyCode) {
        case 70: // F
        case 102:
            toggleFullScreen();
            break;
        case 76: // L
        case 108:
            bLightingEnabled = !bLightingEnabled;
            break;
        case 81: // Q
        case 113:
            uninitialize();
            window.close();
            break;
        // Camera Controls
        case 87: cameraPos[2] -= cameraSpeed; cameraTarget[2] -= cameraSpeed; break; // W
        case 83: cameraPos[2] += cameraSpeed; cameraTarget[2] += cameraSpeed; break; // S
        case 65: cameraPos[0] -= cameraSpeed; cameraTarget[0] -= cameraSpeed; break; // A
        case 68: cameraPos[0] += cameraSpeed; cameraTarget[0] += cameraSpeed; break; // D
        case 69: cameraPos[1] += cameraSpeed; break; // E
        case 67: cameraPos[1] -= cameraSpeed; break; // C
    }
}

function toggleFullScreen() {
    var fullscreen_element = document.fullscreenElement || document.webkitFullscreenElement || null;
    if (fullscreen_element === null) {
        if (canvas.requestFullscreen) canvas.requestFullscreen();
        bFullScreen = true;
    } else {
        if (document.exitFullscreen) document.exitFullscreen();
        bFullScreen = false;
    }
}

// --- JONSWAP MATH HELPER ---
function JONSWAP(omega) {
    var g = 9.81;
    var alpha = 0.0081;
    var U10 = 20.0; // Slightly higher wind for visual effect
    var omega_p = 0.87 * g / U10;
    var gamma = 3.3;
    var sigma = omega <= omega_p ? 0.07 : 0.09;

    var r = Math.exp(-(Math.pow(omega - omega_p, 2)) / (2 * sigma * sigma * omega_p * omega_p));

    // Prevent division by zero
    if (omega === 0) return 0;

    var S = (alpha * g * g / Math.pow(omega, 5)) *
        Math.exp(-1.25 * Math.pow(omega_p / omega, 4)) *
        Math.pow(gamma, r);
    return S;
}

// Add a global variable for phase data if not already present
var wavePhaseData = [];

function initialize() {
    gl = canvas.getContext("webgl2");
    if (gl == null) {
        console.log("Error | WebGL2 Context not found.");
        return;
    }

    // Check for Floating Point Texture support
    if (!gl.getExtension("EXT_color_buffer_float")) {
        console.warn("Warning | EXT_color_buffer_float not supported.");
    }

    gl.viewport(0, 0, canvas.width, canvas.height);

    // 1. Setup Shaders
    initHeightShader();
    initNormalShader();
    initRenderShader();

    // 2. Setup Meshes
    initQuad();
    initGrid(256, 300.0);

    // 3. Setup FBOs
    initFBOs();

    // 4. Generate Wave Data (JONSWAP) with Dispersive Physics
    waveData = [];
    wavePhaseData = []; // Clear previous data

    var g = 1.81;
    for (var i = 0; i < numWaves; i++) {
        var step = 6.0 / numWaves; // Wider frequency range
        var omega = 0.9 + i * step; // Angular Frequency

        var S = JONSWAP(omega);
        var amplitude = Math.sqrt(2.0 * S * step) * 2.9;

        // Spread directions (-60 to +60 degrees) for chaotic water
        var angle = (Math.random() - 0.5) * 3.0;
        var dx = Math.cos(angle);
        var dy = Math.sin(angle);

        // Random Phase (0 to 2PI) - Crucial for "random" look
        var phase = Math.random() * 2.0 * Math.PI;

        waveData.push(amplitude);
        waveData.push(omega);
        waveData.push(dx);
        waveData.push(dy);

        wavePhaseData.push(phase);
    }

    // Upload Wave Data
    gl.useProgram(heightProgram);

    var waveLoc = gl.getUniformLocation(heightProgram, "uWaves");
    gl.uniform4fv(waveLoc, new Float32Array(waveData));

    // Upload Phase Data
    var phaseLoc = gl.getUniformLocation(heightProgram, "uPhases");
    gl.uniform1fv(phaseLoc, new Float32Array(wavePhaseData));

    gl.useProgram(null);

    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.0, 0.0, 0.2, 1.0);

    perspectiveProjectionMatrix = mat4.create();
}

function initFBOs() {
    // Determine supported format
    // If extension is active, use RGBA16F (High Precision), otherwise RGBA8 (Standard)
    var texType = gl.FLOAT;
    var internalFormat = gl.RGBA16F;

    // Check if we can actually render to float. If not, fallback to byte.
    // Note: getExtension was called in initialize(), but strictly speaking
    // we should check if it succeeded. A safe fallback pattern:
    if (!gl.getExtension("EXT_color_buffer_float")) {
        internalFormat = gl.RGBA8;
        texType = gl.UNSIGNED_BYTE;
    }

    // --- Height FBO ---
    heightFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, heightFBO);

    heightTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, heightTexture);

    // Use the determined format
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, fboSize, fboSize, 0, gl.RGBA, texType, null);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, heightTexture, 0);

    var status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
        console.error("Height FBO incomplete: " + status.toString(16));
    }

    // --- Normal FBO ---
    normalFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, normalFBO);

    normalTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, normalTexture);

    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, fboSize, fboSize, 0, gl.RGBA, texType, null);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, normalTexture, 0);

    status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
        console.error("Normal FBO incomplete: " + status.toString(16));
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function initHeightShader() {
    // VERTEX SHADER
    var vs = `#version 300 es
    layout(location = 0) in vec4 aPosition;
    layout(location = 2) in vec2 aTexCoord;

    out vec2 vTexCoord;
    void main() {
        vTexCoord = aTexCoord;
        gl_Position = aPosition;
    }`;

    // FRAGMENT SHADER
    var fs = `#version 300 es
    precision highp float;

    uniform float uTime;

    // x=Amp, y=Omega, z=DirX, w=DirY
    uniform vec4 uWaves[${numWaves}];

    // Separate array for phases
    uniform float uPhases[${numWaves}];

    in vec2 vTexCoord;
    out vec4 FragColor;

    void main() {
        // Map UV to World Coordinates (Scale 200m)
        vec2 pos = vTexCoord * 200.0;

        float height = 0.0;
        float gravity = 9.81;

        for(int i=0; i<${numWaves}; i++) {
            float amp = uWaves[i].x;
            float omega = uWaves[i].y;
            vec2 dir = uWaves[i].zw;
            float randomPhase = uPhases[i];

            // --- DISPERSION RELATION ---
            // In deep water: wavenumber k = omega^2 / g
            // This ensures waves travel at different speeds based on size.
            float k = (omega * omega) / gravity;

            // Wave Equation: A * cos(k * dot(dir, pos) - omega * time + phase)
            // The negative time term makes them move "forward" relative to direction
            float phase = k * dot(dir, pos) - omega * uTime + randomPhase;

            // Summation
            height += amp * cos(phase);
        }

        FragColor = vec4(height, 0.0, 0.0, 1.0);
    }`;

    heightProgram = createProgram(vs, fs);
}

function initNormalShader() {
    // VERTEX SHADER
    var vs = `#version 300 es
    layout(location = 0) in vec4 aPosition;
    layout(location = 2) in vec2 aTexCoord; // Explicitly use Loc 2

    out vec2 vTexCoord;
    void main() {
        vTexCoord = aTexCoord;
        gl_Position = aPosition;
    }`;

    // FRAGMENT SHADER
    var fs = `#version 300 es
    precision highp float;

    uniform sampler2D uHeightMap;
    in vec2 vTexCoord;
    out vec4 FragColor;

    void main() {
        float texelSize = 1.0 / ${fboSize}.0;

        // Finite Difference to get slope
        float hL = texture(uHeightMap, vTexCoord + vec2(-texelSize, 0.0)).r;
        float hR = texture(uHeightMap, vTexCoord + vec2(texelSize, 0.0)).r;
        float hD = texture(uHeightMap, vTexCoord + vec2(0.0, -texelSize)).r;
        float hU = texture(uHeightMap, vTexCoord + vec2(0.0, texelSize)).r;

        // Scale the normal strength (2.0 is a dampening factor)
        // If waves look too spiky, increase the '2.0' to '4.0' or '8.0'
        vec3 n;
        n.x = hL - hR;
        n.y = 2.0;
        n.z = hD - hU;

        FragColor = vec4(normalize(n), 1.0);
    }`;

    normalProgram = createProgram(vs, fs);
}

function initRenderShader() {
    // VERTEX SHADER
    var vs = `#version 300 es
    layout(location = 0) in vec4 aPosition;
    layout(location = 1) in vec3 aNormal;   // Explicitly use Loc 1 (unused but safe)
    layout(location = 2) in vec2 aTexCoord; // Explicitly use Loc 2

    uniform mat4 uModelMatrix;
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;

    uniform sampler2D uHeightMap;

    out vec4 out_eyeCoordinate;
    out vec2 vTexCoord;

    void main() {
        vTexCoord = aTexCoord;

        // Read displacement from texture
        float h = texture(uHeightMap, aTexCoord).r;

        vec4 pos = aPosition;
        pos.y += h; // Displace vertically

        out_eyeCoordinate = uViewMatrix * uModelMatrix * pos;
        gl_Position = uProjectionMatrix * out_eyeCoordinate;
    }`;

    // FRAGMENT SHADER
    var fs = `#version 300 es
    precision highp float;

    in vec4 out_eyeCoordinate;
    in vec2 vTexCoord;

    uniform sampler2D uNormalMap;

    uniform vec3 uLA, uLD, uLS;
    uniform vec4 uLightPosition;
    uniform vec3 uKA, uKD, uKS;
    uniform float uMaterialShininess;
    uniform int uLKeyIsPressed;

    out vec4 FragColor;

    void main() {
        // Read normal from texture
        vec3 normal = texture(uNormalMap, vTexCoord).rgb;

        vec3 lightDir = normalize(vec3(uLightPosition) - vec3(out_eyeCoordinate));
        vec3 viewDir = normalize(-out_eyeCoordinate.xyz);

        // Ambient
        vec3 ambient = uLA * uKA;

        // Diffuse
        float diff = max(dot(normal, lightDir), 0.0);
        vec3 diffuse = uLD * uKD * diff;

        // Specular
        vec3 reflectDir = reflect(-lightDir, normal);
        float spec = pow(max(dot(viewDir, reflectDir), 0.0), uMaterialShininess);
        vec3 specular = uLS * uKS * spec;

        vec3 finalColor;
        if(uLKeyIsPressed == 1) {
            finalColor = ambient + diffuse + specular;

            // Simple Fresnel approximation for color tint
            float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(viewDir, normal), 0.0), 5.0);

            // Mix deep ocean color with sky reflection
            vec3 deepColor = vec3(0.0, 0.05, 0.2);
            vec3 skyColor = vec3(0.6, 0.7, 0.9);

            // Add a bit of the calculated light to the water color
            vec3 waterColor = mix(deepColor, skyColor, fresnel * 0.5);

            finalColor += waterColor;
        } else {
            finalColor = vec3(1.0);
        }

        FragColor = vec4(finalColor, 1.0);
    }`;

    renderProgram = createProgram(vs, fs);

    // Get Uniform Locations (Same as before)
    modelMatrixUniform = gl.getUniformLocation(renderProgram, "uModelMatrix");
    viewMatrixUniform = gl.getUniformLocation(renderProgram, "uViewMatrix");
    projectionMatrixUniform = gl.getUniformLocation(renderProgram, "uProjectionMatrix");

    laUniform = gl.getUniformLocation(renderProgram, "uLA");
    ldUniform = gl.getUniformLocation(renderProgram, "uLD");
    lsUniform = gl.getUniformLocation(renderProgram, "uLS");
    lightPositionUniform = gl.getUniformLocation(renderProgram, "uLightPosition");

    kaUniform = gl.getUniformLocation(renderProgram, "uKA");
    kdUniform = gl.getUniformLocation(renderProgram, "uKD");
    ksUniform = gl.getUniformLocation(renderProgram, "uKS");
    materialShininessUniform = gl.getUniformLocation(renderProgram, "uMaterialShininess");
    LKeyPressedUniform = gl.getUniformLocation(renderProgram, "uLKeyIsPressed");

    heightMapLocation = gl.getUniformLocation(renderProgram, "uHeightMap");
    normalMapLocation = gl.getUniformLocation(renderProgram, "uNormalMap");
}

function createProgram(vsCode, fsCode) {
    var vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, vsCode);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
        console.log("VS Error: " + gl.getShaderInfoLog(vs));
        return null;
    }

    var fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsCode);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
        console.log("FS Error: " + gl.getShaderInfoLog(fs));
        return null;
    }

    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.log("Link Error: " + gl.getProgramInfoLog(prog));
        return null;
    }
    return prog;
}

function initQuad() {
    var vertices = new Float32Array([
        -1.0, 1.0, 0.0, 0.0, 1.0,
        -1.0, -1.0, 0.0, 0.0, 0.0,
        1.0, 1.0, 0.0, 1.0, 1.0,
        1.0, -1.0, 0.0, 1.0, 0.0
    ]);

    vao_quad = gl.createVertexArray();
    gl.bindVertexArray(vao_quad);

    var vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 5 * 4, 0);
    gl.enableVertexAttribArray(0);

    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 5 * 4, 3 * 4); // Use index 2 for texcoord
    gl.enableVertexAttribArray(2);

    gl.bindVertexArray(null);
}

function initGrid(N, L) {
    var vertices = [];
    var texCoords = [];
    var indices = [];

    for (var z = 0; z < N; z++) {
        for (var x = 0; x < N; x++) {
            var xPos = (x * L) / (N - 1) - L / 2;
            var zPos = (z * L) / (N - 1) - L / 2;
            vertices.push(xPos, 0.0, zPos);
            texCoords.push(x / (N - 1), z / (N - 1));
        }
    }

    for (var z = 0; z < N - 1; z++) {
        for (var x = 0; x < N - 1; x++) {
            var topLeft = z * N + x;
            var topRight = topLeft + 1;
            var bottomLeft = (z + 1) * N + x;
            var bottomRight = bottomLeft + 1;
            indices.push(topLeft, bottomLeft, topRight);
            indices.push(topRight, bottomLeft, bottomRight);
        }
    }

    grid_index_count = indices.length;

    vao_grid = gl.createVertexArray();
    gl.bindVertexArray(vao_grid);

    vbo_grid_position = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_grid_position);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.vertexAttribPointer(MyAttributes.AMC_ATTRIBUTE_POSITION, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(MyAttributes.AMC_ATTRIBUTE_POSITION);

    vbo_grid_texcoord = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_grid_texcoord);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(texCoords), gl.STATIC_DRAW);
    gl.vertexAttribPointer(MyAttributes.AMC_ATTRIBUTE_TEXCOORD, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(MyAttributes.AMC_ATTRIBUTE_TEXCOORD);

    vbo_grid_index = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, vbo_grid_index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    gl.bindVertexArray(null);
}

function resize() {
    if (bFullScreen) {
        canvas.height = window.innerHeight;
        canvas.width = window.innerWidth;
    } else {
        canvas.width = canvas_original_width;
        canvas.height = canvas_original_height;
    }
    if (gl) {
        // Note: For FBO we use fixed size, but for screen we use canvas size
        mat4.perspective(perspectiveProjectionMatrix, 45.0 * Math.PI / 180.0, parseFloat(canvas.width) / parseFloat(canvas.height), 0.1, 1000.0);
    }
}

var globalTime = 0.0;

function display() {
    globalTime += 0.01;

    // --- PASS 1: Generate Height Map ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, heightFBO);
    gl.viewport(0, 0, fboSize, fboSize);
    gl.useProgram(heightProgram);

    var timeLoc = gl.getUniformLocation(heightProgram, "uTime");
    gl.uniform1f(timeLoc, globalTime);

    gl.bindVertexArray(vao_quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // --- PASS 2: Generate Normal Map ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, normalFBO);
    // Keep viewport same
    gl.useProgram(normalProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, heightTexture);
    gl.uniform1i(gl.getUniformLocation(normalProgram, "uHeightMap"), 0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // --- PASS 3: Render Ocean Grid ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(renderProgram);

    var modelMatrix = mat4.create();
    var viewMatrix = mat4.create();
    mat4.lookAt(viewMatrix, cameraPos, cameraTarget, cameraUp);

    gl.uniformMatrix4fv(modelMatrixUniform, false, modelMatrix);
    gl.uniformMatrix4fv(viewMatrixUniform, false, viewMatrix);
    gl.uniformMatrix4fv(projectionMatrixUniform, false, perspectiveProjectionMatrix);

    // Bind Textures
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, heightTexture);
    gl.uniform1i(heightMapLocation, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, normalTexture);
    gl.uniform1i(normalMapLocation, 1);

    // Lighting
    gl.uniform3fv(laUniform, lightAmbient);
    gl.uniform3fv(ldUniform, lightDiffuse);
    gl.uniform3fv(lsUniform, lightSpecular);
    gl.uniform4fv(lightPositionUniform, lightPosition);
    gl.uniform3fv(kaUniform, materialAmbient);
    gl.uniform3fv(kdUniform, materialDiffuse);
    gl.uniform3fv(ksUniform, materialSpecular);
    gl.uniform1f(materialShininessUniform, materialShininess);
    gl.uniform1i(LKeyPressedUniform, bLightingEnabled ? 1 : 0);

    gl.bindVertexArray(vao_grid);
    gl.drawElements(gl.TRIANGLES, grid_index_count, gl.UNSIGNED_SHORT, 0);

    gl.bindVertexArray(null);
    gl.useProgram(null);

    requestAnimationFrame(display, canvas);
}

function uninitialize() {
    if (vao_grid) gl.deleteVertexArray(vao_grid);
    if (vao_quad) gl.deleteVertexArray(vao_quad);

    // ... basic cleanup ...
    if (heightFBO) gl.deleteFramebuffer(heightFBO);
    if (normalFBO) gl.deleteFramebuffer(normalFBO);
    if (heightTexture) gl.deleteTexture(heightTexture);
    if (normalTexture) gl.deleteTexture(normalTexture);

    if (gl) gl = null;
}
