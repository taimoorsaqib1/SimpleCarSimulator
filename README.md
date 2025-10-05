# Simple Car Simulator

A tiny 2D car simulator built with plain HTML, CSS and JavaScript. Designed for quick demos and screen recordings (YouTube/Twitch). It features keyboard controls, a simple bicycle-style physics model, randomly generated obstacles, small moving obstacles, engine & explosion sounds, and a particle-based explosion effect on collision.

Live demo
- Open `index.html` locally in a modern browser (double-click or drag the file into the browser).

Controls
- W / Up Arrow — accelerate
- S / Down Arrow — brake / reverse
- A / Left Arrow — steer left
- D / Right Arrow — steer right
- R — reset (also regenerates obstacles)
- Click or press any key once to enable audio (required by browser autoplay policy)

Features
- Lightweight single-page simulator using Canvas and WebAudio
- Basic bicycle model for steering and movement
- Random obstacle generator (new layout each reset)
- Some obstacles move slightly to make driving interesting
- Particle-based explosion and automatic reset on collision
- Procedural engine rumble and explosion sounds (no external assets required)

Files
- `index.html` — main page and canvas
- `style.css` — minimal styles and HUD
- `main.js` — simulator logic, physics, audio and rendering
- `README.md` — this file

Recording tips
- Use a 1920×1080 browser window for HD recordings. Fullscreen (F11) helps remove browser chrome.
- Click the page once before starting to enable audio.
- Capture at 60fps for smooth motion if your system can handle it.
- Use OBS Studio with a window capture source for best results.

Customization ideas
- Swap procedural sounds with sampled WAV/OGG files for higher fidelity
- Add lap timing, a minimap or a simple track editor
- Improve handling with tire friction, drifting and slip angles
- Add gamepad support or touch controls

Development
No build step is required — this is plain client-side code. To run locally:

1. Open `index.html` in your browser.
2. Click the canvas (or press any key) to enable audio.

Contributing
Feel free to fork and submit pull requests. If you want specific features (better physics, tracks, sounds), open an issue or request here and I can add them.

License
This project is provided as-is for demo and educational use.