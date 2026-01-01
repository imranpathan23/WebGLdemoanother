
class GhazalScene extends BaseScene {
    constructor() {
        super();
    }

    async init() {
        this.thresholdTime = 5;
    }

    render() {

    }
    
    update() {
        
    }

    onKeyDown(event) {
        if (event.repeat) return;

        if (event.key === 'ArrowLeft') {
            
        } else if (event.key === 'ArrowRight') {
            
        }
    }

    shouldTransition(isSkipped) {
        if (isSkipped || this.manager.timeElapsed >= this.thresholdTime) {
            return true;
        }
        return false;
    }

    uninit() {
        console.log("ghazalScene: uninit()");
    }


    degToRad(degrees) {
        return degrees * Math.PI / 180.0;
    }
}
