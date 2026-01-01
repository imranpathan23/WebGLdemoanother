/**
 * ocean.js
 * Simplified Procedural Ocean Renderer
 */

// ==========================================
// 1. GLOBAL STATE (No Classes)
// ==========================================
var o_gl = null;
var o_N = 128;   // Resolution
var o_L = 100.0; // Size

// Simulation Arrays
var o_h0 = [];
var o_h0_conjugate = [];
var o_omega = [];

// Mesh Data
var o_vertices = null;
var o_normals = null;
var o_indices = null;
var o_indexCount = 0;

// WebGL Handles
var o_program = null;
var o_vao = null;
var o_vboPos = null;
var o_vboNorm = null;
var o_vboIdx = null;

// Uniform Locations
var o_loc = {};

// Default Material
var o_matAmbient = [0.0, 0.0, 0.0];
var o_matDiffuse = [0.098, 0.247, 0.149];
var o_matSpecular = [0.4, 0.4, 0.4];
var o_matShininess = 25.0;

// ==========================================
// 2. CORE FUNCTIONS
// ==========================================

function initOcean(glContext, resolution, size) {
    o_gl = glContext;
    o_N = 128;
    o_L = size || 100.0;

    // 1. Prepare Mesh & Math
    _oceanMakeGrid();
    _oceanGenerateSpectrum();

    // 2. Shaders
    _oceanInitShaders();

    // 3. Buffers
    o_vao = o_gl.createVertexArray();
    o_gl.bindVertexArray(o_vao);

    // Position Buffer
    o_vboPos = o_gl.createBuffer();
    o_gl.bindBuffer(o_gl.ARRAY_BUFFER, o_vboPos);
    o_gl.bufferData(o_gl.ARRAY_BUFFER, o_vertices, o_gl.DYNAMIC_DRAW);
    o_gl.vertexAttribPointer(0, 3, o_gl.FLOAT, false, 0, 0);
    o_gl.enableVertexAttribArray(0);

    // Normal Buffer
    o_vboNorm = o_gl.createBuffer();
    o_gl.bindBuffer(o_gl.ARRAY_BUFFER, o_vboNorm);
    o_gl.bufferData(o_gl.ARRAY_BUFFER, o_normals, o_gl.DYNAMIC_DRAW);
    o_gl.vertexAttribPointer(1, 3, o_gl.FLOAT, false, 0, 0);
    o_gl.enableVertexAttribArray(1);

    // Index Buffer
    o_vboIdx = o_gl.createBuffer();
    o_gl.bindBuffer(o_gl.ELEMENT_ARRAY_BUFFER, o_vboIdx);
    o_gl.bufferData(o_gl.ELEMENT_ARRAY_BUFFER, o_indices, o_gl.STATIC_DRAW);

    // Unbind
    o_gl.bindVertexArray(null);
    o_gl.bindBuffer(o_gl.ARRAY_BUFFER, null);

    console.log("Ocean Initialized (Simple Mode)");
}

function updateOcean(time) {
    if (!o_gl) return;

    // --- FFT Math Update ---
    var ht = [];
    for (var i = 0; i < o_N * o_N; i++) {
        var w = o_omega[i];
        var cos_wt = Math.cos(w * time);
        var sin_wt = Math.sin(w * time);

        var exp_iwt = new Complex(cos_wt, sin_wt);
        var exp_minus_iwt = new Complex(cos_wt, -sin_wt);

        var term1 = o_h0[i].mul(exp_iwt);
        var term2 = o_h0_conjugate[i].mul(exp_minus_iwt);

        ht.push(term1.add(term2));
    }

    var heightMap = ifft2d(ht, o_N);

    // --- Vertex Update ---
    var scale = 10.0;
    for (var i = 0; i < o_N * o_N; i++) {
        var h = heightMap[i].re * 8.0;
        var sign = ((Math.floor(i / o_N) + (i % o_N)) % 2 === 0) ? 1 : -1;
        o_vertices[i * 3 + 1] = h * sign * scale;
    }

    // --- Normal Calculation ---
    var gridSpacing = o_L / (o_N - 1);
    for (var z = 0; z < o_N; z++) {
        for (var x = 0; x < o_N; x++) {
            var idx = z * o_N + x;

            var xL = x > 0 ? x - 1 : x;
            var xR = x < o_N - 1 ? x + 1 : x;
            var zD = z > 0 ? z - 1 : z;
            var zU = z < o_N - 1 ? z + 1 : z;

            var hL = o_vertices[(z * o_N + xL) * 3 + 1];
            var hR = o_vertices[(z * o_N + xR) * 3 + 1];
            var hD = o_vertices[(zD * o_N + x) * 3 + 1];
            var hU = o_vertices[(zU * o_N + x) * 3 + 1];

            var dhdx = (hR - hL) / (gridSpacing * (xR - xL === 0 ? 1 : (xR - xL)));
            var dhdz = (hU - hD) / (gridSpacing * (zU - zD === 0 ? 1 : (zU - zD)));

            var nx = -dhdx;
            var ny = 1.0;
            var nz = -dhdz;
            var len = Math.sqrt(nx * nx + ny * ny + nz * nz);
            if (len > 0) { nx /= len; ny /= len; nz /= len; }

            o_normals[idx * 3 + 0] = nx;
            o_normals[idx * 3 + 1] = ny;
            o_normals[idx * 3 + 2] = nz;
        }
    }

    // --- GPU Upload ---
    o_gl.bindBuffer(o_gl.ARRAY_BUFFER, o_vboPos);
    o_gl.bufferSubData(o_gl.ARRAY_BUFFER, 0, o_vertices);

    o_gl.bindBuffer(o_gl.ARRAY_BUFFER, o_vboNorm);
    o_gl.bufferSubData(o_gl.ARRAY_BUFFER, 0, o_normals);

    o_gl.bindBuffer(o_gl.ARRAY_BUFFER, null);
}

function displayOcean(modelMatrix, viewMatrix, projMatrix) {
    if (!o_gl || !o_program) return;

    o_gl.useProgram(o_program);

    // Matrices
    o_gl.uniformMatrix4fv(o_loc.model, false, modelMatrix);
    o_gl.uniformMatrix4fv(o_loc.view, false, viewMatrix);
    o_gl.uniformMatrix4fv(o_loc.proj, false, projMatrix);

    // Material
    o_gl.uniform3fv(o_loc.ka, o_matAmbient);
    o_gl.uniform3fv(o_loc.kd, o_matDiffuse);
    o_gl.uniform3fv(o_loc.ks, o_matSpecular);
    o_gl.uniform1f(o_loc.shininess, o_matShininess);

    o_gl.bindVertexArray(o_vao);
    o_gl.drawElements(o_gl.TRIANGLES, o_indexCount, o_gl.UNSIGNED_SHORT, 0);
    o_gl.bindVertexArray(null);
    o_gl.useProgram(null);
}

// ==========================================
// 3. LIGHTING FUNCTIONS
// ==========================================

function oceanLightInit() {
    // Just sets default materials if needed, essentially a reset
    o_matAmbient = [0.0, 0.0, 0.0];
    o_matDiffuse = [0, 0.169, 0.059];
    o_matSpecular = [0.4, 0.4, 0.4];
    o_matShininess = 25.0;
}

function oceanLightDisplay(lightPos, ambient, diffuse, specular) {
    if (!o_gl || !o_program) return;

    o_gl.useProgram(o_program);

    // Enable Lighting Calculation
    o_gl.uniform1i(o_loc.lKey, 1);

    // Send Light Data
    o_gl.uniform4fv(o_loc.lightPos, lightPos);
    o_gl.uniform3fv(o_loc.la, ambient);
    o_gl.uniform3fv(o_loc.ld, diffuse);
    o_gl.uniform3fv(o_loc.ls, specular);
}

// ==========================================
// 4. PRIVATE HELPERS (Internal)
// ==========================================

function _oceanMakeGrid() {
    var vertices = [];
    var indices = [];

    for (var z = 0; z < o_N; z++) {
        for (var x = 0; x < o_N; x++) {
            var xPos = (x * o_L) / (o_N - 1) - o_L / 2;
            var zPos = (z * o_L) / (o_N - 1) - o_L / 2;
            vertices.push(xPos, 0.0, zPos);
        }
    }

    for (var z = 0; z < o_N - 1; z++) {
        for (var x = 0; x < o_N - 1; x++) {
            var topLeft = z * o_N + x;
            var topRight = topLeft + 1;
            var bottomLeft = (z + 1) * o_N + x;
            var bottomRight = bottomLeft + 1;
            indices.push(topLeft, bottomLeft, topRight);
            indices.push(topRight, bottomLeft, bottomRight);
        }
    }

    o_vertices = new Float32Array(vertices);
    o_normals = new Float32Array(vertices.length);
    o_indices = new Uint16Array(indices);
    o_indexCount = indices.length;
}

function _oceanGenerateSpectrum() {
    var g = 9.81;
    for (var z = 0; z < o_N; z++) {
        for (var x = 0; x < o_N; x++) {
            var kx = (2 * Math.PI * (x - o_N / 2)) / o_L;
            var kz = (2 * Math.PI * (z - o_N / 2)) / o_L;
            var k_len = Math.sqrt(kx * kx + kz * kz);
            if (k_len < 0.0001) k_len = 0.0001;

            var w = Math.sqrt(g * k_len);
            o_omega.push(w);

            var P = JONSWAP(w);
            var amplitude = 5.0 * Math.sqrt(P);

            var r1 = randomGaussian();
            var r2 = randomGaussian();
            o_h0.push(new Complex(r1 * amplitude, r2 * amplitude));

            var r3 = randomGaussian();
            var r4 = randomGaussian();
            o_h0_conjugate.push(new Complex(r3 * amplitude, r4 * amplitude));
        }
    }
}

function _oceanInitShaders() {
    var vsSource = `#version 300 es
    in vec4 aPosition;
    in vec3 aNormal;
    uniform mat4 uModelMatrix;
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;
    out vec4 out_eyeCoordinate;
    out vec3 out_transformedNormal;
    void main(void) {
        out_eyeCoordinate = uViewMatrix * uModelMatrix * aPosition;
        mat3 normalMatrix = mat3(uViewMatrix * uModelMatrix);
        out_transformedNormal = normalize(normalMatrix * aNormal);
        gl_Position = uProjectionMatrix * uViewMatrix * uModelMatrix * aPosition;
    }`;

    var fsSource = `#version 300 es
    precision highp float;
    in vec4 out_eyeCoordinate;
    in vec3 out_transformedNormal;
    uniform vec3 uLA; uniform vec3 uLD; uniform vec3 uLS; uniform vec4 uLightPosition;
    uniform vec3 uKA; uniform vec3 uKD; uniform vec3 uKS; uniform float uMaterialShininess;
    uniform int uLKeyIsPressed;
    out vec4 FragColor;
    void main(void) {
        vec3 phong_ads_Light;
        if (uLKeyIsPressed == 1) {
            vec3 normal = normalize(out_transformedNormal);
            vec3 viewerVector = normalize(-out_eyeCoordinate.xyz);
            vec3 lightDirection = normalize(vec3(uLightPosition - out_eyeCoordinate));
            float fresnel = pow(1.0 - max(dot(viewerVector, normal), 0.0), 3.0);
            fresnel = 0.02 + 0.98 * fresnel;
            vec3 ambientLight = uLA * uKA;
            float NdotL = max(dot(lightDirection, normal), 0.0);
            vec3 diffusedLight = uLD * uKD * NdotL * (1.0 - fresnel * 0.5);
            vec3 reflectionVector = reflect(-lightDirection, normal);
            float spec = pow(max(dot(reflectionVector, viewerVector), 0.0), uMaterialShininess);
            vec3 specularLight = uLS * uKS * spec * 2.0;
            vec3 skyColor = vec3(0.4, 0.6, 0.9);
            vec3 deepColor = vec3(0.0, 0.1, 0.3);
            vec3 envReflection = mix(deepColor, skyColor, fresnel);
            phong_ads_Light = ambientLight + diffusedLight + specularLight + envReflection * fresnel;
        } else {
            phong_ads_Light = vec3(0.0, 0.3, 0.5);
        }
        FragColor = vec4(phong_ads_Light, 1.0);
    }`;

    var vs = o_gl.createShader(o_gl.VERTEX_SHADER);
    o_gl.shaderSource(vs, vsSource);
    o_gl.compileShader(vs);
    if (!o_gl.getShaderParameter(vs, o_gl.COMPILE_STATUS)) { console.error(o_gl.getShaderInfoLog(vs)); return; }

    var fs = o_gl.createShader(o_gl.FRAGMENT_SHADER);
    o_gl.shaderSource(fs, fsSource);
    o_gl.compileShader(fs);
    if (!o_gl.getShaderParameter(fs, o_gl.COMPILE_STATUS)) { console.error(o_gl.getShaderInfoLog(fs)); return; }

    o_program = o_gl.createProgram();
    o_gl.attachShader(o_program, vs);
    o_gl.attachShader(o_program, fs);
    o_gl.bindAttribLocation(o_program, 0, "aPosition");
    o_gl.bindAttribLocation(o_program, 1, "aNormal");
    o_gl.linkProgram(o_program);

    if (!o_gl.getProgramParameter(o_program, o_gl.LINK_STATUS)) { console.error("Ocean Link Failed"); return; }

    var getLoc = function (name) { return o_gl.getUniformLocation(o_program, name); };
    o_loc = {
        model: getLoc("uModelMatrix"),
        view: getLoc("uViewMatrix"),
        proj: getLoc("uProjectionMatrix"),
        la: getLoc("uLA"), ld: getLoc("uLD"), ls: getLoc("uLS"),
        lightPos: getLoc("uLightPosition"),
        ka: getLoc("uKA"), kd: getLoc("uKD"), ks: getLoc("uKS"),
        shininess: getLoc("uMaterialShininess"),
        lKey: getLoc("uLKeyIsPressed")
    };
}

// ==========================================
// 5. MATH HELPERS (UNTOUCHED)
// ==========================================

function Complex(re, im) { this.re = re; this.im = im; }
Complex.prototype.add = function (other) { return new Complex(this.re + other.re, this.im + other.im); };
Complex.prototype.sub = function (other) { return new Complex(this.re - other.re, this.im - other.im); };
Complex.prototype.mul = function (other) { return new Complex(this.re * other.re - this.im * other.im, this.re * other.im + this.im * other.re); };
Complex.prototype.scale = function (s) { return new Complex(this.re * s, this.im * s); };
Complex.prototype.conjugate = function () { return new Complex(this.re, -this.im); };

function fft(x) {
    const N = x.length;
    if (N <= 1) return x;
    const even = [], odd = [];
    for (let i = 0; i < N; i++) { if (i % 2 === 0) even.push(x[i]); else odd.push(x[i]); }
    const evenFFT = fft(even);
    const oddFFT = fft(odd);
    const T = [];
    for (let k = 0; k < N / 2; k++) {
        const angle = -2 * Math.PI * k / N;
        const w = new Complex(Math.cos(angle), Math.sin(angle));
        T[k] = w.mul(oddFFT[k]);
    }
    const result = [];
    for (let k = 0; k < N / 2; k++) {
        result[k] = evenFFT[k].add(T[k]);
        result[k + N / 2] = evenFFT[k].sub(T[k]);
    }
    return result;
}

function ifft(x) {
    const N = x.length;
    const conjugateX = x.map(c => c.conjugate());
    const fftX = fft(conjugateX);
    return fftX.map(c => c.conjugate().scale(1 / N));
}

function ifft2d(input, N) {
    const rows = [];
    for (let i = 0; i < N; i++) {
        const row = [];
        for (let j = 0; j < N; j++) row.push(input[i * N + j]);
        rows.push(ifft(row));
    }
    const cols = [];
    for (let j = 0; j < N; j++) {
        const col = [];
        for (let i = 0; i < N; i++) col.push(rows[i][j]);
        cols.push(ifft(col));
    }
    const result = [];
    for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) result.push(cols[j][i]);
    }
    return result;
}

function JONSWAP(omega) {
    const g = 9.81;
    const alpha = 0.0081;
    const U10 = 10.0;
    const omega_p = 0.87 * g / U10;
    const gamma = 3.3;
    const sigma = omega <= omega_p ? 0.07 : 0.09;
    const r = Math.exp(-(Math.pow(omega - omega_p, 2)) / (2 * sigma * sigma * omega_p * omega_p));
    return (alpha * g * g / Math.pow(omega, 5)) * Math.exp(-1.25 * Math.pow(omega_p / omega, 4)) * Math.pow(gamma, r);
}

function randomGaussian() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}
