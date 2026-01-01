class MeshLoading {
    constructor() {
        // Uniforms
        // Shaders
        this.shaderProgramObject = null;

        // Uniforms
        this.modelMatrixUniform;
        this.viewMatrixUniform;
        this.projectionMatrixUniform;

        this.obj;
        this.Part_Main;
        this.materials;
        this.alphaValue;
    }

    async initialize(FileName) {
        // Source Code
        let vertexShaderSourceCode =
            `
          attribute vec4 a_position;
          attribute vec3 a_normal;
          attribute vec3 a_tangent;
          attribute vec2 a_texcoord;
          attribute vec4 a_color;
        
          uniform mat4 u_projection;
          uniform mat4 u_view;
          uniform mat4 u_world;
          uniform vec3 u_viewWorldPosition;
        
          varying vec3 v_normal;
          varying vec3 v_tangent;
          varying vec3 v_surfaceToView;
          varying vec2 v_texcoord;
          varying vec4 v_color;
        
          void main() {
            vec4 worldPosition = u_world * a_position;
            gl_Position = u_projection * u_view * worldPosition;
            v_surfaceToView = u_viewWorldPosition - worldPosition.xyz;
            mat3 normalMat = mat3(u_world);
            v_normal = normalize(normalMat * a_normal);
            v_tangent = normalize(normalMat * a_tangent);
        
            v_texcoord = a_texcoord;
            v_color = a_color;
          }`;


        // Fragment Shader
        // ADDED: u_lightColor to control brightness intensity
        var fragmentShaderSourceCode =
            `
              precision highp float;
            
              varying vec3 v_normal;
              varying vec3 v_tangent;
              varying vec3 v_surfaceToView;
              varying vec2 v_texcoord;
              varying vec4 v_color;
            
              uniform vec3 diffuse;
              uniform sampler2D diffuseMap;
              uniform vec3 ambient;
              uniform vec3 emissive;
              uniform vec3 specular;
              uniform sampler2D specularMap;
              uniform float shininess;
              uniform sampler2D normalMap;
              uniform float opacity;
              uniform float u_alpha;
              
              uniform vec3 u_lightDirection;
              uniform vec3 u_ambientLight;
              uniform vec3 u_lightColor; 
            
              void main () {
                vec3 normal = normalize(v_normal) * ( float( gl_FrontFacing ) * 2.0 - 1.0 );
                vec3 tangent = normalize(v_tangent) * ( float( gl_FrontFacing ) * 2.0 - 1.0 );
                vec3 bitangent = normalize(cross(normal, tangent));
            
                mat3 tbn = mat3(tangent, bitangent, normal);
                normal = texture2D(normalMap, v_texcoord).rgb * 2. - 1.;
                normal = normalize(tbn * normal);
            
                vec3 surfaceToViewDirection = normalize(v_surfaceToView);
                vec3 halfVector = normalize(u_lightDirection + surfaceToViewDirection);
            
                float fakeLight = dot(u_lightDirection, normal) * .5 + .5;
                float specularLight = clamp(dot(normal, halfVector), 0.0, 1.0);
                vec4 specularMapColor = texture2D(specularMap, v_texcoord);
                vec3 effectiveSpecular = specular * specularMapColor.rgb;
            
                vec4 diffuseMapColor = texture2D(diffuseMap, v_texcoord);
                vec3 effectiveDiffuse = diffuse * diffuseMapColor.rgb * v_color.rgb;
                float effectiveOpacity = opacity * diffuseMapColor.a * v_color.a;

                // APPLY LIGHT COLOR INTENSITY HERE
                vec3 finalColor =
                emissive +
                ambient * u_ambientLight +
                (effectiveDiffuse * fakeLight * u_lightColor) +
                (effectiveSpecular * pow(specularLight, shininess) * u_lightColor);

                finalColor = finalColor * u_alpha;

                gl_FragColor = vec4(finalColor, effectiveOpacity);
              }`;

        this.shaderProgramObject = webglUtils.createProgramInfo(gl, [vertexShaderSourceCode, fragmentShaderSourceCode]);
        this.alphaUniform = gl.getUniformLocation(this.shaderProgramObject.program, "u_alpha");
        this.alphaValue = 1.0;
        await this.loadMesh(FileName);
    }

    async loadMesh(FileName) {

        var text;
        var textObj = FileName.concat('.obj');
        await fetch(textObj)
            .then(response => response.text())
            .then((result) => { text = result }/* process result */)

        this.obj = this.loadOBJ(text);

        const baseHref = new URL(textObj, window.location.href);

        var matTexts;
        await fetch(FileName.concat('.mtl'))
            .then(response => response.text())
            .then((result) => { matTexts = result }/* process result */)

        this.materials = this.parseMTL(matTexts);
        const textures = {
            defaultWhite: this.create1PixelTexture(gl, [255, 255, 255, 255]),
            defaultNormal: this.create1PixelTexture(gl, [127, 127, 255, 0]),
        };

        // load texture for materials
        for (const material of Object.values(this.materials)) {
            Object.entries(material)
                .filter(([key]) => key.endsWith('Map'))
                .forEach(([key, filename]) => {
                    let texture = textures[filename];
                    if (!texture) {
                        const textureHref = new URL(filename, baseHref).href;
                        texture = this.createTexture(gl, textureHref);
                        textures[filename] = texture;
                    }
                    material[key] = texture;
                });
        }

        // hack the materials so we can see the specular map
        Object.values(this.materials).forEach(m => {
            m.shininess = 300;
            m.specular = [0.3, 0.2, 0.1];
        });

        const defaultMaterial = {
            diffuse: [1, 1, 1],
            diffuseMap: textures.defaultWhite,
            normalMap: textures.defaultNormal,
            ambient: [0, 0, 0],
            specular: [1, 1, 1],
            specularMap: textures.defaultWhite,
            shininess: 400,
            opacity: 1,
        };

        this.Part_Main = this.obj.geometries.map(({ material, data }) => {
            if (data.color) {
                if (data.position.length === data.color.length) {
                    data.color = { numComponents: 3, data: data.color };
                }
            } else {
                data.color = { value: [1, 1, 1, 1] };
            }

            if (data.texcoord && data.normal) {
                data.tangent = this.generateTangents_New(data.position, data.texcoord);
            } else {
                data.tangent = { value: [1, 0, 0] };
            }

            if (!data.texcoord) {
                data.texcoord = { value: [0, 0] };
            }

            if (!data.normal) {
                data.normal = { value: [0, 0, 1] };
            }

            const bufferInfo = webglUtils.createBufferInfoFromArrays(gl, data);

            return {
                material: {
                    ...defaultMaterial,
                    ...this.materials[material],
                },
                bufferInfo,
            };
        });

        function getExtents(positions) {
            const min = positions.slice(0, 3);
            const max = positions.slice(0, 3);
            for (let i = 3; i < positions.length; i += 3) {
                for (let j = 0; j < 3; ++j) {
                    const v = positions[i + j];
                    min[j] = Math.min(v, min[j]);
                    max[j] = Math.max(v, max[j]);
                }
            }
            return { min, max };
        }
    }

    loadOBJ(t) {
        const text = t;

        // because indices are base 1 let's just fill in the 0th data
        const objPositions = [[0, 0, 0]];
        const objTexcoords = [[0, 0]];
        const objNormals = [[0, 0, 0]];
        const objColors = [[0, 0, 0]];

        // same order as `f` indices
        const objVertexData = [
            objPositions,
            objTexcoords,
            objNormals,
            objColors,
        ];

        // same order as `f` indices
        let webglVertexData = [
            [],   // positions
            [],   // texcoords
            [],   // normals
            [],   // colors
        ];

        const materialLibs = [];
        const geometries = [];
        let geometry;
        let groups = ['default'];
        let material = 'default';
        let object = 'default';

        const noop = () => { };

        function newGeometry() {
            // If there is an existing geometry and it's
            // not empty then start a new one.
            if (geometry && geometry.data.position.length) {
                geometry = undefined;
            }
        }

        function setGeometry() {
            if (!geometry) {
                const position = [];
                const texcoord = [];
                const normal = [];
                const color = [];
                webglVertexData = [
                    position,
                    texcoord,
                    normal,
                    color,
                ];
                geometry = {
                    object,
                    groups,
                    material,
                    data: {
                        position,
                        texcoord,
                        normal,
                        color,
                    },
                };
                geometries.push(geometry);
            }
        }

        function addVertex(vert) {
            const ptn = vert.split('/');
            ptn.forEach((objIndexStr, i) => {
                if (!objIndexStr) {
                    return;
                }
                const objIndex = parseInt(objIndexStr);
                const index = objIndex + (objIndex >= 0 ? 0 : objVertexData[i].length);
                webglVertexData[i].push(...objVertexData[i][index]);
                // if this is the position index (index 0) and we parsed
                // vertex colors then copy the vertex colors to the webgl vertex color data
                if (i === 0 && objColors.length > 1) {
                    geometry.data.color.push(...objColors[index]);
                }
            });
        }

        const keywords = {
            v(parts) {
                // if there are more than 3 values here they are vertex colors
                if (parts.length > 3) {
                    objPositions.push(parts.slice(0, 3).map(parseFloat));
                    objColors.push(parts.slice(3).map(parseFloat));
                } else {
                    objPositions.push(parts.map(parseFloat));
                }
            },
            vn(parts) {
                objNormals.push(parts.map(parseFloat));
            },
            vt(parts) {
                // should check for missing v and extra w?
                objTexcoords.push(parts.map(parseFloat));
            },
            f(parts) {
                setGeometry();
                const numTriangles = parts.length - 2;
                for (let tri = 0; tri < numTriangles; ++tri) {
                    addVertex(parts[0]);
                    addVertex(parts[tri + 1]);
                    addVertex(parts[tri + 2]);
                }
            },
            s: noop,    // smoothing group
            mtllib(parts, unparsedArgs) {
                // the spec says there can be multiple filenames here
                // but many exist with spaces in a single filename
                materialLibs.push(unparsedArgs);
            },
            usemtl(parts, unparsedArgs) {
                material = unparsedArgs;
                newGeometry();
            },
            g(parts) {
                groups = parts;
                newGeometry();
            },
            o(parts, unparsedArgs) {
                object = unparsedArgs;
                newGeometry();
            },
        };

        const keywordRE = /(\w*)(?: )*(.*)/;
        const lines = String(text).split('\n');
        for (let lineNo = 0; lineNo < lines.length; ++lineNo) {
            const line = lines[lineNo].trim();
            if (line === '' || line.startsWith('#')) {
                continue;
            }
            const m = keywordRE.exec(line);
            if (!m) {
                continue;
            }
            const [, keyword, unparsedArgs] = m;
            const parts = line.split(/\s+/).slice(1);
            const handler = keywords[keyword];
            if (!handler) {
                // console.warn('unhandled keyword:', keyword);  // eslint-disable-line no-console
                continue;
            }
            handler(parts, unparsedArgs);
        }

        // remove any arrays that have no entries.
        for (const geometry of geometries) {
            geometry.data = Object.fromEntries(
                Object.entries(geometry.data).filter(([, array]) => array.length > 0));
        }

        return {
            geometries,
            materialLibs,
        };
    }

    parseMTL(t) {
        const text = t;
        const materials = {};
        let material;

        const keywords = {
            newmtl(parts, unparsedArgs) {
                material = {};
                materials[unparsedArgs] = material;
            },
            /* eslint brace-style:0 */
            Ns(parts) { material.shininess = parseFloat(parts[0]); },
            Ka(parts) { material.ambient = parts.map(parseFloat); },
            Kd(parts) { material.diffuse = parts.map(parseFloat); },
            Ks(parts) { material.specular = parts.map(parseFloat); },
            Ke(parts) { material.emissive = parts.map(parseFloat); },
            map_Kd(parts, unparsedArgs) { material.diffuseMap = unparsedArgs; },
            map_Ns(parts, unparsedArgs) { material.specularMap = unparsedArgs; },
            map_Bump(parts, unparsedArgs) { material.normalMap = unparsedArgs; },
            Ni(parts) { material.opticalDensity = parseFloat(parts[0]); },
            d(parts) { material.opacity = parseFloat(parts[0]); },
            illum(parts) { material.illum = parseInt(parts[0]); },
        };

        const keywordRE = /(\w*)(?: )*(.*)/;
        var i = 0;
        while (text == undefined) {
            i++;
        }
        const lines = String(text).split('\n');
        for (let lineNo = 0; lineNo < lines.length; ++lineNo) {
            const line = lines[lineNo].trim();
            if (line === '' || line.startsWith('#')) {
                continue;
            }
            const m = keywordRE.exec(line);
            if (!m) {
                continue;
            }
            const [, keyword, unparsedArgs] = m;
            const parts = line.split(/\s+/).slice(1);
            const handler = keywords[keyword];
            if (!handler) {
                // console.warn('unhandled keyword:', keyword);  // eslint-disable-line no-console
                continue;
            }
            handler(parts, unparsedArgs);
        }

        return materials;
    }

    create1PixelTexture(gl, pixel) {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
            new Uint8Array(pixel));
        return texture;
    }

    makeIndexIterator(indices) {
        let ndx = 0;
        const fn = () => indices[ndx++];
        fn.reset = () => { ndx = 0; };
        fn.numElements = indices.length;
        return fn;
    }


    generateTangents_New(position, texcoord) {

        const tangents = [];
        let j = 0;
        for (let i = 0; i < position.length; i = i + 3) {

            var pos1 = new Float32Array([position[i], position[i + 1], position[i + 2]]); //vertex
            i = i + 3;
            var pos2 = new Float32Array([position[i], position[i + 1], position[i + 2]]);
            i = i + 3;
            var pos3 = new Float32Array([position[i], position[i + 1], position[i + 2]]);

            var uv1 = new Float32Array([texcoord[j], texcoord[j + 1]]); //texcoords
            j = j + 2;
            var uv2 = new Float32Array([texcoord[j], texcoord[j + 1]]);
            j = j + 2;
            var uv3 = new Float32Array([texcoord[j], texcoord[j + 1]]);
            j = j + 2;

            var edge1 = new Float32Array([pos2[0] - pos1[0], pos2[1] - pos1[1], pos2[2] - pos1[2]]);
            var edge2 = new Float32Array([pos3[0] - pos1[0], pos3[1] - pos1[1], pos3[2] - pos1[2]]);

            var deltaUV1 = new Float32Array([uv2[0] - uv1[0], uv2[1] - uv1[1]]);
            var deltaUV2 = new Float32Array([uv3[0] - uv1[0], uv3[1] - uv1[1]]);

            var f = 1.0 / (deltaUV1[0] * deltaUV2[1] - deltaUV2[0] * deltaUV1[1]);

            //normalize this inside shader
            tangents.push(f * (deltaUV2[1] * edge1[0] - deltaUV1[1] * edge2[0]));
            tangents.push(f * (deltaUV2[1] * edge1[1] - deltaUV1[1] * edge2[1]));
            tangents.push(f * (deltaUV2[1] * edge1[2] - deltaUV1[1] * edge2[2]));

            tangents.push(f * (deltaUV2[1] * edge1[0] - deltaUV1[1] * edge2[0]));
            tangents.push(f * (deltaUV2[1] * edge1[1] - deltaUV1[1] * edge2[1]));
            tangents.push(f * (deltaUV2[1] * edge1[2] - deltaUV1[1] * edge2[2]));

            tangents.push(f * (deltaUV2[1] * edge1[0] - deltaUV1[1] * edge2[0]));
            tangents.push(f * (deltaUV2[1] * edge1[1] - deltaUV1[1] * edge2[1]));
            tangents.push(f * (deltaUV2[1] * edge1[2] - deltaUV1[1] * edge2[2]));
        }

        return tangents;
    }


    makeUnindexedIterator(positions) {
        let ndx = 0;
        const fn = () => ndx++;
        fn.reset = () => { ndx = 0; };
        fn.numElements = positions.length / 3;
        return fn;
    }

    create1PixelTexture(gl, pixel) {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
            new Uint8Array(pixel));
        return texture;
    }

    createTexture(gl, url) {
        const texture = this.create1PixelTexture(gl, [128, 192, 255, 255]);

        const image = new Image();
        image.src = url;
        image.addEventListener('load', function () {

            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

            gl.generateMipmap(gl.TEXTURE_2D);
            gl.bindTexture(gl.TEXTURE_2D, null);
        });
        return texture;
    }

    parseMapArgs(unparsedArgs) {
        return unparsedArgs;
    }

    setAlphaValue(_alpha) {
        this.alphaValue = _alpha;
    }

    // UPDATED DISPLAY FUNCTION: Accepts Light Arguments now
    display(lightPos, ambientColor, lightColor, ) {
        gl.useProgram(this.shaderProgramObject.program);

        var modelViewMatrix = mat4.create();
        var u_world = modelMatrix;

        mat4.multiply(modelViewMatrix, viewMatrix, modelMatrix);

        // DEFAULT VALUES if none provided
        let u_dir = [-1, 3, 5];
        let u_amb = [0.1, 0.1, 0.1];
        let u_col = [1.0, 1.0, 1.0]; // Default Diffuse Intensity

        if (lightPos) {
            // Normalize light position to use as Direction (Headlight approximation)
            let len = Math.sqrt(lightPos[0] * lightPos[0] + lightPos[1] * lightPos[1] + lightPos[2] * lightPos[2]);
            if (len > 0) u_dir = [lightPos[0] / len, lightPos[1] / len, lightPos[2] / len];
        }
        if (ambientColor) u_amb = ambientColor;
        if (lightColor) u_col = lightColor;

        const sharedUniforms = {
            u_lightDirection: u_dir,
            u_ambientLight: u_amb,
            u_lightColor: u_col,  // NEW UNIFORM
            u_view: viewMatrix,
            u_projection: perspectiveProjectionMatrix,
        };

        webglUtils.setUniforms(this.shaderProgramObject, sharedUniforms);
        webglUtils.setUniforms(this.shaderProgramObject, this.alphaValue);
        gl.uniform1f(this.alphaUniform, this.alphaValue);
        for (const { bufferInfo, material } of this.Part_Main) {
            webglUtils.setBuffersAndAttributes(gl, this.shaderProgramObject, bufferInfo);
            webglUtils.setUniforms(this.shaderProgramObject, {
                u_world,
            }, material);
            webglUtils.drawBufferInfo(gl, bufferInfo);
        }

        gl.useProgram(null);
    }

    uninitialize() {

        for (const { bufferInfo, material } of this.Part_Main) {
            if (material.diffuseMap) {
                gl.deleteTextures(1, material.diffuseMap);
                material.diffuseMap = null;
            }

            if (material.specularMap) {
                gl.deleteTextures(1, material.specularMap);
                material.specularMap = null;
            }

            if (material.normalMap) {
                gl.deleteTextures(1, material.normalMap);
                material.normalMap = null;
            }
            if (bufferInfo) {
                gl.deleteBuffer(bufferInfo);
                bufferInfo = null;
            }

        }

        if (this.shaderProgramObject.program) {

            gl.useProgram(this.shaderProgramObject.program);
            var shaderObjects = gl.getAttachedShaders(this.shaderProgramObject.program);
            for (let i = 0; i < shaderObjects.length; i++) {
                gl.detachShader(this.shaderProgramObject.program, shaderObjects[i]);
                gl.deleteShader(shaderObjects[i]);
                shaderObjects[i] = 0;
            }
            gl.useProgram(null);
            gl.deleteProgram(this.shaderProgramObject.program);
            this.shaderProgramObject.program = 0;
        }
    }

}
