#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 a_texcoord_out;
uniform sampler2D u_textureSampler;
uniform float u_alpha;
out vec4 FragColor;
void main(void) {
    FragColor = texture(u_textureSampler, a_texcoord_out) * u_alpha;
}