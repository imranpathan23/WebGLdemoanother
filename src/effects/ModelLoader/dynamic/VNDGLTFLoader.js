

class VNDGLTFLoader {
    constructor(uri) {
        this.uri = uri;
        this.scenes = [];
        this.animationList = [];

        // Matrices
        this.modelMatrix = mat4.create();
        this.translate = vec3.create();
        this.scale = vec3.create();
        this.modelView = mat4.create();
        this.perspective = mat4.create();

        this.VP = mat4.create();
        this.inverseTransformMat4 = mat4.create();
        this.tmpMat4 = mat4.create();
        this.localMV = mat4.create();
        this.localMVP = mat4.create();
        this.localMVNormal = mat4.create();

        // Scene
        this.curScene = null;
        this.program = null;
        this.timeParameter = 0;
        this.timeStampZero = performance.now();

        // Animation
        this.r = 0.0;
        this.rotationSpeedY = 0.01;
        this.playAllAnimationTogether = true;
        this.curAnimationId = 0;

        // Model
        this.hasSkin = false;
        this.uniformBlockID;     // same for uniform block binding id
        this.isFaceCulling = true;

        this.animationStatus = 1;
    }

    async initialize() {

        await new Promise((resolve, reject) => {
            glTFLoader.loadGLTF(this.uri, async (glTF) => {
                try {
                    // Setting up animation list
                    if (glTF.animations) {
                        for (var i = 0, len = glTF.animations.length; i < len; i++) {
                            this.animationList.push(glTF.animations[i].name || i);
                        }
                    }

                    await this.setupScene(glTF);
                    resolve();
                } catch (error) {
                    reject(error);
                }
            });
        });
        console.log(this.scenes)
    }

    // Setting up the scene
    async setupScene(glTF, replaceScene) {


        this.curAnimationId = 0;

        var curGltfScene = glTF.scenes[glTF.defaultScene];

        var newGltfRuntimeScene;
        if (!replaceScene) {
            newGltfRuntimeScene = new Scene(curGltfScene, glTF, this.scenes.length);
            this.scenes.push(newGltfRuntimeScene);
        } else {
            newGltfRuntimeScene = this.scenes[replaceScene.id] = new Scene(curGltfScene, glTF, replaceScene.id);
        }

        if (this.scenes.length === 1) {
            // first model, adjust camera
            this.modelMatrix = mat4.create();
            mat4.translate(this.modelMatrix, this.modelMatrix, [0.0, -0.05, -0.2]);
        }

        // var in loop
        var mesh;
        var primitive;
        var vertexArray;
        var mid, lenMeshes;
        var material;
        var texture, sampler;
        var accessor, bufferView;
        var skin;

        // create buffers
        for (let i = 0, len = glTF.bufferViews.length; i < len; i++) {
            bufferView = glTF.bufferViews[i];
            bufferView.createBuffer(gl);
            bufferView.bindData(gl);
        }


        // create textures
        if (glTF.textures) {
            for (let i = 0, len = glTF.textures.length; i < len; i++) {
                texture = glTF.textures[i];
                texture.createTexture(gl);
            }
        }

        // create samplers
        if (glTF.samplers) {
            for (let i = 0, len = glTF.samplers.length; i < len; i++) {
                sampler = glTF.samplers[i];

                sampler.createSampler(gl);
            }
        }

        if (glTF.skins) {

            for (let i = 0, len = glTF.skins.length; i < len; i++) {
                skin = glTF.skins[i];

                skin.jointMatrixUniformBuffer = gl.createBuffer();

                // gl.bindBufferBase(gl.UNIFORM_BUFFER, i, skin.jointMatrixUniformBuffer);
                gl.bindBufferBase(gl.UNIFORM_BUFFER, skin.uniformBlockID, skin.jointMatrixUniformBuffer);

                gl.bindBuffer(gl.UNIFORM_BUFFER, skin.jointMatrixUniformBuffer);
                gl.bufferData(gl.UNIFORM_BUFFER, skin.jointMatrixUnidormBufferData, gl.DYNAMIC_DRAW);
                gl.bufferSubData(gl.UNIFORM_BUFFER, 0, skin.jointMatrixUnidormBufferData);
                gl.bindBuffer(gl.UNIFORM_BUFFER, null);
            }
        }

        function setupAttribuite(attrib, location) {
            if (attrib !== undefined) {
                // var accessor = glTF.accessors[ attrib ];
                var accessor = attrib;
                var bufferView = accessor.bufferView;
                if (bufferView.target === null) {
                    gl.bindBuffer(gl.ARRAY_BUFFER, bufferView.buffer);
                    gl.bufferData(gl.ARRAY_BUFFER, bufferView.data, gl.STATIC_DRAW);
                } else {
                    gl.bindBuffer(bufferView.target, bufferView.buffer);
                }
                accessor.prepareVertexAttrib(location, gl);
                return true;
            }
            return false;
        }


        // create vaos & materials shader source setup
        for (mid = 0, lenMeshes = glTF.meshes.length; mid < lenMeshes; mid++) {
            mesh = glTF.meshes[mid];

            for (let i = 0, len = mesh.primitives.length; i < len; ++i) {
                primitive = mesh.primitives[i];
                primitive.shader = new Shader();
                await primitive.shader.init();
                // WebGL2: create vertexArray
                primitive.vertexArray = vertexArray = gl.createVertexArray();
                gl.bindVertexArray(vertexArray);


                setupAttribuite(primitive.attributes.POSITION, POSITION_LOCATION);
                setupAttribuite(primitive.attributes.NORMAL, NORMAL_LOCATION);

                // @tmp, should consider together with material
                setupAttribuite(primitive.attributes.TEXCOORD_0, TEXCOORD_0_LOCATION);


                if (
                    setupAttribuite(primitive.attributes.JOINTS_0, JOINTS_0_LOCATION) &&
                    setupAttribuite(primitive.attributes.WEIGHTS_0, WEIGHTS_0_LOCATION)
                ) {
                    // assume these two attributes always appear together
                    primitive.shader.defineMacro('HAS_SKIN');
                }


                if (
                    setupAttribuite(primitive.attributes.JOINTS_1, JOINTS_1_LOCATION) &&
                    setupAttribuite(primitive.attributes.WEIGHTS_1, WEIGHTS_1_LOCATION)
                ) {
                    // assume these two attributes always appear together
                    primitive.shader.defineMacro('SKIN_VEC8');
                }

                // indices ( assume use indices )
                if (primitive.indices !== null) {
                    accessor = glTF.accessors[primitive.indices];
                    bufferView = accessor.bufferView;
                    if (bufferView.target === null) {
                        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufferView.buffer);
                        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bufferView.data, gl.STATIC_DRAW);
                    } else {
                        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufferView.buffer);
                    }
                }



                gl.bindVertexArray(null);

                gl.bindBuffer(gl.ARRAY_BUFFER, null);
                gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);



                // material shader setup
                material = primitive.material;
                if (material) {
                    if (material.pbrMetallicRoughness.baseColorTexture) {
                        primitive.shader.defineMacro('HAS_BASECOLORMAP');
                    }
                    if (material.pbrMetallicRoughness.metallicRoughnessTexture) {
                        primitive.shader.defineMacro('HAS_METALROUGHNESSMAP');
                    }
                    if (material.normalTexture) {
                        primitive.shader.defineMacro('HAS_NORMALMAP');
                    }
                    if (material.occlusionTexture) {
                        primitive.shader.defineMacro('HAS_OCCLUSIONMAP');
                    }
                    if (material.emissiveTexture) {
                        primitive.shader.defineMacro('HAS_EMISSIVEMAP');
                    }
                }


                primitive.shader.compile();
            }
        }
        return newGltfRuntimeScene;
    }

    render(timestamp) {

        // Setting up matrices
        this.perspective = perspectiveProjectionMatrix;

        mat4.identity(this.modelView);

        mat4.mul(this.modelView, viewMatrix, modelMatrix);
        mat4.mul(this.VP, this.perspective, this.modelView);

        for (let i = 0, len = this.scenes.length; i < len; i++) {
            this.curScene = this.scenes[i];

            this.drawScene(this.scenes[i]);
        }

        this.program = null;

        this.timeParameter = (timestamp - this.timeStampZero) * 0.001;
    }

    drawScene(scene) {
        // animation
        var animation;

        var glTF = scene.glTF;
        if (glTF.animations) {
            if (this.playAllAnimationTogether) {
                for (let i = 0, len = glTF.animations.length; i < len; i++) {
                    animation = glTF.animations[i];
                    this.applyAnimation(animation, glTF);
                }
            } else {
                animation = glTF.animations[this.curAnimationId];
                this.applyAnimation(animation, glTF);
            }
        }

        for (let i = 0, len = scene.glTFScene.nodes.length; i < len; i++) {
            this.drawNode(scene.glTFScene.nodes[i], scene.glTFScene.nodes[i].nodeID, scene.nodeMatrix, scene.rootTransform);
        }
    }

    applyAnimation(animation, glTF) {
        let channel, animationSampler, node;

        for (let j = 0, lenj = animation.samplers.length; j < lenj; j++) {
            // animation.samplers[j].getValue(this.timeParameter);
            animation.samplers[j].getValueStatus(this.timeParameter, this.animationStatus);
        }

        for (let j = 0, lenj = animation.channels.length; j < lenj; j++) {
            channel = animation.channels[j];
            animationSampler = channel.sampler;
            node = glTF.nodes[channel.target.nodeID];

            switch (channel.target.path) {
                case 'rotation':
                    vec4.copy(node.rotation, animationSampler.curValue);
                    break;

                case 'translation':
                    vec3.copy(node.translation, animationSampler.curValue);
                    break;

                case 'scale':
                    vec3.copy(node.scale, animationSampler.curValue);
                    break;
            }
            node.updateMatrixFromTRS();
        }
    }

    drawNode(node, nodeID, nodeMatrix, parentModelMatrix) {
        var matrix = nodeMatrix[nodeID];

        if (parentModelMatrix !== undefined) {
            mat4.mul(matrix, parentModelMatrix, node.matrix);
        } else {
            // from scene root, parent is identity
            mat4.copy(matrix, node.matrix);
        }

        this.hasSkin = false;
        if (node.skin !== null) {
            // mesh node with skin
            this.hasSkin = true;
            var skin = node.skin;
            this.uniformBlockID = skin.uniformBlockID;
            var joints = node.skin.joints;
            var jointNode;

            mat4.invert(this.inverseTransformMat4, matrix);

            // @tmp: assume joint nodes are always in the front of the scene node list
            // so that their matrices are ready to use
            for (let i = 0, len = joints.length; i < len; i++) {
                jointNode = joints[i];
                mat4.mul(this.tmpMat4, nodeMatrix[jointNode.nodeID], skin.inverseBindMatrix[i]);
                mat4.mul(this.tmpMat4, this.inverseTransformMat4, this.tmpMat4);

                skin.jointMatrixUnidormBufferData.set(this.tmpMat4, i * 16);
            }

            gl.bindBuffer(gl.UNIFORM_BUFFER, skin.jointMatrixUniformBuffer);
            gl.bufferSubData(gl.UNIFORM_BUFFER, 0, skin.jointMatrixUnidormBufferData, 0, skin.jointMatrixUnidormBufferData.length);
        }

        // draw cur node's mesh
        if (node.mesh !== null) {

            let mesh = node.mesh;
            for (let i = 0, len = mesh.primitives.length; i < len; i++) {
                // draw primitive
                this.drawPrimitive(mesh.primitives[i], matrix);
            }
        }

        if (node.skin !== null) {
            gl.bindBuffer(gl.UNIFORM_BUFFER, null);
        }

        // draw children
        for (let i = 0, len = node.children.length; i < len; i++) {
            this.drawNode(node.children[i], node.children[i].nodeID, nodeMatrix, matrix);
        }
    }

    drawPrimitive(primitive, matrix) {
        mat4.multiply(this.localMV, this.modelView, matrix);
        mat4.multiply(this.localMVP, this.perspective, this.localMV);

        mat4.invert(this.localMVNormal, this.localMV);
        mat4.transpose(this.localMVNormal, this.localMVNormal);

        let baseColor = [1.0, 1.0, 1.0, 1.0];

        let shader = primitive.shader;
        let material = primitive.material;


        if (material !== null) {
            var pbrMetallicRoughness = material.pbrMetallicRoughness;
            baseColor = pbrMetallicRoughness.baseColorFactor;
        }


        if (this.program != primitive.shader.programObject) {
            this.program = primitive.shader.programObject;
            gl.useProgram(this.program.program);
        }

        if (material) {
            // base color texture
            if (shader.hasBaseColorMap()) {
                this.activeAndBindTexture(this.program.uniformLocations.baseColorTexture, pbrMetallicRoughness.baseColorTexture);
            }

            // normal texture
            if (shader.hasNormalMap()) {
                this.activeAndBindTexture(this.program.uniformLocations.normalTexture, material.normalTexture);
                gl.uniform1f(this.program.uniformLocations.normalTextureScale, material.normalTexture.scale);
            }

            // metallic roughness texture
            if (shader.hasMetalRoughnessMap()) {
                this.activeAndBindTexture(this.program.uniformLocations.metallicRoughnessTexture, pbrMetallicRoughness.metallicRoughnessTexture);
            }

            gl.uniform1f(this.program.uniformLocations.metallicFactor, pbrMetallicRoughness.metallicFactor);
            gl.uniform1f(this.program.uniformLocations.roughnessFactor, pbrMetallicRoughness.roughnessFactor);

            // occlusion texture
            if (shader.hasOcclusionMap()) {
                this.activeAndBindTexture(this.program.uniformLocations.occlusionTexture, material.occlusionTexture);
                gl.uniform1f(this.program.uniformLocations.occlusionStrength, material.occlusionTexture.strength);
            }

            // emissive texture
            if (shader.hasEmissiveMap()) {
                this.activeAndBindTexture(this.program.uniformLocations.emissiveTexture, material.emissiveTexture);
                gl.uniform3fv(this.program.uniformLocations.emissiveFactor, material.emissiveFactor);
            }
        }


        // TODO: skin JointMatrix uniform block
        if (shader.hasSkin()) {
            gl.uniformBlockBinding(this.program.program, this.program.uniformBlockIndices.JointMatrix, this.uniformBlockID);
        }

        gl.uniform4fv(this.program.uniformLocations.baseColorFactor, baseColor);

        gl.uniformMatrix4fv(this.program.uniformLocations.MV, false, this.localMV);
        gl.uniformMatrix4fv(this.program.uniformLocations.MVP, false, this.localMVP);
        gl.uniformMatrix4fv(this.program.uniformLocations.MVNormal, false, this.localMVNormal);

        gl.bindVertexArray(primitive.vertexArray);

        if (primitive.indices !== null) {
            gl.drawElements(primitive.mode, primitive.indicesLength, primitive.indicesComponentType, primitive.indicesOffset);
        } else {
            gl.drawArrays(primitive.mode, primitive.drawArraysOffset, primitive.drawArraysCount);
        }

        gl.bindVertexArray(null);

    }

    activeAndBindTexture(uniformLocation, textureInfo) {
        gl.uniform1i(uniformLocation, textureInfo.index);
        gl.activeTexture(gl.TEXTURE0 + textureInfo.index);
        let texture = this.curScene.glTF.textures[textureInfo.index];
        gl.bindTexture(gl.TEXTURE_2D, texture.texture);
        let sampler;
        if (texture.sampler) {
            sampler = texture.sampler.sampler;
        } else {
            sampler = defaultSampler;
        }

        gl.bindSampler(textureInfo.index, sampler);
    }

    display(time_) {
        this.render(time_);
    }

    update() {
        this.r += this.rotationSpeedY
    }

    uninitialize() {


    }

}