#version 300 es

in vec4 a_position;
in vec3 a_normal;
uniform mat4 u_modelMatrix;
uniform mat4 u_viewMatrix;
uniform mat4 u_projectionMatrix;
uniform vec4 u_lightPosition;
uniform mediump int u_lightingEnabled;
out vec3 transformedNormal;
out vec3 lightDirection;
out vec3 viewerVector;
void main(void) {
    if(u_lightingEnabled == 1) {
        vec4 eyeCoordinates = u_viewMatrix * u_modelMatrix * a_position;
        mat3 normalMatrix = mat3(u_viewMatrix * u_modelMatrix);
        transformedNormal = normalMatrix * a_normal;
        lightDirection = vec3(u_lightPosition) - eyeCoordinates.xyz;
        viewerVector = -eyeCoordinates.xyz;
    }
    gl_Position = u_projectionMatrix * u_viewMatrix * u_modelMatrix * a_position;
}