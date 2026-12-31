// <eac-cube> folds the two video tracks of a GoPro .360 file into a sphere.
//
//   <eac-cube>
//     <video src="tracks.mp4" muted loop playsinline></video>
//   </eac-cube>
//
// The video has both tracks in one picture, the first above the second. The
// slider goes through: flat, a cube, the cube with each face warped so that
// every pixel covers the same angle, and a sphere. Drag to turn it.
//
// Adapted from the slides at https://benjaminbenben.com/360/

const STAGES = ['flat', 'cube', 'equi-angular', 'sphere'];
const GRID = 12; // squares per quarter of a face
const FOV = Math.PI / 6;

// For each face: its track, its place in the track and how many quarter turns
// it's stored at; then its centre, and which way its right and up point.
const FACES = [
  [0, 0, 0, [-1, 0, 0], [0, 0, 1], [0, 1, 0]], // left
  [0, 1, 0, [0, 0, 1], [1, 0, 0], [0, 1, 0]], // front
  [0, 2, 0, [1, 0, 0], [0, 0, -1], [0, 1, 0]], // right
  [1, 0, 3, [0, -1, 0], [1, 0, 0], [0, 0, 1]], // down
  [1, 1, 1, [0, 0, -1], [-1, 0, 0], [0, 1, 0]], // back
  [1, 2, 3, [0, 1, 0], [1, 0, 0], [0, 0, -1]], // up
];

const VERTEX = `#version 300 es
layout(location = 0) in vec3 aFlat; // x, y in its track, and which track
layout(location = 1) in vec3 aCube;
layout(location = 2) in vec3 aEac;
layout(location = 3) in vec2 aTex;
uniform float uStage, uYaw, uPitch, uDistance, uAspect;
out vec2 vTex;

float ease(float x) { return smoothstep(0.0, 1.0, x); }

vec3 rotate(vec3 v, vec3 axis, float angle) {
  return v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - cos(angle));
}

// Each track folds into three sides of a box, then the boxes turn to face
// each other and slide together. Ends up exactly on aCube.
vec3 assemble(float stage) {
  float hinge = ease(stage / 0.3) * radians(90.0);
  float part = ease((stage - 0.2) / 0.3);
  float turn = ease((stage - 0.35) / 0.3);
  float align = ease((stage - 0.6) / 0.2);
  float join = ease((stage - 0.72) / 0.28);
  float side = aFlat.z > 0.5 ? -1.0 : 1.0;

  vec3 p = vec3(aFlat.xy, 0.0);
  float d = abs(p.x) - 0.5;
  if (d > 0.0) p = vec3(sign(p.x) * (0.5 + d * cos(hinge)), p.y, -d * sin(hinge));
  p.z += 0.5;
  if (side < 0.0) p = rotate(p, normalize(vec3(1.0, 1.0, 0.0)), radians(180.0) * turn);

  vec3 offset = mix(vec3(0.0, side * 0.53, -0.5), vec3(0.0, side, side * 1.9), part);
  offset.y *= 1.0 - align;
  offset.z *= 1.0 - join;
  return offset + mix(mix(1.0, 1.3, part), 2.0, align) * p;
}

void main() {
  vec3 p = uStage < 1.0 ? assemble(uStage) : aCube;
  p = mix(p, aEac, ease(uStage - 1.0));
  p = mix(p, normalize(aEac) * 1.4, ease(uStage - 2.0));
  p = rotate(rotate(p, vec3(0, 1, 0), uYaw), vec3(1, 0, 0), uPitch);
  float z = uDistance - p.z;
  float f = 1.0 / tan(${(FOV / 2).toFixed(5)});
  gl_Position = vec4(p.x * f / uAspect, p.y * f, (z - 1.0) * 1.02 - 1.0, z);
  vTex = aTex;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vTex;
uniform sampler2D uVideo;
out vec4 colour;
void main() { colour = vec4(texture(uVideo, vTex).rgb, 1.0); }`;

const STYLE = `
  :host { display: block; }
  canvas { display: block; width: 100%; aspect-ratio: 3 / 2; cursor: grab; touch-action: pan-y; }
  canvas:active { cursor: grabbing; }
  input { display: block; width: 100%; margin: 0; accent-color: var(--accent); }
  div { display: flex; justify-content: space-between; }
  button { padding: 0; border: 0; background: none; color: inherit; font: .889rem/2 "IBM Plex Mono", monospace; opacity: .6; cursor: pointer; }
  button:is(:hover, [aria-pressed=true]) { opacity: 1; color: var(--accent); }
`;

class EacCube extends HTMLElement {
  #stage = 0;
  #yaw = 0.6;
  #pitch = 0.35;
  #dragging = false;
  #glide = 0;
  #frame = 0;

  connectedCallback() {
    if (this.shadowRoot) return;
    const video = this.querySelector('video');
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return; // leaves the video showing

    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${STYLE}</style>
      <input type="range" min="0" max="3" step="any" value="0" aria-label="From flat to sphere">
      <div>${STAGES.map((name) => `<button type="button">${name}</button>`).join('')}</div>`;
    root.querySelector('style').after(canvas);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'The two video tracks, folding from flat strips into a sphere');

    const slider = root.querySelector('input');
    const buttons = [...root.querySelectorAll('button')];
    const setStage = (stage) => {
      this.#stage = stage;
      slider.value = stage;
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === Math.round(stage)));
    };
    setStage(0);

    const still = matchMedia('(prefers-reduced-motion: reduce)');
    slider.addEventListener('input', () => {
      cancelAnimationFrame(this.#glide);
      setStage(slider.valueAsNumber);
    });
    buttons.forEach((button, target) => button.addEventListener('click', () => {
      cancelAnimationFrame(this.#glide);
      if (still.matches) return setStage(target);
      const from = this.#stage;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, Math.max(0, now - start) / (400 + 600 * Math.abs(target - from)));
        setStage(from + (target - from) * t * t * (3 - 2 * t));
        if (t < 1) this.#glide = requestAnimationFrame(step);
      };
      this.#glide = requestAnimationFrame(step);
    }));

    canvas.addEventListener('pointerdown', (e) => {
      this.#dragging = true;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.#dragging) return;
      this.#yaw += e.movementX * 0.01;
      this.#pitch = Math.max(-1.5, Math.min(1.5, this.#pitch + e.movementY * 0.01));
    });
    canvas.addEventListener('lostpointercapture', () => { this.#dragging = false; });

    const draw = setup(gl, video);
    let last = 0;
    const tick = (now) => {
      this.#frame = requestAnimationFrame(tick);
      // Turns slowly once it's a solid
      if (!this.#dragging && !still.matches && this.#stage >= 1) this.#yaw += Math.min(100, now - last) * 0.00015;
      last = now;
      draw(this.#stage, this.#yaw, this.#pitch);
    };

    // Only plays and draws while it's on screen
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(this.#frame);
      if (entry.isIntersecting) {
        if (!still.matches) video.play().catch(() => {});
        this.#frame = requestAnimationFrame(tick);
      } else {
        video.pause();
      }
    }).observe(this);
  }
}

function setup(gl, video) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const [uStage, uYaw, uPitch, uDistance, uAspect] = ['uStage', 'uYaw', 'uPitch', 'uDistance', 'uAspect'].map(uniform);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [key, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  gl.enable(gl.DEPTH_TEST);

  let count = 0;
  let shown = -1;

  return (stage, yaw, pitch) => {
    if (video.readyState < 2) return;
    if (!count) {
      const mesh = buildMesh(video.videoWidth, video.videoHeight / 2);
      count = mesh.indices.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      [[3, 0], [3, 12], [3, 24], [2, 36]].forEach(([size, offset], i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, 44, offset);
      });
    }
    if (video.currentTime !== shown) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      shown = video.currentTime;
    }

    const { canvas } = gl;
    const dpr = Math.min(devicePixelRatio, 2);
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });

    // Close in on the flat tracks, further back for the cube's corners, and
    // further still while the two halves are apart
    const s = Math.min(1, stage);
    const eased = s * s * (3 - 2 * s);
    const aspect = width / height;
    const half = Math.tan(FOV / 2);
    const flat = Math.max(1.52 / aspect, 1.05) / half;
    const solid = 1.8 / Math.min(1, aspect) / half;
    const apart = Math.sin(Math.PI * Math.max(0, (s - 0.3) / 0.7));
    const turn = Math.PI * 2;

    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(uStage, stage);
    gl.uniform1f(uYaw, (yaw - turn * Math.round(yaw / turn)) * eased);
    gl.uniform1f(uPitch, pitch * eased);
    gl.uniform1f(uDistance, (flat + (solid - flat) * eased) * (1 + 0.3 * apart));
    gl.uniform1f(uAspect, aspect);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  };
}

// For tracks of width × height: flat, cube and equi-angular positions, and a
// texture coordinate, for each vertex.
function buildMesh(width, height) {
  const vertices = [];
  const indices = [];
  // The outer faces have a few extra columns down the middle, where the
  // lenses overlap. Faces are made in quarters so that those can be skipped.
  const extra = (width - 3 * height) / 2;

  for (const [track, slot, turns, centre, right, up] of FACES) {
    for (const [u0, v0] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) {
      const first = vertices.length / 11;
      for (let j = 0; j <= GRID; j++) {
        for (let i = 0; i <= GRID; i++) {
          const u = u0 + i / GRID / 2;
          const v = v0 + j / GRID / 2;

          let [x, y] = [u, 1 - v];
          let [hx, hy] = [u0 + 0.25, 0.75 - v0]; // middle of the quarter
          for (let k = 0; k < turns; k++) {
            [x, y] = [1 - y, x];
            [hx, hy] = [1 - hy, hx];
          }
          let px = [0, height + extra, 2 * height + extra][slot] + x * height;
          if (slot !== 1 && hx > 0.5) px += extra;
          // Half a pixel in, so the tracks don't bleed into each other
          const py = Math.min(height - 0.5, Math.max(0.5, y * height));

          const [a, b] = [2 * u - 1, 2 * v - 1];
          const [ta, tb] = [a, b].map((n) => Math.tan(n * Math.PI / 4));
          vertices.push(
            slot + x - 1.5, 0.5 - y, track,
            ...centre.map((c, k) => c + a * right[k] + b * up[k]),
            ...centre.map((c, k) => c + ta * right[k] + tb * up[k]),
            px / width, (track + py / height) / 2,
          );
          if (i < GRID && j < GRID) {
            const n = first + j * (GRID + 1) + i;
            indices.push(n, n + 1, n + GRID + 1, n + 1, n + GRID + 2, n + GRID + 1);
          }
        }
      }
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

customElements.define('eac-cube', EacCube);
