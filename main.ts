/**
 * Heart Rate Monitor Extension for micro:bit
 */
//% color=#ff1493 icon="\uf21e" block="Heart Monitor"
namespace HeartMonitor {
    // Constants
    const SAMPLE_SIZE = 4;
    const RISE_THRESHOLD = 4;
    const LIGHT_FLICKER_HZ = 60;
    const REFRACTORY_PERIOD_MS = 300;

    // State Variables
    let bpm = 0;
    let before = 0;
    let first = 0;
    let last = 0;
    let last_beat = 0;
    let ptr = 0;
    let reads: number[] = [];
    let rise_count = 0;
    let rising = 0;
    let second = 0;
    let sum_val = 0;
    let third = 0;
    let light_period_ms = 1000 / LIGHT_FLICKER_HZ;

    // Initialization logic
    for (let i = 0; i < SAMPLE_SIZE; i++) {
        reads.push(0);
    }

    function fweighted_period(num: number, num2: number, num3: number): number {
        return num * 0.4 + (num2 * 0.3 + num3 * 0.3);
    }

    function calculateHeartBeat(): number {
        rising = 1;
        let now = control.runTime();

        // Ignore noise/double peaks
        if (last_beat != 0 && now - last_beat < REFRACTORY_PERIOD_MS) {
            return bpm;
        }

        // Handle first beat
        if (last_beat == 0) {
            last_beat = now;
            return 0;
        }

        first = now - last_beat;
        last_beat = now;

        let weighted_period = fweighted_period(first, second, third);

        if (weighted_period > 0) {
            bpm = 60000 / weighted_period;
        } else {
            bpm = 0;
        }

        third = second;
        second = first;
        return bpm;
    }

    function moving_average(reader: number): number {
        sum_val = sum_val - reads[ptr];
        sum_val = sum_val + reader;
        reads[ptr] = reader;
        last = sum_val / SAMPLE_SIZE;
        ptr++;
        if (ptr == SAMPLE_SIZE) {
            ptr = 0;
        }
        return last;
    }

    function readSensor(): number {
        let n = 0;
        let reader2 = 0;
        let start = control.millis();
        while (control.millis() < start + light_period_ms) {
            reader2 += pins.analogReadPin(AnalogPin.P0);
            n += 1;
        }
        return n > 0 ? reader2 / n : 0;
    }

    /**
     * Returns the current calculated BPM. 
     * This background loop monitors Pin P0 for heartbeats.
     */
    //% block="get heart rate (BPM)"
    export function getBPM(): number {
        return Math.round(bpm);
    }

    // Background processing loop
    control.inBackground(() => {
        while (true) {
            last = moving_average(readSensor());

            if (last > before) {
                rise_count += 1;
                if (rising == 0 && rise_count > RISE_THRESHOLD) {
                    bpm = calculateHeartBeat();
                }
            } else {
                rising = 0;
                rise_count = 0;
            }
            before = last;
            basic.pause(5); // Prevent CPU hogging
        }
    });
}
