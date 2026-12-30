uniform sampler2D tDiffuse;
varying vec2 vUv;

void main() {
    vec3 color = texture2D(tDiffuse, vUv).rgb;
    // 필름처럼 밝은 곳을 부드럽게 눌러 중심부의 결을 살린다
    vec3 mapped = 1.0 - exp(-color * 1.3);
    // 어두운 곳은 더 깊게, 색은 더 진하게
    mapped = mix(mapped, mapped * mapped * (3.0 - 2.0 * mapped), 0.55);
    float gray = dot(mapped, vec3(0.3, 0.55, 0.15));
    mapped = clamp(mix(vec3(gray), mapped, 1.45), 0.0, 1.0);
    // 어두운 그라데이션의 띠 현상을 막는 고정 노이즈
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor = vec4(mapped + grain / 255.0, 1.0);
}
