// <video-cube> stacks the frames of a short, square video into a cube that you
// can slice through.
//
//   <video-cube>
//     <video src="clip.mp4" muted playsinline></video>
//   </video-cube>
//
// The video plays through once, and each frame is copied into a layer of a 3D
// texture. Drag to turn the cube, and use the sliders to cut into it.
//
// A smaller version of https://benjaminbenben.com/scrub/?cube, which gets the
// frames with WebCodecs.

const DEPTH = 256; // layers in the texture
const FOV = Math.PI / 6;

// What's left of the cube along each axis, to start with
const SLIDERS = { side: 0.95, top: 0.8, time: 0.6 };

const VERTEX = `#version 300 es
in vec3 aCorner; // 0 to 1
uniform vec3 uFrom; // where the cube has been cut to
uniform float uYaw, uPitch, uDistance, uAspect;
out vec3 vTex;

void main() {
  // Across the picture, down the picture, and then time
  vTex = mix(uFrom, vec3(1), aCorner);
  vec3 p = (vTex - 0.5) * vec3(1, -1, -1);

  p.xz = mat2(cos(uYaw), -sin(uYaw), sin(uYaw), cos(uYaw)) * p.xz;
  p.yz = mat2(cos(uPitch), sin(uPitch), -sin(uPitch), cos(uPitch)) * p.yz;
  float z = uDistance - p.z;
  float f = 1.0 / tan(${(FOV / 2).toFixed(5)});
  gl_Position = vec4(p.x * f / uAspect, p.y * f, (z - 1.0) * 1.02 - 1.0, z);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision mediump sampler3D;
in vec3 vTex;
uniform sampler3D uCube;
uniform bool uOutline;
uniform float uFilled;
out vec4 colour;

void main() {
  colour = vec4(texture(uCube, vTex).rgb, 1);
  if (uOutline || vTex.z > uFilled) colour = vec4(vec3(0.5), 1) * 0.4;
}`;

const STYLE = `
  :host { display: block; }
  canvas { display: block; width: 100%; aspect-ratio: 4 / 3; cursor: grab; touch-action: pan-y; }
  canvas:active { cursor: grabbing; }
  label { display: flex; gap: 1rem; font: .889rem/2 "IBM Plex Mono", monospace; }
  span { width: 4ch; }
  input { flex: 1; min-width: 0; margin: 0; accent-color: var(--accent); }
`;

class VideoCube extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const video = this.querySelector('video');
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return; // leaves the video showing

    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${STYLE}</style>${Object.entries(SLIDERS).map(([name, value]) =>
      `<label><span>${name}</span><input type="range" min="0.002" max="1" step="any" value="${value}"></label>`).join('')}`;
    root.querySelector('style').after(canvas);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'The frames of a video stacked into a cube, with the sides showing how each edge changes over time');

    const sliders = [...root.querySelectorAll('input')];
    const view = { yaw: 0.6, pitch: 0.5, filled: 0 };
    const draw = createRenderer(gl);

    let frame = 0;
    const redraw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => draw.cube(view, sliders.map((s) => 1 - s.valueAsNumber)));
    };
    sliders.forEach((s) => s.addEventListener('input', redraw));
    new ResizeObserver(redraw).observe(canvas);

    canvas.addEventListener('pointerdown', (e) => canvas.setPointerCapture(e.pointerId));
    canvas.addEventListener('pointermove', (e) => {
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      view.yaw += e.movementX * 0.01;
      view.pitch = Math.max(-1.5, Math.min(1.5, view.pitch + e.movementY * 0.01));
      redraw();
    });

    // Some frames might get skipped, so fill up to the layer we've reached
    let next = 0;
    const fill = (upTo) => {
      if (next < upTo) draw.layers(video, next, upTo);
      next = Math.max(next, upTo);
      view.filled = next / DEPTH;
      redraw();
    };
    const tick = () => {
      if (video.ended) return fill(DEPTH);
      if (video.readyState >= 2) {
        fill(Math.min(DEPTH, Math.floor((video.currentTime / video.duration) * DEPTH) + 1));
      }
      requestAnimationFrame(tick);
    };

    const start = () => video.play().then(tick);
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      // Autoplay can be turned off, in low power mode for example
      start().catch(() => canvas.addEventListener('pointerup', start, { once: true }));
    }).observe(canvas);
  }
}

function createRenderer(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const [uFrom, uYaw, uPitch, uDistance, uAspect, uOutline, uFilled] =
    ['uFrom', 'uYaw', 'uPitch', 'uDistance', 'uAspect', 'uOutline', 'uFilled'].map(uniform);

  // The eight corners are numbered in binary: x, y, z
  const corners = Array.from({ length: 8 }, (_, i) => [i & 1, (i >> 1) & 1, i >> 2]).flat();
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 4, 5], [2, 3, 6, 7], [0, 2, 4, 6], [1, 3, 5, 7]]
    .flatMap(([a, b, c, d]) => [a, b, c, b, d, c]);
  const edges = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array([...faces, ...edges]), gl.STATIC_DRAW);
  const aCorner = gl.getAttribLocation(program, 'aCorner');
  gl.enableVertexAttribArray(aCorner);
  gl.vertexAttribPointer(aCorner, 3, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) {
    gl.texParameteri(gl.TEXTURE_3D, wrap, gl.CLAMP_TO_EDGE);
  }
  gl.enable(gl.DEPTH_TEST);

  let allocated = false;
  return {
    // Copies the current frame of the video into layers of the texture
    layers(video, from, to) {
      const { videoWidth: width, videoHeight: height } = video;
      if (!allocated) gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, width, height, DEPTH);
      allocated = true;
      for (let z = from; z < to; z++) {
        gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, z, width, height, 1, gl.RGBA, gl.UNSIGNED_BYTE, video);
      }
    },

    cube({ yaw, pitch, filled }, from) {
      const { canvas } = gl;
      const dpr = Math.min(devicePixelRatio, 2);
      const width = Math.round(canvas.clientWidth * dpr);
      const height = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });

      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(uYaw, yaw);
      gl.uniform1f(uPitch, pitch);
      gl.uniform1f(uDistance, 3.5);
      gl.uniform1f(uAspect, width / height);
      gl.uniform1f(uFilled, filled);

      gl.uniform1i(uOutline, 0);
      gl.uniform3fv(uFrom, from);
      gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_BYTE, 0);

      gl.uniform1i(uOutline, 1);
      gl.uniform3f(uFrom, 0, 0, 0);
      gl.drawElements(gl.LINES, 24, gl.UNSIGNED_BYTE, 36);
    },
  };
}

customElements.define('video-cube', VideoCube);
