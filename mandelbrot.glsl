#version 300 es
precision highp float;

out vec4 fragColor;

uniform uint u_max_iter;
uniform vec2 u_resolution;
uniform vec2 u_center;
uniform float u_zoom;

uint is_in_set(vec2 c) {
    vec2 z = c;
    for (uint i = 0u; i < u_max_iter; i++) {
        if (dot(z, z) > 4.0) return i;
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    }
    return u_max_iter;
}

void main() {
    vec2 uv = (gl_FragCoord.xy - u_resolution * 0.5) / min(u_resolution.x, u_resolution.y);
    vec2 c = uv / u_zoom + u_center;

    uint iters = is_in_set(c);
    float t = float(iters) / float(u_max_iter);

    vec3 color = iters == u_max_iter ? vec3(0.0) : vec3(t, t * 0.7, 1.0 - t);
    fragColor = vec4(color, 1.0);
}
