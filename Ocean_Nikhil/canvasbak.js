////////////////////////////////////////////////////////
////////////////////////////////////////////////////////
////////////////////////////////////////////////////////
////////////////////////////////////////////////////////
////////////////////////////////////////////////////////
// PAY ATTENtion to comments for math part.
// This code currently uses CPU my FBO Ping Pong version is still work in progress. So demo will run slow. if it does. Stop updating the ocean temporarily.
////////////////////////////////////////////////////////
////////////////////////////////////////////////////////
////////////////////////////////////////////////////////
////////////////////////////////////////////////////////
////////////////////////////////////////////////////////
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
const MyAttributes =
{
    AMC_ATTRIBUTE_POSITION: 0,
    AMC_ATTRIBUTE_NORMAL: 1
};

var shaderProgramObject = null;

// Delayed Declarative statements
var modelMatrixUniform;
var viewMatrixUniform;
var projectionMatrixUniform;
var perspectiveProjectionMatrix;

// Lighting Uniforms
var laUniform, ldUniform, lsUniform, lightPositionUniform;
var kaUniform, kdUniform, ksUniform, materialShininessUniform;
var LKeyPressedUniform;
var bLightingEnabled = true;

// Light Properties (Sunlight)
var lightAmbient = [0.15, 0.15, 0.2];
var lightDiffuse = [1.0, 0.95, 0.8]; // Warm sunlight
var lightSpecular = [1.0, 1.0, 1.0]; // Bright white specular
var lightPosition = [50.0, 200.0, 0.0, 1.0]; // Sun position (high above)

// Material Properties (Ocean blue)
var materialAmbient = [0.0, 0.1, 0.2];
var materialDiffuse = [0.0, 0.3, 0.6];
var materialSpecular = [1.0, 1.0, 1.0]; // Full white specular reflection
var materialShininess = 250.0; // Lower for wider sun glints

var vao_grid = null;
var vbo_grid_position = null;
var vbo_grid_normal = null;
var vbo_grid_index = null;
var grid_index_count = 0;
var ocean_normals = null; // Normals array

// Camera
var cameraPos = [0.0, 30.0, 150.0];
var cameraTarget = [0.0, 0.0, 0.0];
var cameraUp = [0.0, 1.0, 0.0];
var cameraSpeed = 5.0;

function main() {
    canvas = document.getElementById("canvas");
    if (canvas == null) {
        console.log("Error | Canvas element can't be obtained\n");
        return;
    }
    console.log("Info | Canvas element successfully obtained\n");
    console.log("Info | canvas width:", canvas.width, "canvas height:", canvas.height);

    canvas_original_width = canvas.width;
    canvas_original_height = canvas.height;

    window.addEventListener("keydown", onKeyDown, false);
    window.addEventListener("click", onMouseDown, false);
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
            console.log("Lighting: " + (bLightingEnabled ? "ON" : "OFF"));
            break;
        case 81: // Q
        case 113:
            uninitialize();
            window.close();
            break;
            // Camera Controls
        case 87: // W - Forward
            cameraPos[2] -= cameraSpeed;
            cameraTarget[2] -= cameraSpeed;
            break;
        case 83: // S - Backward
            cameraPos[2] += cameraSpeed;
            cameraTarget[2] += cameraSpeed;
            break;
        case 65: // A - Left
            cameraPos[0] -= cameraSpeed;
            cameraTarget[0] -= cameraSpeed;
            break;
        case 68: // D - Right
            cameraPos[0] += cameraSpeed;
            cameraTarget[0] += cameraSpeed;
            break;
        case 69: // E - Up
            cameraPos[1] += cameraSpeed;
            break;
        case 67: // C - Down
            cameraPos[1] -= cameraSpeed;
            break;
    }
}

function onMouseDown(event) {
}

function toggleFullScreen() {
    var fullscreen_element = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || null;
    if (fullscreen_element === null) {
        if (canvas.requestFullscreen) { canvas.requestFullscreen(); }
        else if (canvas.mozRequestFullScreen) { canvas.mozRequestFullScreen(); }
        else if (canvas.webkitRequestFullscreen) { canvas.webkitRequestFullscreen(); }
        else if (canvas.msRequestFullscreen) { canvas.msRequestFullscreen(); }
        bFullScreen = true;
    } else {
        if (document.exitFullscreen) { document.exitFullscreen(); }
        else if (document.mozCancelFullScreen) { document.mozCancelFullScreen(); }
        else if (document.webkitExitFullscreen) { document.webkitExitFullscreen(); }
        else if (document.msExitFullscreen) { document.msExitFullscreen(); }
        bFullScreen = false;
    }
}

// Mesh grid
// Mesh grid
function makeGrid(N, L) {
    var vertices = [];
    var indices = [];
    var texCoords = [];

    // Generate vertices
    for (var z = 0; z < N; z++) {
        for (var x = 0; x < N; x++) {
            var xPos = (x * L) / (N - 1) - L / 2;
            var zPos = (z * L) / (N - 1) - L / 2;
            vertices.push(xPos, 0.0, zPos);
            texCoords.push(x / (N - 1), z / (N - 1));
        }
    }

    // Generate indices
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

    return {
        vertices: new Float32Array(vertices),
        indices: new Uint16Array(indices),
        texCoords: new Float32Array(texCoords)
    };
}
// JONSWAP Spectrum
function JONSWAP(omega) {
    var g = 9.81; // Gravity
    var alpha = 0.0081; // Phillips constant
    var U10 = 10.0; // Wind speed at 10m
    var omega_p = 0.87 * g / U10; // Peak frequency
    var gamma = 3.3; // Peak enhancement factor
    var sigma = omega <= omega_p ? 0.07 : 0.09;

    var r = Math.exp(-(Math.pow(omega - omega_p, 2)) / (2 * sigma * sigma * omega_p * omega_p));

    var S = (alpha * g * g / Math.pow(omega, 5)) *
    Math.exp(-1.25 * Math.pow(omega_p / omega, 4)) *
    Math.pow(gamma, r);

    return S;
}

// Complex Number Helper
function Complex(re, im) {
    this.re = re;
    this.im = im;
}

Complex.prototype.add = function (other) {
    return new Complex(this.re + other.re, this.im + other.im);
};

Complex.prototype.sub = function (other) {
    return new Complex(this.re - other.re, this.im - other.im);
};

Complex.prototype.mul = function (other) {
    return new Complex(this.re * other.re - this.im * other.im, this.re * other.im + this.im * other.re);
};

Complex.prototype.scale = function (s) {
    return new Complex(this.re * s, this.im * s);
};

Complex.prototype.conjugate = function () {
    return new Complex(this.re, -this.im);
};

// FFT Algorithm (Cooley-Tukey)
function fft(x) {
    var N = x.length;
    if (N <= 1) return x;

    var even = [];
    var odd = [];
    for (var i = 0; i < N; i++) {
        if (i % 2 === 0) even.push(x[i]);
        else odd.push(x[i]);
    }

    var evenFFT = fft(even);
    var oddFFT = fft(odd);

    var T = [];
    for (var k = 0; k < N / 2; k++) {
        var angle = -2 * Math.PI * k / N;
        var w = new Complex(Math.cos(angle), Math.sin(angle));
        var t = w.mul(oddFFT[k]);
        T[k] = t;
    }

    var result = [];
    for (var k = 0; k < N / 2; k++) {
        result[k] = evenFFT[k].add(T[k]);
        result[k + N / 2] = evenFFT[k].sub(T[k]);
    }
    return result;
}

function ifft(x) {
    var N = x.length;
    var conjugateX = x.map(function (c) { return c.conjugate(); });
    var fftX = fft(conjugateX);
    var result = fftX.map(function (c) { return c.conjugate().scale(1 / N); });
    return result;
}

// 2D IFFT
function ifft2d(input, N) {
    var rows = [];
    for (var i = 0; i < N; i++) {
        var row = [];
        for (var j = 0; j < N; j++) {
            row.push(input[i * N + j]);
        }
        rows.push(ifft(row));
    }

    var cols = [];
    for (var j = 0; j < N; j++) {
        var col = [];
        for (var i = 0; i < N; i++) {
            col.push(rows[i][j]);
        }
        cols.push(ifft(col));
    }

    var result = [];
    for (var i = 0; i < N; i++) {
        for (var j = 0; j < N; j++) {
            result.push(cols[j][i]); // Transpose back
        }
    }
    return result;
}

// Ocean State
var oceanN = 128.0;
var oceanL = 100.0;
var h0 = []; // Initial spectrum
var h0_conjugate = []; // Conjugate of initial spectrum at -k
var omega = []; // Dispersion relation
var ocean_vertices = null; // Reference to grid vertices

function generateOcean() {
    h0 = [];
    h0_conjugate = [];
    omega = [];

    var g = 9.81;

    for (var z = 0; z < oceanN; z++) {
        for (var x = 0; x < oceanN; x++) {
            var n = z * oceanN + x;

            var kx = (2 * Math.PI * (x - oceanN / 2)) / oceanL;
            var kz = (2 * Math.PI * (z - oceanN / 2)) / oceanL;

            var k_len = Math.sqrt(kx * kx + kz * kz);
            if (k_len < 0.0001) k_len = 0.0001;

            var w = Math.sqrt(g * k_len);
            omega.push(w);

            var P = JONSWAP(w); // Using JONSWAP(omega) as approximation for P(k)
            // Note: JONSWAP is S(omega), conversion to P(k) is needed but for visual approximation:
            // P(k) ~ S(omega) * (d_omega / d_k) / k
            // For deep water w^2 = gk => 2w dw = g dk => dw/dk = g/2w
            // P(k) ~ S(w) * (g/2w) / k

            // Simplified amplitude generation
            // JONSWAP returns small values, scale them up significantly
            var amplitude = 5.0 * Math.sqrt(P);

            var r1 = randomGaussian();
            var r2 = randomGaussian();

            var h = new Complex(r1 * amplitude, r2 * amplitude);
            h0.push(h);

            // For h0(-k)*, we need to find index of -k
            // Since k ranges from -N/2 to N/2, -k corresponds to index (N-x, N-z) roughly
            // But here we just generate independent random phases for simplicity or symmetry if needed.
            // For realistic ocean, h(k, t) = h0(k) exp(iwt) + h0*(-k) exp(-iwt)
            // So we need h0*(-k). Let's just store a separate random state for the "negative" wave
            var r3 = randomGaussian();
            var r4 = randomGaussian();
            var h_conj = new Complex(r3 * amplitude, r4 * amplitude); // This should ideally be related to -k
            h0_conjugate.push(h_conj);
        }
    }
}

function updateOcean(t) {
    var ht = [];
    for (var i = 0; i < oceanN * oceanN; i++) {
        var w = omega[i];
        var cos_wt = Math.cos(w * t);
        var sin_wt = Math.sin(w * t);

        var exp_iwt = new Complex(cos_wt, sin_wt);
        var exp_minus_iwt = new Complex(cos_wt, -sin_wt);

        // h(k, t) = h0(k) * exp(i*w*t) + h0*(-k) * exp(-i*w*t)
        // Simplified: just rotating h0
        var term1 = h0[i].mul(exp_iwt);
        var term2 = h0_conjugate[i].mul(exp_minus_iwt);

        ht.push(term1.add(term2));
    }

    var heightMap = ifft2d(ht, oceanN);

    // Update vertices
    // We need to map the complex height map to real Y values
    // Due to FFT shift/layout, we might need to be careful with indices, but let's try direct mapping first

    // The grid generation loop was:
    // for (var z = 0; z < N; z++) ... for (var x = 0; x < N; x++) ...
    // vertices.push(xPos, 0.0, zPos);

    // We need to update the Y component (index 1, 4, 7...)
    // But vertices is a Float32Array [x, y, z, x, y, z...]

    // Also, FFT output might need scaling
    var scale = 10.0; // Increased scale

    for (var i = 0; i < oceanN * oceanN; i++) {
        var h = heightMap[i].re * 8.0; // Take real part

        // Sign flip might be needed for checkerboard pattern if FFT wasn't shifted
        var sign = ((Math.floor(i / oceanN) + (i % oceanN)) % 2 === 0) ? 1 : -1;

        ocean_vertices[i * 3 + 1] = h * sign * scale;
    }

    // Compute normals from height gradients
    var gridSpacing = oceanL / (oceanN - 1);
    for (var z = 0; z < oceanN; z++) {
        for (var x = 0; x < oceanN; x++) {
            var idx = z * oceanN + x;

            // Get neighboring heights (clamp to edges)
            var xL = x > 0 ? x - 1 : x;
            var xR = x < oceanN - 1 ? x + 1 : x;
            var zD = z > 0 ? z - 1 : z;
            var zU = z < oceanN - 1 ? z + 1 : z;

            var hL = ocean_vertices[(z * oceanN + xL) * 3 + 1];
            var hR = ocean_vertices[(z * oceanN + xR) * 3 + 1];
            var hD = ocean_vertices[(zD * oceanN + x) * 3 + 1];
            var hU = ocean_vertices[(zU * oceanN + x) * 3 + 1];

            // Gradient (finite differences)
            var dhdx = (hR - hL) / (gridSpacing * (xR - xL === 0 ? 1 : (xR - xL)));
            var dhdz = (hU - hD) / (gridSpacing * (zU - zD === 0 ? 1 : (zU - zD)));

            // Normal = normalize((-dhdx, 1.0, -dhdz))
            var nx = -dhdx;
            var ny = 1.0;
            var nz = -dhdz;
            var len = Math.sqrt(nx * nx + ny * ny + nz * nz);
            if (len > 0) {
                nx /= len;
                ny /= len;
                nz /= len;
            }

            ocean_normals[idx * 3 + 0] = nx;
            ocean_normals[idx * 3 + 1] = ny;
            ocean_normals[idx * 3 + 2] = nz;
        }
    }
}

// Random Gaussian (Box-Muller Transform)
function randomGaussian() {
    var u = 0, v = 0;
    while (u === 0) u = Math.random(); //Converting [0,1) to (0,1)
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}
//
// First do on CPU
//
// IFFT Shader
// Send Texture from frag to CPU and then CPU to next Shader.

function initialize() {
    gl = canvas.getContext("webgl2");
    if (gl == null) {
        console.log("Error | Not able to get gl-context.");
        return;
    }
    console.log("Info | WebGL2 Context found.");

    // Verification of Ocean Functions
    console.log("--- Ocean Simulation Verification ---");

    // Test Randomv
    console.log("Random Gaussian values:");
    for (var i = 0; i < 5; i++) console.log(randomGaussian());

    // Test JONSWAP
    console.log("JONSWAP values:");
    for (var i = 1; i <= 5; i++) console.log("Omega " + i + ": " + JONSWAP(i * 0.5));

    // Test makeGrid
    var N = 64;
    var L = 100.0;
    var grid = makeGrid(N, L);
    console.log("Grid generated with N=" + N + ", L=" + L);
    console.log("Vertices count: " + grid.vertices.length);
    console.log("Indices count: " + grid.indices.length);
    console.log("-------------------------------------");

    // Vertex Shader Source Code
    var vertexShaderSourceCode =
    "#version 300 es\n" +
    "in vec4 aPosition;\n" +
    "in vec3 aNormal;\n" +
    "uniform mat4 uModelMatrix;\n" +
    "uniform mat4 uViewMatrix;\n" +
    "uniform mat4 uProjectionMatrix;\n" +
    "out vec4 out_eyeCoordinate;\n" +
    "out vec3 out_transformedNormal;\n" +
    "void main(void)\n" +
    "{\n" +
    "  out_eyeCoordinate = uViewMatrix * uModelMatrix * aPosition;\n" +
    "  mat3 normalMatrix = mat3(uViewMatrix * uModelMatrix);\n" +
    "  out_transformedNormal = normalize(normalMatrix * aNormal);\n" +
    "  gl_Position = uProjectionMatrix * uViewMatrix * uModelMatrix * aPosition;\n" +
    "}\n";

    var vertexShaderObject = gl.createShader(gl.VERTEX_SHADER);

    gl.shaderSource(vertexShaderObject, vertexShaderSourceCode);
    gl.compileShader(vertexShaderObject);

    if (!gl.getShaderParameter(vertexShaderObject, gl.COMPILE_STATUS)) {
        var error = gl.getShaderInfoLog(vertexShaderObject);
        if (error.length > 0) {
            console.log("Vertex Shader Error: " + error);
            alert("Vertex Shader Error: " + error);
        }
        uninitialize();
    }
    else {
        console.log("Info | Vertex Shader Compilation Successful");
    }

    // Fragment Shader
    var fragmentShaderSourceCode =
    "#version 300 es\n" +
    "precision highp float;\n" +
    "in vec4 out_eyeCoordinate;\n" +
    "in vec3 out_transformedNormal;\n" +
    "uniform vec3 uLA;\n" +
    "uniform vec3 uLD;\n" +
    "uniform vec3 uLS;\n" +
    "uniform vec4 uLightPosition;\n" +
    "uniform vec3 uKA;\n" +
    "uniform vec3 uKD;\n" +
    "uniform vec3 uKS;\n" +
    "uniform float uMaterialShininess;\n" +
    "uniform int uLKeyIsPressed;\n" +
    "out vec4 FragColor;\n" +
    "void main(void)\n" +
    "{\n" +
    "  vec3 phong_ads_Light;\n" +
    "  if (uLKeyIsPressed == 1)\n" +
    "  {\n" +
    "    vec3 normal = normalize(out_transformedNormal);\n" +
    "    vec3 viewerVector = normalize(-out_eyeCoordinate.xyz);\n" +
    "    vec3 lightDirection = normalize(vec3(uLightPosition - out_eyeCoordinate));\n" +
    "    \n" +
    "    // Fresnel effect - more reflective at grazing angles\n" +
    "    float fresnel = pow(1.0 - max(dot(viewerVector, normal), 0.0), 3.0);\n" +
    "    fresnel = 0.02 + 0.98 * fresnel;\n" +
    "    \n" +
    "    // Ambient\n" +
    "    vec3 ambientLight = uLA * uKA;\n" +
    "    \n" +
    "    // Diffuse\n" +
    "    float NdotL = max(dot(lightDirection, normal), 0.0);\n" +
    "    vec3 diffusedLight = uLD * uKD * NdotL * (1.0 - fresnel * 0.5);\n" +
    "    \n" +
    "    // Specular - sun glints\n" +
    "    vec3 reflectionVector = reflect(-lightDirection, normal);\n" +
    "    float spec = pow(max(dot(reflectionVector, viewerVector), 0.0), uMaterialShininess);\n" +
    "    vec3 specularLight = uLS * uKS * spec * 2.0;\n" +
    "    \n" +
    "    // Environment reflection\n" +
    "    vec3 skyColor = vec3(0.4, 0.6, 0.9);\n" +
    "    vec3 deepColor = vec3(0.0, 0.1, 0.3);\n" +
    "    vec3 envReflection = mix(deepColor, skyColor, fresnel);\n" +
    "    \n" +
    "    // Combine\n" +
    "    phong_ads_Light = ambientLight + diffusedLight + specularLight + envReflection * fresnel;\n" +
    "  }\n" +
    "  else\n" +
    "  {\n" +
    "    phong_ads_Light = vec3(0.0, 0.3, 0.5);\n" +
    "  }\n" +
    "  FragColor = vec4(phong_ads_Light, 1.0);\n" +
    "}\n";

    var fragmentShaderObject = gl.createShader(gl.FRAGMENT_SHADER);

    gl.shaderSource(fragmentShaderObject, fragmentShaderSourceCode);
    gl.compileShader(fragmentShaderObject);

    if (!gl.getShaderParameter(fragmentShaderObject, gl.COMPILE_STATUS)) {
        var error = gl.getShaderInfoLog(fragmentShaderObject);
        if (error.length > 0) {
            console.log("Fragment Shader Error: " + error);
            alert("Fragment Shader Error: " + error);
        }
        uninitialize();
    }
    else {
        console.log("Info | Fragment Shader Compilation successful");
    }

    // Shader Program
    shaderProgramObject = gl.createProgram();
    gl.attachShader(shaderProgramObject, vertexShaderObject);
    gl.attachShader(shaderProgramObject, fragmentShaderObject);
    gl.bindAttribLocation(shaderProgramObject, MyAttributes.AMC_ATTRIBUTE_POSITION, "aPosition");
    gl.bindAttribLocation(shaderProgramObject, MyAttributes.AMC_ATTRIBUTE_NORMAL, "aNormal");
    gl.linkProgram(shaderProgramObject);

    if (!gl.getProgramParameter(shaderProgramObject, gl.LINK_STATUS)) {
        var error = gl.getProgramInfoLog(shaderProgramObject);
        console.log("Shader Linking failed");
        uninitialize();
    }
    console.log("Shader Linking succeded");

    // Get uniform locations
    modelMatrixUniform = gl.getUniformLocation(shaderProgramObject, "uModelMatrix");
    viewMatrixUniform = gl.getUniformLocation(shaderProgramObject, "uViewMatrix");
    projectionMatrixUniform = gl.getUniformLocation(shaderProgramObject, "uProjectionMatrix");

    laUniform = gl.getUniformLocation(shaderProgramObject, "uLA");
    ldUniform = gl.getUniformLocation(shaderProgramObject, "uLD");
    lsUniform = gl.getUniformLocation(shaderProgramObject, "uLS");
    lightPositionUniform = gl.getUniformLocation(shaderProgramObject, "uLightPosition");

    kaUniform = gl.getUniformLocation(shaderProgramObject, "uKA");
    kdUniform = gl.getUniformLocation(shaderProgramObject, "uKD");
    ksUniform = gl.getUniformLocation(shaderProgramObject, "uKS");
    materialShininessUniform = gl.getUniformLocation(shaderProgramObject, "uMaterialShininess");

    LKeyPressedUniform = gl.getUniformLocation(shaderProgramObject, "uLKeyIsPressed");

    // Grid Generation
    var N = oceanN; // Use global oceanN
    var L = oceanL; // Use global oceanL
    var grid = makeGrid(N, L);
    grid_index_count = grid.indices.length;
    ocean_vertices = grid.vertices; // Store reference
    ocean_normals = new Float32Array(oceanN * oceanN * 3); // Initialize normals array

    generateOcean(); // Initialize ocean spectrum

    console.log("Grid generated with N=" + N + ", L=" + L);
    console.log("Vertices count: " + grid.vertices.length);
    console.log("Indices count: " + grid.indices.length);

    // VAO Grid
    vao_grid = gl.createVertexArray();
    gl.bindVertexArray(vao_grid);

    // VBO Grid Position
    vbo_grid_position = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_grid_position);
    gl.bufferData(gl.ARRAY_BUFFER, grid.vertices, gl.DYNAMIC_DRAW); // Changed to DYNAMIC_DRAW
    gl.vertexAttribPointer(MyAttributes.AMC_ATTRIBUTE_POSITION, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(MyAttributes.AMC_ATTRIBUTE_POSITION);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    // VBO Grid Normal
    vbo_grid_normal = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_grid_normal);
    gl.bufferData(gl.ARRAY_BUFFER, ocean_normals, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(MyAttributes.AMC_ATTRIBUTE_NORMAL, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(MyAttributes.AMC_ATTRIBUTE_NORMAL);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    // VBO Grid Index
    vbo_grid_index = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, vbo_grid_index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, grid.indices, gl.STATIC_DRAW);

    // Unbind VAO (Note: ELEMENT_ARRAY_BUFFER is part of VAO state, so unbind VAO first)
    gl.bindVertexArray(null);
    // Unbind IBO after VAO (just to be safe/clean, though strictly binding null to ELEMENT_ARRAY_BUFFER affects global state if no VAO is bound, but here we want to ensure we don't accidentally modify the VAO's IBO later if we were to bind another buffer while this VAO was active. Actually, for IBO, it sticks to the VAO. So unbinding VAO is enough.)

    gl.clearDepth(1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    gl.clearColor(0.0, 0.0, 0.2, 1.0); // Dark Blue Ocean Color

    perspectiveProjectionMatrix = mat4.create();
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
        gl.viewport(0, 0, canvas.width, canvas.height);
        mat4.perspective(perspectiveProjectionMatrix, 45.0 * Math.PI / 180.0, parseFloat(canvas.width) / parseFloat(canvas.height), 0.1, 1000.0);
    }
}

function display() {
    update(); // Update before rendering

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(shaderProgramObject);

    var modelMatrix = mat4.create();
    var viewMatrix = mat4.create();

    // Camera lookAt
    mat4.lookAt(viewMatrix, cameraPos, cameraTarget, cameraUp);

    // Pass matrices
    gl.uniformMatrix4fv(modelMatrixUniform, false, modelMatrix);
    gl.uniformMatrix4fv(viewMatrixUniform, false, viewMatrix);
    gl.uniformMatrix4fv(projectionMatrixUniform, false, perspectiveProjectionMatrix);

    // Pass lighting uniforms
    if (bLightingEnabled) {
        gl.uniform3fv(laUniform, lightAmbient);
        gl.uniform3fv(ldUniform, lightDiffuse);
        gl.uniform3fv(lsUniform, lightSpecular);
        gl.uniform4fv(lightPositionUniform, lightPosition);
        gl.uniform3fv(kaUniform, materialAmbient);
        gl.uniform3fv(kdUniform, materialDiffuse);
        gl.uniform3fv(ksUniform, materialSpecular);
        gl.uniform1f(materialShininessUniform, materialShininess);
        gl.uniform1i(LKeyPressedUniform, 1);
    } else {
        gl.uniform1i(LKeyPressedUniform, 0);
    }

    gl.bindVertexArray(vao_grid);

    gl.drawElements(gl.TRIANGLES, grid_index_count, gl.UNSIGNED_SHORT, 0);

    gl.bindVertexArray(null);
    gl.useProgram(null);
    requestAnimationFrame(display, canvas);
}

var time = 0.0;
function update() {
    time += 0.0016; // ~60fps dt
    updateOcean(time);

    // Update Position VBO
    if (vbo_grid_position) {
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo_grid_position);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ocean_vertices);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }

    // Update Normal VBO
    if (vbo_grid_normal) {
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo_grid_normal);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ocean_normals);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }
}

function uninitialize() {
    if (vbo_grid_position) {
        gl.deleteBuffer(vbo_grid_position);
        vbo_grid_position = null;
    }
    if (vbo_grid_normal) {
        gl.deleteBuffer(vbo_grid_normal);
        vbo_grid_normal = null;
    }
    if (vbo_grid_index) {
        gl.deleteBuffer(vbo_grid_index);
        vbo_grid_index = null;
    }
    if (vao_grid) {
        gl.deleteVertexArray(vao_grid);
        vao_grid = null;
    }

    if (shaderProgramObject) {
        gl.useProgram(shaderProgramObject);
        var shaderObjects = gl.getAttachedShaders(shaderProgramObject);
        if (shaderObjects && shaderObjects.length > 0) {
            for (let i = 0; i < shaderObjects.length; i++) {
                gl.detachShader(shaderProgramObject, shaderObjects[i]);
                gl.deleteShader(shaderObjects[i]);
            }
        }
        gl.useProgram(null);
        gl.deleteProgram(shaderProgramObject);
        shaderProgramObject = null;
    }

    if (gl) {
        gl = null;
    }
}
