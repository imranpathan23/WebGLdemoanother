#version 300 es
precision highp float;
in vec4 a_color_out;
uniform float u_alpha;
uniform int calledFromDeepal;
uniform vec3 color;
out vec4 FragColor;
void main(void) {
    if(calledFromDeepal == 1) {
        FragColor = vec4(color, 1.0f) * u_alpha;
    } else
        FragColor = a_color_out;
}