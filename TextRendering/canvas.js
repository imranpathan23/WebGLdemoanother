var canvas = null;
var gl = null;              //  it's context
var bFullScreen = false;
var canvas_original_width = 0;
var canvas_original_height = 0;

//  WebGL related variables
const MyAttributes =
{
    AMC_ATTRIBUTE_POSITION: 0,
};

var shaderProgramObject = null;
var mvpMatrixUniform;
var vao = null;
var vbo_position = null;
var perspectiveProjectionMatrix;

//  Rotation angles
var angleCube = 0.0;

async function main()
{ 
    //  code
    //  get canvas
    canvas = document.getElementById("05_3drotation_bwcube");
    if (canvas == null) {
        console.log("canvas cannot be obtained\n");
    } else {
        console.log("canvas obtained successfully\n");
    }

    //  get height and width
    canvas_original_width = canvas.width;
    canvas_original_height = canvas.height;

    //  register our callback functions as event listeners
    window.addEventListener("keydown", keyDown, false);
    window.addEventListener("click", mouseDown, false);
    window.addEventListener("resize", resize, false);

    //  initialize
    await initialize();
    resize();       //  warm up resize
    display();      //  no game loop in web
}

function keyDown(event)
{
    //  code
    switch (event.keyCode) {
        case 70:                //  F
        case 102:               //  f
            bFullScreen = !bFullScreen;
            toggleFullScreen();
            break;
        
        case 27:                //  Escape / Exit
        case 69:                //  E
        case 101:               //  e
            uninitialize();
            window.close();     //  close browser window
            break;
    }
}

function mouseDown()
{
    //  code
}

function toggleFullScreen() 
{
    //  code
    //  this code is general code for full screen
    //  but this change browser to browser
    //  Mozilla and Chrome works best (Opera follows chrome)
    var fullScreenElement = document.fullscreenElement ||       //  google chrome and opera
                            document.mozFullScreenElement ||    //  mozilla firefox
                            document.webkitFullscreenElement || //  apple safari
                            document.msFullscreenElement ||     //  microsoft edge
                            null;                               //  no full screen element or not in fullscreen
    
    if (fullScreenElement == null) {
        if (canvas.requestFullscreen) canvas.requestFullscreen();                   //  google chrome and opera
        else if (canvas.mozRequestFullScreen) canvas.mozRequestFullScreen();        //  mozilla firefox
        else if (canvas.webkitRequestFullscreen) canvas.webkitRequestFullscreen();  //  apple safari
        else if (canvas.msRequestFullscreen) canvas.msRequestFullscreen();          //  microsoft edge
    } else {
        if (document.exitFullscreen) document.exitFullscreen();                     //  google chrome and opera
        else if (document.mozCancelFullScreen) document.mozCancelFullScreen();      //  mozilla firefox
        // else if (document.mozExitFullScreen) document.mozExitFullScreen();          //  mozilla firefox
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();    //  apple safari
        else if (document.msExitFullscreen) document.msExitFullscreen();            //  microsoft edge
    }
}

//  stub functions
async function initialize()
{
    //  code
    //  get webgl2 context
    gl = canvas.getContext("webgl2");
    if (gl == null) {
        console.log("Failed to get WebGL2 context.\n");
    } else {
        console.log("Successfully get WebGL2 context.\n");
    }

    //  set viewport width and height
    gl.viewportWidth = canvas.width;
    gl.viewportHeight = canvas.height;

    //  VERTEX SHADER
    //  i.  write the shader source code    
    var vertexShaderSourceCode = 
        "#version 300 es\n" +
        "in vec4 aPosition;\n" +
        "uniform mat4 uMVPMatrix;\n" +
        "void main(void)\n" +
        "{\n" +
        "   gl_Position = uMVPMatrix * aPosition;\n" +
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
        "out vec4 FragColor;\n" +
        "void main(void)\n" +
        "{\n" +
        "   FragColor = vec4(1.0f, 1.0f, 1.0f, 1.0f);\n" +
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
    shaderProgramObject = gl.createProgram();
    //  ii. attach shader objects to shader program object
    gl.attachShader(shaderProgramObject, vertexShaderObject);
    gl.attachShader(shaderProgramObject, fragmentShaderObject);
    //  bind shader attribute at a certain index in shader to same index in host program
    gl.bindAttribLocation(shaderProgramObject, MyAttributes.AMC_ATTRIBUTE_POSITION, "aPosition");
    //  iii.tell to link shader objects to shader program object
    gl.linkProgram(shaderProgramObject);
    //  iv. check for link error logs
    if (gl.getProgramParameter(shaderProgramObject, gl.LINK_STATUS) == false) {
        var error = gl.getProgramInfoLog(shaderProgramObject);
        if (error.length > 0) {
            alert(error);
        } else {
            alert("Shader Link failed with error.length <= 0");
        }
        uninitialize();
    }

    //  get the required uniform location from the shader
    mvpMatrixUniform = gl.getUniformLocation(shaderProgramObject, "uMVPMatrix");

    //  provide vertex position, color, normal, texcod etc
    var cubePosition = new Float32Array([
        // front
        1.0,  1.0,  1.0, // top-right of front
        -1.0,  1.0,  1.0, // top-left of front
        -1.0, -1.0,  1.0, // bottom-left of front
        1.0, -1.0,  1.0, // bottom-right of front

        // right
        1.0,  1.0, -1.0, // top-right of right
        1.0,  1.0,  1.0, // top-left of right
        1.0, -1.0,  1.0, // bottom-left of right
        1.0, -1.0, -1.0, // bottom-right of right

        // back
        1.0,  1.0, -1.0, // top-right of back
        -1.0,  1.0, -1.0, // top-left of back
        -1.0, -1.0, -1.0, // bottom-left of back
        1.0, -1.0, -1.0, // bottom-right of back

        // left
        -1.0,  1.0,  1.0, // top-right of left
        -1.0,  1.0, -1.0, // top-left of left
        -1.0, -1.0, -1.0, // bottom-left of left
        -1.0, -1.0,  1.0, // bottom-right of left

        // top
        1.0,  1.0, -1.0, // top-right of top
        -1.0,  1.0, -1.0, // top-left of top
        -1.0,  1.0,  1.0, // bottom-left of top
        1.0,  1.0,  1.0, // bottom-right of top

        // bottom
        1.0, -1.0,  1.0, // top-right of bottom
        -1.0, -1.0,  1.0, // top-left of bottom
        -1.0, -1.0, -1.0, // bottom-left of bottom
        1.0, -1.0, -1.0, // bottom-right of bottom
    ]);

    //  Vertex Array Object for arrays of vertex attributes
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    //  Position
    //  i.  
    vbo_position = gl.createBuffer();
    //  ii.
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo_position);
    //  iii.
    gl.bufferData(gl.ARRAY_BUFFER, cubePosition, gl.STATIC_DRAW);
    //  iv. 
    gl.vertexAttribPointer(MyAttributes.AMC_ATTRIBUTE_POSITION, 3, gl.FLOAT, false, 0, 0);
    //  v.  
    gl.enableVertexAttribArray(MyAttributes.AMC_ATTRIBUTE_POSITION);
    //  vi. 
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    //  unbind vao
    gl.bindVertexArray(null);

    //  DEPTH INITIALIZATION
    gl.clearDepth(1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    //  Initialize Text Renderer
    await initializeTextRenderer(gl);

    //  clear color
    gl.clearColor(0.25, 0.25, 0.25, 1.0);

    //  initialize perspectiveProjectionMatrix
    perspectiveProjectionMatrix = mat4.create();    //  create and set matrix to identity
}

//  no parameter available to regitering it in addEventListener
function resize() 
{
    //  code
    if (bFullScreen) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    } else {
        canvas.width = canvas_original_width;
        canvas.height = canvas_original_height;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);

    //  do perspective projection
    mat4.perspective(
        perspectiveProjectionMatrix,
        45.0,
        parseFloat(canvas.width) / parseFloat(canvas.height),
        0.1,
        100.0
    );
}

function display()
{
    //  variables
    var requestAnimationFrame = window.requestAnimationFrame ||         //  googlechrome
                                window.mozRequestAnimationFrame ||      //  mozilla firefox
                                window.oRequestAnimationFrame ||        //  opera
                                window.webkitRequestAnimationFrame ||   //  apple safari
                                window.msRequestAnimationFrame;         //  microsoft edge

    //  code
    //  clear color
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    //  use shader program object
    gl.useProgram(shaderProgramObject);

    //  transformations
    var modelViewMatrix = mat4.create();
    var translationMatrix = mat4.create();
    var rotationMatrixX = mat4.create();
    var rotationMatrixY = mat4.create();
    var rotationMatrixZ = mat4.create();
    var rotationMatrix = mat4.create();
    var modelViewProjectionMatrix = mat4.create();
    mat4.translate(translationMatrix, translationMatrix, [0.0, 0.0, -5.0]);
    mat4.rotateX(rotationMatrixX, rotationMatrixX, angleCube);
    mat4.rotateY(rotationMatrixY, rotationMatrixY, angleCube);
    mat4.rotateZ(rotationMatrixZ, rotationMatrixZ, angleCube);
    mat4.multiply(rotationMatrix, rotationMatrixX, rotationMatrixY);
    mat4.multiply(rotationMatrix, rotationMatrix, rotationMatrixZ);
    mat4.multiply(modelViewMatrix, translationMatrix, rotationMatrix);
    mat4.multiply(modelViewProjectionMatrix, perspectiveProjectionMatrix, modelViewMatrix);

    //  send above matrix to vertex shader in uniform
    gl.uniformMatrix4fv(mvpMatrixUniform, false, modelViewProjectionMatrix);

    //  bind with vao
    gl.bindVertexArray(vao);

    //  draw the vertex arrays
    gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
    gl.drawArrays(gl.TRIANGLE_FAN, 4, 4);
    gl.drawArrays(gl.TRIANGLE_FAN, 8, 4);
    gl.drawArrays(gl.TRIANGLE_FAN, 12, 4);
    gl.drawArrays(gl.TRIANGLE_FAN, 16, 4);
    gl.drawArrays(gl.TRIANGLE_FAN, 20, 4);
    
    //  unbind with vao
    gl.bindVertexArray(null);

    //  unuse shader program object
    gl.useProgram(null);

    //  draw text
    var orthographicProjectionMatrix = mat4.create();
    mat4.ortho(
        orthographicProjectionMatrix,
        0, canvas.width,
        0, canvas.height,
        -1, 1
    );
    drawTextTexture(gl, orthographicProjectionMatrix);
    
    //  double buffering / swap buffers
    requestAnimationFrame(display, canvas);

    //  call update here as no gameloop available
    update();
}

function update()
{
    //  code
    angleCube += 0.01;
    if (angleCube >= 360.0)
        angleCube -= 360.0;
}

function uninitialize()
{
    //  code
    //  restore full screen
    if (bFullScreen) toggleFullScreen();

    //  free vbo_position
    if (vbo_position) {
        gl.deleteBuffer(vbo_position);
        vbo_position = null;
    }

    //  free vao
    if (vao) {
        gl.deleteVertexArray(vao);
        vao = null;
    }

    //  detach / delete shader objects and delet shader program object
    if (shaderProgramObject) {
        gl.useProgram(shaderProgramObject);
        var shaderObjects = gl.getAttachedShaders(shaderProgramObject);
        if (shaderObjects.length > 0) {
            for (let i = 0; i < shaderObjects.length; i++) {
                gl.detachShader(shaderProgramObject, shaderObjects[i]);
                gl.deleteShader(shaderObjects[i]);
                shaderObjects[i] = null;
            }
        }
        gl.useProgram(null);
        gl.deleteProgram(shaderProgramObject);
        shaderProgramObject = null;
    }
}
