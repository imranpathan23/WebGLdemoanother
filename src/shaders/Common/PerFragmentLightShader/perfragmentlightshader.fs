#version 300 es

precision highp float;
in vec3 transformedNormal;
in vec3 lightDirection;
in vec3 viewerVector;
uniform vec3 u_la;
uniform vec3 u_ld;
uniform vec3 u_ls;
uniform vec3 u_ka;
uniform vec3 u_kd;
uniform vec3 u_ks;
uniform float u_materialShininess;
uniform mediump int u_lightingEnabled;
out vec4 FragColor;
void main(void) {
    vec3 phong_ads_light;
    if(u_lightingEnabled == 1) {
        vec3 ambient = u_la * u_ka;
        vec3 normalized_transformed_normals = normalize(transformedNormal);
        vec3 normalized_light_direction = normalize(lightDirection);
        vec3 diffused = u_ld * u_kd * max(dot(normalized_light_direction, normalized_transformed_normals), 0.0f);
        vec3 reflectionVector = reflect(-normalized_light_direction, normalized_transformed_normals);
        vec3 normalized_viewer_vector = normalize(viewerVector);
        vec3 specular = u_ls * u_ks * pow(max(dot(reflectionVector, normalized_viewer_vector), 0.0f), u_materialShininess);
        phong_ads_light = ambient + diffused + specular;
    } else {
        phong_ads_light = vec3(1.0f, 1.0f, 1.0f);
    }
    FragColor = vec4(phong_ads_light, 1.0f);
}