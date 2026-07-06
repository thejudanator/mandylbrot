'use strict';

(function() {
const canvas = document.getElementById('main-canvas');
const gl = canvas.getContext('webgl2');
if (!gl) throw "No WebGL, oops!";

const vertSrc = `#version 300 es
    in vec2 a_position;
    void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// Each shader entry owns its fragment source, compiled program, and a
// setUniforms callback that knows which uniforms that shader expects.
const shaders = [
    {
        name: 'mandelbrot',
        fragUrl: 'mandelbrot.glsl',
        program: null,
        vert: null,
        frag: null,
        locs: {},
        setUniforms(gl, locs, state) {
            gl.uniform1ui(locs.u_max_iter, 100);
            gl.uniform2f(locs.u_resolution, state.canvas.width, state.canvas.height);
            gl.uniform2f(locs.u_center, state.center[0], state.center[1]);
            gl.uniform1f(locs.u_zoom, state.zoom);
        },
    },
    {
        name: 'mandelbulb',
        fragUrl: 'mandelbulb.glsl',
        program: null,
        vert: null,
        frag: null,
        locs: {},
        setUniforms(gl, locs, state) {
            gl.uniform2f(locs.u_resolution, state.canvas.width, state.canvas.height);
            gl.uniform1f(locs.u_time, state.time);
        },
    },
];

let currentShader = 0;
let aPos;

async function loadShader(entry) {
    const res = await fetch(entry.fragUrl);
    const fragSrc = await res.text();

    entry.vert = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(entry.vert, vertSrc);
    gl.compileShader(entry.vert);

    entry.frag = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(entry.frag, fragSrc);
    gl.compileShader(entry.frag);

    entry.program = gl.createProgram();
    gl.attachShader(entry.program, entry.vert);
    gl.attachShader(entry.program, entry.frag);
    gl.linkProgram(entry.program);
}

function checkReady(entry) {
    if (!entry.program) return false;
    if (entry.ready) return true;
    if (!gl.getProgramParameter(entry.program, gl.LINK_STATUS)) {
      for (const s of [entry.vert, entry.frag]) {
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.error('Shader compile error:', gl.getShaderInfoLog(s));
        }
      }
      console.error('Program link error:', gl.getProgramInfoLog(entry.program));
      return false;
    }
    entry.locs.a_position = gl.getAttribLocation(entry.program, 'a_position');
    entry.locs.u_max_iter = gl.getUniformLocation(entry.program, 'u_max_iter');
    entry.locs.u_resolution = gl.getUniformLocation(entry.program, 'u_resolution');
    entry.locs.u_center = gl.getUniformLocation(entry.program, 'u_center');
    entry.locs.u_zoom = gl.getUniformLocation(entry.program, 'u_zoom');
    entry.locs.u_time = gl.getUniformLocation(entry.program, 'u_time');
    entry.ready = true;
    return true;
}

// Full-screen quad
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1,  1, -1,  -1, 1,
    -1,  1,  1, -1,   1, 1,
]), gl.STATIC_DRAW);

function resize() {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
}
new ResizeObserver(resize).observe(canvas);
resize();

for (const entry of shaders) loadShader(entry);

let center = [-0.5, 0.0];
let zoom = 0.5;
let isDragging = false;
let dragStart = null;
let centerAtDrag = null;

canvas.addEventListener('mousedown', e => {
    isDragging = true;
    dragStart = [e.clientX, e.clientY];
    centerAtDrag = [...center];
});

canvas.addEventListener('mousemove', e => {
    if (!isDragging) return;
    const scale = Math.min(canvas.width, canvas.height);
    const dx = (e.clientX - dragStart[0]) / scale / zoom;
    const dy = (e.clientY - dragStart[1]) / scale / zoom;
    center = [centerAtDrag[0] - dx, centerAtDrag[1] + dy];
});

window.addEventListener('mouseup', () => { isDragging = false; });

canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;

    // zoom toward the mouse cursor position
    const scale = Math.min(canvas.width, canvas.height);
    const mx = (e.clientX - canvas.width  * 0.5) / scale / zoom;
    const my = (e.clientY - canvas.height * 0.5) / scale / zoom;
    center[0] += mx * (1 - 1 / factor);
    center[1] -= my * (1 - 1 / factor);

    zoom *= factor;
}, { passive: false });

window.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    currentShader = (currentShader + 1) % shaders.length;
});

const startTime = performance.now();

function frame() {
    requestAnimationFrame(frame);

    const entry = shaders[currentShader];
    if (!checkReady(entry)) return;

    gl.useProgram(entry.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(entry.locs.a_position);
    gl.vertexAttribPointer(entry.locs.a_position, 2, gl.FLOAT, false, 0, 0);

    entry.setUniforms(gl, entry.locs, {
        canvas,
        center,
        zoom,
        time: (performance.now() - startTime) / 1000,
    });

    gl.drawArrays(gl.TRIANGLES, 0, 6);
}
requestAnimationFrame(frame);
})();
