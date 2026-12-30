import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';

// 은하 모양을 조절하는 값들
const DISK_RADIUS = 36; // 원반 끝 반지름
const DISK_SCALE = 7; // 클수록 별이 바깥까지 퍼짐
const ARM_PITCH = 0.32; // 나선팔이 벌어지는 정도 (라디안, 클수록 느슨함)
const ARM_START = 3; // 나선팔이 시작되는 반지름
const KNOT_COUNT = 110; // 나선팔 위 성단 개수

type RGB = [number, number, number];
const CORE: RGB = [1.0, 0.78, 0.62];
const PINK: RGB = [1.0, 0.33, 0.62];
const PALE: RGB = [0.78, 0.82, 1.0];
const HOT: RGB = [1.0, 0.22, 0.5];

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const gauss = () =>
  Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * Math.PI * 2);

export function createGalaxy(count: number) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const randomness = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  const noise = new SimplexNoise();
  const fbm = (x: number, z: number) =>
    noise.noise(x, z) * 0.55 + noise.noise(x * 2.1, z * 2.1) * 0.3 + noise.noise(x * 4.3, z * 4.3) * 0.15;

  // 면적당 별 밀도가 지수적으로 줄어드는 분포: 중심이 빽빽하고 바깥으로 갈수록 끊기는 선 없이 옅어진다
  const diskRadius = () => {
    let r;
    do {
      r = -DISK_SCALE * Math.log((1 - Math.random()) * (1 - Math.random()));
    } while (r > DISK_RADIUS * (0.75 + Math.random() * 0.25));
    return r;
  };

  // 로그 나선. 굵은 팔 2개 + 옅은 팔 2개, 노이즈로 휘어짐을 불규칙하게 만든다
  const armAngle = (r: number, arm: number) =>
    Math.log(Math.max(r, ARM_START) / ARM_START) / Math.tan(ARM_PITCH) +
    arm * (Math.PI / 2) +
    noise.noise(r * 0.09, arm * 17.3) * 0.38;
  const pickArm = () => {
    const main = Math.random() < 0.72;
    return (Math.random() < 0.5 ? 0 : 2) + (main ? 0 : 1);
  };

  const knots = Array.from({ length: KNOT_COUNT }, () => {
    const r = 5 + Math.random() * 24;
    const angle = armAngle(r, pickArm()) + (gauss() * 0.9) / r;
    return { x: Math.cos(angle) * r, z: Math.sin(angle) * r, spread: 0.15 + Math.random() ** 2 * 0.75 };
  });

  for (let i = 0; i < count; i++) {
    const type = Math.random();
    let x = 0;
    let y = 0;
    let z = 0;
    let size = 0;
    let color: RGB = PALE;

    if (type < 0.11) {
      // 중심 팽대부: 가운데로 갈수록 짙어지는 살짝 납작한 공 모양
      const s = 0.6 + Math.random() ** 2 * 3.6;
      x = gauss() * s * 1.25;
      y = gauss() * s * 0.6;
      z = gauss() * s;
      size = Math.random() * 0.7 + 0.2;
      color = mix(CORE, PINK, smoothstep(2, 9, Math.hypot(x, z)) * 0.6);
    } else if (type < 0.82) {
      // 원반(옅은 배경 별)과 나선팔. 노이즈가 낮은 곳은 먼지띠처럼 비워 둔다
      const inArm = type > 0.32;
      let r = 0;
      for (let tries = 0; tries < 6; tries++) {
        r = diskRadius();
        let angle = Math.random() * Math.PI * 2;
        if (inArm) {
          // 팔의 안쪽은 또렷하고 바깥쪽은 길게 흩어진다
          const width = 0.7 + r * 0.075;
          const offset = gauss() * width;
          angle = armAngle(r, pickArm()) - (offset > 0 ? offset * 1.7 : offset * 0.8) / Math.max(r, 2);
        }
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
        const density = smoothstep(-0.4, 0.45, fbm(x * 0.13, z * 0.13));
        if (Math.random() < 0.12 + density * 0.88) break;
      }
      x += gauss() * 0.25;
      z += gauss() * 0.25;
      y = gauss() * (0.3 + 0.5 * Math.exp(-r / 6) + r * 0.012);
      size = Math.random() * (inArm ? 1.0 : 0.7) + 0.2;

      const tint = fbm(x * 0.09 + 40, z * 0.09) * 0.35;
      color = mix(CORE, PINK, smoothstep(2, 11, r + tint * 8));
      color = mix(color, PALE, smoothstep(9, 27, r + tint * 22) * (inArm ? 0.85 : 0.6));
    } else if (type < 0.87) {
      // 나선팔에 맺힌 성단과 분홍빛 성운
      const knot = knots[Math.floor(Math.random() * knots.length)];
      x = knot.x + gauss() * knot.spread;
      y = gauss() * knot.spread * 0.5;
      z = knot.z + gauss() * knot.spread;
      size = Math.random() * 0.9 + 0.3;
      color = mix(HOT, PALE, Math.random() * 0.5);
    } else {
      // 화면 전체에 흩어진 배경 별
      const r = Math.random() ** 0.7 * 95 + 20;
      const theta = Math.random() * Math.PI * 2;
      const cosPhi = Math.random() * 2 - 1;
      const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
      x = r * sinPhi * Math.cos(theta);
      y = r * sinPhi * Math.sin(theta);
      z = r * cosPhi;
      size = Math.random() * 0.5 + 0.1;
    }

    // 별이 겹치는 중심부는 한 점씩 어둡게 해서 하얗게 뭉개지지 않게 한다
    const dim = 1 - 0.56 * Math.exp(-Math.hypot(x, y, z) / 2.8);

    positions.set([x, y, z], i * 3);
    colors.set([color[0] * dim, color[1] * dim, color[2] * dim], i * 3);
    randomness.set([Math.random(), Math.random(), Math.random()], i * 3);
    sizes[i] = size;
  }

  return { positions, colors, randomness, sizes };
}
