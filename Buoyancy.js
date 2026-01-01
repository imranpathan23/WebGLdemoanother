var boatTime = 0;
var boatUpDown = 0.0;
var boatRotation = 0.0;

function updateBuoyancy() {
    boatTime += 0.05;
    boatUpDown = Math.sin(boatTime) * 0.4;
    boatRotation = Math.sin(boatTime * 0.7) * (3.5 * Math.PI / 180);
}