class LastScene extends BaseScene {
    constructor() {
        super();
        this.originalMaterials = []; // Backup for original colors
        this.sliderContainer = null; // Reference to the UI element
    }

    async init() {
        console.log("LastScene: init()");
        this.thresholdTime = 60;

        // 1. Create the Slider UI
        this.createSlider();

        // 2. Backup the original materials so we can modify them dynamically
        this.backupMaterials();

        // 3. Apply the initial slider value
        if (this.sliderInput) {
            this.setBrightness(this.sliderInput.value);
        }
    }

    createSlider() {
        // Create a container div
        this.sliderContainer = document.createElement("div");
        this.sliderContainer.style.position = "absolute";
        this.sliderContainer.style.top = "20px";
        this.sliderContainer.style.left = "20px";
        this.sliderContainer.style.zIndex = "1000"; // Ensure it's on top of WebGL
        this.sliderContainer.style.backgroundColor = "rgba(0, 0, 0, 0.5)";
        this.sliderContainer.style.padding = "10px";
        this.sliderContainer.style.borderRadius = "8px";
        this.sliderContainer.style.color = "white";
        this.sliderContainer.style.fontFamily = "sans-serif";

        // Label
        const label = document.createElement("label");
        label.innerText = "Density / Intensity: ";
        this.sliderContainer.appendChild(label);

        // Slider Input
        this.sliderInput = document.createElement("input");
        this.sliderInput.type = "range";
        this.sliderInput.min = "0.0";
        this.sliderInput.max = "2.0"; // Allow going up to 2x brightness
        this.sliderInput.step = "0.05";
        this.sliderInput.value = "0.3"; // Default starting value (Low Density)
        this.sliderContainer.appendChild(this.sliderInput);

        // Add to body
        document.body.appendChild(this.sliderContainer);

        // Add Event Listener
        this.sliderInput.oninput = () => {
            let val = parseFloat(this.sliderInput.value);
            this.setBrightness(val);
        };
    }

    backupMaterials() {
        // Only backup if we haven't already (and if model exists)
        if (this.originalMaterials.length === 0 && g3DModelsMap.get("island") && g3DModelsMap.get("island").Part_Main) {
            for (let part of g3DModelsMap.get("island").Part_Main) {
                if (part.material) {
                    let mat = part.material;
                    // Save reference and CLONE the color arrays
                    this.originalMaterials.push({
                        materialReference: mat,
                        diffuse: [...mat.diffuse],
                        specular: [...mat.specular]
                    });
                }
            }
        }
    }

    setBrightness(factor) {
        if (this.originalMaterials.length > 0) {
            for (let item of this.originalMaterials) {
                // Always calculate based on the ORIGINAL backup
                // This ensures we can increase AND decrease without data loss

                // Update Diffuse
                item.materialReference.diffuse[0] = item.diffuse[0] * factor;
                item.materialReference.diffuse[1] = item.diffuse[1] * factor;
                item.materialReference.diffuse[2] = item.diffuse[2] * factor;

                // Update Specular
                item.materialReference.specular[0] = item.specular[0] * factor;
                item.materialReference.specular[1] = item.specular[1] * factor;
                item.materialReference.specular[2] = item.specular[2] * factor;
            }
        }
    }

    restoreMaterials() {
        // Reset everything to original state
        if (this.originalMaterials.length > 0) {
            for (let item of this.originalMaterials) {
                item.materialReference.diffuse = [...item.diffuse];
                item.materialReference.specular = [...item.specular];
            }
            this.originalMaterials = [];
        }
    }

    render() {
        gl.clearColor(0.1, 0.1, 0.1, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        pushMatrix(modelMatrix);
        {
            mat4.translate(modelMatrix, modelMatrix, [0.0, -5.0, -30.0]);
            mat4.scale(modelMatrix, modelMatrix, [1.0, 1.0, 1.0]);
            mat4.rotateY(modelMatrix, modelMatrix, this.degToRad(45));

            //if (g3DModelsMap.get("island")) {
                g3DModelsMap.get("island").display();
            //}
        }
        modelMatrix = popMatrix();
    }

    update() {
    }

    shouldTransition(isSkipped) {
        if (isSkipped || this.manager.timeElapsed >= this.thresholdTime) {
            return true;
        }
        return false;
    }

    uninit() {
        console.log("LastScene: uninit()");

        // 1. Remove the Slider from screen
        if (this.sliderContainer) {
            document.body.removeChild(this.sliderContainer);
            this.sliderContainer = null;
        }

        // 2. Restore original brightness to the model
        this.restoreMaterials();
    }

    degToRad(degrees) {
        return degrees * Math.PI / 180.0;
    }
}