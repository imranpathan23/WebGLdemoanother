// Global Matrices
var perspectiveProjectionMatrix;
var modelMatrix;
var viewMatrix;

// Object
var objX = 0.0, objY = 0.0, objZ = 0.0;
var objIncrement = 0.1;

// Scale
var scaleX = 0.0, scaleY = 0.0, scaleZ = 0.0;
var scaleIncrement = 0.01;

// Matrix Stack
var matrixStack = [];

var glTFLoader;

var defaultSampler;

var globalTime; 

function pushMatrix(matrix) {
    matrixStack.push(matrix.slice(0));
}
function popMatrix() {
    return matrixStack.pop();
}

/**
 * @description LoadTexture loads the texture
 * @parameter imageSrc - Image path
 *  this.wallTexture = LoadTexture("assets/image/wall.png"); 
*/
function LoadTexture(imageSrc) {
    if (imageSrc == null)
        console.error("Empty image Source");

    let tempTexture = gl.createTexture();
    tempTexture.image = new Image();
    tempTexture.image.src = imageSrc;
    tempTexture.image.onload = function () {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.bindTexture(gl.TEXTURE_2D, tempTexture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tempTexture.image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindTexture(gl.TEXTURE_2D, null);
    };

    return tempTexture;
}

function LoadHighQualityTexture(imageSrc) {
    if (imageSrc == null)
        console.error("Empty image Source");

    let tempTexture = gl.createTexture();
    tempTexture.image = new Image();
    tempTexture.image.src = imageSrc;
    tempTexture.image.onload = function () {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.bindTexture(gl.TEXTURE_2D, tempTexture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tempTexture.image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindTexture(gl.TEXTURE_2D, null);
    };

    return tempTexture;
}

// Source: Wikipedia
// Example: lerp(0.5, 0.0, 1.0) == 0.5
var lerp = (t, p1, p2) => (1 - t) * p1 + t * p2;

var reduce = (t, p1, p2, ...ps) => ps.length > 0
    ? [lerp(t, p1, p2), ...reduce(t, p2, ...ps)]
    : [lerp(t, p1, p2)];

// Example: deCasteljau(0.5, [0.0, 1.0, 2.0, 3.0]) == 1.5
var deCasteljau = (t, ps) => ps.length > 1
    ? deCasteljau(t, reduce(t, ...ps))
    : ps[0];

function extractColumn(arr, column) {
    return arr.map(x => x[column])
}

function calculateBezierCurve(points, time) {
    return vec3.fromValues(
        deCasteljau(time, extractColumn(points, 0)),
        deCasteljau(time, extractColumn(points, 1)),
        deCasteljau(time, extractColumn(points, 2))
    );
}


// Function to convert degrees to Radian
function degToRad(degrees) {
    return degrees * Math.PI / 180.0;
}

// utils
var Utils = Utils || {};
(function () {
    'use strict';

    Utils.getShaderSource = function(id) {
        return document.getElementById(id).textContent.replace(/^\s+|\s+$/g, '');
    };

    function createShader(gl, source, type) {
        var shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
    }

    Utils.createProgram = function(gl, vertexShaderSource, fragmentShaderSource) {
        var program = gl.createProgram();
        var vshader = createShader(gl, vertexShaderSource, gl.VERTEX_SHADER);
        var fshader = createShader(gl, fragmentShaderSource, gl.FRAGMENT_SHADER);
        gl.attachShader(program, vshader);
        gl.deleteShader(vshader);
        gl.attachShader(program, fshader);
        gl.deleteShader(fshader);
        gl.linkProgram(program);

        var log = gl.getProgramInfoLog(program);
        if (log) {
            console.log(log);
        }

        log = gl.getShaderInfoLog(vshader);
        if (log) {
            console.log(log);
        }

        log = gl.getShaderInfoLog(fshader);
        if (log) {
            console.log(log);
        }

        return program;
    };

    var loadImage = Utils.loadImage = function(url, onload) {
        var img = new Image();
        img.crossOrigin = "Anonymous";
        img.src = url;
        // img.onload = function() {
        //     onload(img);
        // };
        img.onload = onload;
        return img;
    };

    Utils.loadImages = function(urls, onload) {
        var imgs = [];
        var imgsToLoad = urls.length;

        function onImgLoad() {
            if (--imgsToLoad <= 0) {
                onload(imgs);
            }
        }

        for (var i = 0; i < imgsToLoad; ++i) {
            imgs.push(loadImage(urls[i], onImgLoad));
        }
    };

})();
