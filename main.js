'use strict';

(function() {
const canvas = document.getElementById('main-canvas');
const gl = canvas.getContext('webgl2');
if (!gl) throw "No WebGL, oops!";

const fragSrcUrl = 'mandelbrot.glsl';
const vertSrc = `#version 300 es
    in vec2 a_position;
    void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

let vert;
let frag;
let program;
let aPos;

let uMaxIter;
let uResolution;
let uCenter;
let uZoom;

async function startLoad() {
    const res = await fetch(fragSrcUrl);
    const fragSrc = await res.text();

    vert = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vert, vertSrc);
    gl.compileShader(vert);
    frag = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(frag, fragSrc);
    gl.compileShader(frag);
    program = gl.createProgram();
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
}

function checkReady() {
    if (!program) return false;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      for (const s of [vert, frag]) {
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.error('Shader compile error:', gl.getShaderInfoLog(s));
        }
      }
      console.error('Program link error:', gl.getProgramInfoLog(program));
      return false;
    }
    aPos = gl.getAttribLocation(program, 'a_position');
    uMaxIter = gl.getUniformLocation(program, 'u_max_iter');
    uResolution = gl.getUniformLocation(program, 'u_resolution');
    uCenter = gl.getUniformLocation(program, 'u_center');
    uZoom = gl.getUniformLocation(program, 'u_zoom');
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

startLoad();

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

function frame() {
    requestAnimationFrame(frame);
    if (!checkReady()) return;

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    gl.uniform1ui(uMaxIter, 100);
    gl.uniform2f(uResolution, canvas.width, canvas.height);
    gl.uniform2f(uCenter, center[0], center[1]);
    gl.uniform1f(uZoom, zoom);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
}
requestAnimationFrame(frame);
})();