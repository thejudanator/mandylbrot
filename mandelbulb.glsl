#version 300 es
precision highp float;

out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_time;

const int MAX_STEPS = 128;
const float MAX_DIST = 20.0;
const float SURF_DIST = 0.0005;
const int FRACTAL_ITER = 8;
const float POWER = 8.0;

mat2 rot(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c, -s, s, c);
}

// Classic Mandelbulb distance estimator.
float mandelbulbDE(vec3 pos) {
    vec3 z = pos;
    float dr = 1.0;
    float r = 0.0;
    for (int i = 0; i < FRACTAL_ITER; i++) {
        r = length(z);
        if (r > 2.0) break;

        float theta = acos(clamp(z.z / r, -1.0, 1.0));
        float phi = atan(z.y, z.x);
        dr = pow(r, POWER - 1.0) * POWER * dr + 1.0;

        float zr = pow(r, POWER);
        theta *= POWER;
        phi *= POWER;

        z = zr * vec3(sin(theta) * cos(phi), sin(theta) * sin(phi), cos(theta));
        z += pos;
    }
    return 0.5 * log(r) * r / dr;
}

float sceneDE(vec3 p) {
    p.xz *= rot(u_time * 0.3);
    p.xy *= rot(u_time * 0.17);
    return mandelbulbDE(p);
}

vec3 estimateNormal(vec3 p) {
    vec2 e = vec2(0.0015, 0.0);
    return normalize(vec3(
        sceneDE(p + e.xyy) - sceneDE(p - e.xyy),
        sceneDE(p + e.yxy) - sceneDE(p - e.yxy),
        sceneDE(p + e.yyx) - sceneDE(p - e.yyx)
    ));
}

void main() {
    vec2 uv = (gl_FragCoord.xy - u_resolution * 0.5) / min(u_resolution.x, u_resolution.y);

    vec3 camPos = vec3(0.0, 0.0, -2.6);
    vec3 rayDir = normalize(vec3(uv, 1.4));

    float dist = 0.0;
    int steps;
    bool hit = false;
    vec3 p;
    for (steps = 0; steps < MAX_STEPS; steps++) {
        p = camPos + rayDir * dist;
        float d = sceneDE(p);
        if (d < SURF_DIST) { hit = true; break; }
        dist += d;
        if (dist > MAX_DIST) break;
    }

    vec3 bg = mix(vec3(0.02, 0.02, 0.05), vec3(0.0), length(uv));
    vec3 color = bg;

    if (hit) {
        vec3 n = estimateNormal(p);
        vec3 lightDir = normalize(vec3(0.6, 0.8, -0.5));
        float diff = max(dot(n, lightDir), 0.0);
        float ao = 1.0 - float(steps) / float(MAX_STEPS);

        vec3 base = 0.5 + 0.5 * cos(6.28318 * (vec3(0.6, 0.4, 0.2) + p.x + p.y + u_time * 0.05));
        vec3 lit = base * (0.25 + 0.75 * diff) * ao;
        color = lit;
    }

    fragColor = vec4(color, 1.0);
}
