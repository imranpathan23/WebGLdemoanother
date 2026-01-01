var skydome = {
    program: null,
    vao: null,
    uniforms: {
        projection: null,
        view: null
    }
};

function initSky(gl) {
    if (!gl) {
        console.error("initSky: WebGL context is null");
        return;
    }

    // Shader Source - delegates to dynamicSky for rendering
    // This is now just a wrapper that calls the dynamic sky rendering

    // Initialize procedural sky dome
    initDynamicSky(gl);

    // Initial update to set default sun position
    updateDynamicSky(gl, [0.0, 50.0, 0.0]);
}


function updateSky(dt) {
    // Optional animation or updates
}

function renderSky(viewMatrix, projMatrix) {
    // Delegate to dynamic sky dome rendering
    renderDynamicSky(gl, viewMatrix, projMatrix);
}
