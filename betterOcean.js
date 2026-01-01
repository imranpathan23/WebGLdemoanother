/**
 * betterOcean.js
 * Ported from Ocean_Nikhil/canvas.js
 */

var bo_gl = null;
var bo_renderProgram = null;   // Final rendering
var bo_heightProgram = null;   // Generates height map
var bo_normalProgram = null;   // Generates normal map

// Matrices
var bo_modelMatrixUniform, bo_viewMatrixUniform, bo_projectionMatrixUniform;

// Lighting Uniforms (Render Program)
var bo_laUniform, bo_ldUniform, bo_lsUniform, bo_lightPositionUniform;
var bo_kaUniform, bo_kdUniform, bo_ksUniform, bo_materialShininessUniform;
var bo_LKeyPressedUniform;
var bo_cameraPosUniform;
var bo_skydomeLocation;
var bo_bLightingEnabled = true; // Controlled via uniform if needed

// Texture Uniforms
var bo_heightMapLocation, bo_normalMapLocation;
var bo_timeUniformHeight;

// Light Properties (Sunlight) - Exposed to GUI
var bo_lightAmbient = [0.15, 0.15, 0.2];
var bo_lightDiffuse = [1.0, 0.95, 0.8];
var bo_lightSpecular = [1.0, 1.0, 1.0];
var bo_lightPosition = [50.0, 200.0, 0.0, 1.0];

// Material Properties (Ocean blue) - Exposed to GUI
var bo_materialAmbient = [0.0, 0.1, 0.2];
var bo_materialDiffuse = [0.0, 0.3, 0.6];
var bo_materialSpecular = [1.0, 1.0, 1.0];
var bo_materialShininess = 250.0;

// Grid Mesh
var bo_vao_grid = null;
var bo_vbo_grid_position = null;
var bo_vbo_grid_index = null;
var bo_vbo_grid_texcoord = null;
var bo_grid_index_count = 0;

// Quad Mesh (for FBO passes)
var bo_vao_quad = null;

// FBOs and Textures
var bo_heightFBO, bo_heightTexture;
var bo_normalFBO, bo_normalTexture;
var bo_fboSize = 1024; // Resolution of simulation textures

// Ocean Physics Parameters
var bo_numWaves = 1000; // Number of waves to sum in shader
var bo_waveData = []; // Flat array: [amp, freq, speed, dirX, dirY, 0, 0, 0]...
var bo_wavePhaseData = [];

// JONSWAP Physics Parameters (Exposed)
var bo_gravity = 9.81;
var bo_windSpeed = 20.0;
var bo_phillipsConstant = 0.0081; // Alpha
var bo_peakEnhancement = 3.3;     // Gamma

// --- JONSWAP MATH HELPER ---
function bo_JONSWAP(omega) {
    var omega_p = 0.87 * bo_gravity / bo_windSpeed;
    var sigma = omega <= omega_p ? 0.07 : 0.09;

    var r = Math.exp(-(Math.pow(omega - omega_p, 2)) / (2 * sigma * sigma * omega_p * omega_p));

    // Prevent division by zero
    if (omega === 0) return 0;

    var S = (bo_phillipsConstant * bo_gravity * bo_gravity / Math.pow(omega, 5)) *
        Math.exp(-1.25 * Math.pow(omega_p / omega, 4)) *
        Math.pow(bo_peakEnhancement, r);
    return S;
}

function initBetterOcean(glContext) {
    bo_gl = glContext;
    if (!bo_gl) {
        console.error("Error | WebGL2 Context not found in initBetterOcean.");
        return;
    }

    // Check for Floating Point Texture support
    if (!bo_gl.getExtension("EXT_color_buffer_float")) {
        console.warn("Warning | EXT_color_buffer_float not supported.");
    }

    console.log("[BetterOcean] Initializing...");

    // 1. Setup Shaders
    console.log("[BetterOcean] Setting up shaders...");
    bo_initHeightShader();
    if (!bo_heightProgram) { console.error("[BetterOcean] Height shader failed!"); return; }

    bo_initNormalShader();
    if (!bo_normalProgram) { console.error("[BetterOcean] Normal shader failed!"); return; }

    bo_initRenderShader();
    if (!bo_renderProgram) { console.error("[BetterOcean] Render shader failed!"); return; }

    console.log("[BetterOcean] Shaders compiled successfully");

    // 2. Setup Meshes
    console.log("[BetterOcean] Setting up meshes...");
    bo_initQuad();
    bo_initGrid(256, 300.0);

    // 3. Setup FBOs
    console.log("[BetterOcean] Setting up FBOs...");
    bo_initFBOs();

    // 4. Generate Wave Data
    console.log("[BetterOcean] Generating waves...");
    bo_generateWaves();

    console.log("[BetterOcean] Initialization complete!");
}

function bo_generateWaves() {
    if (!bo_gl || !bo_heightProgram) return;

    bo_waveData = [];
    bo_wavePhaseData = []; // Clear previous data

    for (var i = 0; i < bo_numWaves; i++) {
        var step = 6.0 / bo_numWaves; // Wider frequency range
        var omega = 0.9 + i * step; // Angular Frequency

        var S = bo_JONSWAP(omega);
        var amplitude = Math.sqrt(2.0 * S * step) * 2.9;

        // Spread directions (-60 to +60 degrees) for chaotic water
        var angle = (Math.random() - 0.5) * 3.0;
        var dx = Math.cos(angle);
        var dy = Math.sin(angle);

        // Random Phase (0 to 2PI) - Crucial for "random" look
        var phase = Math.random() * 2.0 * Math.PI;

        bo_waveData.push(amplitude);
        bo_waveData.push(omega);
        bo_waveData.push(dx);
        bo_waveData.push(dy);

        bo_wavePhaseData.push(phase);
    }

    // Upload Wave Data
    bo_gl.useProgram(bo_heightProgram);

    var waveLoc = bo_gl.getUniformLocation(bo_heightProgram, "uWaves");
    bo_gl.uniform4fv(waveLoc, new Float32Array(bo_waveData));

    // Upload Phase Data
    var phaseLoc = bo_gl.getUniformLocation(bo_heightProgram, "uPhases");
    bo_gl.uniform1fv(phaseLoc, new Float32Array(bo_wavePhaseData));

    bo_gl.useProgram(null);
}

function bo_initFBOs() {
    var texType = bo_gl.FLOAT;
    var internalFormat = bo_gl.RGBA16F;

    if (!bo_gl.getExtension("EXT_color_buffer_float")) {
        internalFormat = bo_gl.RGBA8;
        texType = bo_gl.UNSIGNED_BYTE;
    }

    // --- Height FBO ---
    bo_heightFBO = bo_gl.createFramebuffer();
    bo_gl.bindFramebuffer(bo_gl.FRAMEBUFFER, bo_heightFBO);

    bo_heightTexture = bo_gl.createTexture();
    bo_gl.bindTexture(bo_gl.TEXTURE_2D, bo_heightTexture);

    bo_gl.texImage2D(bo_gl.TEXTURE_2D, 0, internalFormat, bo_fboSize, bo_fboSize, 0, bo_gl.RGBA, texType, null);

    bo_gl.texParameteri(bo_gl.TEXTURE_2D, bo_gl.TEXTURE_MIN_FILTER, bo_gl.LINEAR);
    bo_gl.texParameteri(bo_gl.TEXTURE_2D, bo_gl.TEXTURE_MAG_FILTER, bo_gl.LINEAR);
    bo_gl.texParameteri(bo_gl.TEXTURE_2D, bo_gl.TEXTURE_WRAP_S, bo_gl.CLAMP_TO_EDGE);
    bo_gl.texParameteri(bo_gl.TEXTURE_2D, bo_gl.TEXTURE_WRAP_T, bo_gl.CLAMP_TO_EDGE);

    bo_gl.framebufferTexture2D(bo_gl.FRAMEBUFFER, bo_gl.COLOR_ATTACHMENT0, bo_gl.TEXTURE_2D, bo_heightTexture, 0);

    var status = bo_gl.checkFramebufferStatus(bo_gl.FRAMEBUFFER);
    if (status !== bo_gl.FRAMEBUFFER_COMPLETE) {
        console.error("Height FBO incomplete: " + status.toString(16));
    }

    // --- Normal FBO ---
    bo_normalFBO = bo_gl.createFramebuffer();
    bo_gl.bindFramebuffer(bo_gl.FRAMEBUFFER, bo_normalFBO);

    bo_normalTexture = bo_gl.createTexture();
    bo_gl.bindTexture(bo_gl.TEXTURE_2D, bo_normalTexture);

    bo_gl.texImage2D(bo_gl.TEXTURE_2D, 0, internalFormat, bo_fboSize, bo_fboSize, 0, bo_gl.RGBA, texType, null);

    bo_gl.texParameteri(bo_gl.TEXTURE_2D, bo_gl.TEXTURE_MIN_FILTER, bo_gl.LINEAR);
    bo_gl.texParameteri(bo_gl.TEXTURE_2D, bo_gl.TEXTURE_MAG_FILTER, bo_gl.LINEAR);
    bo_gl.texParameteri(bo_gl.TEXTURE_2D, bo_gl.TEXTURE_WRAP_S, bo_gl.CLAMP_TO_EDGE);
    bo_gl.texParameteri(bo_gl.TEXTURE_2D, bo_gl.TEXTURE_WRAP_T, bo_gl.CLAMP_TO_EDGE);

    bo_gl.framebufferTexture2D(bo_gl.FRAMEBUFFER, bo_gl.COLOR_ATTACHMENT0, bo_gl.TEXTURE_2D, bo_normalTexture, 0);

    status = bo_gl.checkFramebufferStatus(bo_gl.FRAMEBUFFER);
    if (status !== bo_gl.FRAMEBUFFER_COMPLETE) {
        console.error("Normal FBO incomplete: " + status.toString(16));
    }

    bo_gl.bindFramebuffer(bo_gl.FRAMEBUFFER, null);
    bo_gl.bindTexture(bo_gl.TEXTURE_2D, null);
}

function bo_initHeightShader() {
    var vs = `#version 300 es
    layout(location = 0) in vec4 aPosition;
    layout(location = 2) in vec2 aTexCoord;

    out vec2 vTexCoord;
    void main() {
        vTexCoord = aTexCoord;
        gl_Position = aPosition;
    }`;

    var fs = `#version 300 es
    precision highp float;

    uniform float uTime;

    // x=Amp, y=Omega, z=DirX, w=DirY
    uniform vec4 uWaves[${bo_numWaves}];

    // Separate array for phases
    uniform float uPhases[${bo_numWaves}];

    in vec2 vTexCoord;
    out vec4 FragColor;

    void main() {
        // Map UV to World Coordinates (Scale 200m)
        vec2 pos = vTexCoord * 200.0;

        float height = 0.0;
        float gravity = 9.81;

        for(int i=0; i<${bo_numWaves}; i++) {
            float amp = uWaves[i].x;
            float omega = uWaves[i].y;
            vec2 dir = uWaves[i].zw;
            float randomPhase = uPhases[i];

            // --- DISPERSION RELATION ---
            // In deep water: wavenumber k = omega^2 / g
            float k = (omega * omega) / gravity;

            // Wave Equation
            float phase = k * dot(dir, pos) - omega * uTime + randomPhase;

            // Summation
            height += amp * cos(phase);
        }

        FragColor = vec4(height, 0.0, 0.0, 1.0);
    }`;

    bo_heightProgram = bo_createProgram(vs, fs);
}

function bo_initNormalShader() {
    var vs = `#version 300 es
    layout(location = 0) in vec4 aPosition;
    layout(location = 2) in vec2 aTexCoord; // Explicitly use Loc 2

    out vec2 vTexCoord;
    void main() {
        vTexCoord = aTexCoord;
        gl_Position = aPosition;
    }`;

    var fs = `#version 300 es
    precision highp float;

    uniform sampler2D uHeightMap;
    in vec2 vTexCoord;
    out vec4 FragColor;

    void main() {
        float texelSize = 1.0 / ${bo_fboSize}.0;

        // Finite Difference to get slope
        float hL = texture(uHeightMap, vTexCoord + vec2(-texelSize, 0.0)).r;
        float hR = texture(uHeightMap, vTexCoord + vec2(texelSize, 0.0)).r;
        float hD = texture(uHeightMap, vTexCoord + vec2(0.0, -texelSize)).r;
        float hU = texture(uHeightMap, vTexCoord + vec2(0.0, texelSize)).r;

        // Scale the normal strength (2.0 is a dampening factor)
        vec3 n;
        n.x = hL - hR;
        n.y = 2.0;
        n.z = hD - hU;

        FragColor = vec4(normalize(n), 1.0);
    }`;

    bo_normalProgram = bo_createProgram(vs, fs);
}

function bo_initRenderShader() {
    var vs = `#version 300 es
    layout(location = 0) in vec4 aPosition;
    layout(location = 1) in vec3 aNormal;   
    layout(location = 2) in vec2 aTexCoord; 

    uniform mat4 uModelMatrix;
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;

    uniform sampler2D uHeightMap;

    out vec4 out_eyeCoordinate;
    out vec3 vWorldPos; // New
    out vec2 vTexCoord;

    void main() {
        vTexCoord = aTexCoord;

        // Read displacement from texture
        float h = texture(uHeightMap, aTexCoord).r;

        vec4 pos = aPosition;
        pos.y += h; // Displace vertically

        vec4 worldPos = uModelMatrix * pos;
        vWorldPos = worldPos.xyz;

        out_eyeCoordinate = uViewMatrix * worldPos;
        gl_Position = uProjectionMatrix * out_eyeCoordinate;
    }`;

    var fs = `#version 300 es
    precision highp float;

    in vec4 out_eyeCoordinate;
    in vec3 vWorldPos;
    in vec2 vTexCoord;

    uniform sampler2D uNormalMap;
    uniform samplerCube uskydome;

    uniform vec3 uLA, uLD, uLS;
    uniform vec4 uLightPosition;
    uniform vec3 uKA, uKD, uKS;
    uniform float uMaterialShininess;
    uniform int uLKeyIsPressed;
    uniform vec3 uCameraPos;

    out vec4 FragColor;

    void main() {
        // Read normal from texture
        vec3 normal = texture(uNormalMap, vTexCoord).rgb;
        normal = normalize(normal); // Ensure normal is normalized

        vec3 lightDir = normalize(vec3(uLightPosition) - vec3(out_eyeCoordinate));
        vec3 viewDir = normalize(uCameraPos - vWorldPos); // World space view dir for reflection
        vec3 eyeViewDir = normalize(-out_eyeCoordinate.xyz); // Eye space view dir for lighting

        // Ambient
        vec3 ambient = uLA * uKA;

        // Diffuse
        float diff = max(dot(normal, lightDir), 0.0);
        vec3 diffuse = uLD * uKD * diff;

        // Specular
        vec3 reflectDir = reflect(-lightDir, normal);
        float spec = pow(max(dot(eyeViewDir, reflectDir), 0.0), uMaterialShininess);
        vec3 specular = uLS * uKS * spec;



        vec3 finalColor;
        if(uLKeyIsPressed == 1) {
            // Environment Reflection
            vec3 I = -viewDir;
            vec3 R = reflect(I, normal);
            //R.y = -R.y;
            //R.x = -R.x;
            
            vec3 envColor = texture(uskydome, R).rgb;

            // Simple Fresnel approximation
            // F0 for water is approx 0.02
            float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(viewDir, normal), 0.0), 5.0);

            // Mix deep ocean color with sky reflection
            vec3 deepColor = vec3(0.0, 0.05, 0.2);
            
            // Allow diffuse/specular to still affect the surface (e.g. sun glints)
            // Combined lighting model:
            // Color = Mix(DeepColor, Reflection, Fresnel) + Specular
            
            vec3 waterColor = mix(deepColor, envColor, fresnel * 0.8 + 0.2); // Make it fairly reflective

            finalColor = ambient + waterColor * (diff + 0.2) + specular; 
            
            // ensure opacity
        } else {
            finalColor = vec3(1.0);
        }

        FragColor = vec4(finalColor, 1.0); // Alpha 1.0 for opacity
    }`;


    bo_renderProgram = bo_createProgram(vs, fs);

    // Get Uniform Locations
    bo_modelMatrixUniform = bo_gl.getUniformLocation(bo_renderProgram, "uModelMatrix");
    bo_viewMatrixUniform = bo_gl.getUniformLocation(bo_renderProgram, "uViewMatrix");
    bo_projectionMatrixUniform = bo_gl.getUniformLocation(bo_renderProgram, "uProjectionMatrix");

    bo_laUniform = bo_gl.getUniformLocation(bo_renderProgram, "uLA");
    bo_ldUniform = bo_gl.getUniformLocation(bo_renderProgram, "uLD");
    bo_lsUniform = bo_gl.getUniformLocation(bo_renderProgram, "uLS");
    bo_lightPositionUniform = bo_gl.getUniformLocation(bo_renderProgram, "uLightPosition");

    bo_kaUniform = bo_gl.getUniformLocation(bo_renderProgram, "uKA");
    bo_kdUniform = bo_gl.getUniformLocation(bo_renderProgram, "uKD");
    bo_ksUniform = bo_gl.getUniformLocation(bo_renderProgram, "uKS");
    bo_materialShininessUniform = bo_gl.getUniformLocation(bo_renderProgram, "uMaterialShininess");
    bo_LKeyPressedUniform = bo_gl.getUniformLocation(bo_renderProgram, "uLKeyIsPressed");
    bo_cameraPosUniform = bo_gl.getUniformLocation(bo_renderProgram, "uCameraPos");

    bo_heightMapLocation = bo_gl.getUniformLocation(bo_renderProgram, "uHeightMap");
    bo_normalMapLocation = bo_gl.getUniformLocation(bo_renderProgram, "uNormalMap");
    bo_skydomeLocation = bo_gl.getUniformLocation(bo_renderProgram, "uskydome");
}

function bo_createProgram(vsCode, fsCode) {
    var vs = bo_gl.createShader(bo_gl.VERTEX_SHADER);
    bo_gl.shaderSource(vs, vsCode);
    bo_gl.compileShader(vs);
    if (!bo_gl.getShaderParameter(vs, bo_gl.COMPILE_STATUS)) {
        console.error("BetterOcean VS Error: " + bo_gl.getShaderInfoLog(vs));
        console.error("Vertex Shader Source:", vsCode);
        return null;
    }

    var fs = bo_gl.createShader(bo_gl.FRAGMENT_SHADER);
    bo_gl.shaderSource(fs, fsCode);
    bo_gl.compileShader(fs);
    if (!bo_gl.getShaderParameter(fs, bo_gl.COMPILE_STATUS)) {
        console.error("BetterOcean FS Error: " + bo_gl.getShaderInfoLog(fs));
        console.error("Fragment Shader Source:", fsCode);
        return null;
    }

    var prog = bo_gl.createProgram();
    bo_gl.attachShader(prog, vs);
    bo_gl.attachShader(prog, fs);
    bo_gl.linkProgram(prog);
    if (!bo_gl.getProgramParameter(prog, bo_gl.LINK_STATUS)) {
        console.error("BetterOcean Link Error: " + bo_gl.getProgramInfoLog(prog));
        return null;
    }
    return prog;
}

function bo_initQuad() {
    var vertices = new Float32Array([
        -1.0, 1.0, 0.0, 0.0, 1.0,
        -1.0, -1.0, 0.0, 0.0, 0.0,
        1.0, 1.0, 0.0, 1.0, 1.0,
        1.0, -1.0, 0.0, 1.0, 0.0
    ]);

    bo_vao_quad = bo_gl.createVertexArray();
    bo_gl.bindVertexArray(bo_vao_quad);

    var vbo = bo_gl.createBuffer();
    bo_gl.bindBuffer(bo_gl.ARRAY_BUFFER, vbo);
    bo_gl.bufferData(bo_gl.ARRAY_BUFFER, vertices, bo_gl.STATIC_DRAW);

    bo_gl.vertexAttribPointer(0, 3, bo_gl.FLOAT, false, 5 * 4, 0);
    bo_gl.enableVertexAttribArray(0);

    bo_gl.vertexAttribPointer(2, 2, bo_gl.FLOAT, false, 5 * 4, 3 * 4); // Use index 2 for texcoord
    bo_gl.enableVertexAttribArray(2);

    bo_gl.bindVertexArray(null);
}

function bo_initGrid(N, L) {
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

    bo_grid_index_count = indices.length;

    bo_vao_grid = bo_gl.createVertexArray();
    bo_gl.bindVertexArray(bo_vao_grid);

    bo_vbo_grid_position = bo_gl.createBuffer();
    bo_gl.bindBuffer(bo_gl.ARRAY_BUFFER, bo_vbo_grid_position);
    bo_gl.bufferData(bo_gl.ARRAY_BUFFER, new Float32Array(vertices), bo_gl.STATIC_DRAW);
    bo_gl.vertexAttribPointer(0, 3, bo_gl.FLOAT, false, 0, 0); // Pos loc 0
    bo_gl.enableVertexAttribArray(0);

    bo_vbo_grid_texcoord = bo_gl.createBuffer();
    bo_gl.bindBuffer(bo_gl.ARRAY_BUFFER, bo_vbo_grid_texcoord);
    bo_gl.bufferData(bo_gl.ARRAY_BUFFER, new Float32Array(texCoords), bo_gl.STATIC_DRAW);
    bo_gl.vertexAttribPointer(2, 2, bo_gl.FLOAT, false, 0, 0); // Tex loc 2
    bo_gl.enableVertexAttribArray(2);

    bo_vbo_grid_index = bo_gl.createBuffer();
    bo_gl.bindBuffer(bo_gl.ELEMENT_ARRAY_BUFFER, bo_vbo_grid_index);
    bo_gl.bufferData(bo_gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), bo_gl.STATIC_DRAW);

    bo_gl.bindVertexArray(null);
}

function updateBetterOcean(timeInSeconds) {
    if (!bo_gl) return;

    // Save current viewport
    var currentViewport = bo_gl.getParameter(bo_gl.VIEWPORT);

    // --- PASS 1: Generate Height Map ---
    bo_gl.bindFramebuffer(bo_gl.FRAMEBUFFER, bo_heightFBO);
    bo_gl.viewport(0, 0, bo_fboSize, bo_fboSize);
    bo_gl.useProgram(bo_heightProgram);

    var timeLoc = bo_gl.getUniformLocation(bo_heightProgram, "uTime");
    bo_gl.uniform1f(timeLoc, timeInSeconds);

    bo_gl.bindVertexArray(bo_vao_quad);
    bo_gl.drawArrays(bo_gl.TRIANGLE_STRIP, 0, 4);

    // --- PASS 2: Generate Normal Map ---
    bo_gl.bindFramebuffer(bo_gl.FRAMEBUFFER, bo_normalFBO);
    // Keep viewport same
    bo_gl.useProgram(bo_normalProgram);

    bo_gl.activeTexture(bo_gl.TEXTURE0);
    bo_gl.bindTexture(bo_gl.TEXTURE_2D, bo_heightTexture);
    bo_gl.uniform1i(bo_gl.getUniformLocation(bo_normalProgram, "uHeightMap"), 0);

    bo_gl.drawArrays(bo_gl.TRIANGLE_STRIP, 0, 4);

    bo_gl.bindFramebuffer(bo_gl.FRAMEBUFFER, null);

    // Restore viewport
    bo_gl.viewport(currentViewport[0], currentViewport[1], currentViewport[2], currentViewport[3]);
}

function renderBetterOcean(modelMatrix, viewMatrix, projMatrix, cameraPos) {
    if (!bo_gl || !bo_renderProgram) {
        console.error("[BetterOcean] Cannot render - missing gl or program");
        return;
    }

    bo_gl.useProgram(bo_renderProgram);

    bo_gl.uniformMatrix4fv(bo_modelMatrixUniform, false, modelMatrix);
    bo_gl.uniformMatrix4fv(bo_viewMatrixUniform, false, viewMatrix);
    bo_gl.uniformMatrix4fv(bo_projectionMatrixUniform, false, projMatrix);

    // Bind Textures
    bo_gl.activeTexture(bo_gl.TEXTURE0);
    bo_gl.bindTexture(bo_gl.TEXTURE_2D, bo_heightTexture);
    bo_gl.uniform1i(bo_heightMapLocation, 0);

    bo_gl.activeTexture(bo_gl.TEXTURE1);
    bo_gl.bindTexture(bo_gl.TEXTURE_2D, bo_normalTexture);
    bo_gl.uniform1i(bo_normalMapLocation, 1);

    // Bind skydome cubemap for reflections
    if (typeof dynamicSky !== 'undefined' && dynamicSky.texture) {
        bo_gl.activeTexture(bo_gl.TEXTURE2);
        bo_gl.bindTexture(bo_gl.TEXTURE_CUBE_MAP, dynamicSky.texture);
        bo_gl.uniform1i(bo_skydomeLocation, 2);
    } else {
        console.warn("[BetterOcean] No skydome cubemap texture available for reflections");
    }

    if (cameraPos) {
        bo_gl.uniform3fv(bo_cameraPosUniform, cameraPos);
    } else {
        // Fallback if cameraPos not provided (e.g. 0,0,10)
        bo_gl.uniform3fv(bo_cameraPosUniform, [0.0, 0.0, 10.0]);
    }

    // Lighting
    bo_gl.uniform3fv(bo_laUniform, bo_lightAmbient);
    bo_gl.uniform3fv(bo_ldUniform, bo_lightDiffuse);
    bo_gl.uniform3fv(bo_lsUniform, bo_lightSpecular);
    bo_gl.uniform4fv(bo_lightPositionUniform, bo_lightPosition);
    bo_gl.uniform3fv(bo_kaUniform, bo_materialAmbient);
    bo_gl.uniform3fv(bo_kdUniform, bo_materialDiffuse);
    bo_gl.uniform3fv(bo_ksUniform, bo_materialSpecular);
    bo_gl.uniform1f(bo_materialShininessUniform, bo_materialShininess);
    bo_gl.uniform1i(bo_LKeyPressedUniform, bo_bLightingEnabled ? 1 : 0);

    bo_gl.bindVertexArray(bo_vao_grid);
    bo_gl.drawElements(bo_gl.TRIANGLES, bo_grid_index_count, bo_gl.UNSIGNED_SHORT, 0);

    bo_gl.bindVertexArray(null);
    bo_gl.useProgram(null);
}
