

class Shader {
    constructor() {
        this.flags = 0;
        this.programObject = null;
        this.Shader_Static = {};

    }
    async init() {

        let responseVS = await fetch('src/shaders/DynamicModel/vs-pbr-master.glsl');
        if (!responseVS.ok) {
            throw new Error(`Failed to load shader source from ${filePath}`);
        }
       
        let responseFS = await fetch('src/shaders/DynamicModel/fs-pbr-master.glsl');
        if (!responseFS.ok) {
            throw new Error(`Failed to load shader source from ${filePath}`);
        }

        this.Shader_Static = {
            shaderVersionLine: '#version 300 es\n',

            bitMasks: {
                // vertex shader
                HAS_SKIN: 1,
                SKIN_VEC8: 2,

                // fragment shader
                HAS_BASECOLORMAP: 4,
                HAS_NORMALMAP: 8,
                HAS_METALROUGHNESSMAP: 16,
                HAS_OCCLUSIONMAP: 32,
                HAS_EMISSIVEMAP: 64
            },

            vsMasterCode: await responseVS.text(),
            fsMasterCode: await responseFS.text(),

            programObjects: {}    // < flags, Shader Object >
        };
    }

    hasSkin() {
        return this.flags & this.Shader_Static.bitMasks.HAS_SKIN;
    }

    hasBaseColorMap() {
        return this.flags & this.Shader_Static.bitMasks.HAS_BASECOLORMAP;
    }

    hasNormalMap() {
        return this.flags & this.Shader_Static.bitMasks.HAS_NORMALMAP;
    }

    hasMetalRoughnessMap() {
        return this.flags & this.Shader_Static.bitMasks.HAS_METALROUGHNESSMAP;
    }

    hasOcclusionMap() {
        return this.flags & this.Shader_Static.bitMasks.HAS_OCCLUSIONMAP;
    }

    hasEmissiveMap() {
        return this.flags & this.Shader_Static.bitMasks.HAS_EMISSIVEMAP;
    }

    defineMacro(macro) {
        if (this.Shader_Static.bitMasks[macro] !== undefined) {
            this.flags = this.Shader_Static.bitMasks[macro] | this.flags;
        } else {
            console.log('WARNING: ' + macro + ' is not a valid macro');
        }
    }

    compile() {
        const existingProgramObject = this.Shader_Static.programObjects[this.flags];
        if (existingProgramObject) {
            this.programObject = existingProgramObject;
            return;
        }

        // new program
        let vsDefine = '';
        let fsDefine = '';

        // define macros
        if (this.flags & this.Shader_Static.bitMasks.HAS_SKIN) {
            vsDefine += '#define HAS_SKIN\n';
        }
        if (this.flags & this.Shader_Static.bitMasks.SKIN_VEC8) {
            vsDefine += '#define SKIN_VEC8\n';
        }
        if (this.flags & this.Shader_Static.bitMasks.HAS_BASECOLORMAP) {
            fsDefine += '#define HAS_BASECOLORMAP\n';
        }
        if (this.flags & this.Shader_Static.bitMasks.HAS_NORMALMAP) {
            fsDefine += '#define HAS_NORMALMAP\n';
        }
        if (this.flags & this.Shader_Static.bitMasks.HAS_METALROUGHNESSMAP) {
            fsDefine += '#define HAS_METALROUGHNESSMAP\n';
        }
        if (this.flags & this.Shader_Static.bitMasks.HAS_OCCLUSIONMAP) {
            fsDefine += '#define HAS_OCCLUSIONMAP\n';
        }
        if (this.flags & this.Shader_Static.bitMasks.HAS_EMISSIVEMAP) {
            fsDefine += '#define HAS_EMISSIVEMAP\n';
        }

        // concat
        const vertexShaderSource =
            this.Shader_Static.shaderVersionLine +
            vsDefine +
            this.Shader_Static.vsMasterCode;

        const fragmentShaderSource =
            this.Shader_Static.shaderVersionLine +
            fsDefine +
            this.Shader_Static.fsMasterCode;

        // compile
        const program = Utils.createProgram(gl, vertexShaderSource, fragmentShaderSource);
        this.programObject = {
            program: program,
            uniformLocations: {},
            uniformBlockIndices: {}
        };

        // uniform block id
        if (this.flags & this.Shader_Static.bitMasks.HAS_SKIN) {
            this.programObject.uniformBlockIndices.JointMatrix = gl.getUniformBlockIndex(program, "JointMatrix");
        }

        // uniform locations
        const us = this.programObject.uniformLocations;

        us.MVP = gl.getUniformLocation(program, 'u_MVP');
        us.MVNormal = gl.getUniformLocation(program, 'u_MVNormal');
        us.MV = gl.getUniformLocation(program, 'u_MV');
        us.baseColorFactor = gl.getUniformLocation(program, 'u_baseColorFactor');
        us.metallicFactor = gl.getUniformLocation(program, 'u_metallicFactor');
        us.roughnessFactor = gl.getUniformLocation(program, 'u_roughnessFactor');

        if (this.flags & this.Shader_Static.bitMasks.HAS_BASECOLORMAP) {
            us.baseColorTexture = gl.getUniformLocation(program, 'u_baseColorTexture');
        }
        if (this.flags & this.Shader_Static.bitMasks.HAS_NORMALMAP) {
            us.normalTexture = gl.getUniformLocation(program, 'u_normalTexture');
            us.normalTextureScale = gl.getUniformLocation(program, 'u_normalTextureScale');
        }
        if (this.flags & this.Shader_Static.bitMasks.HAS_METALROUGHNESSMAP) {
            us.metallicRoughnessTexture = gl.getUniformLocation(program, 'u_metallicRoughnessTexture');
        }
        if (this.flags & this.Shader_Static.bitMasks.HAS_OCCLUSIONMAP) {
            us.occlusionTexture = gl.getUniformLocation(program, 'u_occlusionTexture');
            us.occlusionStrength = gl.getUniformLocation(program, 'u_occlusionStrength');
        }
        if (this.flags & this.Shader_Static.bitMasks.HAS_EMISSIVEMAP) {
            us.emissiveTexture = gl.getUniformLocation(program, 'u_emissiveTexture');
            us.emissiveFactor = gl.getUniformLocation(program, 'u_emissiveFactor');
        }

        this.Shader_Static.programObjects[this.flags] = this.programObject;
    }
}
