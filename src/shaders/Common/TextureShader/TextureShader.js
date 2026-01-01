class TextureShader {

    constructor() {
        this.shaderProgramObject = null;
        this.uniformLocations = {};
    }

    async init() {
        // Shaders
        this.shaderProgramObject = null;

        // Vertex Shader
        let vertexShaderObject = await loadShaderAndCompileShaderObject("src/shaders/Common/TextureShader/TextureShader.vs");

        let fragmentShaderObject = await loadShaderAndCompileShaderObject("src/shaders/Common/TextureShader/TextureShader.fs");

        // Shader Program Object
        this.shaderProgramObject = createAndCompileShaderProgramObject(
            [vertexShaderObject, fragmentShaderObject],
            [WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, WebGLMacros.PERSPECTIVE_ATTRIBUTE_TEXTURE0],
            ["a_position", "a_texcoord"]
        );

        // Capture Uniforms Here
        this.uniformLocations = captureUniformLocations(this.shaderProgramObject);

    }

}

