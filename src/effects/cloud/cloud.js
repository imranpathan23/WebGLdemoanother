var shaderProgramObject = null;
var vaoQuad = null;
var vboQuad = null;

var timeUniform;
var resolutionUniform;
var cameraPosUniform;
var cameraFrontUniform;
var cameraRightUniform;
var cameraUpUniform;
var cloudParamsUniform;
var roughnessUniform;
var opacityUniform;
var baseUniform;

// Cloud control variables
var cloudDensity = 0.3;
var cloudSpread = 1.0;
var windSpeed = 0.00;

var cloudRoughness = 1.0;
var cloudOpacity = 0.3;
var cloudBase = 3.0;
var windSpeedMultiplier = 0.3;

function initCloudEffect()
{
    // Enable blending for cloud transparency
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Vertex Shader - Fullscreen quad
    const vsSource = `#version 300 es
        in vec4 vPosition;
        out vec2 vTexCoord;
        void main() {
            gl_Position = vPosition;
            vTexCoord = vPosition.xy * 0.5 + 0.5;
        }`;

    // Fragment Shader - Optimized version matching version 10
    const fsSource = 
    "#version 300 es \n" +
    "precision mediump float; \n" +
    "in vec2 vTexCoord; \n" +
    "out vec4 FragColor; \n" +
    "\n" +
    "uniform vec2 uResolution; \n" +
    "uniform float uTime; \n" +
    "uniform vec3 uCameraPos; \n" +
    "uniform vec3 uCameraFront; \n" +
    "uniform vec3 uCameraRight; \n" +
    "uniform vec3 uCameraUp; \n" +
    "\n" +
    "uniform vec3 uCloudParams;     // x: density, y: spread, z: wind speed \n" +
    "uniform float uRoughness;      // Controls detail level \n" +
    "uniform float uOpacity;        // Global cloud transparency \n" +
    "uniform float uBase;           // Vertical offset for cloud layer \n" +
    "\n" +
    "// Optimized hash function \n" +
    "float hash(vec3 p) \n" +
    "{ \n" +
    "    p = fract(p * 0.3183099 + 0.1); \n" +
    "    p *= 17.0; \n" +
    "    return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); \n" +
    "} \n" +
    "\n" +
    "// Optimized noise function \n" +
    "float noise(vec3 p) \n" +
    "{ \n" +
    "    vec3 i = floor(p); \n" +
    "    vec3 f = fract(p); \n" +
    "    f = f * f * (3.0 - 2.0 * f); \n" +
    "    \n" +
    "    return mix( \n" +
    "        mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), \n" +
    "            mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), \n" +
    "        mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), \n" +
    "            mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); \n" +
    "} \n" +
    "\n" +
    "// Optimized FBM with 3 octaves \n" +
    "float fbm(vec3 p) \n" +
    "{ \n" +
    "    // Apply spread - larger values make clouds more spread out \n" +
    "    vec3 scaledP = p / uCloudParams.y; \n" +
    "    vec3 q = scaledP - vec3(uCloudParams.z, 0.0, 0.0) * uTime; \n" +
    "    float ret = 0.0; \n" +
    "    \n" +
    "    // 3 octaves for performance \n" +
    "    ret += 0.5 * noise(q); \n" +
    "    ret += 0.25 * noise(q * 2.0); \n" +
    "    ret += 0.125 * noise(q * 4.0); \n" +
    "    \n" +
    "    // Apply density control - higher density = more visible clouds \n" +
    "    float heightFalloff = ret - scaledP.y + uBase; \n" +
    "    return clamp(heightFalloff * uCloudParams.x, 0.0, 1.0); \n" +
    "} \n" +
    "\n" +
    "// Optimized volumetric march with 60 steps \n" +
    "vec3 volumetricMarch(vec3 ro, vec3 rd) \n" +
    "{ \n" +
    "    float depth = 0.5; \n" +
    "    vec4 color = vec4(0.0); \n" +
    "    \n" +
    "    for (int i = 0; i < 60; i++) \n" +
    "    { \n" +
    "        vec3 p = ro + depth * rd; \n" +
    "        float density = fbm(p); \n" +
    "        \n" +
    "        if (density > 0.01) \n" +
    "        { \n" +
    "            // White to gray gradient based on density \n" +
    "            vec4 c = vec4(mix(vec3(1.0), vec3(0.0), density), density); \n" +
    "            c.a *= uOpacity; \n" +
    "            c.rgb *= c.a; \n" +
    "            color += c * (1.0 - color.a); \n" +
    "            \n" +
    "            if (color.a > 0.95) break; \n" +
    "        } \n" +
    "        \n" +
    "        depth += 0.12; \n" +
    "        if (depth > 10.0) break; \n" +
    "    } \n" +
    "    \n" +
    "    return clamp(color.rgb, 0.0, 1.0); \n" +
    "} \n" +
    "\n" +
    "void main() \n" +
    "{ \n" +
    "    vec2 uv = (gl_FragCoord.xy / uResolution.xy) * 2.0 - 1.0; \n" +
    "    uv.x *= uResolution.x / uResolution.y; \n" +
    "    \n" +
    "    vec3 ro = uCameraPos; \n" +
    "    vec3 rd = normalize(uCameraFront + uv.x * uCameraRight + uv.y * uCameraUp); \n" +
    "    \n" +
    "    vec3 cloudColor = volumetricMarch(ro, rd); \n" +
    "    \n" +
    "    // Gamma correction \n" +
    "    cloudColor = pow(cloudColor, vec3(0.4545)); \n" +
    "    \n" +
    "    // Calculate alpha for transparency \n" +
    "    float alpha = length(cloudColor); \n" +
    "    \n" +
    "    FragColor = vec4(cloudColor, alpha); \n" +
    "}";

    // Compile shaders
    const vertexShader = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vertexShader, vsSource);
    gl.compileShader(vertexShader);
    if (!gl.getShaderParameter(vertexShader, gl.COMPILE_STATUS)) {
        alert("Vertex shader error: " + gl.getShaderInfoLog(vertexShader));
        return;
    }

    const fragmentShader = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fragmentShader, fsSource);
    gl.compileShader(fragmentShader);
    if (!gl.getShaderParameter(fragmentShader, gl.COMPILE_STATUS)) {
        alert("Fragment shader error: " + gl.getShaderInfoLog(fragmentShader));
        return;
    }

    shaderProgramObject = gl.createProgram();
    gl.attachShader(shaderProgramObject, vertexShader);
    gl.attachShader(shaderProgramObject, fragmentShader);
    gl.bindAttribLocation(shaderProgramObject, WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, "vPosition");
    gl.linkProgram(shaderProgramObject);

    if (!gl.getProgramParameter(shaderProgramObject, gl.LINK_STATUS)) {
        alert("Link error: " + gl.getProgramInfoLog(shaderProgramObject));
        return;
    }

    // Get uniform locations
    timeUniform = gl.getUniformLocation(shaderProgramObject, "uTime");
    resolutionUniform = gl.getUniformLocation(shaderProgramObject, "uResolution");
    cameraPosUniform = gl.getUniformLocation(shaderProgramObject, "uCameraPos");
    cameraFrontUniform = gl.getUniformLocation(shaderProgramObject, "uCameraFront");
    cameraRightUniform = gl.getUniformLocation(shaderProgramObject, "uCameraRight");
    cameraUpUniform = gl.getUniformLocation(shaderProgramObject, "uCameraUp");
    cloudParamsUniform = gl.getUniformLocation(shaderProgramObject, "uCloudParams");
    roughnessUniform = gl.getUniformLocation(shaderProgramObject, "uRoughness");
    opacityUniform = gl.getUniformLocation(shaderProgramObject, "uOpacity");
    baseUniform = gl.getUniformLocation(shaderProgramObject, "uBase");

    // Fullscreen quad
    const quadVertices = new Float32Array([
        -1,  1, 0,
        -1, -1, 0,
         1,  1, 0,
         1, -1, 0
    ]);

    vaoQuad = gl.createVertexArray();
    gl.bindVertexArray(vaoQuad);

    vboQuad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboQuad);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);

    gl.vertexAttribPointer(WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION);

    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindVertexArray(null);
    
    console.log("Cloud effect initialized - Optimized version 10 shader");
}

function renderCloudEffect()
{
    const time = performance.now() * 0.001;

    pushMatrix(modelMatrix);
    {
        // Disable depth writing but keep depth testing for proper compositing
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        gl.useProgram(shaderProgramObject);

        // Time uniform
        gl.uniform1f(timeUniform, time);
        
        // Resolution uniform for proper aspect ratio
        gl.uniform2f(resolutionUniform, canvas.width, canvas.height);

        // Update wind animation
        const windPhase = performance.now() * 0.0003 * windSpeedMultiplier;
        windSpeed = 0.05 + 0.05 * Math.sin(windPhase);

        // Send camera data
        gl.uniform3f(cameraPosUniform, camera.position[0], camera.position[1], camera.position[2]);
        gl.uniform3fv(cameraFrontUniform, camera.front);
        gl.uniform3fv(cameraRightUniform, camera.right);
        gl.uniform3fv(cameraUpUniform, camera.up);

        // Cloud parameters
        gl.uniform3f(cloudParamsUniform, cloudDensity, cloudSpread, windSpeed);
        gl.uniform1f(roughnessUniform, cloudRoughness);
        gl.uniform1f(opacityUniform, cloudOpacity);
        gl.uniform1f(baseUniform, cloudBase);

        gl.bindVertexArray(vaoQuad);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindVertexArray(null);

        // Restore depth writing
        gl.depthMask(true);

        gl.useProgram(null);
    }
    modelMatrix = popMatrix();
}

function uninitCloudEffect() 
{
    if (vaoQuad) gl.deleteVertexArray(vaoQuad);
    if (vboQuad) gl.deleteBuffer(vboQuad);
    if (shaderProgramObject) gl.deleteProgram(shaderProgramObject);
    // Disable blending when done
    gl.disable(gl.BLEND);
}

// Utility functions for cloud parameter control
function setCloudDensity(value) {
    cloudDensity = Math.max(0.1, Math.min(0.8, value));
}

function setCloudOpacity(value) {
    cloudOpacity = Math.max(0.1, Math.min(1.0, value));
}

function setWindSpeed(value) {
    windSpeed = Math.max(0.0, Math.min(0.3, value));
}

function setCloudBase(value) {
    cloudBase = Math.max(-1.0, Math.min(10.0, value));
}

function setCloudRoughness(value) {
    cloudRoughness = Math.max(0.5, Math.min(2.0, value));
}

function setCloudSpread(value) {
    cloudSpread = Math.max(1.0, Math.min(20.0, value));
}