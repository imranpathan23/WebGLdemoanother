class vec3D {
    constructor(_x, _y, _z) {
        this.x = _x;
        this.y = _y;
        this.z = _z;
    }
};

class Bezier {
    constructor() {

        this.numOfControlPoints = null;

        this.speed = null;

        this.fourControlPoints = [];

        this.threeControlPoints = [];

        this.bezierPoints = [];
        this.cameraOnShip = [];
        this.circularCamera = [];
    }

    updateBezierInput(_numOfControlPts, _speed, controlPoints) {
        this.numOfControlPoints = _numOfControlPts;
        this.speed = _speed;

        for (let i = 0; i < this.numOfControlPoints; i++) {
            this.threeControlPoints.push(new vec3D(controlPoints[i].x, controlPoints[i].y, controlPoints[i].z));
            this.fourControlPoints.push(new vec3D(controlPoints[i].x, controlPoints[i].y, controlPoints[i].z));

            if (i === 3) {
                this.fourControlPoints.push(new vec3D(controlPoints[i].x, controlPoints[i].y, controlPoints[i].z));
            }
        }
    }

    generateBezier() {
        
        for (let t = 0.0; t <= 1.0; t = t + this.speed)
        {
            if (this.numOfControlPoints === 4) {
                var x = (Math.pow((1 - t), 3) * this.fourControlPoints[0].x) + (3 * Math.pow((1 - t), 2) * t * this.fourControlPoints[1].x) + (3 * (1 - t) * Math.pow(t, 2) * this.fourControlPoints[2].x) + (Math.pow(t, 3) * this.fourControlPoints[3].x);
                var y = (Math.pow((1 - t), 3) * this.fourControlPoints[0].y) + (3 * Math.pow((1 - t), 2) * t * this.fourControlPoints[1].y) + (3 * (1 - t) * Math.pow(t, 2) * this.fourControlPoints[2].y) + (Math.pow(t, 3) * this.fourControlPoints[3].y);
                var z = (Math.pow((1 - t), 3) * this.fourControlPoints[0].z) + (3 * Math.pow((1 - t), 2) * t * this.fourControlPoints[1].z) + (3 * (1 - t) * Math.pow(t, 2) * this.fourControlPoints[2].z) + (Math.pow(t, 3) * this.fourControlPoints[3].z);
            }
            else {
                var x = (Math.pow((1 - t), 2) * this.threeControlPoints[0].x) + (2 * (1 - t) * t * this.threeControlPoints[1].x) + (Math.pow(t, 2) * this.threeControlPoints[2].x);
                var y = (Math.pow((1 - t), 2) * this.threeControlPoints[0].y) + (2 * (1 - t) * t * this.threeControlPoints[1].y) + (Math.pow(t, 2) * this.threeControlPoints[2].y);
                var z = (Math.pow((1 - t), 2) * this.threeControlPoints[0].z) + (2 * (1 - t) * t * this.threeControlPoints[1].z) + (Math.pow(t, 2) * this.threeControlPoints[2].z);
            }

            this.bezierPoints.push(new vec3D(x, y, z));
        }

    }

    clearBezier() {
        this.bezierPoints = [];
        this.bezierPoints.length = 0;
    }

    clearControlPoints() {
        this.numOfControlPoints = 0;
        this.threeControlPoints = [];
        this.threeControlPoints.length = 0;
        this.fourControlPoints = [];
        this.fourControlPoints.length = 0;
    }

    getCameraPointsForCameraOnShip() {

        for (let ObjAngle = 0.0; ObjAngle <= (2.0 * Math.PI); ObjAngle += 0.05) {
            var xOfUpVector = 0.0 + 0.1 * Math.sin(ObjAngle);
            var yOfCamEyeAndOrigin = 1.0 + 0.25 * Math.cos(ObjAngle);

            this.cameraOnShip.push(new vec3D(xOfUpVector, yOfCamEyeAndOrigin, 0.0));
        }

    }

    getCircularCameraPoints(centerPoint, distance, speed) {

        for (let ObjAngle = 0.0; ObjAngle <= (2.0 * Math.PI); ObjAngle += speed) {
            var sinPoint = centerPoint.x + distance * Math.sin(ObjAngle);
            var cosPoint = centerPoint.y + distance * Math.cos(ObjAngle);

            this.circularCamera.push(new vec3D(sinPoint, cosPoint, 0.0));
        }
    }
};

