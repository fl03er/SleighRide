varying vec3 vColor;

void main() {
    float d = distance(gl_PointCoord, vec2(0.5)) * 2.0;
    float alpha = pow(max(0.0, 1.0 - d * d), 2.0) * 0.24;
    // 뒤에 있는 빛을 이 색만큼 가린다
    gl_FragColor = vec4(vColor * alpha, 1.0);
}
