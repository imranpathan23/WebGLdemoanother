// Global Tornado Variables
var tornadoShaderProgramObject = null;
var vao_tornado = null;
var vbo_position_tornado = null;
var vbo_index_tornado = null;

var mvpUniform_tornado, modelMatrixUniform_tornado, viewMatrixUniform_tornado;
var colorUniform_tornado, alphaUniform_tornado, timeUniform_tornado;

var gTornadoIndexCount = 0;
var gTornadoTime = 0.0;

function initializeTornado() {
    //*************Vertex Shader*******************
    var vertexShaderObject = gl.createShader(gl.VERTEX_SHADER);
    var vertexShaderSourceCode =
        "#version 300 es \n" +
        "precision highp float;" +
        "in vec4 vPosition;" +
        "uniform mat4 u_mvp_matrix;" +
        "uniform mat4 u_model_matrix;" +
        "uniform mat4 u_view_matrix;" +
        "uniform float u_time;" +
        "out vec3 out_normal;" +
        "out vec3 out_fragPos;" +
        "out float out_density;" +
        "out float out_viewDepth;" +
        "float sinNoise(vec2 p,float f,float t){return sin((p.x*0.7+p.y*1.3)*f+t);}" +
        "void main(void) {" +
        "   float t=(vPosition.y+3.0)/7.0; t=clamp(t,0.0,1.0);" +
        "   float ang=(u_time+30.0)*(1.5-t*1.1);" +
        "   float s=sin(ang), c=cos(ang);" +
        "   vec3 pos=vPosition.xyz;" +
        "   float w1=sinNoise(pos.xz,6.0,u_time*1.8);" +
        "   float w2=sinNoise(pos.xz+vec2(12.1,7.3),12.0,u_time*2.9);" +
        "   float wob=(w1+w2)*0.09;" +
        "   vec3 rp;" +
        "   rp.x=(pos.x+wob)*c-(pos.z+wob)*s;" +
        "   rp.z=(pos.x+wob)*s+(pos.z+wob)*c;" +
        "   rp.y=pos.y;" +
        "   rp.x+=0.4*sin(u_time*0.7+t*6.0)*t*1.2;" +
        "   rp.z+=0.15*cos(u_time*0.9+t*4.0)*t;" +
        "   vec4 wp=u_model_matrix*vec4(rp,1.0);" +
        "   vec4 vp=u_view_matrix*wp;" +
        "   out_viewDepth=-vp.z;" +
        "   out_fragPos=wp.xyz;" +
        "   out_normal=normalize(vec3(rp.x,0.0,rp.z));" +
        "   out_density=smoothstep(0.0,0.6,1.0-length(rp.xz)/3.0);" +
        "   gl_Position=u_mvp_matrix*vec4(rp,1.0);" +
        "}";

    gl.shaderSource(vertexShaderObject, vertexShaderSourceCode);
    gl.compileShader(vertexShaderObject);

    //*************Fragment Shader*******************
    var fragmentShaderObject = gl.createShader(gl.FRAGMENT_SHADER);
    var fragmentShaderSourceCode =
        "#version 300 es \n" +
        "precision highp float;" +
        "in vec3 out_normal;" +
        "in vec3 out_fragPos;" +
        "in float out_density;" +
        "in float out_viewDepth;" +
        "uniform vec3 u_color;" +
        "uniform float u_alpha;" +
        "out vec4 FragColor;" +
        "void main(void) {" +
        "   vec3 ld=normalize(vec3(10.0,20.0,10.0)-out_fragPos);" +
        "   float diff=max(dot(normalize(out_normal),ld),0.0);" +
        "   vec3 col=(vec3(0.18)+diff)*u_color;" +
        "   float fog=clamp((100.0-out_viewDepth)/(100.0-10.0),0.0,1.0);" +
        "   FragColor=vec4(mix(vec3(0.04,0.05,0.08),col,fog), clamp(u_alpha*out_density,0.02,0.95));"+
        "}";

    gl.shaderSource(fragmentShaderObject, fragmentShaderSourceCode);
    gl.compileShader(fragmentShaderObject);

    // Program
    tornadoShaderProgramObject = gl.createProgram();
    gl.attachShader(tornadoShaderProgramObject, vertexShaderObject);
    gl.attachShader(tornadoShaderProgramObject, fragmentShaderObject);
    gl.bindAttribLocation(tornadoShaderProgramObject, 0, "vPosition");
    gl.linkProgram(tornadoShaderProgramObject);

    // Uniforms
    mvpUniform_tornado = gl.getUniformLocation(tornadoShaderProgramObject, "u_mvp_matrix");
    modelMatrixUniform_tornado = gl.getUniformLocation(tornadoShaderProgramObject, "u_model_matrix");
    viewMatrixUniform_tornado = gl.getUniformLocation(tornadoShaderProgramObject, "u_view_matrix");
    colorUniform_tornado = gl.getUniformLocation(tornadoShaderProgramObject, "u_color");
    alphaUniform_tornado = gl.getUniformLocation(tornadoShaderProgramObject, "u_alpha");
    timeUniform_tornado = gl.getUniformLocation(tornadoShaderProgramObject, "u_time");

    // Geometry
    var tornadoData = createTornadoGeometry();
    vao_tornado = gl.createVertexArray();
    gl.bindVertexArray(vao_tornado);

    vbo_position_tornado = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_position_tornado);
    gl.bufferData(gl.ARRAY_BUFFER, tornadoData.vertices, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);

    vbo_index_tornado = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, vbo_index_tornado);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tornadoData.indices, gl.STATIC_DRAW);

    gl.bindVertexArray(null);
}

function createTornadoGeometry() {
    var vertices = [], indices = [];
    var height = 7.0, rings = 200, points = 64;
    for (var r = 0; r < rings; r++) {
        var t = r / (rings - 1);
        var radius = 3.0 * (1.0 - t) + 0.05 * Math.pow(t, 4.0);
        var twist = Math.pow(1.0 - t, 1.6) * 20.0;
        for (var p = 0; p < points; p++) {
            var ang = (p / points) * 2.0 * Math.PI + twist;
            var rJ = radius + 0.03 * Math.sin((r * 7 + p * 11) * 0.13);
            vertices.push(rJ * Math.cos(ang), (1.0 - t) * height - height * 0.4, rJ * Math.sin(ang));
        }
    }
    for (var r = 0; r < rings - 1; r++) {
        for (var p = 0; p < points; p++) {
            var c = r * points + p, n = r * points + (p + 1) % points;
            var b = (r + 1) * points + p, bn = (r + 1) * points + (p + 1) % points;
            indices.push(c, b, n, n, b, bn);
        }
    }
    gTornadoIndexCount = indices.length;
    return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

function displayTornado(modelMatrix, viewMatrix, projectionMatrix) {
    gl.useProgram(tornadoShaderProgramObject);

    var mvp = mat4.create();
    mat4.multiply(mvp, projectionMatrix, viewMatrix);
    mat4.multiply(mvp, mvp, modelMatrix);

    gl.uniformMatrix4fv(mvpUniform_tornado, false, mvp);
    gl.uniformMatrix4fv(modelMatrixUniform_tornado, false, modelMatrix);
    gl.uniformMatrix4fv(viewMatrixUniform_tornado, false, viewMatrix);
    gl.uniform3f(colorUniform_tornado, 0.65, 0.68, 0.72);
    gl.uniform1f(alphaUniform_tornado, 0.85);
    gl.uniform1f(timeUniform_tornado, gTornadoTime * 3.0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.bindVertexArray(vao_tornado);
    gl.drawElements(gl.TRIANGLES, gTornadoIndexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);


}

function updateTornado()
{
    gTornadoTime += 0.016;
}
function uninitializeTornado() {
    // Code
    if (vao_tornado) {
        gl.deleteVertexArray(vao_tornado);
        vao_tornado = null;
    }

    if (vbo_position_tornado) {
        gl.deleteBuffer(vbo_position_tornado);
        vbo_position_tornado = null;
    }

    if (vbo_index_tornado) {
        gl.deleteBuffer(vbo_index_tornado);
        vbo_index_tornado = null;
    }

    if (tornadoShaderProgramObject) {
        gl.useProgram(tornadoShaderProgramObject);
        var shaderObjects = gl.getAttachedShaders(tornadoShaderProgramObject);

        if (shaderObjects) {
            for (let i = 0; i < shaderObjects.length; i++) {
                gl.detachShader(tornadoShaderProgramObject, shaderObjects[i]);
                gl.deleteShader(shaderObjects[i]);
                shaderObjects[i] = null;
            }
        }

        gl.useProgram(null);
        gl.deleteProgram(tornadoShaderProgramObject);
        tornadoShaderProgramObject = null;
    }
}

window.initializeTornado = initializeTornado;
window.displayTornado = displayTornado;
window.uninitializeTornado = uninitializeTornado;
