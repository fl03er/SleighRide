import mapUrl from '../assets/galaxy/galaxy-map.webp';
import dustUrl from '../assets/galaxy/galaxy-dust.webp';

// 별의 위치와 색은 허블 우주망원경이 찍은 M51(소용돌이 은하) 사진에서 뽑은 밀도 지도를 따른다.
// 원본: NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA), CC BY 4.0
//       https://esahubble.org/images/heic0506a/ (밝기·색 보정, 동반은하와 앞쪽 별 제거)

const HALF_SIZE = 36; // 지도 가장자리까지의 거리 (은하 반지름은 이보다 조금 작음)
const WARP = 3.2; // 원반 바깥쪽이 위아래로 휘는 높이

export interface PointCloud {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
}

const createCloud = (count: number): PointCloud => ({
  positions: new Float32Array(count * 3),
  colors: new Float32Array(count * 3),
  sizes: new Float32Array(count),
});

const gauss = () =>
  Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * Math.PI * 2);

async function loadPixels(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return { size: image.width, data: context.getImageData(0, 0, image.width, image.height).data };
}

export const loadGalaxyMaps = async () => {
  const [stars, dust] = await Promise.all([loadPixels(mapUrl), loadPixels(dustUrl)]);
  return { stars, dust };
};

type Pixels = Awaited<ReturnType<typeof loadPixels>>;
export type GalaxyMaps = Awaited<ReturnType<typeof loadGalaxyMaps>>;

// 밝은 픽셀일수록 자주 뽑는다
function createSampler({ size, data }: Pixels, power: number) {
  const cumulative = new Float64Array(size * size);
  let total = 0;
  for (let i = 0; i < cumulative.length; i++) {
    const light = Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) / 255;
    total += light < 0.03 ? 0 : light ** power;
    cumulative[i] = total;
  }
  return () => {
    const target = Math.random() * total;
    let low = 0;
    let high = cumulative.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (cumulative[mid] < target) low = mid + 1;
      else high = mid;
    }
    return {
      pixel: low * 4,
      x: (((low % size) + Math.random()) / size - 0.5) * 2 * HALF_SIZE,
      z: ((Math.floor(low / size) + Math.random()) / size - 0.5) * 2 * HALF_SIZE,
    };
  };
}

// 원반이 평평한 판처럼 보이지 않도록 바깥쪽을 한쪽은 위로, 반대쪽은 아래로 휜다
const warp = (x: number, z: number) => {
  const r = Math.hypot(x, z);
  const bend = Math.max(0, (r - 8) / (HALF_SIZE - 8)) ** 1.5;
  return Math.sin(Math.atan2(z, x) + 0.6) * bend * WARP + Math.sin(x * 0.21 + 1) * Math.cos(z * 0.17) * r * 0.018;
};

// 은하면 아래쪽 별을 배열 앞에, 위쪽 별을 뒤에 둔다. 그 사이에 먼지띠를 그리면 앞뒤가 생긴다
export function createStars({ stars }: GalaxyMaps, count: number) {
  const cloud = createCloud(count);
  const sample = createSampler(stars, 3);
  let front = 0;
  let back = count - 1;

  for (let i = 0; i < count; i++) {
    let position: number[];
    let color: number[];
    let height: number;
    // 대부분은 잔별, 드물게 크고 밝은 별
    let size = 0.35 + Math.random() ** 3 * 0.75 + (Math.random() < 0.012 ? Math.random() * 1.3 : 0);

    if (Math.random() < 0.09) {
      // 중심 팽대부: 새하얀 별이 공 모양으로 모여 있다
      const spread = 0.35 + Math.random() ** 2.6 * 4.5;
      height = gauss() * spread * 0.75;
      position = [gauss() * spread, height, gauss() * spread];
      color = [1, 0.98, 0.96];
    } else {
      const { x, z, pixel } = sample();
      const distance = Math.hypot(x, z);
      const rgb = [stars.data[pixel], stars.data[pixel + 1], stars.data[pixel + 2]];
      const peak = Math.max(...rgb);
      // 중심으로 갈수록 하얗게, 그리고 별마다 조금씩 다른 색
      const white = Math.min(1, Math.exp(-distance / 5) + Math.random() ** 4 * 0.3);
      color = rgb.map((channel) => channel / peak + (1 - channel / peak) * white);
      // 젊은 별과 성운은 얇은 층, 나머지는 두툼한 층
      const thickness = Math.random() < 0.8 ? 0.16 + distance * 0.005 : 0.6 + distance * 0.025;
      height = gauss() * (thickness + Math.exp(-distance / 4) * 1.4);
      position = [x, warp(x, z) + height, z];
      size *= 0.8 + (peak / 255) * 0.5;
    }

    const slot = height < 0 ? front++ : back--;
    cloud.positions.set(position, slot * 3);
    cloud.colors.set(color, slot * 3);
    cloud.sizes[slot] = size;
  }
  return { cloud, below: front };
}

export function createDust({ dust }: GalaxyMaps, count: number) {
  const cloud = createCloud(count);
  const sample = createSampler(dust, 1.2);
  for (let i = 0; i < count; i++) {
    const { x, z } = sample();
    cloud.positions.set([x, warp(x, z) + 0.1 + gauss() * 0.18, z], i * 3);
    // 푸른빛을 더 많이 가려서 뒤쪽 별빛이 붉게 비친다
    cloud.colors.set([0.6, 0.85, 1], i * 3);
    cloud.sizes[i] = 0.4 + Math.random() * 0.7;
  }
  return cloud;
}

// 은하를 감싸는 먼 우주의 별
export function createSky(count: number) {
  const cloud = createCloud(count);
  const tints = [[0.72, 0.82, 1], [1, 1, 1], [1, 0.9, 0.78], [1, 0.74, 0.58]];
  for (let i = 0; i < count; i++) {
    const cosPhi = Math.random() * 2 - 1;
    const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
    const theta = Math.random() * Math.PI * 2;
    const r = 120 + Math.random() * 180;
    cloud.positions.set([r * sinPhi * Math.cos(theta), r * cosPhi, r * sinPhi * Math.sin(theta)], i * 3);
    cloud.colors.set(tints[Math.floor(Math.random() * tints.length)], i * 3);
    cloud.sizes[i] = (0.35 + Math.random() ** 8 * 2.2) * (r / 45);
  }
  return cloud;
}
