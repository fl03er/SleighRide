import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import vertexShader from '../shaders/vertex.glsl?raw';
import fragmentShader from '../shaders/fragment.glsl?raw';
import dustVertexShader from '../shaders/dustVertex.glsl?raw';
import dustFragmentShader from '../shaders/dustFragment.glsl?raw';
import toneFragmentShader from '../shaders/toneFragment.glsl?raw';
import { createDust, createSky, createStars, loadGalaxyMaps, type PointCloud } from './galaxyShape';

const FOV = 55;

const toGeometry = ({ positions, colors, sizes }: PointCloud) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  return geometry;
};

const GalaxyBackground: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 1000);

    const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000);
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    // 별빛이 번져서 가스처럼 은은하게 깔린다
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.32, 0.55, 0));
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: toneFragmentShader,
    }));

    const mouse = new THREE.Vector2(0, 0);
    const pixelsPerUnit = { value: 1 };
    const createStarMaterial = (brightness: number) => new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uBrightness: { value: brightness },
        uMouse: { value: mouse },
      },
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const starMaterial = createStarMaterial(0.8);
    const skyMaterial = createStarMaterial(1.4);
    const dustMaterial = new THREE.ShaderMaterial({
      vertexShader: dustVertexShader,
      fragmentShader: dustFragmentShader,
      uniforms: { uPixelsPerUnit: pixelsPerUnit },
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.OneMinusSrcColorFactor,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    // 은하는 자기 축으로 돌고, 바깥 그룹은 기울기를 천천히 바꾼다
    const galaxy = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.add(galaxy);
    scene.add(tilt);

    const geometries: THREE.BufferGeometry[] = [];
    const addPoints = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, order: number) => {
      const points = new THREE.Points(geometry, material);
      points.renderOrder = order;
      points.frustumCulled = false;
      parent.add(points);
      geometries.push(geometry);
    };

    const small = window.innerWidth < 768;
    addPoints(toGeometry(createSky(small ? 4000 : 9000)), skyMaterial, scene, 0);

    let disposed = false;
    loadGalaxyMaps().then((maps) => {
      if (disposed) return;
      const count = small ? 160000 : 380000;
      const { cloud, below } = createStars(maps, count);
      const lower = toGeometry(cloud);
      const upper = lower.clone();
      upper.attributes = lower.attributes;
      lower.setDrawRange(0, below);
      upper.setDrawRange(below, count - below);

      addPoints(lower, starMaterial, galaxy, 1);
      addPoints(toGeometry(createDust(maps, small ? 6000 : 20000)), dustMaterial, galaxy, 2);
      addPoints(upper, starMaterial, galaxy, 3);
    });

    const clock = new THREE.Clock();
    const targetMouse = new THREE.Vector2(0, 0);

    const handleMouseMove = (e: MouseEvent) => {
      targetMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      targetMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', handleMouseMove);

    let animationFrameId: number;

    const animate = () => {
      const delta = clock.getDelta();
      const time = clock.elapsedTime;

      mouse.lerp(targetMouse, 0.05);
      camera.position.x += (targetMouse.x * 12 - camera.position.x) * 0.03;
      camera.position.y += (targetMouse.y * 10 - camera.position.y) * 0.03;
      camera.lookAt(0, 0, 0);

      galaxy.rotation.y += delta * 0.015;
      tilt.rotation.x = 0.88 + Math.sin(time * 0.11) * 0.22;
      tilt.rotation.z = -0.38 + Math.sin(time * 0.08) * 0.14;

      composer.render();
      animationFrameId = requestAnimationFrame(animate);
    };

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      // 세로로 긴 화면에서는 물러서서 은하가 더 많이 보이게 한다
      camera.position.z = 50 * Math.min(1.6, Math.max(1, 1.2 / camera.aspect));
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      composer.setSize(window.innerWidth, window.innerHeight);
      pixelsPerUnit.value = (window.innerHeight * pixelRatio) / (2 * Math.tan((FOV * Math.PI) / 360));
    };
    window.addEventListener('resize', handleResize);

    handleResize();
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      geometries.forEach((geometry) => geometry.dispose());
      [starMaterial, skyMaterial, dustMaterial].forEach((material) => material.dispose());
      composer.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={containerRef} style={{ position: 'fixed', top: 0, left: 0, zIndex: -1, background: 'black' }} />;
};

export default GalaxyBackground;
