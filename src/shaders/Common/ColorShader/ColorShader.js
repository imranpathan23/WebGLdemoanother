class ColorShader {
    constructor() {
        this.shaderProgramObject = null;
        this.uniformLocations = {};

    }

    async init() {
        // Shaders
        this.shaderProgramObject = null;

        // Vertex Shader
        let vertexShaderObject = await loadShaderAndCompileShaderObject("src/shaders/Common/ColorShader/ColorShader.vs");

        let fragmentShaderObject = await loadShaderAndCompileShaderObject("src/shaders/Common/ColorShader/ColorShader.fs");

        // Shader Program Object Compilation
        this.shaderProgramObject = createAndCompileShaderProgramObject(
            [vertexShaderObject, fragmentShaderObject],
            [WebGLMacros.PERSPECTIVE_ATTRIBUTE_POSITION, WebGLMacros.PERSPECTIVE_ATTRIBUTE_COLOR],
            ["a_position", "a_color"]
        );

        // Capture Uniforms Here
        this.uniformLocations = captureUniformLocations(this.shaderProgramObject);
    }

}

