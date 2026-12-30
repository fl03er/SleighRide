uniform float uScale;
uniform float uBrightness;
uniform vec2 uMouse;

attribute vec3 aColor;
attribute float aSize;

varying vec3 vColor;
varying float vSize;

// fragment.glsl이 그리는 지름 size 픽셀짜리 원 하나의 총 밝기 (상수배 생략)
float discLight(float size) {
    float outer = size * 0.5;
    float inner = max(outer - 1.5, 0.0);
    return min(outer / 1.5, 1.0) * (outer * outer + outer * inner + inner * inner);
}

void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);

    // 커서가 있는 화면 위치 주변의 별만 부드럽게 밀어낸다
    vec2 center = vec2(projectionMatrix[2][0], projectionMatrix[2][1]);
    vec2 mouseView = (uMouse + center) * -viewPosition.z / vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
    vec2 away = viewPosition.xy - mouseView;
    viewPosition.xy += away * 0.2 * exp(-dot(away, away) / 30.0);

    gl_Position = projectionMatrix * viewPosition;

    // 기준 화면에서의 별 크기와 밝기. 너무 작은 별은 움직일 때 깜빡이므로 크기 대신 밝기를 줄인다
    float size = aSize * 90.0 / -viewPosition.z;
    float baseSize = clamp(size, 2.5, 9.0);
    float light = min(1.0, pow(size / 2.5, 1.6)) * discLight(baseSize);

    // 화면 크기나 확대 비율이 달라도 은하 전체의 밝기가 같도록, 면적당 빛의 양을 맞춘다
    vSize = max(baseSize * uScale, 2.2);
    vColor = aColor * uBrightness * light * uScale * uScale / discLight(vSize);
    gl_PointSize = vSize;
}
