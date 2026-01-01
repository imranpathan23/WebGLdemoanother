
class RainDrop {
    constructor(_x, _y, _z, _speed) {
        this.x = _x;
        this.y = _y;
        this.z = _z;
        this.speed = _speed;
    }
};
class RainEffect {
    constructor() {
        this.shaderProgramObjectForRain = null;

        this.modelMatrixUniform;
        this.viewMatrixUniform;
        this.projectionMatrixUniform;

        this.vao = null;
        this.vbo_position = null;
        this.vbo_texcoord = null;

        this.texture_RainDrop;
        this.textureSamplerUniform;

        this.rainDropUniform;

        this.totalRainAreaWidth = canvas_original_width * 10;
        this.totalRainAreaHeight = canvas_original_height * 10;
        this.totalRainAreaDepth = canvas_original_width * 10;

        this.rain = null;

        this.rainDrops = 5000;
    }

    init_rainArray() {
        const rainArray = [];
        for (var i = 0; i < this.rainDrops; i++) {
            rainArray.push(new RainDrop(0.0, 0.0, 0.0, 0.0));
        }
        return rainArray;
    }

    initializeRain() {
        this.rain = this.init_rainArray();

        //VERTEX SHADER
        var vertexShaderSourceCodeForRain =
            "#version 300 es\n" +
            "in vec4 aPosition;\n" +
            "in vec2 aTexCoord;\n" +
            "uniform vec3 uRainDrop;\n" +
            "uniform mat4 uModelMatrix;\n" +
            "uniform mat4 uViewMatrix;\n" +
            "uniform mat4 uProjMatrix;\n" +
            "out vec2 Out_TexCoord;\n" +
            "void main(void)\n" +
            "{\n" +
            "   vec3 camRight = vec3(uViewMatrix[0][0], uViewMatrix[1][0], uViewMatrix[2][0]);\n" +
            "   vec3 camUp = vec3(uViewMatrix[0][1], uViewMatrix[1][1], uViewMatrix[2][1]);\n" +
            "   vec3 worldPos = uRainDrop + camRight * aPosition.x + camUp * aPosition.y;\n" +
            "	gl_Position = uProjMatrix * uViewMatrix * uModelMatrix * vec4(worldPos, 1.0);\n" +
            "	Out_TexCoord = aTexCoord;\n" +
            "}\n";

        var vertexShaderObjectForRain = gl.createShader(gl.VERTEX_SHADER);

        gl.shaderSource(vertexShaderObjectForRain, vertexShaderSourceCodeForRain);

        gl.compileShader(vertexShaderObjectForRain);

        if (gl.getShaderParameter(vertexShaderObjectForRain, gl.COMPILE_STATUS) == false) {
            var error = gl.getShaderInfoLog(vertexShaderObjectForRain);
            if (error.length > 0) {
                alert(error);
                uninitialize();
            }
        }
        else {
            console.log("Vertex shader compiled.");
        }

        //FRAGMENT SHADER
        var fragmentShaderSourceCodeForRain =
            "#version 300 es\n" +
            "precision highp float;\n" +
            "precision highp sampler2D;\n" +
            "in vec2 Out_TexCoord;\n" +
            "uniform sampler2D uTextureSampler;\n" +
            "out vec4 FragColor;\n" +
            "void main(void)\n" +
            "{\n" +
            "	FragColor = texture(uTextureSampler, Out_TexCoord);\n" +
            "}\n";

        var fragmentShaderObjectForRain = gl.createShader(gl.FRAGMENT_SHADER);

        gl.shaderSource(fragmentShaderObjectForRain, fragmentShaderSourceCodeForRain);

        gl.compileShader(fragmentShaderObjectForRain);

        if (gl.getShaderParameter(fragmentShaderObjectForRain, gl.COMPILE_STATUS) == false) {
            var error = gl.getShaderInfoLog(fragmentShaderObjectForRain);
            if (error.length > 0) {
                alert(error);
                uninitialize();
            }
        }
        else {
            console.log("Fragment shader compiled.");
        }

        this.shaderProgramObjectForRain = gl.createProgram();

        gl.attachShader(this.shaderProgramObjectForRain, vertexShaderObjectForRain);
        gl.attachShader(this.shaderProgramObjectForRain, fragmentShaderObjectForRain);

        //prelink attrib binding
        gl.bindAttribLocation(this.shaderProgramObjectForRain, WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, "aPosition");
        gl.bindAttribLocation(this.shaderProgramObjectForRain, WebGLMacros.PERSPECTIVE_ATTRIBUTE_TEXTURE0, "aTexCoord");

        gl.linkProgram(this.shaderProgramObjectForRain);

        if (gl.getProgramParameter(this.shaderProgramObjectForRain, gl.LINK_STATUS) == false) {
            var error = gl.getProgramInfoLog(this.shaderProgramObjectForRain);
            if (error.length > 0) {
                alert(error);
                uninitialize();
            }
        }
        else {
            console.log("Shader Program linked successfully.");
        }
        
        this.modelMatrixUniform = gl.getUniformLocation(this.shaderProgramObjectForRain, "uModelMatrix");
        this.viewMatrixUniform = gl.getUniformLocation(this.shaderProgramObjectForRain, "uViewMatrix");
        this.projectionMatrixUniform = gl.getUniformLocation(this.shaderProgramObjectForRain, "uProjMatrix");
        this.rainDropUniform = gl.getUniformLocation(this.shaderProgramObjectForRain, "uRainDrop");
        this.textureSamplerUniform = gl.getUniformLocation(this.shaderProgramObjectForRain, "uTextureSampler");

        //provide vertex position, color, normal, texCord etc.
        var rectangle_position = new Float32Array([
            // front
            0.0125, 0.2, 0.0, // top-right of front
            -0.0125, 0.2, 0.0, // top-left of front
            -0.0125, -0.2, 0.0, // bottom-left of front
            0.0125, -0.2, 0.0, // bottom-right of front
        ]);

        var rectangle_texcoords = new Float32Array([
            // front
            1.0, 1.0, // top-right of front
            0.0, 1.0, // top-left of front
            0.0, 0.0, // bottom-left of front
            1.0, 0.0, // bottom-right of front
        ]);

        //vertex array object for arrays of vertex attribute
        this.vao = gl.createVertexArray();
        gl.bindVertexArray(this.vao);

        //position
        this.vbo_position = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo_position);
        gl.bufferData(gl.ARRAY_BUFFER, rectangle_position, gl.STATIC_DRAW);
        gl.vertexAttribPointer(WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);

        //colr
        this.vbo_texcoord = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo_texcoord);
        gl.bufferData(gl.ARRAY_BUFFER, rectangle_texcoords, gl.STATIC_DRAW);
        gl.vertexAttribPointer(WebGLMacros.PERSPECTIVE_ATTRIBUTE_TEXTURE0, 2, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(WebGLMacros.PERSPECTIVE_ATTRIBUTE_TEXTURE0);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);

        gl.bindVertexArray(null);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        //load textures
        this.texture_RainDrop = LoadHighQualityTexture("assets/image/Rain/RainDrop.png");
        if (this.texture_RainDrop == null) {
            console.log("loadGLTexture failed for RainDrop in Initialize\n");
            uninitialize();
        }
        //enable texturing
        gl.enable(gl.TEXTURE_2D);

        this.init_rain();

    }

    displayRain() {
        //code
        gl.useProgram(this.shaderProgramObjectForRain);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture_RainDrop);
        gl.uniform1i(this.textureSamplerUniform, 0); //0th Index

        gl.uniformMatrix4fv(this.modelMatrixUniform, false, modelMatrix);
        gl.uniformMatrix4fv(this.viewMatrixUniform, false, viewMatrix);
        gl.uniformMatrix4fv(this.projectionMatrixUniform, false, perspectiveProjectionMatrix);

        gl.bindVertexArray(this.vao);//bind with vao

        for (var i = 0; i < this.rainDrops; ++i) {
            gl.uniform3f(this.rainDropUniform, this.rain[i].x, this.rain[i].y, this.rain[i].z);
            gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
        }

        gl.bindVertexArray(null);
        gl.bindTexture(gl.TEXTURE_2D, null);

        gl.useProgram(null);
    }

    rand() {
        return Math.floor(Math.random() * 32767);
    }

    updateRainDimentions(width, height, depth) {
        this.totalRainAreaWidth = width;
        this.totalRainAreaHeight = height;
        this.totalRainAreaDepth = depth;
    }

    reset_drop(drop) {

        drop.x = ((this.rand() % this.totalRainAreaWidth) - (this.totalRainAreaWidth / 2)) + (this.rand() / 32767.0);
        drop.y = ((this.rand() % this.totalRainAreaHeight) - (this.totalRainAreaHeight / 2)) + (this.rand() / 32767.0);
        drop.z = ((this.rand() % this.totalRainAreaDepth) - (this.totalRainAreaDepth / 2)) + (this.rand() / 32767.0);

        drop.speed =  0.001 + ((this.rand() / (32767.0 / 1.0)));

    }

    init_rain() {
        this.totalRainAreaWidth = 10;
        this.totalRainAreaHeight = 10;
        this.totalRainAreaDepth = 10;
        for (var i = 0; i < this.rainDrops; ++i) {
            this.reset_drop(this.rain[i]);
        }
    }

    update_rain() {
        for (var i = 0; i < this.rainDrops; ++i) {
            this.rain[i].y -= this.rain[i].speed;
            if (this.rain[i].y < (this.totalRainAreaHeight / 2)) {
                this.reset_drop(this.rain[i]);
            }
        }
    }

    uninitializeRain() {
        //code

        if (this.texture_RainDrop) {
            gl.deleteTexture(this.texture_RainDrop);
            this.texture_RainDrop = null;
        }

        if (this.vbo_position) {
            gl.deleteBuffer(this.vbo_position);
            this.vbo_position = null;
        }

        if (this.vao) {
            gl.deleteVertexArray(this.vao);
            this.vao = null;
        }

        //detach-delete shader objects & delete shader program object
        if (this.shaderProgramObjectForRain) {
            gl.useProgram(this.shaderProgramObjectForRain);

            var shaderObjects = gl.getAttachedShaders(this.shaderProgramObjectForRain);

            for (let i = 0; i < shaderObjects.length; i++) {
                gl.detachShader(this.shaderProgramObjectForRain, shaderObjects[i]);
                gl.deleteShader(shaderObjects[i]);
                shaderObjects[i] = null;
            }

            gl.useProgram(null);
            gl.deleteProgram(this.shaderProgramObjectForRain);
            this.shaderProgramObjectForRain = null;
        }
    }


}
