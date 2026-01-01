var dof = {
    // Constants
    NEAR: 0.1,
    FAR: 1000.0, // Increased far plane for scene
    FOCAL_LENGTH: 100.0, // adjusted for scene scale
    FOCUS_DISTANCE: 400.0,
    FSTOP: 2.8,

    // Internal state
    programs: {},
    framebuffers: {},
    textures: {},
    buffers: {},
    uniforms: {},
    settings: {
        focusDistance: 2.0,
        focalLength: 1.0,
        fStop: 2.8,
        ppm: 1.0,
        near: 0.1,
        far: 1000.0
    }
};

function initDOF() {
    // Initialize standard quad for post-processing
    const quadVertices = new Float32Array([
        -1, 1, -1, -1, 1, -1,
        -1, 1, 1, -1, 1, 1,
    ]);

    dof.buffers.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dof.buffers.quad);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);

    // Vertex Shader for Quad
    const quadVsSource = `#version 300 es
        layout(location=0) in vec2 aPosition;
        void main() {
            gl_Position = vec4(aPosition, 0.0, 1.0);
        }
    `;

    // Fragment Shader for DOF Blur
    const blurFsSource = `#version 300 es
        precision highp float;

        layout(std140) uniform DOFUniforms {
            float uFocusDistance;
            float uBlurCoefficient;
            float uPPM;
            vec2  uDepthRange; 
            vec2 uResolution;
        };
        
        uniform vec2 uTexelOffset;
        uniform sampler2D uColor;
        uniform sampler2D uDepth;
        
        out vec4 fragColor;

        #define MAX_BLUR 20.0

        void main() {
            ivec2 fragCoord = ivec2(gl_FragCoord.xy);
            ivec2 resolution = ivec2(uResolution) - 1;

            // Convert to linear depth
            float ndc = 2.0 * texelFetch(uDepth, fragCoord, 0).r - 1.0;
            float depth = -(2.0 * uDepthRange.y * uDepthRange.x) / (ndc * (uDepthRange.y - uDepthRange.x) - uDepthRange.y - uDepthRange.x);
            float deltaDepth = abs(uFocusDistance - depth);
            
            // Blur more quickly in the foreground.
            float xdd = depth < uFocusDistance ? abs(uFocusDistance - deltaDepth) : abs(uFocusDistance + deltaDepth);
            float blurRadius = min(floor(uBlurCoefficient * (deltaDepth / xdd) * uPPM), MAX_BLUR);
            
            vec4 color = vec4(0.0);
            if (blurRadius > 1.0) {
                float halfBlur = blurRadius * 0.5;
                float count = 0.0;
                for (float i = 0.0; i <= MAX_BLUR; ++i) {
                    if (i > blurRadius) break;

                    ivec2 sampleCoord = clamp(fragCoord + ivec2(((i - halfBlur) * uTexelOffset)), ivec2(0), resolution);
                    color += texelFetch(uColor, sampleCoord, 0);
                    ++count;
                }
                color /= count;
            } else {
                color = texelFetch(uColor, fragCoord, 0);
            }
            fragColor = color;
        }
    `;

    // Compile Shaders
    function createShader(type, source) {
        const s = gl.createShader(type);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
            console.error(gl.getShaderInfoLog(s));
            return null;
        }
        return s;
    }

    const vs = createShader(gl.VERTEX_SHADER, quadVsSource);
    const fs = createShader(gl.FRAGMENT_SHADER, blurFsSource);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error(gl.getProgramInfoLog(prog));
    }
    dof.programs.blur = prog;

    // Uniform Block and Locations
    dof.uniforms.blurBlockIndex = gl.getUniformBlockIndex(prog, "DOFUniforms");
    gl.uniformBlockBinding(prog, dof.uniforms.blurBlockIndex, 1); // Bind to binding point 1

    dof.uniforms.texelOffset = gl.getUniformLocation(prog, "uTexelOffset");
    dof.uniforms.uColor = gl.getUniformLocation(prog, "uColor");
    dof.uniforms.uDepth = gl.getUniformLocation(prog, "uDepth");

    // UBO
    dof.buffers.ubo = gl.createBuffer();
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 1, dof.buffers.ubo);
    gl.bufferData(gl.UNIFORM_BUFFER, new Float32Array(8), gl.DYNAMIC_DRAW); // Size matches layout

    setupFramebuffers();
}

function setupFramebuffers() {
    const width = canvas.width;
    const height = canvas.height;


    // 1. Scene Buffer (Color + Depth)
    if (dof.framebuffers.scene) gl.deleteFramebuffer(dof.framebuffers.scene);
    if (dof.textures.sceneColor) gl.deleteTexture(dof.textures.sceneColor);
    if (dof.textures.sceneDepth) gl.deleteTexture(dof.textures.sceneDepth);

    dof.framebuffers.scene = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, dof.framebuffers.scene);

    // Color Texture
    dof.textures.sceneColor = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, dof.textures.sceneColor);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dof.textures.sceneColor, 0);

    // Depth Texture
    dof.textures.sceneDepth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, dof.textures.sceneDepth);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, width, height);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dof.textures.sceneDepth, 0);

    // 2. Horizontal Blur Buffer
    if (dof.framebuffers.hblur) gl.deleteFramebuffer(dof.framebuffers.hblur);
    if (dof.textures.hblurColor) gl.deleteTexture(dof.textures.hblurColor);

    dof.framebuffers.hblur = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, dof.framebuffers.hblur);

    dof.textures.hblurColor = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, dof.textures.hblurColor);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dof.textures.hblurColor, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // Update PPM based on new size
    dof.settings.ppm = Math.sqrt(width * width + height * height) / 35;
}

function updateDOF(params) {
    if (params) {
        if (params.focusDistance !== undefined) dof.settings.focusDistance = params.focusDistance;
        if (params.focalLength !== undefined) dof.settings.focalLength = params.focalLength;
        if (params.fStop !== undefined) dof.settings.fStop = params.fStop;
        if (params.far !== undefined) dof.settings.far = params.far;
        if (params.near !== undefined) dof.settings.near = params.near;
    }

    const magnification = dof.settings.focalLength / Math.abs(dof.settings.focusDistance - dof.settings.focalLength);
    const blurCoefficient = dof.settings.focalLength * magnification / dof.settings.fStop;

    const data = new Float32Array(8);
    // Align to std140: 
    // float uFocusDistance; (0)
    // float uBlurCoefficient; (1)
    // float uPPM; (2)
    // float padding; (3)
    // vec2 uDepthRange (4, 5)
    // vec2 uResolution (6, 7)

    data[0] = dof.settings.focusDistance;
    data[1] = blurCoefficient;
    data[2] = dof.settings.ppm;
    data[3] = 0.0; // padding
    data[4] = dof.settings.near;
    data[5] = dof.settings.far;
    data[6] = canvas.width;
    data[7] = canvas.height;

    gl.bindBuffer(gl.UNIFORM_BUFFER, dof.buffers.ubo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data);
}

function renderDOF(sceneRenderFn) {
    if (!dof.framebuffers.scene) {
        sceneRenderFn();
        return;
    }

    // 1. Render Scene to Framebuffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, dof.framebuffers.scene);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    sceneRenderFn();

    // 2. Horizontal Blur Pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, dof.framebuffers.hblur);
    gl.useProgram(dof.programs.blur);

    // Bind textures
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, dof.textures.sceneColor);
    gl.uniform1i(dof.uniforms.uColor, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dof.textures.sceneDepth);
    gl.uniform1i(dof.uniforms.uDepth, 1);

    // Bind Quad
    gl.bindBuffer(gl.ARRAY_BUFFER, dof.buffers.quad);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);

    // Uniforms
    gl.uniform2f(dof.uniforms.texelOffset, 1.0, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 3. Vertical Blur Pass (to Screen)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, dof.textures.hblurColor); // Use h-blurred result
    gl.uniform1i(dof.uniforms.uColor, 0);

    // Depth still needed? Yes, for blur radius calc
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dof.textures.sceneDepth);
    gl.uniform1i(dof.uniforms.uDepth, 1);

    gl.uniform2f(dof.uniforms.texelOffset, 0.0, 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
}

function resizeDOF() {
    if (dof.programs.blur) { // Check if initialized
        setupFramebuffers();
        updateDOF(); // Update uniforms (PPM, Resolution) with new sizes
    }
}