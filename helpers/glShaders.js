"use strict"

/**
 * Creates and compiles a shaderProgram Object
 * @param {string} shaderSourceCode - Shader source code in stringised format
 * @param {number} shaderType - Shader Type
 * @returns {WebGLShader} WebGLShader
 */
function createAndCompileShaderObjects(shaderSourceCode, shaderType) {

    let shaderObject = gl.createShader(shaderType);
    gl.shaderSource(shaderObject, shaderSourceCode);
    gl.compileShader(shaderObject);

    // Error Checking
    if (gl.getShaderParameter(shaderObject, gl.COMPILE_STATUS) == false) {
        // Failure
        let error = gl.getShaderInfoLog(shaderObject);
        if (error.length > 0) {
            console.log("SHADER COMPILATION ERROR \n" + error);
            alert("SHADER COMPILATION ERROR, CHECK LOG FOR MORE INFO");
            return null;
        }
    }

    // Success
    return shaderObject;
}

/**
 * Creates and compiles a shaderProgram Object
 * @param {[]} shadersToAttach - List of shaders to attach
 * @param {number[]} attributeIndexes - WebGLMacros
 * @param {string[]} attributeNames - Vertex attribute names in shaders
 * @returns {WebGLProgram} WebGLProgram
 */
function createAndCompileShaderProgramObject(shadersToAttach, attributeIndexes, attributeNames) {
    let shaderProgramObject = gl.createProgram();

    // Attaching Shader
    for (let shader of shadersToAttach)
        gl.attachShader(shaderProgramObject, shader);

    if (attributeIndexes.length != attributeNames.length) {
        alert("Invalid Attributes passed to createAndCompileShaderProgramObject");
        return null;
    }

    /// Prelinking
    for (let i = 0; i < attributeIndexes.length; i++) {
        gl.bindAttribLocation(shaderProgramObject, attributeIndexes[i], attributeNames[i]);
    }

    // Shader Program Linking 
    gl.linkProgram(shaderProgramObject);

    // Error Checking
    if (gl.getProgramParameter(shaderProgramObject, gl.LINK_STATUS) == false) {
        let error = gl.getProgramInfoLog(shaderProgramObject);
        if (error.length > 0) {
            console.log("SHADER PROGRAM COMPILATION ERROR \n" + error);
            alert("SHADER PROGRAM OBJECT LINK ERROR");
            return null
        }
    }

    if (shaderProgramObject == null) {
        alert("ShaderProgramObject failed");
    }

    return shaderProgramObject;
}

/**
 * Creates and compiles a shaderProgram Object
 * @param {WebGLProgram} shaderProgramObject - ShaderProgramObject to uninitialize
 */
function uninitializeShaders(shaderProgramObject) {

    if (shaderProgramObject) {
        gl.useProgram(shaderProgramObject);

        let shaderObjects = gl.getAttachedShaders(shaderProgramObject);
        for (let i = 0; i < shaderObjects.length; i++) {
            gl.detachShader(shaderProgramObject, shaderObjects[i]);
            gl.deleteShader(shaderObjects[i]);
            shaderObjects[i] = null;
        }
        gl.useProgram(null);
        gl.deleteProgram(shaderProgramObject);
        shaderProgramObject = null
    }
}

/**
 * Loads the shader source code from an external file.
 * @param {string} path - The path to the shader file.
 * @returns {Promise<string|null>} A promise that resolves to the shader source code as a string, or null if an error occurs.
 */
async function loadShaderAndCompileShaderObject(filePath) {
    // Fetch the shader source code from the file
    const response = await fetch(filePath);
    if (!response.ok) {
        throw new Error(`Failed to load shader source from ${filePath}`);
    }
    const shaderSource = await response.text();

    // Detect the shader type based on the file extension
    let shaderType;
    if (filePath.endsWith('.vs')) {
        shaderType = gl.VERTEX_SHADER;
    } else if (filePath.endsWith('.fs')) {
        shaderType = gl.FRAGMENT_SHADER;
    } else if (filePath.endsWith('.gs')) {
        throw new Error(`Geometry Shaders are not supported in WebGL 1.0`);
    } else if (filePath.endsWith('.tcs')) {
        throw new Error(`Tessellation Control Shaders are not supported in WebGL`);
    } else if (filePath.endsWith('.tes')) {
        throw new Error(`Tessellation Evaluation Shaders are not supported in WebGL`);
    } else if (filePath.endsWith('.cs')) {
        throw new Error(`Compute Shaders are not supported in WebGL`);
    } else {
        throw new Error(`Unknown shader type for file ${filePath}`);
    }

    // Create and compile the shader object
    const shaderObject = createAndCompileShaderObjects(shaderSource, shaderType);
    if (shaderObject == null) {
        throw new Error(`${shaderType === gl.VERTEX_SHADER ? 'Vertex' : 'Fragment'} Shader Compilation failed`);
    }

    return shaderObject;
}

/**
    * Captures the uniform locations for the shader program and stores them in the uniformLocations object.
    */
function captureUniformLocations(shaderProgramObject) {
    let uniformLocations = {};

    // Get the total number of active uniforms in the shader program.
    const uniformCount = gl.getProgramParameter(shaderProgramObject, gl.ACTIVE_UNIFORMS);

    // Iterate through each uniform.
    for (let i = 0; i < uniformCount; i++) {
        // Get the information about the uniform at the current index.
        const uniformInfo = gl.getActiveUniform(shaderProgramObject, i);
        // If the uniform information is valid, get its location and store it in the uniformLocations object.
        if (uniformInfo) {
            uniformLocations[uniformInfo.name] = gl.getUniformLocation(shaderProgramObject, uniformInfo.name);
        }
    }

    return uniformLocations;
}