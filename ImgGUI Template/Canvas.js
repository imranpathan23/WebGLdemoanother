const WebGLFrame = {
    gl: null,
    program: null,
    projMatrix: mat4.create(),
    mvpUniform: null,

    init(canvasId) {
        const canvas = document.getElementById(canvasId);
        this.gl = canvas.getContext("webgl2");
        if (!this.gl) return false;

        this._setupShaders();
        this.gl.enable(this.gl.DEPTH_TEST);

        window.addEventListener("resize", () => this.resize(canvas));
        this.resize(canvas);

        return true;
    },

    _setupShaders() {
        const vsSource = `#version 300 es
            layout(location=0) in vec4 vPos;
            layout(location=1) in vec4 vCol;
            uniform mat4 u_mvp;
            out vec4 color;
            void main() { gl_Position = u_mvp * vPos; color = vCol; }`;

        const fsSource = `#version 300 es
            precision highp float;
            in vec4 color; out vec4 fCol;
            void main() { fCol = color; }`;

        const compile = (src, type) => {
            const s = this.gl.createShader(type);
            this.gl.shaderSource(s, src);
            this.gl.compileShader(s);
            if (!this.gl.getShaderParameter(s, this.gl.COMPILE_STATUS)) {
                console.error(this.gl.getShaderInfoLog(s));
            }
            return s;
        };

        this.program = this.gl.createProgram();
        this.gl.attachShader(this.program, compile(vsSource, this.gl.VERTEX_SHADER));
        this.gl.attachShader(this.program, compile(fsSource, this.gl.FRAGMENT_SHADER));
        this.gl.linkProgram(this.program);
        this.mvpUniform = this.gl.getUniformLocation(this.program, "u_mvp");
    },

    resize(canvas) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        this.gl.viewport(0, 0, canvas.width, canvas.height);
        mat4.perspective(this.projMatrix, 45 * Math.PI / 180, canvas.width / canvas.height, 0.1, 100.0);
    },

    draw(type, vertices, colors, transform) {
        const gl = this.gl;
        gl.useProgram(this.program);

        let mvp = mat4.create();
        let model = mat4.create();

        mat4.translate(model, model, transform.pos);
        if (transform.angleX) mat4.rotateX(model, model, transform.angleX);
        if (transform.angleY) mat4.rotateY(model, model, transform.angleY);
        if (transform.angleZ) mat4.rotateZ(model, model, transform.angleZ);

        mat4.multiply(mvp, this.projMatrix, model);
        gl.uniformMatrix4fv(this.mvpUniform, false, mvp);

        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);

        const makeBuffer = (idx, data) => {
            const b = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
            gl.vertexAttribPointer(idx, 3, gl.FLOAT, false, 0, 0);
            gl.enableVertexAttribArray(idx);
            return b;
        };

        const b1 = makeBuffer(0, vertices);
        const b2 = makeBuffer(1, colors);

        gl.drawArrays(type, 0, vertices.length / 3);

        gl.bindVertexArray(null);
        gl.deleteBuffer(b1);
        gl.deleteBuffer(b2);
        gl.deleteVertexArray(vao);
    }
};

function main() {
    if (!WebGLFrame.init("canvas")) return;

    const state = {
        bgColor: [25, 25, 25],
        triangle: {
            pos: [-1.5, 0.0, -6.0],
            angleY: 0.0
        },
        square: {
            pos: [1.5, 0.0, -6.0],
            angleZ: 0.0
        }
    };

    const gui = new dat.GUI();

    gui.addColor(state, 'bgColor');

    const f1 = gui.addFolder("Triangle");
    f1.add(state.triangle.pos, '0', -5.0, 5.0).name("X");
    f1.add(state.triangle.pos, '1', -5.0, 5.0).name("Y");
    f1.add(state.triangle, 'angleY', 0, 6.28).name("Rotate Y");
    f1.open();

    const f2 = gui.addFolder("Square");
    f2.add(state.square.pos, '0', -5.0, 5.0).name("X");
    f2.add(state.square.pos, '2', -10.0, -2.0).name("Z");
    f2.add(state.square, 'angleZ', 0, 6.28).name("Rotate Z");
    f2.open();

    function render() {
        const gl = WebGLFrame.gl;

        gl.clearColor(state.bgColor[0] / 255, state.bgColor[1] / 255, state.bgColor[2] / 255, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        WebGLFrame.draw(
            gl.TRIANGLES,
            [0, 1, 0, -1, -1, 0, 1, -1, 0],
            [1, 0, 0, 0, 1, 0, 0, 0, 1],
            state.triangle
        );

        WebGLFrame.draw(
            gl.TRIANGLE_FAN,
            [1, 1, 0, -1, 1, 0, -1, -1, 0, 1, -1, 0],
            [0, 0.5, 1, 0, 0.5, 1, 0, 0.5, 1, 0, 0.5, 1],
            state.square
        );

        requestAnimationFrame(render);
    }

    render();
}