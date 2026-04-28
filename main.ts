/**
 * Heartbeat detection extension for micro:bit
 */
//% color=#D65A31 icon="\uf21e"
namespace HeartRate {
    // Configuration constants
    const SAMPLE_SIZE = 4
    const RISE_THRESHOLD = 4
    const LIGHT_FLICKER_HZ = 60
    const REFRACTORY_PERIOD_MS = 300

    // Internal state
    let reads: number[] = []
    let ptr = 0
    let sum_val = 0
    let last = 0
    let before = 0
    let rise_count = 0
    let rising = 0
    let first = 0
    let second = 0
    let third = 0
    let weighted_period = 0
    let bpm = 0
    let last_beat = 0
    let light_period_ms = 0

    // Temporary for readerf
    let startTime = 0
    let reader2 = 0
    let n = 0

    /**
     * Initialize internal variables (called automatically by start)
     */
    function initVars(): void {
        bpm = 0
        before = 0
        first = 0
        last = 0
        last_beat = 0
        ptr = 0
        reads = []
        for (let i = 0; i < SAMPLE_SIZE; i++) {
            reads.push(0)
        }
        rise_count = 0
        rising = 0
        second = 0
        sum_val = 0
        third = 0
        light_period_ms = 1000 / LIGHT_FLICKER_HZ
    }

    /**
     * Calculate weighted average period from three most recent beat intervals.
     * @param num newest interval in ms
     * @param num2 previous interval in ms
     * @param num3 previous-previous interval in ms
     */
    function fweighted_period(num: number, num2: number, num3: number): number {
        let wp = num * 0.4 + (num2 * 0.3 + num3 * 0.3)
        return wp
    }

    /**
     * 20ms averaging to reduce mains flicker / 50-60Hz noise.
     * Reads analog pin P0 repeatedly for the duration of light_period_ms and returns the average.
     */
    function readerf(): number {
        n = 0
        reader2 = 0
        startTime = control.millis()
        while (control.millis() < startTime + light_period_ms) {
            reader2 += pins.analogReadPin(AnalogPin.P0)
            n += 1
        }
        if (n > 0) {
            reader2 = reader2 / n
        } else {
            reader2 = 0
        }
        return reader2
    }

    /**
     * Moving average over SAMPLE_SIZE samples.
     * @param reader new sample value
     */
    function moving_average(reader: number): number {
        sum_val = sum_val - reads[ptr]
        sum_val = sum_val + reader
        reads[ptr] = reader
        last = sum_val / SAMPLE_SIZE
        ptr += 1
        if (ptr == SAMPLE_SIZE) {
            ptr = 0
        }
        return last
    }

    /**
     * Called when a heartbeat is detected. Calculates BPM using refractory period filtering and weighted averaging.
     */
    function HeartBeat(): number {
        rising = 1
        let now = input.runningTime()
        // Ignore "beats" that happen too fast (noise/double peaks)
        if (last_beat != 0 && now - last_beat < REFRACTORY_PERIOD_MS) {
            return bpm
        }
        // Ignore first invalid value
        if (last_beat == 0) {
            last_beat = now
            return 0
        }
        first = now - last_beat
        last_beat = now
        weighted_period = fweighted_period(first, second, third)
        if (weighted_period > 0) {
            bpm = Math.idiv(60000, Math.round(weighted_period))
        } else {
            bpm = 0
        }
        third = second
        second = first
        return bpm
    }

    /**
     * Start heartbeat monitoring. This will run two background loops:
     *  - sensor processing loop (detects beats and updates internal BPM)
     *  - optional display loop (if showOnDisplay is true, shows BPM on LED)
     * @param showOnDisplay whether to show BPM on the micro:bit display (default: true)
     */
    //% block="start heart monitor show on display %showOnDisplay"
    //% showOnDisplay.defl=true
    export function start(showOnDisplay: boolean = true): void {
        initVars()

        // Sensor processing loop
        control.inBackground(function () {
            basic.forever(function () {
                last = moving_average(readerf())
                // Heartbeat detection (Rising curve check)
                if (last > before) {
                    rise_count += 1
                    if (rising == 0 && rise_count > RISE_THRESHOLD) {
                        HeartBeat()
                    }
                } else {
                    rising = 0
                    rise_count = 0
                }
                before = last
                basic.pause(1) // small yield to avoid tight loop
            })
        })

        // Display loop (optional)
        if (showOnDisplay) {
            control.inBackground(function () {
                basic.forever(function () {
                    if (bpm != 0) {
                        basic.showNumber(bpm)
                        basic.pause(1000)
                    } else {
                        basic.pause(200)
                    }
                })
            })
        }
    }

    /**
     * Get the latest BPM value.
     */
    //% block="get BPM"
    export function getBPM(): number {
        return bpm
    }

    /**
     * Stop monitoring by resetting internal state. To restart, call start() again.
     */
    //% block="stop heart monitor"
    export function stop(): void {
        initVars()
    }
}
