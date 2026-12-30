varying vec3 vColor;
varying float vSize;

void main() {
    // 가장자리 1.5픽셀만 부드러운 또렷한 원
    float edge = (0.5 - distance(gl_PointCoord, vec2(0.5))) * vSize;
    gl_FragColor = vec4(vColor, clamp(edge / 1.5, 0.0, 1.0));
}
