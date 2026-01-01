class PerFragmentLightShader {

    constructor() {
        this.shaderProgramObject = null;
        this.uniformLocations = {};
    }

    async init() {
        // Shaders
        this.shaderProgramObject = null;

        // Vertex Shader
        let vertexShaderObject = await loadShaderAndCompileShaderObject("src/shaders/Common/PerFragmentLightShader/perfragmentlightshader.vs");

        let fragmentShaderObject = await loadShaderAndCompileShaderObject("src/shaders/Common/PerFragmentLightShader/perfragmentlightshader.fs");

        // Shader Program Object Compilation
        this.shaderProgramObject = createAndCompileShaderProgramObject(
            [vertexShaderObject, fragmentShaderObject],
            [WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, WebGLMacros.PERSPECTIVE_ATTRIBUTE_NORMAL],
            ["a_position", "a_normal"]
        );

        // Capture Uniforms Here
        this.uniformLocations = captureUniformLocations(this.shaderProgramObject);

    }
    
}


