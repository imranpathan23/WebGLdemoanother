

var dynamicSky = {
    program: null, // For cubemap rendering
    domeProgram: null, // For dome rendering
    vao: null,
    fbo: null,
    texture: null, // Cubemap for reflections
    size: 512, // Cubemap face resolution
    sunPosition: [0.0, 1.0, 0.0], // Default overhead
    uniforms: {
        view: null,
        projection: null,
        sunPosition: null
    },
    domeUniforms: {
        view: null,
        projection: null,
        sunPosition: null
    },
    // Dome rendering (for sky background)
    domeVao: null,
    domeIndexCount: 0
};


function initDynamicSky(gl) {
    if (!gl) return;

    // --- Shader for Cubemap Rendering ---
    var vsSource = `#version 300 es
    layout (location = 0) in vec2 aPos;
    
    uniform mat4 view;
    uniform mat4 projection;
    
    out vec3 vWorldPos;
    
    void main() {
        gl_Position = vec4(aPos, 0.0, 1.0);
        mat4 invVP = inverse(projection * view);
        vec4 unproj = invVP * vec4(aPos, 1.0, 1.0);
        vWorldPos = unproj.xyz / unproj.w;
    }`;

    var fsSource = `#version 300 es
    precision highp float;
    
    in vec3 vWorldPos;
    out vec4 FragColor;
    
    uniform vec3 uSunPos;
    
    // Constants from Scratchapixel / Nishita
    const float Re = 6360000.0; // Earth Radius
    const float Ra = 6420000.0; // Atmosphere Radius
    const float Hr = 7994.0;    // Rayleigh Scale Height
    const float Hm = 1200.0;    // Mie Scale Height
    
    const vec3 betaR = vec3(3.8e-6, 13.5e-6, 33.1e-6); // Rayleigh Scattering
    const vec3 betaM = vec3(21e-6);                   // Mie Scattering
    
    const int numSamples = 16;
    const int numSamplesLight = 8;
    
    // Ray-Sphere Intersection
    // Returns (distToFirstCtx, distToSecondCtx)
    vec2 raySphereIntersect(vec3 orig, vec3 dir, float radius) {
        float a = dot(dir, dir);
        float b = 2.0 * dot(dir, orig);
        float c = dot(orig, orig) - radius * radius;
        float d = b * b - 4.0 * a * c;
        if (d < 0.0) return vec2(-1.0);
        float t1 = (-b - sqrt(d)) / (2.0 * a);
        float t2 = (-b + sqrt(d)) / (2.0 * a);
        return vec2(t1, t2);
    }

    void main() {
        vec3 worldDir = normalize(vWorldPos);
        // Simulate being on the ground of Earth
        vec3 startPos = vec3(0.0, Re + 1.0, 0.0); 
        
        // Check intersection with atmosphere
        vec2 inter = raySphereIntersect(startPos, worldDir, Ra);
        if (inter.y < 0.0) {
           FragColor = vec4(0.0, 0.0, 0.0, 1.0); // Should not happen looking up
           return;
        }
        
        float t0 = 0.0;
        float t1 = inter.y; // End of atmosphere
        
        float segmentLength = (t1 - t0) / float(numSamples);
        float tCurrent = t0;
        
        vec3 sumR = vec3(0.0);
        vec3 sumM = vec3(0.0);
        
        float opticalDepthR = 0.0;
        float opticalDepthM = 0.0;
        
        float mu = dot(worldDir, normalize(uSunPos)); // Cosine of angle between view and sun
        float phaseR = 3.0 / (16.0 * 3.14159) * (1.0 + mu * mu);
        float g = 0.76;
        float phaseM = 3.0 / (8.0 * 3.14159) * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
        
        for (int i = 0; i < numSamples; ++i) {
            vec3 samplePos = startPos + (tCurrent + segmentLength * 0.5) * worldDir;
            float height = length(samplePos) - Re;
            if (height < 0.0) { tCurrent += segmentLength; continue; } // Looking into ground
            
            float hr = exp(-height / Hr) * segmentLength;
            float hm = exp(-height / Hm) * segmentLength;
            
            opticalDepthR += hr;
            opticalDepthM += hm;
            
            // Light Ray (to Sun)
            float t0Light = 0.0;
            vec2 lightInter = raySphereIntersect(samplePos, normalize(uSunPos), Ra);
            float t1Light = lightInter.y;
            float segmentLengthLight = t1Light / float(numSamplesLight);
            float tCurrentLight = 0.0;
            float opticalDepthLightR = 0.0;
            float opticalDepthLightM = 0.0;
            
            bool groundHit = false;
            // Simplified check: usually just integrating upwards is fine, 
            // but strict check would raytrace to ground. 
            // For sky, we assume sun is above horizon mostly.
            
            for (int j = 0; j < numSamplesLight; ++j) {
                vec3 samplePosLight = samplePos + (tCurrentLight + segmentLengthLight * 0.5) * normalize(uSunPos);
                float heightLight = length(samplePosLight) - Re;
                 if (heightLight < 0.0) { groundHit = true; break;}
                opticalDepthLightR += exp(-heightLight / Hr) * segmentLengthLight;
                opticalDepthLightM += exp(-heightLight / Hm) * segmentLengthLight;
                tCurrentLight += segmentLengthLight;
            }
            
            if (!groundHit) {
                vec3 tau = betaR * (opticalDepthR + opticalDepthLightR) + betaM * 1.1 * (opticalDepthM + opticalDepthLightM);
                vec3 attenuation = exp(-tau);
                
                sumR += attenuation * hr;
                sumM += attenuation * hm;
            }
            
            tCurrent += segmentLength;
        }
        
        vec3 color = sumR * betaR * phaseR + sumM * betaM * phaseM;
        const float sunIntensity = 20.0;
        color *= sunIntensity;
        
        // Tone mapping
        color = vec3(1.0) - exp(-color);
        
        FragColor = vec4(color, 1.0);
    }`;

    // Compile
    var vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, vsSource);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) console.error("DynamicSky VS", gl.getShaderInfoLog(vs));

    var fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSource);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) console.error("DynamicSky FS", gl.getShaderInfoLog(fs));

    dynamicSky.program = gl.createProgram();
    gl.attachShader(dynamicSky.program, vs);
    gl.attachShader(dynamicSky.program, fs);
    gl.linkProgram(dynamicSky.program);
    if (!gl.getProgramParameter(dynamicSky.program, gl.LINK_STATUS)) console.error("DynamicSky Link", gl.getProgramInfoLog(dynamicSky.program));

    // Uniforms for cubemap shader
    dynamicSky.uniforms.view = gl.getUniformLocation(dynamicSky.program, "view");
    dynamicSky.uniforms.projection = gl.getUniformLocation(dynamicSky.program, "projection");
    dynamicSky.uniforms.sunPosition = gl.getUniformLocation(dynamicSky.program, "uSunPos");

    // Compile Dome Shader (uses 3D vertices)
    var domeVS = `#version 300 es
    layout (location = 0) in vec3 aPos;
    
    uniform mat4 view;
    uniform mat4 projection;
    
    out vec3 vWorldPos;
    
    void main() {
        vWorldPos = aPos;
        vec4 pos = projection * view * vec4(aPos, 1.0);
        gl_Position = pos.xyww;
    }`;

    var domeVsShader = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(domeVsShader, domeVS);
    gl.compileShader(domeVsShader);
    if (!gl.getShaderParameter(domeVsShader, gl.COMPILE_STATUS)) console.error("DynamicSky Dome VS", gl.getShaderInfoLog(domeVsShader));

    dynamicSky.domeProgram = gl.createProgram();
    gl.attachShader(dynamicSky.domeProgram, domeVsShader);
    gl.attachShader(dynamicSky.domeProgram, fs); // Reuse same fragment shader
    gl.linkProgram(dynamicSky.domeProgram);
    if (!gl.getProgramParameter(dynamicSky.domeProgram, gl.LINK_STATUS)) console.error("DynamicSky Dome Link", gl.getProgramInfoLog(dynamicSky.domeProgram));

    // Uniforms for dome shader
    dynamicSky.domeUniforms.view = gl.getUniformLocation(dynamicSky.domeProgram, "view");
    dynamicSky.domeUniforms.projection = gl.getUniformLocation(dynamicSky.domeProgram, "projection");
    dynamicSky.domeUniforms.sunPosition = gl.getUniformLocation(dynamicSky.domeProgram, "uSunPos");

    // Generate Hemisphere Dome Geometry
    var segments = 64; // Horizontal segments
    var rings = 32;    // Vertical segments (from bottom to top of hemisphere)
    var vertices = [];
    var indices = [];

    // Generate vertices
    for (var ring = 0; ring <= rings; ring++) {
        var phi = (Math.PI / 2) * (ring / rings); // 0 to PI/2 for hemisphere
        var y = Math.sin(phi);
        var ringRadius = Math.cos(phi);

        for (var seg = 0; seg <= segments; seg++) {
            var theta = (2 * Math.PI) * (seg / segments);
            var x = ringRadius * Math.cos(theta);
            var z = ringRadius * Math.sin(theta);

            vertices.push(x, y, z);
        }
    }

    // Generate indices
    for (var ring = 0; ring < rings; ring++) {
        for (var seg = 0; seg < segments; seg++) {
            var first = ring * (segments + 1) + seg;
            var second = first + segments + 1;

            indices.push(first, second, first + 1);
            indices.push(second, second + 1, first + 1);
        }
    }

    dynamicSky.domeIndexCount = indices.length;

    dynamicSky.domeVao = gl.createVertexArray();
    gl.bindVertexArray(dynamicSky.domeVao);

    var vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    var ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    gl.bindVertexArray(null);

    // Create Cubemap Texture for ocean reflections
    dynamicSky.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, dynamicSky.texture);
    for (var i = 0; i < 6; i++) {
        gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA16F, dynamicSky.size, dynamicSky.size, 0, gl.RGBA, gl.FLOAT, null);
    }
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // Create FBO for cubemap rendering
    dynamicSky.fbo = gl.createFramebuffer();

    // Create fullscreen quad VAO for cubemap rendering
    dynamicSky.vao = gl.createVertexArray();
    gl.bindVertexArray(dynamicSky.vao);
    var quadVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    var quadVertices = new Float32Array([
        -1, -1, 1, -1, -1, 1,
        -1, 1, 1, -1, 1, 1
    ]);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    console.log("[DynamicSky] Initialization complete - cubemap texture created:", dynamicSky.texture);
}

function updateDynamicSky(gl, sunPos) {
    if (!gl || !dynamicSky.program) return;
    dynamicSky.sunPosition = sunPos || [0, 50, 0];

    // Save current viewport
    var currentViewport = gl.getParameter(gl.VIEWPORT);

    // Render to cubemap for ocean reflections
    gl.useProgram(dynamicSky.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dynamicSky.fbo);
    gl.viewport(0, 0, dynamicSky.size, dynamicSky.size);
    gl.uniform3fv(dynamicSky.uniforms.sunPosition, dynamicSky.sunPosition);

    var proj = mat4.create();
    mat4.perspective(proj, Math.PI / 2, 1.0, 0.1, 100.0);
    gl.uniformMatrix4fv(dynamicSky.uniforms.projection, false, proj);

    var targets = [
        gl.TEXTURE_CUBE_MAP_POSITIVE_X, gl.TEXTURE_CUBE_MAP_NEGATIVE_X,
        gl.TEXTURE_CUBE_MAP_POSITIVE_Y, gl.TEXTURE_CUBE_MAP_NEGATIVE_Y,
        gl.TEXTURE_CUBE_MAP_POSITIVE_Z, gl.TEXTURE_CUBE_MAP_NEGATIVE_Z
    ];

    var lookAts = [
        [1, 0, 0], [-1, 0, 0],
        [0, 1, 0], [0, -1, 0],
        [0, 0, 1], [0, 0, -1]
    ];
    var ups = [
        [0, -1, 0], [0, -1, 0],
        [0, 0, 1], [0, 0, -1],
        [0, -1, 0], [0, -1, 0]
    ];

    gl.bindVertexArray(dynamicSky.vao);
    for (var i = 0; i < 6; i++) {
        var view = mat4.create();
        mat4.lookAt(view, [0, 0, 0], lookAts[i], ups[i]);
        gl.uniformMatrix4fv(dynamicSky.uniforms.view, false, view);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, targets[i], dynamicSky.texture, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(null);

    // Restore viewport
    gl.viewport(currentViewport[0], currentViewport[1], currentViewport[2], currentViewport[3]);
}

function renderDynamicSky(gl, viewMatrix, projMatrix) {
    if (!gl || !dynamicSky.domeProgram || !dynamicSky.domeVao) return;

    gl.useProgram(dynamicSky.domeProgram);
    gl.depthFunc(gl.LEQUAL);

    // Remove translation from view matrix
    var view = mat4.clone(viewMatrix);
    view[12] = 0;
    view[13] = 0;
    view[14] = 0;

    gl.uniformMatrix4fv(dynamicSky.domeUniforms.projection, false, projMatrix);
    gl.uniformMatrix4fv(dynamicSky.domeUniforms.view, false, view);
    gl.uniform3fv(dynamicSky.domeUniforms.sunPosition, dynamicSky.sunPosition);

    gl.bindVertexArray(dynamicSky.domeVao);
    gl.drawElements(gl.TRIANGLES, dynamicSky.domeIndexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);

    gl.depthFunc(gl.LESS);
    gl.useProgram(null);
}
