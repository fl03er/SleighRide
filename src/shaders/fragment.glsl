uniform float uTime;

varying vec3 vColor;
varying vec3 vRandom;

void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));
    float alpha = clamp(0.05 / dist - 0.1, 0.0, 1.0);
    vec3 finalColor = vColor;

    if (vRandom.z > 0.98) {
        finalColor = vec3(1.5) * max(vColor.r, vColor.b);
        alpha *= 0.8 + sin(uTime * 0.3 + vRandom.x * 15.0) * 0.5;
    }

    gl_FragColor = vec4(finalColor, alpha);
}
