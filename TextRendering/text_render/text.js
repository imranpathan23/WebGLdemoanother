// Global variables
var textRendererShaderProgramObject = 0;
var projectionMatrixUniform = 0;
var textureSamplerUniform = 0;
var text_renderer_vao = 0;
var text_renderer_vbo_position = 0;
var text_renderer_vbo_texcoord = 0;
var textureHelloWorld = null;

const TextRendererAttributes =
{
    AMC_ATTRIBUTE_POSITION: 0,
    AMC_ATTRIBUTE_TEXCOORD: 1,
};

// Function definitions
async function initializeTextRenderer(gl)
{
    //  load font
    const font = new FontFace("MyFont", `url("text_render/pieces_of_eight.ttf")`);
    await font.load();
    document.fonts.add(font);

    //  VERTEX SHADER
    //  i.  write the shader source code    
    var vertexShaderSourceCode = 
        "#version 300 es\n" +
        "in vec4 aPosition;\n" +
        "in vec2 aTexCoord;\n" +
        "uniform mat4 uProjectionMatrix;\n" +
        "out vec2 out_texCoord;\n" +
        "void main(void)\n" +
        "{\n" +
        "   gl_Position = uProjectionMatrix * aPosition;\n" +
        "   out_texCoord = aTexCoord;\n" +
        "}\n";
    //  ii. create the shader object
    var vertexShaderObject = gl.createShader(gl.VERTEX_SHADER);
    //  iii.give the shader source code to shader object
    gl.shaderSource(vertexShaderObject, vertexShaderSourceCode);
    //  iv. compile the shader
    gl.compileShader(vertexShaderObject);
    //  v.  do shader compilation error checking
    if (gl.getShaderParameter(vertexShaderObject, gl.COMPILE_STATUS) == false) {
        var error = gl.getShaderInfoLog(vertexShaderObject);
        if (error.length > 0) {
            alert(error);
            uninitialize();
        } else {
            alert("Vertex Shader Compilation failed with error.length <= 0");
            uninitialize();
        }
    }

    //  [FRAGMENT SHADER]
    //  i.  write the shader source code
    var fragmentShaderSourceCode =
        "#version 300 es\n" +
        "precision highp float;\n" +
        "in vec2 out_texCoord;\n" +
        "uniform sampler2D uTextureSampler;\n" +
        "out vec4 FragColor;\n" +
        "void main(void)\n" +
        "{\n" +
        "   FragColor = texture(uTextureSampler, out_texCoord);\n" +
        "}\n";
    //  ii. create shader object
    var fragmentShaderObject = gl.createShader(gl.FRAGMENT_SHADER);
    //  iii.give shader source code to shader object
    gl.shaderSource(fragmentShaderObject, fragmentShaderSourceCode);
    //  iv. compile the shader
    gl.compileShader(fragmentShaderObject);
    //  v.  do shader compilation error checking
    if (gl.getShaderParameter(fragmentShaderObject, gl.COMPILE_STATUS) == false) {
        var error = gl.getShaderInfoLog(fragmentShaderObject);
        if (error.length > 0) {
            alert(error);
        } else {
            alert("Fragment Shader Compilation failed with error.length <= 0");
        }
        uninitialize();
    }

    //  [CREATE, ATTACH, LINK SHADER PROGRAM OBJECT]
    //  i.  create shader program object
    textRendererShaderProgramObject = gl.createProgram();
    //  ii. attach shader objects to shader program object
    gl.attachShader(textRendererShaderProgramObject, vertexShaderObject);
    gl.attachShader(textRendererShaderProgramObject, fragmentShaderObject);
    //  bind shader attribute at a certain index in shader to same index in host program
    gl.bindAttribLocation(textRendererShaderProgramObject, TextRendererAttributes.AMC_ATTRIBUTE_POSITION, "aPosition");
    gl.bindAttribLocation(textRendererShaderProgramObject, TextRendererAttributes.AMC_ATTRIBUTE_TEXCOORD, "aTexCoord");
    //  iii.tell to link shader objects to shader program object
    gl.linkProgram(textRendererShaderProgramObject);
    //  iv. check for link error logs
    if (gl.getProgramParameter(textRendererShaderProgramObject, gl.LINK_STATUS) == false) {
        var error = gl.getProgramInfoLog(textRendererShaderProgramObject);
        if (error.length > 0) {
            alert(error);
        } else {
            alert("Shader Link failed with error.length <= 0");
        }
        uninitialize();
    }

    //  get the required uniform location from the shader
    projectionMatrixUniform = gl.getUniformLocation(textRendererShaderProgramObject, "uProjectionMatrix");
    textureSamplerUniform = gl.getUniformLocation(textRendererShaderProgramObject, "uTextureSampler");

    //  PYRAMID
    //  provide vertex position, color, normal, texcod etc
    var position = new Float32Array([
        canvas.width, canvas.height, 0,
        0, canvas.height, 0,
        0, 0, 0,
        canvas.width, 0, 0
    ]);

    var textCoords = new Float32Array([
        // front
        1.0, 1.0, // top-right of front
        0.0, 1.0, // top-left of front
        0.0, 0.0, // bottom-left of front
        1.0, 0.0, // bottom-right of front
    ]);

    //  Vertex Array Object for arrays of vertex TextRendererAttributes
    text_renderer_vao = gl.createVertexArray();
    gl.bindVertexArray(text_renderer_vao);

    //  Position
    //  i.  
    text_renderer_vbo_position = gl.createBuffer();
    //  ii.
    gl.bindBuffer(gl.ARRAY_BUFFER, text_renderer_vbo_position);
    //  iii.
    gl.bufferData(gl.ARRAY_BUFFER, position, gl.STATIC_DRAW);
    //  iv. 
    gl.vertexAttribPointer(TextRendererAttributes.AMC_ATTRIBUTE_POSITION, 3, gl.FLOAT, false, 0, 0);
    //  v.  
    gl.enableVertexAttribArray(TextRendererAttributes.AMC_ATTRIBUTE_POSITION);
    //  vi. 
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    
    //  texture / tex coords
    //  i.  
    text_renderer_vbo_texcoord = gl.createBuffer();
    //  ii.
    gl.bindBuffer(gl.ARRAY_BUFFER, text_renderer_vbo_texcoord);
    //  iii.
    gl.bufferData(gl.ARRAY_BUFFER, textCoords, gl.STATIC_DRAW);
    //  iv. 
    gl.vertexAttribPointer(TextRendererAttributes.AMC_ATTRIBUTE_TEXCOORD, 2, gl.FLOAT, false, 0, 0);
    //  v.  
    gl.enableVertexAttribArray(TextRendererAttributes.AMC_ATTRIBUTE_TEXCOORD);
    //  vi. 
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    //  unbind text_renderer_vao
    gl.bindVertexArray(null);

    //  create texture
    drawText("text_canvas", "Hello World");
    textureHelloWorld = createCanvasTexture(gl, "text_canvas");
}

function drawTextTexture(gl, projectionMatrix)
{
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(textRendererShaderProgramObject);
    gl.uniformMatrix4fv(projectionMatrixUniform, false, projectionMatrix);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textureHelloWorld);
    gl.uniform1i(textureSamplerUniform, 0);

    gl.bindVertexArray(text_renderer_vao);
    gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, null);

    gl.useProgram(null);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
}

function drawText(canvasId, text)
{
    const canvas = document.getElementById(canvasId);
    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.font = "48px MyFont";
    ctx.fillStyle = "red";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";

    ctx.fillText(text, 30, canvas.height);
}

function createCanvasTexture(gl, canvasId)
{
    const canvas = document.getElementById(canvasId);
    
    var texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        canvas
    );

    return texture;
}
