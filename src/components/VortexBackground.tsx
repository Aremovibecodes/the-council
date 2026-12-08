"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass";
import { GammaCorrectionShader } from "three/examples/jsm/shaders/GammaCorrectionShader";
import { CopyShader } from "three/examples/jsm/shaders/CopyShader";

export default function VortexBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    let renderer: THREE.WebGLRenderer;
    
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch (error) {
      console.warn("WebGL blocked by browser. Using CSS fallback.");
      setWebglFailed(true);
      return;
    }

    // --- CONFIG FROM GETLAYERS (Optimized for performance) ---
    const CONFIG = {
      filaments: 300, // Reduced from 600
      perFilament: 300, // Reduced from 600
      coreRadius: 1.83, maxRadius: 15, radialExpo: 1.75,
      swirl: 0.8, spread: 0.89, depth: 2.8, curlAmp: 0, curlScale: 0.04, curlGrow: 1.45,
      flowSpeed: 0.22, streamSpeed: 3.8, pulseFreq: 8, coreFall: 0.02, twinkleSpeed: 2.75,
      flipSpeed: 4, glyphMix: 0.4, pointSize: 2.4, coreBoost: 8, brightness: 2.3,
      saturation: 0.56, digitSharp: 1.5, haloAmt: 0.8, haloFalloff: 1,
      coreColor: '#eaf3ff', strandColor: '#aecbff', sparkColor: '#bfe6ff',
      coreGlow: 0.35, coreSize: 8.7, coreSpikes: 0.74, autoSpin: 0.105, tilt: 0.58,
      parallax: 0.6, opacity: 1, bgColor: '#0a1326', bgColor2: '#04060f',
      coreBg: '#16213f', flameColor: '#3a78ff', flameColor2: '#9fe0ff', flameAmt: 0.22,
      starCount: 320, starColor: '#cfe2ff', starSize: 2, starTwinkle: 1.2,
      atmoColor: '#bcd6ff', atmoCount: 160, atmoSize: 14, atmoSpeed: 1,
    };

    const hexToVec3 = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    };

    const Lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

    const dpr = window.devicePixelRatio;
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    
    const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 240);
    camera.position.set(0, 0, 17);

    const LAYERS = { NONE: 0, TORUS_SCENE: 1, BLOOM_SCENE: 2, ENTIRE_SCENE: 3 };
    camera.layers.enable(1);
    camera.layers.enable(2);
    camera.layers.enable(3);

    const N = CONFIG.filaments * CONFIG.perFilament;
    const pos = new Float32Array(N * 3);
    const aAngle = new Float32Array(N);
    const aFil = new Float32Array(N);
    const aS = new Float32Array(N);
    const aSeed = new Float32Array(N);
    const aGlyph = new Float32Array(N);
    
    let k = 0;
    for (let f = 0; f < CONFIG.filaments; f++) {
      const ang = Math.random() * Math.PI * 2;
      const filSeed = Math.random();
      for (let p = 0; p < CONFIG.perFilament; p++) {
        aAngle[k] = ang; aFil[k] = filSeed; aS[k] = p / (CONFIG.perFilament - 1);
        aSeed[k] = Math.random(); aGlyph[k] = Math.random(); k++;
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aAngle', new THREE.BufferAttribute(aAngle, 1));
    g.setAttribute('aFil', new THREE.BufferAttribute(aFil, 1));
    g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
    g.setAttribute('aGlyph', new THREE.BufferAttribute(aGlyph, 1));

    const filamentMat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      uniforms: {
        iTime: { value: 0 }, uAlpha: { value: 0 }, uRes: { value: new THREE.Vector2(window.innerWidth * dpr, window.innerHeight * dpr) },
        uGlyphTex: { value: (() => {
          const S = 128; const cv = document.createElement('canvas'); cv.width = S * 2; cv.height = S;
          const c = cv.getContext('2d')!; c.clearRect(0, 0, S * 2, S); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.font = 'bold ' + Math.floor(S * 0.82) + 'px monospace'; c.fillText('0', S * 0.5, S * 0.54); c.fillText('1', S * 1.5, S * 0.54);
          return new THREE.CanvasTexture(cv);
        })() },
        uCoreR: { value: CONFIG.coreRadius }, uMaxR: { value: CONFIG.maxRadius }, uExpo: { value: CONFIG.radialExpo },
        uSwirl: { value: CONFIG.swirl }, uSpread: { value: CONFIG.spread }, uDepth: { value: CONFIG.depth },
        uCurlAmp: { value: CONFIG.curlAmp }, uCurlScale: { value: CONFIG.curlScale }, uCurlGrow: { value: CONFIG.curlGrow },
        uFlowSpeed: { value: CONFIG.flowSpeed }, uStreamSpeed: { value: CONFIG.streamSpeed },
        uPulseFreq: { value: Math.round(CONFIG.pulseFreq) }, uCoreFall: { value: CONFIG.coreFall },
        uTwinkle: { value: CONFIG.twinkleSpeed }, uFlipSpeed: { value: CONFIG.flipSpeed }, uGlyphMix: { value: CONFIG.glyphMix },
        uSize: { value: CONFIG.pointSize }, uCoreBoost: { value: CONFIG.coreBoost }, uBright: { value: CONFIG.brightness },
        uSat: { value: CONFIG.saturation }, uDigitSharp: { value: CONFIG.digitSharp }, uHaloAmt: { value: CONFIG.haloAmt },
        uHaloFall: { value: CONFIG.haloFalloff }, uCore: { value: hexToVec3(CONFIG.coreColor) },
        uStrand: { value: hexToVec3(CONFIG.strandColor) }, uSpark: { value: hexToVec3(CONFIG.sparkColor) },
      },
      vertexShader: `
        attribute float aAngle; attribute float aFil; attribute float aS; attribute float aSeed; attribute float aGlyph;
        uniform float iTime, uAlpha; uniform vec2 uRes;
        uniform float uCoreR, uMaxR, uExpo, uSwirl, uSpread, uDepth, uCurlAmp, uCurlScale, uCurlGrow, uFlowSpeed;
        uniform float uStreamSpeed, uPulseFreq, uCoreFall, uTwinkle, uFlipSpeed, uGlyphMix, uSize, uCoreBoost, uBright, uSat;
        uniform vec3 uCore, uStrand, uSpark;
        varying vec3 vCol; varying float vBright; varying float vGlyph; varying float vDigit;
        #define TAU 6.2831853
        vec3 flow(vec3 p, float t){
          vec3 q = p; q.x += 0.9 * sin(t + 1.7 * p.y); q.y += 0.9 * cos(t + 1.7 * p.z); q.z += 0.9 * sin(t + 1.7 * p.x);
          q.x += 0.5 * cos(t * 1.3 + 2.9 * q.z); q.z += 0.5 * sin(t * 1.1 + 2.9 * q.y); return q - p;
        }
        float hash(float n){ return fract(sin(n) * 43758.5453123); }
        void main(){
          float s = aS;
          float radius = uCoreR + (uMaxR - uCoreR) * pow(s, uExpo);
          float ang = aAngle + uSwirl * radius * (0.6 + 0.4 * aFil);
          ang += sin(s * 6.0 + aFil * 30.0) * uSpread * (0.25 + 0.75 * s);
          vec3 dir = vec3(cos(ang), sin(ang), 0.0);
          vec3 pos = dir * radius;
          pos.z = (aFil - 0.5) * uDepth * (0.4 + radius * 0.12);
          vec3 fp = pos * uCurlScale + vec3(0.0, 0.0, aFil * 12.0);
          pos += flow(fp, iTime * uFlowSpeed) * uCurlAmp * (0.18 + uCurlGrow * s);
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          float coreGlow = exp(-radius * radius * uCoreFall);
          float pulse = 0.5 + 0.5 * sin(TAU * uPulseFreq * s - iTime * uStreamSpeed + aFil * 6.0);
          float tw = 0.7 + 0.3 * sin(iTime * uTwinkle + aSeed * 40.0);
          float tip = smoothstep(1.0, 0.72, s);
          vBright = (0.22 + 0.95 * coreGlow) * (0.45 + 0.75 * pulse) * tw * tip * uBright * uAlpha;
          float hue = fract(aFil * 1.7 + s * 0.35);
          vec3 rainbow = 0.5 + 0.5 * cos(TAU * (hue + vec3(0.0, 0.33, 0.67)));
          vec3 spark = mix(uSpark, rainbow, uSat);
          vec3 col = mix(uStrand, spark, step(0.72, aSeed) * (0.4 + 0.6 * uSat));
          col = mix(col, uCore, coreGlow * 0.85);
          vCol = col;
          float tick = floor(iTime * uFlipSpeed + aGlyph * 7.0);
          vGlyph = step(0.5, hash(aGlyph * 91.7 + tick * 13.3));
          vDigit = (aSeed < uGlyphMix) ? 1.0 : 0.0;
          float size = uSize * (0.55 + uCoreBoost * coreGlow) * (0.7 + 0.6 * pulse);
          gl_PointSize = clamp(size * uRes.y / 1000.0 / -mv.z, 1.0, 64.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uGlyphTex; uniform float uDigitSharp, uHaloAmt, uHaloFall;
        varying vec3 vCol; varying float vBright; varying float vGlyph; varying float vDigit;
        void main(){
          vec2 pc = gl_PointCoord; float d = length(pc - 0.5);
          float halo = pow(max(0.0, 1.0 - d * 2.0), uHaloFall) * uHaloAmt;
          float mask = halo;
          if (vDigit > 0.5) {
            vec2 guv = vec2((pc.x + vGlyph) * 0.5, pc.y);
            float g = texture2D(uGlyphTex, guv).r;
            mask = halo * 0.45 + g * uDigitSharp;
          }
          if (mask <= 0.001) discard;
          gl_FragColor = vec4(vCol * vBright, mask);
        }
      `
    });

    const filamentPoints = new THREE.Points(g, filamentMat);
    filamentPoints.frustumCulled = false;
    filamentPoints.layers.set(LAYERS.ENTIRE_SCENE);

    const coreMat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: hexToVec3(CONFIG.coreColor) }, uGlow: { value: CONFIG.coreGlow }, uSpikes: { value: CONFIG.coreSpikes }, uAlpha: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uGlow, uSpikes, uAlpha; varying vec2 vUv;
        void main(){
          vec2 p = vUv * 2.0 - 1.0; float r = length(p);
          float core = pow(max(0.0, 1.0 - r), 3.0); float halo = exp(-r * r * 3.0) * 0.7;
          float sx = exp(-abs(p.y) * 90.0) * exp(-abs(p.x) * 1.6); float sy = exp(-abs(p.x) * 90.0) * exp(-abs(p.y) * 1.6);
          float spikes = (sx + sy) * uSpikes; float i = (core * 2.0 + halo + spikes) * uGlow;
          gl_FragColor = vec4(uColor * i, i * uAlpha);
        }
      `
    });
    const coreMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), coreMat);
    coreMesh.scale.setScalar(CONFIG.coreSize * 2.0);
    coreMesh.layers.set(LAYERS.ENTIRE_SCENE);

    const group = new THREE.Group();
    group.add(filamentPoints, coreMesh);
    scene.add(group);

    const starsGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(320 * 3);
    for(let i=0; i<320*3; i+=3) {
        starPos[i] = (Math.random() - 0.5) * 100;
        starPos[i+1] = (Math.random() - 0.5) * 100;
        starPos[i+2] = -Math.random() * 50 - 10;
    }
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xcfe2ff, size: 0.2, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending });
    const stars = new THREE.Points(starsGeo, starMat);
    stars.layers.set(LAYERS.ENTIRE_SCENE);
    scene.add(stars);

    const renderScene = new RenderPass(scene, camera);
    
    const torusComposer = new EffectComposer(renderer);
    torusComposer.renderToScreen = false;
    torusComposer.addPass(renderScene);
    torusComposer.addPass(new ShaderPass(GammaCorrectionShader));
    torusComposer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.2, 0));
    torusComposer.addPass(new ShaderPass(CopyShader));

    const bloomComposer = new EffectComposer(renderer);
    bloomComposer.renderToScreen = false;
    bloomComposer.addPass(renderScene);
    bloomComposer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.4, 0.6, 0));
    bloomComposer.addPass(new ShaderPass(GammaCorrectionShader));

    const FinalPass = {
      uniforms: { iTime: { value: 0 }, tDiffuse: { value: null }, bloomTexture: { value: bloomComposer.renderTarget1.texture }, torusTexture: { value: torusComposer.renderTarget1.texture }, uBg: { value: hexToVec3(CONFIG.bgColor) }, uBg2: { value: hexToVec3(CONFIG.bgColor2) }, uCoreBg: { value: hexToVec3(CONFIG.coreBg) }, uFlameA: { value: hexToVec3(CONFIG.flameColor) }, uFlameB: { value: hexToVec3(CONFIG.flameColor2) }, uFlameAmt: { value: CONFIG.flameAmt } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float iTime; uniform sampler2D tDiffuse; uniform sampler2D bloomTexture; uniform sampler2D torusTexture;
        uniform vec3 uBg; uniform vec3 uBg2; uniform vec3 uCoreBg; uniform vec3 uFlameA; uniform vec3 uFlameB; uniform float uFlameAmt;
        varying vec2 vUv;
        vec3 warp3d(vec3 pos, float t){ float curv=.8,a=1.9,b=0.7; pos*=2.;
          pos.x+=curv*sin(t+a*pos.y)+t*b; pos.y+=curv*cos(t+a*pos.x); pos.y+=curv*sin(t+a*pos.z)+t*b;
          pos.z+=curv*cos(t+a*pos.y); pos.z+=curv*sin(t+a*pos.x)+t*b; pos.x+=curv*cos(t+a*pos.z);
          return 0.5+0.5*cos(pos.xyz+vec3(1,2,4)); }
        void main(){
          vec2 uv = 2.*vUv - 1.;
          vec3 w = pow(warp3d(vec3(uv.x, sin(uv.y), uv.y), iTime*1.5), vec3(1.5));
          vec3 flame = 1.5*uFlameA*w.x; flame*=w.y; flame += uFlameB*w.z; flame *= smoothstep(0.25, 1., abs(uv.y));
          float md = smoothstep(-0.7, 1., -uv.y*uv.x); flame *= md*md;
          float r = length(uv);
          vec3 bg = mix(uBg2, uBg, vUv.y) * (1.0 - 0.30 * r);
          bg += uCoreBg * exp(-r*r*2.2) * 0.6;
          gl_FragColor = vec4(bg + flame*uFlameAmt + texture2D(bloomTexture, vUv).xyz + texture2D(torusTexture, vUv).xyz + texture2D(tDiffuse, vUv).xyz, 1.);
        }
      `
    };

    const finalPass = new ShaderPass(FinalPass);
    const finalComposer = new EffectComposer(renderer);
    finalComposer.addPass(renderScene);
    finalComposer.addPass(finalPass);

    let mouse = { x: 0, y: 0 };
    let target = { x: 0, y: 0 };
    let spin = 0;
    let prevT = performance.now() / 1000;
    const appearStart = performance.now();
    let animationFrameId: number;

    const onMouseMove = (event: MouseEvent) => {
      target.x = (event.clientX / window.innerWidth) * 2 - 1;
      target.y = -(event.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', onMouseMove);

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const t = performance.now() / 1000;
      const dt = Math.min(0.05, t - prevT);
      prevT = t;

      mouse.x = Lerp(mouse.x, target.x, 0.06);
      mouse.y = Lerp(mouse.y, target.y, 0.06);

      const el = performance.now() - appearStart;
      const alpha = clamp((el - 300) / 1800, 0, 1) * CONFIG.opacity;
      filamentMat.uniforms.uAlpha.value = alpha;
      coreMat.uniforms.uAlpha.value = alpha;

      spin += dt * CONFIG.autoSpin;
      group.rotation.z = spin;
      group.rotation.x = Lerp(group.rotation.x, -mouse.y * CONFIG.tilt, 0.05);
      group.rotation.y = Lerp(group.rotation.y, mouse.x * CONFIG.tilt, 0.05);

      coreMesh.quaternion.copy(camera.quaternion);

      camera.position.x = Lerp(camera.position.x, mouse.x * CONFIG.parallax, 0.05);
      camera.position.y = Lerp(camera.position.y, mouse.y * CONFIG.parallax, 0.05);
      camera.lookAt(0, 0, 0);

      filamentMat.uniforms.iTime.value = t;
      FinalPass.uniforms.iTime.value = t;

      camera.layers.set(LAYERS.TORUS_SCENE);
      torusComposer.render();
      
      camera.layers.set(LAYERS.BLOOM_SCENE);
      bloomComposer.render();
      
      camera.layers.set(LAYERS.ENTIRE_SCENE);
      finalComposer.render();
    };

    animate();

    const handleResize = () => {
      const w = window.innerWidth; const h = window.innerHeight;
      const dpr = window.devicePixelRatio;
      renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      [torusComposer, bloomComposer, finalComposer].forEach(c => { c.setPixelRatio(dpr); c.setSize(w, h); });
      filamentMat.uniforms.uRes.value.set(w * dpr, h * dpr);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      renderer.dispose();
    };
  }, []);

  if (webglFailed) {
    // If WebGL is completely blocked, show a stunning CSS gradient instead of a black void
    return (
      <div style={{
        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 0,
        background: 'radial-gradient(circle at 50% 50%, #16213f 0%, #0a1326 30%, #04060f 80%)',
        boxShadow: 'inset 0 0 200px 50px #04060f'
      }}>
        {/* A subtle CSS animated glow in the center */}
        <div style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: '40vw', height: '40vw', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(96, 165, 250, 0.15) 0%, transparent 60%)',
          filter: 'blur(40px)', animation: 'pulse 4s infinite alternate'
        }} />
        <style>{`
          @keyframes pulse {
            0% { transform: translate(-50%, -50%) scale(1); opacity: 0.8; }
            100% { transform: translate(-50%, -50%) scale(1.1); opacity: 1; }
          }
        `}</style>
      </div>
    );
  }

  return <canvas ref={canvasRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 0 }} />;
}