import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export class HandTracker {
    constructor(videoElement, onResult, onSnap) {
        this.video = videoElement;
        this.onResult = onResult;
        this.onSnap = onSnap;
        this.handLandmarker = null;
        this.lastVideoTime = -1;
        this.isRunning = false;

        // Snap detection state
        this.isPinched = false;
        this.pinchStartTime = 0;

        this.init();
    }

    async init() {
        try {
            const vision = await FilesetResolver.forVisionTasks(
                'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm'
            );

            this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                    delegate: "GPU"
                },
                runningMode: "VIDEO",
                numHands: 2
            });

            this.startWebcam();
        } catch (error) {
            console.error("Error initializing hand tracker:", error);
        }
    }

    async startWebcam() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            console.error("Browser API navigator.mediaDevices.getUserMedia not available");
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: 640,
                    height: 480
                }
            });
            this.video.srcObject = stream;
            this.video.addEventListener('loadeddata', () => {
                this.isRunning = true;
                this.predict();
            });
        } catch (error) {
            console.error("Error accessing webcam:", error);
        }
    }

    predict() {
        if (!this.handLandmarker || !this.isRunning) return;

        let startTimeMs = performance.now();

        if (this.video.currentTime !== this.lastVideoTime) {
            this.lastVideoTime = this.video.currentTime;
            const results = this.handLandmarker.detectForVideo(this.video, startTimeMs);

            // Process results to get a single "expansion" factor
            // 0.0 = Closed/Relaxed, 1.0 = Open/Tense
            let expansionFactor = 0;

            if (results.landmarks && results.landmarks.length > 0) {
                // Calculate average openness of all detected hands
                let totalOpenness = 0;
                let isCurrentlyPinched = false;

                for (const landmarks of results.landmarks) {
                    totalOpenness += this.calculateHandOpenness(landmarks);
                    if (this.detectPinch(landmarks)) {
                        isCurrentlyPinched = true;
                    }
                }

                expansionFactor = totalOpenness / results.landmarks.length;

                // Snap Logic: Pinch -> Release quickly
                if (isCurrentlyPinched && !this.isPinched) {
                    // Just started pinching
                    this.isPinched = true;
                    this.pinchStartTime = performance.now();
                } else if (!isCurrentlyPinched && this.isPinched) {
                    // Released
                    this.isPinched = false;
                    const duration = performance.now() - this.pinchStartTime;
                    // If pinch was held for a short time (e.g. < 500ms), consider it a snap/click
                    if (duration < 500 && this.onSnap) {
                        this.onSnap();
                    }
                }
            } else {
                // No hands detected, reset pinch
                this.isPinched = false;
            }

            this.onResult(expansionFactor);
        }

        requestAnimationFrame(() => this.predict());
    }

    detectPinch(landmarks) {
        // Thumb tip (4) and Middle finger tip (12) distance
        // Using Middle finger for "Snap" simulation as it's the snapping finger
        const thumb = landmarks[4];
        const middle = landmarks[12];

        const dx = thumb.x - middle.x;
        const dy = thumb.y - middle.y;
        const dz = thumb.z - middle.z;

        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        // Threshold for pinch (experimentally determined)
        return dist < 0.05;
    }

    calculateHandOpenness(landmarks) {
        // Wrist is index 0
        const wrist = landmarks[0];

        // Fingertips: 4 (Thumb), 8 (Index), 12 (Middle), 16 (Ring), 20 (Pinky)
        const tips = [4, 8, 12, 16, 20];
        let totalDist = 0;

        for (const tip of tips) {
            const dx = landmarks[tip].x - wrist.x;
            const dy = landmarks[tip].y - wrist.y;
            const dz = landmarks[tip].z - wrist.z;
            totalDist += Math.sqrt(dx * dx + dy * dy + dz * dz);
        }

        // Normalize: A closed fist has small distance, open hand has large.
        // Approximate max distance sum is around 1.5 - 2.0 depending on hand distance from camera
        // But since coordinates are normalized (0-1), we can estimate.
        // Let's assume range 0.2 (fist) to 1.5 (open)
        const avgDist = totalDist; // Sum of 5 fingers

        // Clamp and normalize to 0-1
        // Experimentally: Fist ~0.3, Open ~1.2
        const minVal = 0.3;
        const maxVal = 1.2;

        let normalized = (avgDist - minVal) / (maxVal - minVal);
        if (normalized < 0) normalized = 0;
        if (normalized > 1) normalized = 1;

        return normalized;
    }
}
