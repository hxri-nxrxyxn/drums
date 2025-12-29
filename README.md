# colemak_pro_kit_v2

A professional-grade, browser-based finger drumming station designed for ergonomics and low-latency performance. Built specifically for the **Colemak** keyboard layout using the "Split-Hand" technique to minimize fatigue and maximize rhythmic precision.

## ⚡ Tech Stack

*   **Core:** Vanilla HTML5, CSS3, JavaScript (ES6+).
*   **Audio Engine:** **Web Audio API** (Oscillators, Noise Buffers, Biquad Filters) for real-time sound synthesis. Zero sample loading time.
*   **Font:** Fira Code (via Google Fonts) for a clean, monospaced studio aesthetic.
*   **Zero Dependencies:** No frameworks, no build steps. Runs instantly in any modern browser.

## 🎹 The Layout (Colemak Optimized)

This kit uses a **Split-Hand** layout derived from professional MPC finger drumming techniques. It separates the "Timekeeping" hand from the "Rhythm" hand to prevent crossover and collision.

### Left Hand: The Shell (Backbeat)
*   `T` (Index) → **Snare** (Core backbeat)
*   `S` (Middle) → **Kick** (Downbeat)
*   `R` (Ring) → **Tom Low**
*   `A` (Pinky) → **Tom Hi**

### Right Hand: The Cymbals (Timekeeper)
*   `N` (Index) → **Closed Hi-Hat** (The Metronome)
*   `E` (Middle) → **Open Hi-Hat**
*   `I` (Ring) → **Ride Cymbal**
*   `O` (Pinky) → **Crash Cymbal**

### Thumbs: Dynamics (Modifiers)
*   **Spacebar** (Hold) → **ACCENT** (Loud/Punchy). Visual: Red Glow.
*   **AltGr** (Hold) → **GHOST NOTE** (Quiet/Subtle). Visual: Blue Glow.

## 🎮 How to Use

1.  **Start:** Open `index.html` in your browser.
2.  **Metronome:** Press **ENTER** to toggle the metronome on/off.
3.  **Speed:** Use **UP / DOWN Arrows** to adjust BPM (60-200).
4.  **Practice:**
    *   Turn on the metronome.
    *   Play along with the beat.
    *   **Real-time Feedback:** The app will display `PERFECT`, `GOOD`, or nothing based on your timing accuracy (±40ms window).

## 🏆 Benefits

*   **Ergonomics:** The split layout keeps wrists straight and divides workload evenly between hands.
*   **Independence:** The right index finger (`N`) handles the hi-hat pulse independently, allowing complex kick/snare patterns with the left hand without coordination lock-up.
*   **Expressiveness:** Dedicated modifier keys allow for 3 distinct velocity layers (Ghost, Normal, Accent) per drum, enabling realistic grooves.
*   **Synthesized Sound:** No large sample libraries to download. Sounds are generated mathematically for infinite variation and zero latency.

## 🎨 Studio Aesthetic

*   **Dark Mode:** Deep `#0a0a0a` background for reduced eye strain during late-night sessions.
*   **Visual Feedback:** Keys light up and physically displace on press. The entire background pulses subtly on the beat to help you internalize the rhythm.
*   **Clean UI:** Minimalist, text-based HUD. No clutter.

---
*Built for the modern finger drummer.*
