uniform float uPixelRatio;
uniform float uBrightness;
uniform vec2 uMouse;

attribute vec3 aColor;
attribute float aSize;

varying vec3 vColor;
varying float vSize;

void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);

    // 커서가 있는 화면 위치 주변의 별만 부드럽게 밀어낸다
    vec2 mouseView = uMouse * -viewPosition.z / vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
    vec2 away = viewPosition.xy - mouseView;
    viewPosition.xy += away * 0.2 * exp(-dot(away, away) / 30.0);

    gl_Position = projectionMatrix * viewPosition;

    // 1픽셀보다 작은 별은 움직일 때 깜빡인다. 크기는 일정 픽셀 이상으로 두고, 작은 만큼 어둡게 그린다
    float size = aSize * 45.0 * uPixelRatio / -viewPosition.z;
    float minSize = max(2.2, 1.25 * uPixelRatio);
    vSize = clamp(size, minSize, 4.5 * uPixelRatio);
    vColor = aColor * uBrightness * min(1.0, pow(size / minSize, 1.6));
    gl_PointSize = vSize;
}
