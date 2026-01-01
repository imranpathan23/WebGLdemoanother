// webgl related varuables
const MyAttributes =
{
    AMC_ATTRIBUTE_POSITION:0,
    AMC_ATTRIBUTE_COLOR: 1,
    AMC_ATTRIBUTE_TEXCOORD: 2,
};

function frand(start, end) {
    var num = parseFloat(Math.floor(Math.random() * 32767)) / 32767.0;
    return (parseFloat(start) + (parseFloat(end) - parseFloat(start)) * parseFloat(num));
}

class Particle {
    constructor(_id) {
        this.id = _id;
        this.active = true;

	    this.colorR = 1.0;
	    this.colorG = 1.0;
        this.colorB = 1.0;
        this.colorAlpha = 1.0;

	    this.positionX = 0.0;
	    this.positionY = 0.0;
        this.positionZ = 0.0;

	    this.velocityX = 0.0;
	    this.velocityY = 0.0;
        this.velocityZ = 0.0;

	    this.accelarationX = 0.0;
	    this.accelarationY = 0.0;
        this.accelarationZ = 0.0;

	    //this.rotationX = 0.0;
	    //this.rotationY = 0.0;
        //this.rotationZ = 0.0;

        this.totalLife = 1.0;
        this.life = 1.0;
        this.alpha = 1.0;
	    this.size = 0.5;

        this.bounciness = 0.9;

        this.lastChange = 0.0;

        this.lastime = -1;
    }
};

class ParticleEmitter {
    constructor() {
        this.particles = [];

        this.emissionRate = 20.0;		//			0 to 1000
        this.emissionRadius = 0.5;		//			0 to 10
        this.numOfParticles = 100 * this.emissionRate;

	    this.life = 1.5;				//			0 to 10
        this.lifeRange = 0.5;			//			0 to 3

	    this.size = 1.5;				//			0 to 10
        this.sizeRange = 1.0;			//			0 to 5

        this.saturation = 0.0;			//			0 to 1
        this.alpha = 0.1;				//			0 to 1

        this.spread = 1.0;				//			0 to 10
        this.gravity = 0.0;			    //			0 to 20

	    this.positionX = 0.0;			//			-15 to 15
	    this.positionY = 0.0;			//			0 to 15
        this.positionZ = 0.0;			//			-15 to 15

	    this.windX = 0.0;				//
	    this.windY = 0.0;				//
        this.windZ = 0.0;				//

        //this.rotationX = 0.0;
	    //this.rotationY = 9.0;
        //this.rotationZ = 0.0;

        this.lastTime = -1;
    }

    initialize(_emissionRate) {
        this.emissionRate = _emissionRate;
        this.numOfParticles = 100 * _emissionRate;

        for (var i = 0; i < this.numOfParticles; i++) {
            var particle = new Particle(i);

            particle.colorR = frand(0.0, 1.0) * this.saturation + (1.0 - this.saturation);
            particle.colorG = frand(0.0, 1.0) * this.saturation + (1.0 - this.saturation);
            particle.colorB = frand(0.0, 1.0) * this.saturation + (1.0 - this.saturation);

            particle.life = frand(this.life - this.lifeRange, this.life + this.lifeRange);
            particle.totalLife = particle.life;

            particle.velocityX = frand(-this.spread, this.spread);
            particle.velocityY = frand(3.0, 7.5);
            particle.velocityZ = frand(-this.spread, this.spread);

            particle.accelarationX = 0.0;
            particle.accelarationY = -this.gravity;
            particle.accelarationZ = 0.0;

            particle.positionX = frand(-this.emissionRadius, this.emissionRadius);
            particle.positionZ = frand(-this.emissionRadius, this.emissionRadius);

            particle.size = frand(this.size - this.sizeRange, this.size + this.sizeRange);

            this.particles.push(particle);
            //console.log("%d particle added\n", i);
        }
    }
};

class ParticleEngine {
    constructor() {
        this.emitter = null;
        this.gStartTime = performance.now();
        this.emitter = new ParticleEmitter();//.initialize(30);
        

        this.shaderProgramObject = null;
        this.vao = null;
        this.vbo_position = null;
        this.vbo_color = null;
        this.vbo_texcoord = null;

        this.modelMatrixUniform = null;
        this.viewMatrixUniform = null;
        this.projMatrixUniform = null;
        this.colorUniform = null;
        this.sizeUniform = null;
        this.particlePositionUniform = null;

        this.fadeTime = 0.2;

        this.texture_particle;
        this.textureSamplerUniform;
    }

    initializeParticleEngine(_textureFilePath, _emissionRate) {
        this.emitter.initialize(_emissionRate); //rename to emitter

        //VERTEX SHADER
        var vertexShaderSourceCode =
            "#version 300 es\n" +
            "in vec4 aPosition;\n" +
            "in vec2 aTexCoord;\n" +
            "uniform float fSize;\n" +
            "uniform vec3 uParticlePosition;\n" +
            "uniform mat4 uModelMatrix;\n" +
            "uniform mat4 uViewMatrix;\n" +
            "uniform mat4 uProjMatrix;\n" +
            "uniform vec4 aColor;\n" +
            "out vec2 Out_TexCoord;\n" +
            "out vec4 Out_Color;\n" +
            "void main(void)\n" +
            "{\n" +
            "   vec3 camRight = vec3(uViewMatrix[0][0], uViewMatrix[1][0], uViewMatrix[2][0]);\n" +
            "   vec3 camUp = vec3(uViewMatrix[0][1], uViewMatrix[1][1], uViewMatrix[2][1]);\n" +
            "   vec4 scaledPos = aPosition * fSize;\n" +
            "   vec3 worldPos = uParticlePosition + camRight * scaledPos.x + camUp * scaledPos.y;\n" +
            "	gl_Position = uProjMatrix * uViewMatrix * uModelMatrix * vec4(worldPos, 1.0);\n" +
            "	Out_TexCoord = aTexCoord;\n" +
            "	Out_Color = aColor;\n" +
            "}\n";

        var vertexShaderObject = gl.createShader(gl.VERTEX_SHADER);

        gl.shaderSource(vertexShaderObject, vertexShaderSourceCode);

        gl.compileShader(vertexShaderObject);

        if (gl.getShaderParameter(vertexShaderObject, gl.COMPILE_STATUS) == false) {
            var error = gl.getShaderInfoLog(vertexShaderObject);
            if (error.length > 0) {
                alert(error);
                uninitialize();
                //window.close();
            }
        }
        else {
            console.log("Vertex shader compiled.");
        }

        //FRAGMENT SHADER
        var fragmentShaderSourceCode =
            "#version 300 es\n" +
            "precision highp float;\n" +
            "in vec2 Out_TexCoord;\n" +
            "in vec4 Out_Color;\n" +
            "uniform sampler2D uTextureSampler;\n" +
            "out vec4 FragColor;\n" +
            "void main(void)\n" +
            "{\n" +
            "	FragColor = (texture(uTextureSampler, Out_TexCoord) * Out_Color);\n" +
            "}\n";

        var fragmentShaderObject = gl.createShader(gl.FRAGMENT_SHADER);

        gl.shaderSource(fragmentShaderObject, fragmentShaderSourceCode);

        gl.compileShader(fragmentShaderObject);

        if (gl.getShaderParameter(fragmentShaderObject, gl.COMPILE_STATUS) == false) {
            var error = gl.getShaderInfoLog(fragmentShaderObject);
            if (error.length > 0) {
                alert(error);
                uninitialize();
            }
        }
        else {
            console.log("Fragment shader compiled.");
        }

        this.shaderProgramObject = gl.createProgram();

        gl.attachShader(this.shaderProgramObject, vertexShaderObject);
        gl.attachShader(this.shaderProgramObject, fragmentShaderObject);

        //prelink attrib binding
        gl.bindAttribLocation(this.shaderProgramObject, MyAttributes.AMC_ATTRIBUTE_POSITION, "aPosition");
        gl.bindAttribLocation(this.shaderProgramObject, MyAttributes.AMC_ATTRIBUTE_TEXCOORD, "aTexCoord");

        gl.linkProgram(this.shaderProgramObject);

        if (gl.getProgramParameter(this.shaderProgramObject, gl.LINK_STATUS) == false) {
            var error = gl.getProgramInfoLog(this.shaderProgramObject);
            if (error.length > 0) {
                alert(error);
                uninitialize();
            }
        }
        else {
            console.log("Shader Program linked successfully.");
        }

        this.modelMatrixUniform = gl.getUniformLocation(this.shaderProgramObject, "uModelMatrix");
        this.viewMatrixUniform = gl.getUniformLocation(this.shaderProgramObject, "uViewMatrix");
        this.projMatrixUniform = gl.getUniformLocation(this.shaderProgramObject, "uProjMatrix");
        this.sizeUniform = gl.getUniformLocation(this.shaderProgramObject, "fSize");
        this.particlePositionUniform = gl.getUniformLocation(this.shaderProgramObject, "uParticlePosition");
        this.colorUniform = gl.getUniformLocation(this.shaderProgramObject, "aColor");
        this.textureSamplerUniform = gl.getUniformLocation(this.shaderProgramObject, "uTextureSampler");

        //provide vertex position, color, normal, texCord etc.
        var rectangle_position = new Float32Array([
            // front
            1.0, 1.0, 0.0, // top-right of front
            -1.0, 1.0, 0.0, // top-left of front
            -1.0, -1.0, 0.0, // bottom-left of front
            1.0, -1.0, 0.0, // bottom-right of front
        ]);

        //var rectangle_color = new Float32Array([1.0, 1.0, 1.0, 1.0]);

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
        gl.vertexAttribPointer(MyAttributes.AMC_ATTRIBUTE_POSITION, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(MyAttributes.AMC_ATTRIBUTE_POSITION);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);

        //colr
        this.vbo_texcoord = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo_texcoord);
        gl.bufferData(gl.ARRAY_BUFFER, rectangle_texcoords, gl.STATIC_DRAW);
        gl.vertexAttribPointer(MyAttributes.AMC_ATTRIBUTE_TEXCOORD, 2, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(MyAttributes.AMC_ATTRIBUTE_TEXCOORD);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);

        gl.bindVertexArray(null);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.TEXTURE_2D);

        //load textures
        this.texture_particle = LoadHighQualityTexture(_textureFilePath);
        if (this.texture_particle == null) {
            console.log("loadGLTexture failed for particle in Initialize\n");
            //uninitialize();
        }
        else {
            console.log("loadGLTexture for particle is Initialized\n");
        }
    }

    displayParticleEnigine() {
        //code
        gl.useProgram(this.shaderProgramObject);

        gl.depthMask(false);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture_particle);
        gl.uniform1i(this.textureSamplerUniform, 0); //0th Index

        gl.uniformMatrix4fv(this.modelMatrixUniform, false, modelMatrix);
        gl.uniformMatrix4fv(this.viewMatrixUniform, false, viewMatrix);
        gl.uniformMatrix4fv(this.projMatrixUniform, false, perspectiveProjectionMatrix);

        gl.bindVertexArray(this.vao);//bind with vao
        for (let i = 0; i < this.emitter.particles.length; i++) {
            var item = this.emitter.particles[i];
            gl.uniform1f(this.sizeUniform, item.size);
            gl.uniform3f(this.particlePositionUniform, item.positionX, item.positionY, item.positionZ);
            gl.uniform4f(this.colorUniform, item.colorR, item.colorG, item.colorB, item.colorAlpha);

            gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
        }
        gl.bindVertexArray(null);
        gl.bindTexture(gl.TEXTURE_2D, null);

        gl.depthMask(true);
        gl.useProgram(null);
    }

    updateParticleEnigine() {
        //code
        var ticks = Math.floor(performance.now() - this.gStartTime)
        this.updateParticleEmitter(ticks);
    }

    updateParticleEmitter(currentTime) {

        if (this.texture_particle == 0) {
            return;
        }

        if (this.emitter.lastTime == -1) {
            this.emitter.lastTime = currentTime;
        }

        for (let i = 0; i < this.emitter.particles.length; i++) {
            var item = this.emitter.particles[i];
            if (item.active === false) {
                item.active = true;

                item.colorAlpha = 1.0;
                item.alpha = 1.0;
                item.bounciness = 0.9;

                item.lastime = -1;
                item.lastChange = 0.0;
                item.positionX = 0.0;
                item.positionY = 0.0;
                item.positionZ = 0.0;

                item.colorR = frand(0.0, 1.0) * this.emitter.saturation + (1.0 - this.emitter.saturation);
                item.colorG = frand(0.0, 1.0) * this.emitter.saturation + (1.0 - this.emitter.saturation);
                item.colorB = frand(0.0, 1.0) * this.emitter.saturation + (1.0 - this.emitter.saturation);

                item.life = frand(this.emitter.life - this.emitter.lifeRange, this.emitter.life + this.emitter.lifeRange);
                item.totalLife = item.life;

                item.velocityX = frand(-this.emitter.spread, this.emitter.spread);
                item.velocityY = frand(3.0, 7.5);
                item.velocityZ = frand(-this.emitter.spread, this.emitter.spread);

                item.accelarationX = 0.0;
                item.accelarationY = -this.emitter.gravity;
                item.accelarationZ = 0.0;

                item.positionX = frand(-this.emitter.emissionRadius, this.emitter.emissionRadius);
                item.positionZ = frand(-this.emitter.emissionRadius, this.emitter.emissionRadius);

                item.size = frand(this.emitter.size - this.emitter.sizeRange, this.emitter.size + this.emitter.sizeRange);


            }
        }

        this.emitter.lastTime = currentTime;

        for (let i = 0; i < this.emitter.particles.length; i++) {
            var item = this.emitter.particles[i];
            if (item.active == true) {
                item.accelarationY = (-this.emitter.gravity);

                item.accelarationX += this.emitter.windX;
                item.accelarationY += this.emitter.windY;
                item.accelarationZ += this.emitter.windZ;

                item.alpha = this.emitter.alpha;

                //item.rotationX = this.emitter.rotationX;
                //item.rotationY = this.emitter.rotationY;
                //item.rotationZ = this.emitter.rotationZ;

                this.updateParticle(item, currentTime);
            }
        }

    }

    updateParticle(particle, currentTime) {

        if (particle.active == false) {
            return
        }
        particle.life -= particle.lastChange;

        if (particle.lastime == -1) {
            particle.lastime = currentTime;
        }

        var change = (currentTime - particle.lastime) / 1000.0;

        particle.velocityX += particle.accelarationX * change;
        particle.velocityY += particle.accelarationY * change;
        particle.velocityZ += particle.accelarationZ * change;

        particle.positionX += particle.velocityX * change;
        particle.positionY += particle.velocityY * change;
        particle.positionZ += particle.velocityZ * change;

        if (particle.positionY < 0.0) {
            particle.velocityY = particle.velocityY * (-particle.bounciness);
            particle.positionY = 0.0;
        }

        particle.lastChange = change;

        if (particle.life <= 0.0) {
            particle.active = false;
        }

        particle.lastime = currentTime;

        if ((particle.totalLife - particle.life) < this.fadeTime) {
            particle.colorAlpha = (particle.totalLife - particle.life) / this.fadeTime * particle.alpha;
        }
        else if (particle.life < 1.0) {
            particle.colorAlpha = particle.life * particle.alpha;
        }
        else {
            particle.colorAlpha = particle.alpha;
        }

    }

    updateWindDirection(x, y, z) {
        this.emitter.windX = x;
        this.emitter.windY = y;
        this.emitter.windZ = z;
    }

    updateEmissionRadius(radius) {
        this.emitter.emissionRadius = radius;
    }

    updateSpread(spread) {
        this.emitter.spread = spread;
    }

    updateGravity(gravity) {
        this.emitter.gravity = gravity;
    }

    uninitializeParticleEngine() {
        //code
        if (this.texture_particle) {
            gl.deleteTexture(this.texture_particle);
            this.texture_particle = null;
        }

        if (this.vbo_texcoord) {
            gl.deleteBuffer(this.vbo_texcoord);
            this.vbo_texcoord = null;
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
        if (this.shaderProgramObject) {
            gl.useProgram(this.shaderProgramObject);

            var shaderObjects = gl.getAttachedShaders(this.shaderProgramObject);

            for (let i = 0; i < shaderObjects.length; i++) {
                gl.detachShader(this.shaderProgramObject, shaderObjects[i]);
                gl.deleteShader(shaderObjects[i]);
                shaderObjects[i] = null;
            }

            gl.useProgram(null);
            gl.deleteProgram(this.shaderProgramObject);
            this.shaderProgramObject = null;
        }
    }


}
