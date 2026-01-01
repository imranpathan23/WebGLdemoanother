
// WebGL Related variable's

var LightningShaderProgramObject = null;
var modelUniform;
var viewUniform;
var projUniform;

var vao_background = null;
var vao_lightning = null;

var vbo_background = null;
var vbo_lightning = null;

var perspectiveProjectionMatrix;

var flash = 0.0;
var flashUniform;
var IsFlashUniform;
var lightningGlowUniform;

var lightningPoints = new Float32Array(0); // Dynamically sized
var lightningGlow = 1.0;


function initializeLightning()
{
   // VERTEX SHADER
    var vertexShaderSourceCode = 
        "#version 300 es\n" +
        "precision highp float;\n" +
        "in vec3 aPosition;\n"+
        "uniform mat4 uModelMatrix;\n"+
        "uniform mat4 uViewMatrix;\n"+
        "uniform mat4 uProjMatrix;\n"+
        "uniform int uIsFlash;\n"+
        "uniform float uFlash;\n"+
        "uniform float uLightningGlow;\n"+
        "out float outFlash;\n"+
        "out float outIsLightning;\n"+
        "out float outLightningGlow;\n"+
        "void main(void)\n"+ 
        "{\n" +
        "   vec3 viewpos = vec3(aPosition.x, aPosition.y, -2.0);\n" +
            "gl_Position = uProjMatrix * vec4(viewpos, 1.0);\n"+
            "outIsLightning = (uIsFlash == 1) ? 0.0 : 1.0;\n"+
            "outFlash = uFlash;\n"+
            "outLightningGlow = uLightningGlow;\n"+
        "}\n"

    var vertexShaderObject = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vertexShaderObject, vertexShaderSourceCode);
    gl.compileShader(vertexShaderObject);

    // FRAGMENT SHADER
    var fragmentShaderSourceCode = 
        "#version 300 es\n"+
        "precision highp float;\n"+
        "in float outFlash;\n"+
        "in float outIsLightning;\n"+
        "in float outLightningGlow;\n"+
        "out vec4 FragColor;\n"+
        "void main(void) \n"+
        "{\n"+
            "vec3 skyColor = vec3(0.01, 0.01, 0.08);\n"+
            "vec3 boltColor = vec3(1.0, 1.0, 1.0);\n"+ 
            "if(outIsLightning > 0.5)\n"+
            "{\n"+
                "FragColor = vec4(boltColor * outLightningGlow, outLightningGlow);\n"+
            "}\n"+
            "else\n"+ 
            "{\n"+
                "vec3 finalSky = skyColor + (vec3(0.5, 0.5, 0.7) * outFlash);\n"+
                "FragColor = vec4(finalSky, 1.0);\n"+
            "}\n"+
        "}";

    var fragmentShaderObject = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fragmentShaderObject, fragmentShaderSourceCode);
    gl.compileShader(fragmentShaderObject);

    // Program
    LightningShaderProgramObject = gl.createProgram();
    gl.attachShader(LightningShaderProgramObject, vertexShaderObject);
    gl.attachShader(LightningShaderProgramObject, fragmentShaderObject);
    gl.bindAttribLocation(LightningShaderProgramObject, WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, "aPosition");
    gl.linkProgram(LightningShaderProgramObject);

    modelUniform = gl.getUniformLocation(LightningShaderProgramObject, "uModelMatrix");
    viewUniform = gl.getUniformLocation(LightningShaderProgramObject, "uViewMatrix");
    projUniform = gl.getUniformLocation(LightningShaderProgramObject, "uProjMatrix");
    flashUniform = gl.getUniformLocation(LightningShaderProgramObject, "uFlash");
    IsFlashUniform = gl.getUniformLocation(LightningShaderProgramObject, "uIsFlash");
    lightningGlowUniform = gl.getUniformLocation(LightningShaderProgramObject, "uLightningGlow");

    // Background VAO
    var background_position = new Float32Array([-100.0, 100.0, 0.0, -100.0, -100.0, 0.0, 100.0, -100.0, 0.0, 100.0, 100.0, 0.0]);
    
    vao_background = gl.createVertexArray();
    gl.bindVertexArray(vao_background);

    vbo_background = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_background);
    gl.bufferData(gl.ARRAY_BUFFER, background_position, gl.STATIC_DRAW);
    gl.vertexAttribPointer(WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION);

    // Lightning VAO
    vao_lightning = gl.createVertexArray();
    gl.bindVertexArray(vao_lightning);

    vbo_lightning = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_lightning);
    gl.bufferData(gl.ARRAY_BUFFER, 16000 * 4, gl.DYNAMIC_DRAW); 
    gl.vertexAttribPointer(WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);

    perspectiveProjectionMatrix = mat4.create();
}

function createBolt(x1, y1, x2, y2, displace, depth) {
    let results = [];

    function segment(ax, ay, bx, by, disp, d) {
        if (d <= 0) {
            results.push(ax, ay, bx, by);
        } else {
            let midX = (ax + bx) / 2 + (Math.random() - 0.5) * disp;
            let midY = (ay + by) / 2 + (Math.random() - 0.5) * disp;

            let branchProb = (d < 3) ? 0.25 : 0.12; 
            
            if (Math.random() < branchProb && d > 1) {
                let angle = Math.atan2(by - ay, bx - ax);
                let branchAngle = angle + (Math.random() - 0.5) * 2.2; 
                let length = Math.sqrt((bx-ax)*(bx-ax) + (by-ay)*(by-ay)) * 0.65;
                
                let branchEndX = midX + Math.cos(branchAngle) * length;
                let branchEndY = midY + Math.sin(branchAngle) * length;

                segment(midX, midY, branchEndX, branchEndY, disp * 0.5, d - 1);
            }

            segment(ax, ay, midX, midY, disp * 0.5, d - 1);
            segment(midX, midY, bx, by, disp * 0.5, d - 1);
        }
    }

    segment(x1, y1, x2, y2, displace, depth);
    return new Float32Array(results);
}

function updateLightning()
{
 if (Math.random() > 0.95) {
        let startX = (Math.random() - 0.5) * 20.0;
        let endX = startX + (Math.random() - 0.5) * 2.0;

        lightningPoints = createBolt(startX, 2.2, endX, -2.2, 1.5, 8);
        
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo_lightning);
        gl.bufferData(gl.ARRAY_BUFFER, lightningPoints, gl.DYNAMIC_DRAW);
        
        flash = 1.0;
        lightningGlow = 1.0;
    }

    flash *= 0.82; 
    lightningGlow *= 0.92;
}

function displayLightning()
{
gl.depthMask(false);

   gl.useProgram(LightningShaderProgramObject);

    // 1. Draw Background Flash
    gl.uniformMatrix4fv(modelUniform, false, modelMatrix);
    gl.uniformMatrix4fv(viewUniform, false, viewMatrix);
    gl.uniformMatrix4fv(projUniform, false, perspectiveProjectionMatrix);

    gl.uniform1i(IsFlashUniform, 1);
    gl.uniform1f(flashUniform, flash);
    gl.bindVertexArray(vao_background);
    gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);

    // 2. Draw Lightning Bolt (Double-Pass Bloom)
    if (lightningGlow > 0.01 && lightningPoints.length > 0) {
        gl.uniform1i(IsFlashUniform, 0);

        gl.bindVertexArray(vao_lightning);

        // Core White-Blue Glow
        gl.uniform1f(lightningGlowUniform, lightningGlow);
        gl.lineWidth(5.5);
        gl.drawArrays(gl.LINES, 0, lightningPoints.length / 2);

        // Outer Soft Haze (Additive)
        gl.uniform1f(lightningGlowUniform, lightningGlow * 0.3);
        gl.lineWidth(4.0);
        gl.drawArrays(gl.LINES, 0, lightningPoints.length / 2);
    }

    gl.bindVertexArray(null);
    gl.useProgram(null);

    gl.depthMask(true);
}

function uninitializeLightning()
{
    if (vbo_background) {
        gl.deleteBuffer(vbo_background);
    }
    if (vbo_lightning) {
        gl.deleteBuffer(vbo_lightning);
    }
    if (vao_background) {
        gl.deleteVertexArray(vao_background);
    }
    if (vao_lightning) {
        gl.deleteVertexArray(vao_lightning);
    }

    if (LightningShaderProgramObject) {
        gl.useProgram(LightningShaderProgramObject);
        var shaders = gl.getAttachedShaders(LightningShaderProgramObject);
        for (var i = 0; i < shaders.length; i++) {
            gl.detachShader(LightningShaderProgramObject, shaders[i]);
            gl.deleteShader(shaders[i]);
        }
        gl.useProgram(null);
        gl.deleteProgram(LightningShaderProgramObject);
    }
}

