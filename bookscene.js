const TOTAL_PAGES = 20;
const PAGE_GAP = 0.002;

let pageStates = []; // true = on left (flipped), false = on right
let pageAngles = []; // Current rotation angle for animation
let pageTextures = [];
let square, shader;

function initBook() {
    square = new Square(SquareNormalSides.FRONT);

    shader = new TextureShader();
    shader.init();

    // All pages start on the right side
    for (let i = 0; i < TOTAL_PAGES; i++) {
        pageStates[i] = false; // on right
        pageAngles[i] = 0; // no rotation
        pageTextures[i] = createPageTexture(i + 1);
    }
}

function createPageTexture(pageNumber) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fdfdfd';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, 512, 512);

    ctx.font = 'bold 150px Arial';
    ctx.fillStyle = 'black';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pageNumber.toString(), 256, 256);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, null);

    return texture;
}

function updateBook() {
    // Animate each page to its target angle
    for (let i = 0; i < TOTAL_PAGES; i++) {
        let targetAngle = pageStates[i] ? -180 : 0;
        let diff = targetAngle - pageAngles[i];

        if (Math.abs(diff) > 0.1) {
            pageAngles[i] += diff * 0.1;
        } else {
            pageAngles[i] = targetAngle;
        }
    }
}

function turnPageLeft() {
    // Find the rightmost page still on the right
    for (let i = TOTAL_PAGES - 1; i >= 0; i--) {
        if (!pageStates[i]) { // if on right
            pageStates[i] = true; // move to left
            console.log(`Flipping page ${i + 1} to left`);
            break;
        }
    }
}

function turnPageRight() {
    // Find the leftmost page on the left
    for (let i = 0; i < TOTAL_PAGES; i++) {
        if (pageStates[i]) { // if on left
            pageStates[i] = false; // move back to right
            console.log(`Flipping page ${i + 1} to right`);
            break;
        }
    }
}

function renderPage(pageIndex) {
    pushMatrix(modelMatrix);

    // Calculate z-offset for proper stacking
    let progress = Math.abs(pageAngles[pageIndex]) / 180;
    let zRight = pageIndex * PAGE_GAP;
    let zLeft = (TOTAL_PAGES - 1 - pageIndex) * PAGE_GAP;
    let zOffset = zRight * (1 - progress) + zLeft * progress;

    // Lift page slightly during flip
    zOffset += Math.sin(progress * Math.PI) * 0.05;

    mat4.translate(modelMatrix, modelMatrix, [0, 0, zOffset]);

    // Rotate around left edge (pivot point)
    mat4.translate(modelMatrix, modelMatrix, [-1, 0, 0]);
    mat4.rotateY(modelMatrix, modelMatrix, pageAngles[pageIndex] * Math.PI / 180);
    mat4.translate(modelMatrix, modelMatrix, [1, 0, 0]);

    gl.bindTexture(gl.TEXTURE_2D, pageTextures[pageIndex]);
    gl.uniformMatrix4fv(shader.uniformLocations["u_modelMatrix"], false, modelMatrix);
    square.draw();

    popMatrix();
}

function renderBook() {
    gl.disable(gl.BLEND);
    gl.useProgram(shader.shaderProgramObject);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(shader.uniformLocations["u_textureSampler"], 0);
    gl.uniform1f(shader.uniformLocations["u_alpha"], 1.0);
    gl.uniformMatrix4fv(shader.uniformLocations["u_viewMatrix"], false, viewMatrix);
    gl.uniformMatrix4fv(shader.uniformLocations["u_projectionMatrix"], false, perspectiveProjectionMatrix);

    pushMatrix(modelMatrix);
    mat4.rotateX(modelMatrix, modelMatrix, -60 * Math.PI / 180);

    for (let i = 0; i < TOTAL_PAGES; i++) {
        renderPage(i);
    }

    popMatrix();
    gl.useProgram(null);
    gl.enable(gl.BLEND);
}

class BookScene extends BaseScene {
    constructor() {
        super();
    }

    async init() {
<<<<<<< Updated upstream
        this.thresholdTime = 20;
        // Initialize simple shapes
        this.square = new Square(SquareNormalSides.FRONT);

        // Initialize Shader
        this.textureShader = new TextureShader();
        await this.textureShader.init();

        // Create Textures for Pages
        for (let i = 0; i < this.totalPages; i++) {
            const tex = this.createPageTexture(i + 1);
            this.pageTextures.push(tex);
            // Initial state: all pages on the right (angle 0)
            this.currentState.push(0.0);
            this.targetState.push(0.0);
        }
    }

    createPageTexture(pageNumber) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // Background
        ctx.fillStyle = '#fdfdfd';
        ctx.fillRect(canvas.width / 2, 0, canvas.width / 2, canvas.height);

        // Border/Edge
        ctx.strokeStyle = '#cccccc';
        ctx.lineWidth = 10;
        ctx.strokeRect(canvas.width / 2, 0, canvas.width / 2, canvas.height);

        // Text
        ctx.font = 'bold 150px Arial';
        ctx.fillStyle = 'black';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pageNumber.toString(), canvas.width * 0.75, canvas.height / 2);

        // Create WebGL Texture
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindTexture(gl.TEXTURE_2D, null);

        return texture;
=======
        await initBook();
>>>>>>> Stashed changes
    }

    update() {
        updateBook();
    }

    onKeyDown(event) {
        if (event.repeat) return;

        if (event.key === 'ArrowLeft') {
            turnPageLeft();
        } else if (event.key === 'ArrowRight') {
            turnPageRight();
        }
    }

    render() {
        renderBook();
    }
<<<<<<< Updated upstream

    shouldTransition(isSkipped) {
        if (isSkipped || this.manager.timeElapsed >= this.thresholdTime) {
            return true;
        }
        return false;
    }

    degToRad(degrees) {
        return degrees * Math.PI / 180.0;
    }
}
=======
}
>>>>>>> Stashed changes
