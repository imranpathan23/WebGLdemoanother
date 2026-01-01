"use strict";

class LightShapes {
    constructor() {
        // Shaders
        this.shaderProgramObjectLight;
        this.perFragmentShader = new PerFragmentLightShader();
        this.shaderProgramObjectTexture;
        this.textureShader = new TextureShader();

        // Light variables
        this.isLight = true;

        this.lightAmbient = new Float32Array([0.1, 0.1, 0.1]);
        this.lightDiffused = new Float32Array([1.0, 1.0, 1.0]);
        this.lightSpecular = new Float32Array([1.0, 1.0, 1.0]);
        this.lightPosition = new Float32Array([0.0, 50.0, 80.0, 1.0]);

        this.materialAmbient = new Float32Array([0.0, 0.0, 0.0]);
        this.materialDiffuse = new Float32Array([0.5, 0.2, 0.7]);
        this.materialSpecular = new Float32Array([0.7, 0.7, 0.7]);
        this.materialShininess = 128.0;

        this.angleObject = 0.0;

        ////////////// Objects
        // Sphere
        this.sphere = null;

        //  Torus
        this.torus = null;

        //  Cylinder
        this.cylinder = null;

        // Shapes
        this.disk = null;

        // Cone
        this.cone = null;

        // Hemisphere
        this.hemisphere = null;

        // Cube
        this.cube = null;

        // Pyramid
        this.pyramid = null;

        // Capsule
        this.capsule = null;

        // Square
        this.square = null;

        ////// SAMPLE MODEL
        this.boatModel = new MeshLoading();

        // Texture
        this.texture_sample = null;

        // Dynamic model
        // this.droneModel = new VNDGLTFLoader('https://raw.githubusercontent.com/shrekshao/minimal-gltf-loader/store-drone-model/glTFs/glTF_version_2/buster_drone/scene.gltf');
        // this.mixamoModel = new VNDGLTFLoader('./assets/model/test/pray/pray.gltf');
        // this.mixamoModel = new VNDGLTFLoader('https://raw.githubusercontent.com/shrekshao/glAvatar/master/demo/models/saber-mixamo-animation-test/saber-animation.gltf');
        // this.cylinderModel = new VNDGLTFLoader('https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/2CylinderEngine/glTF/2CylinderEngine.gltf');

    }

    async initialize() {

        // Shaders
        await this.perFragmentShader.init();
        this.shaderProgramObjectLight = this.perFragmentShader.shaderProgramObject;

        await this.textureShader.init();
        this.shaderProgramObjectTexture = this.textureShader.shaderProgramObject;

        // OBJECTS
        // Sphere
        this.sphere = new Mesh();
        makeSphere(this.sphere, 1.0, 50, 50);

        // Torus
        this.torus = new Torus(5.0, 45, 55);

        // Cylinder
        this.cylinder = new Cylinder(3, 3, 5, 100, 100);

        // Disk
        this.disk = new Disk(1.5, 5.0, 100, 50);

        // Cone
        this.cone = new Cone(3.0, 5.0, 100, 50);

        // Cone
        this.hemisphere = new Hemisphere();
        this.hemisphere.initialize(5.0, 100, 50);

        // Cube
        this.cube = new Cube();

        // Pyramid
        this.pyramid = new Pyramid();

        // Capsule
        this.capsule = new Capsule(1.0, 3.0, 100, 100);

        // Square
        this.square = new Square(SquareNormalSides.FRONT);

        //// Model
        await this.boatModel.initialize('assets/model/test/boat/boat');

        // Texture
        this.texture_sample = LoadTexture("assets/image/test/Stone.png");

        // Dynamic Model
        // await this.mixamoModel.initialize();
        // await this.cylinderModel.initialize();
        // await this.droneModel.initialize();

    }

    display() {

        // Sphere
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [-2.0, 0.0, -10.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.4, 0.4, 0.4]);
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);
            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.sphere.draw();
            gl.useProgram(null);

        }
        modelMatrix = popMatrix();

        // torus
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [-23.0, 15.0, -50.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.5, 0.5, 0.5]);
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.torus.draw();

            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // Cylinder
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [2.0, 3.0, -10.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.5, 0.5, 0.5]);
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.cylinder.draw();

            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // Cone
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [2.0, -3.0, -10.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.5, 0.5, 0.5]);
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.cone.draw();

            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // Disk
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [-2.0, 0.0, -10.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.4, 0.4, 0.4]);
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.disk.draw();
            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // Hemisphere
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [2.0, 0.0, -10.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.2, 0.2, 0.2]);
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.hemisphere.draw();
            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // Cube
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [-5.0, -3.0, -10.0]);
            mat4.scale(modelMatrix, modelMatrix, [1.0, 1.0, 1.0]);
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.cube.draw();

            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // Pyramid
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [-2.0, -3.0, -10.0]);
            mat4.scale(modelMatrix, modelMatrix, [1.0, 1.0, 1.0]);
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.pyramid.draw();

            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // Capsule
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [5.0, 0.0, -10.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.7, 0.7, 0.7]);
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.capsule.draw();

            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // Square
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectLight);
            // Translation
            mat4.translate(modelMatrix, modelMatrix, [5.0, -3.0, -9.0]);
            mat4.scale(modelMatrix, modelMatrix, [1.0, 1.0, 1.0]);
            mat4.rotateX(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            mat4.rotateZ(modelMatrix, modelMatrix, this.degToRad(this.angleObject));
            // Uniforms
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.perFragmentShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            // Sending Light related uniforms
            if (this.isLight == true) {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 1);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_la"], this.lightAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ld"], this.lightDiffused);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ls"], this.lightSpecular);
                gl.uniform4fv(this.perFragmentShader.uniformLocations["u_lightPosition"], this.lightPosition);

                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_kd"], this.materialDiffuse);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ka"], this.materialAmbient);
                gl.uniform3fv(this.perFragmentShader.uniformLocations["u_ks"], this.materialSpecular);
                gl.uniform1f(this.perFragmentShader.uniformLocations["u_materialShininess"], this.materialShininess);
            }
            else {
                gl.uniform1i(this.perFragmentShader.uniformLocations["u_lightingEnabled"], 0);
            }

            this.square.draw();

            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // // 3D Model : BOAT
        // pushMatrix(modelMatrix);
        // {
        //     mat4.translate(modelMatrix, modelMatrix, [0.0, 0.0, 0.0]);
        //     this.boatModel.display();
        // }
        // modelMatrix = popMatrix();

        // Texture Quad
        pushMatrix(modelMatrix);
        {
            gl.useProgram(this.shaderProgramObjectTexture);
            mat4.translate(modelMatrix, modelMatrix, [objX, 4.0, objZ]);

            gl.uniformMatrix4fv(this.textureShader.uniformLocations["u_modelMatrix"], false, modelMatrix);
            gl.uniformMatrix4fv(this.textureShader.uniformLocations["u_viewMatrix"], false, viewMatrix);
            gl.uniformMatrix4fv(this.textureShader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

            gl.uniform1i(this.textureShader.uniformLocations["u_textureSampler"], 0);
            gl.uniform1f(this.textureShader.uniformLocations["u_alpha"], 1.0);

            //Texture-related
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.texture_sample);
            this.square.draw();
            gl.useProgram(null);
        }
        modelMatrix = popMatrix();

        // Dynamic Model
        pushMatrix(modelMatrix);
        {
            // mat4.scale(modelMatrix, modelMatrix, [0.01, 0.01, 0.01]);
            // Display Dynamic Model
            // this.mixamoModel.display(globalTime);
        }
        modelMatrix = popMatrix();
        // Dynamic Model
        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [-5.0, 0.0, 0.0]);
            mat4.scale(modelMatrix, modelMatrix, [0.01, 0.01, 0.01]);
            // Display Dynamic Model
            // this.cylinderModel.display(globalTime);
        }
        modelMatrix = popMatrix();
        // Dynamic Model
        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [5.0, 0.0, 0.0]);
            // Display Dynamic Model
            // this.droneModel.display(globalTime);
        }
        modelMatrix = popMatrix();
    }

    // This should be called from the main index.js as this sphere might be drawn multiple times
    update() {
        this.angleObject += 1.0;
    }

    uninitialize() {
        // Uninitializing shaders
        uninitializeShaders(this.shaderProgramObjectLight);
    }
    degToRad(degrees) {
        return degrees * Math.PI / 180.0;
    }

}
