uniform float uPixelsPerUnit;

attribute vec3 aColor;
attribute float aSize;

varying vec3 vColor;

void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = aSize * uPixelsPerUnit / -viewPosition.z;
    vColor = aColor;
}
