import * as THREE from 'three';

/* ---------- procedural planet shaders: noise terrain, bands, storms, craters, ice, seas ---------- */
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,0.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){ float a=0.5,s=0.; for(int i=0;i<5;i++){ s+=a*snoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5;} return s; }
float fbm3(vec3 p){ float a=0.5,s=0.; for(int i=0;i<3;i++){ s+=a*snoise(p); p=p*2.1+vec3(4.1,2.3,7.7); a*=0.5;} return s; }
`;

const PLANET_VERT = /* glsl */ `
uniform float uAmp; uniform float uTime;
varying vec3 vObj;
void main(){
  vec3 n = normalize(position);
  vObj = n;
  float d = uAmp*0.35*( sin(n.x*3.1+uTime*1.2)+sin(n.y*4.3-uTime*0.9)+sin(n.z*3.7+uTime*1.5) )*0.33;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(n*(1.0+d),1.0);
}`;

const PLANET_FRAG = /* glsl */ `
precision highp float;
uniform float uTime, uLevel, uSeed;
uniform vec3 uLow, uMid, uHigh, uAtm, uLightObj, uViewObj;
uniform float uSea, uBands, uCrater, uIce, uHaze, uBump, uScale, uGlow, uStorm, uSpec, uTilt;
varying vec3 vObj;
${NOISE}
float height(vec3 p){
  float h = fbm(p*uScale + uSeed);
  // crater pits
  if (uCrater>0.0){
    float c = snoise(p*7.0+uSeed*2.0);
    float rim = smoothstep(0.55,0.75,c) - smoothstep(0.75,0.95,c)*1.6;
    h += rim*0.16*uCrater;
  }
  return h;
}
vec3 gasColor(vec3 p){
  float lat = p.y;
  vec3 q = vec3(p.x*1.2, p.y*0.4, p.z*1.2);
  float warp = fbm3(q*2.0+uSeed+vec3(uTime*0.012,0.,0.))*0.18;
  // shear: bands slide past each other at different speeds
  float bandIdx = floor((lat+warp)*9.0);
  float flow = uTime*0.01*(mod(bandIdx,2.)*2.-1.);
  float t = sin((lat+warp)*26.0 + fbm3(vec3(p.x*3.+flow*4.,lat*8.,p.z*3.)+uSeed)*1.8)*0.5+0.5;
  float fine = fbm3(vec3(p.x*6.+flow*8., lat*30., p.z*6.)+uSeed)*0.5+0.5;
  vec3 col = mix(uMid, uHigh, smoothstep(0.25,0.75,t));
  col = mix(col, uLow, smoothstep(0.55,1.0,fine)*0.55*(1.0-t*0.4));
  // great storm
  if (uStorm>0.0){
    float lon = atan(p.x,p.z);
    vec2 d = vec2((lon-uTilt)*0.9, (lat+0.28)*2.4);
    float r = length(d);
    float ang = atan(d.y,d.x) + (1.0-r)*3.0 + uTime*0.05;
    float swirl = sin(ang*3.0 + r*10.0)*0.5+0.5;
    float m = smoothstep(0.42,0.18,r)*uStorm;
    col = mix(col, mix(uLow*1.15, uHigh, swirl*0.6), m);
    col = mix(col, uLow*0.8, smoothstep(0.1,0.0,r)*uStorm*0.5);
  }
  return col;
}
void main(){
  vec3 p = normalize(vObj);
  vec3 L = normalize(uLightObj);
  vec3 V = normalize(uViewObj);
  float h = height(p);
  // surface normal from height gradient (finite differences along the tangent plane)
  vec3 t1 = normalize(cross(p, abs(p.y)<0.99?vec3(0.,1.,0.):vec3(1.,0.,0.)));
  vec3 t2 = cross(p,t1);
  float e = 0.012;
  float h1 = height(normalize(p+t1*e)), h2 = height(normalize(p+t2*e));
  float seaMask = uSea>0.0 ? step(h, uSea-0.5*0.0) : 0.0;
  float hh = uSea>0.0 ? max(h,uSea) : h;
  float g1 = (uSea>0.0 ? max(h1,uSea):h1)-hh, g2=(uSea>0.0 ? max(h2,uSea):h2)-hh;
  vec3 n = normalize(p - uBump*(g1*t1+g2*t2)/e*0.35);
  // colour
  vec3 col;
  float hn = clamp(h*0.9+0.5,0.,1.);
  if (uSea>0.0 && h<uSea){
    float depth = clamp((uSea-h)*2.6,0.,1.);
    col = mix(uLow*1.5, uLow*0.45, depth);
  } else {
    float k = clamp((h-uSea)/(1.0-uSea+0.001)*1.8+0.15,0.,1.);
    col = mix(uMid, uHigh, smoothstep(0.35,0.95,k));
    col = mix(uMid*0.7, col, smoothstep(0.0,0.4,k));
    float grain = snoise(p*38.0+uSeed)*0.5+0.5;
    col *= 0.86 + grain*0.26;
  }
  col = mix(col, gasColor(p), uBands);
  // polar ice
  float pol = smoothstep(0.78-uIce*0.0, 0.93, abs(p.y) + (snoise(p*5.0+uSeed)*0.07));
  col = mix(col, vec3(0.92,0.96,1.0), pol*uIce);
  // haze that hides the ground (Titan, Venus)
  float hz = fbm3(p*2.5+vec3(uTime*0.01,0.,0.)+uSeed)*0.5+0.5;
  col = mix(col, uAtm*(0.75+0.5*hz), uHaze*(0.7+0.3*hz));
  // light
  float ndl = dot(n,L);
  float diff = smoothstep(-0.12, 0.9, ndl);
  float term = smoothstep(-0.15,0.25,dot(p,L)); // soft terminator for thick atmospheres
  diff = mix(diff, term*(0.35+0.65*max(ndl,0.)), uHaze*0.6);
  vec3 amb = uAtm*0.07 + 0.015;
  vec3 c = col*(amb + diff*1.25);
  // sea glint
  if (uSea>0.0 && seaMask>0.5){
    vec3 H = normalize(L+V);
    float s = pow(max(dot(n,H),0.),90.)*uSpec;
    c += vec3(1.0,0.97,0.9)*s*step(0.0,ndl)*1.3;
  }
  // rim light from the atmosphere
  float fres = pow(1.0-max(dot(p,V),0.),3.0);
  c += uAtm*fres*(0.18+0.9*smoothstep(-0.3,0.6,dot(p,L)))*(0.8+uLevel*0.9);
  // night-side glow of living worlds
  c += uGlow*uAtm*(1.0-diff)*(0.25+0.75*(snoise(p*9.0+uSeed)*0.5+0.5))*(0.4+uLevel);
  c *= 1.0+uLevel*0.18;
  c = c/(1.0+c*0.25); // soft shoulder
  gl_FragColor = vec4(pow(max(c,0.),vec3(1.0/2.2)),1.0);
}`;

const CLOUD_FRAG = /* glsl */ `
precision highp float;
uniform float uTime, uSeed, uCover, uLevel, uStretch;
uniform vec3 uCol, uLightObj;
varying vec3 vObj;
${NOISE}
void main(){
  vec3 p = normalize(vObj);
  vec3 q = vec3(p.x, p.y*uStretch, p.z)*2.2 + uSeed*1.3 + vec3(uTime*0.01,0.,uTime*0.006);
  float n = fbm(q + fbm3(q*1.7)*0.6)*0.5+0.5;
  float a = smoothstep(1.0-uCover, 1.0-uCover+0.28, n);
  vec3 L = normalize(uLightObj);
  float diff = smoothstep(-0.18,0.7,dot(p,L));
  vec3 c = uCol*(0.1+diff*1.15);
  c = pow(c,vec3(1.0/2.2));
  gl_FragColor = vec4(c, a*(0.12+0.88*smoothstep(-0.25,0.15,dot(p,L)))*0.92);
}`;

const ATM_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vW;
void main(){ vN = normalize(normalMatrix*normal); vec4 w = modelMatrix*vec4(position,1.); vW = normalize(w.xyz - modelMatrix[3].xyz); gl_Position = projectionMatrix*viewMatrix*w; }`;
const ATM_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCol, uLight; uniform float uPow, uStr, uLevel;
varying vec3 vN; varying vec3 vW;
void main(){
  float d = abs(dot(vN, vec3(0.,0.,1.)));
  float a = pow(clamp(d,0.,1.), uPow) * (1.0 - pow(1.0-d, 6.0));
  float lit = smoothstep(-0.45, 0.55, dot(vW, normalize(uLight)));
  float k = a*lit*uStr*(0.85+uLevel*0.9);
  gl_FragColor = vec4(uCol*k, k);
}`;

const RING_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCol; uniform float uTime, uLevel;
varying vec2 vUv; varying vec3 vP;
float h1(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){
  float r = length(vP.xy);
  float t = (r-1.35)/(1.9-1.35);
  float v = 0.;
  for(int i=0;i<14;i++){ float fi=float(i); float c=h1(fi*3.7); float w=0.015+0.05*h1(fi*9.1); v+=smoothstep(w,0.,abs(t-c))*(0.3+0.7*h1(fi*5.3)); }
  float gap = smoothstep(0.52,0.54,t)*smoothstep(0.6,0.58,t);
  float a = clamp(v*0.9+0.18,0.,1.)*(1.0-gap*0.92)*smoothstep(0.,0.04,t)*smoothstep(1.,0.93,t);
  vec3 c = uCol*(0.55+0.5*h1(floor(t*60.)))*(1.0+uLevel*0.5);
  gl_FragColor = vec4(pow(c,vec3(1.0/2.2)), a*0.85);
}`;
const RING_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vP;
void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

/* per-world look. Colours are sRGB hex. Unknown worlds (your own) are derived from their data. */
const LOOKS = {
  earth:  { low: '#0b3a78', mid: '#3f7a3a', high: '#c9c3a4', atm: '#6fb4ff', sea: 0.02, bands: 0, ice: 1, haze: 0, crater: 0, bump: 1.1, scale: 1.7, glow: 0.12, spec: 1, cloud: 0.5, cloudCol: '#ffffff', atmStr: 1.0, atmPow: 3 },
  mars:   { low: '#4a1f12', mid: '#b4532a', high: '#e0b090', atm: '#ffa070', sea: 0, bands: 0, ice: 0.55, haze: 0.05, crater: 1, bump: 1.8, scale: 2.2, glow: 0, spec: 0, cloud: 0.12, cloudCol: '#f3d2b8', atmStr: 0.45, atmPow: 3.4 },
  titan:  { low: '#3b2208', mid: '#a8681a', high: '#e9b866', atm: '#ffb347', sea: -0.1, bands: 0, ice: 0, haze: 0.78, crater: 0, bump: 0.5, scale: 1.6, glow: 0, spec: 0.8, cloud: 0.5, cloudCol: '#f0b660', atmStr: 1.5, atmPow: 2.2 },
  venus:  { low: '#7a3a10', mid: '#d9a24a', high: '#fff0c0', atm: '#ffd37a', sea: 0, bands: 0, ice: 0, haze: 0.55, crater: 0, bump: 0.3, scale: 1.4, glow: 0, spec: 0, cloud: 0.98, cloudCol: '#fff0c8', atmStr: 1.4, atmPow: 2.4, stretch: 3.2 },
  jupiter:{ low: '#7a3f22', mid: '#e8cfa8', high: '#fbf1dc', atm: '#f0c9a0', sea: 0, bands: 1, ice: 0, haze: 0, crater: 0, bump: 0, scale: 1.4, glow: 0, spec: 0, cloud: 0, cloudCol: '#fff', atmStr: 0.7, atmPow: 3, storm: 1 },
  sarin:  { low: '#2a0f5e', mid: '#8a4dd6', high: '#e8c8ff', atm: '#b080ff', sea: 0, bands: 0.9, ice: 0, haze: 0.1, crater: 0, bump: 0, scale: 1.4, glow: 0.1, spec: 0, cloud: 0.12, cloudCol: '#e8d4ff', atmStr: 1.3, atmPow: 2.6, storm: 0.7, ring: '#d6b8ff' },
  vong:   { low: '#04483c', mid: '#18a88a', high: '#c8fff0', atm: '#80ffe0', sea: 0.12, bands: 0, ice: 0.6, haze: 0, crater: 0, bump: 1.3, scale: 1.9, glow: 0.8, spec: 1.2, cloud: 0.4, cloudCol: '#e8fffa', atmStr: 1.25, atmPow: 2.6 }
};
function lookFor(w) {
  if (LOOKS[w.id]) return LOOKS[w.id];
  // your own world: colours come from its heat, banding from its gas, clouds from its pressure
  const dense = Math.max(0, Math.min(1, (w.v + 2) / 4));
  const giant = w.bands > 0.5;
  return {
    low: w.b, mid: w.a, high: '#ffffff', atm: w.a,
    sea: giant || w.T > 420 ? 0 : 0.0, bands: giant ? 0.95 : 0, ice: w.T < 230 ? 0.9 : 0.25,
    haze: dense > 0.7 ? (dense - 0.7) * 2.4 : 0, crater: dense < 0.2 ? 0.9 : 0,
    bump: giant ? 0 : 1.2, scale: 1.8, glow: 0.2, spec: 0.6, cloud: giant ? 0.1 : 0.15 + dense * 0.7,
    cloudCol: '#ffffff', atmStr: 0.4 + dense * 1.2, atmPow: 3 - dense * 0.8, storm: giant ? 0.8 : 0
  };
}
const hash = (id) => { let s = 7; for (const ch of id) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return (s % 1000) / 100; };

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
  const group = new THREE.Group();
  scene.add(group);

  const col = (h) => new THREE.Color(h);
  const U = {
    uTime: { value: 0 }, uAmp: { value: 0.03 }, uLevel: { value: 0 }, uSeed: { value: 1 },
    uLow: { value: col('#000') }, uMid: { value: col('#888') }, uHigh: { value: col('#fff') }, uAtm: { value: col('#6fb4ff') },
    uLightObj: { value: new THREE.Vector3(-0.5, 0.4, 0.8) }, uViewObj: { value: new THREE.Vector3(0, 0, 1) },
    uSea: { value: 0 }, uBands: { value: 0 }, uCrater: { value: 0 }, uIce: { value: 0 }, uHaze: { value: 0 }, uBump: { value: 1 },
    uScale: { value: 1.7 }, uGlow: { value: 0 }, uStorm: { value: 0 }, uSpec: { value: 0 }, uTilt: { value: 0.6 }
  };
  const planetMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 256, 192), planetMat);
  group.add(planet);

  // clouds
  const CU = { uTime: U.uTime, uLevel: U.uLevel, uSeed: { value: 1 }, uCover: { value: 0.5 }, uStretch: { value: 1 }, uCol: { value: col('#fff') }, uLightObj: U.uLightObj };
  const cloudMat = new THREE.ShaderMaterial({ uniforms: CU, vertexShader: PLANET_VERT.replace('n*(1.0+d)', 'n*(1.016+d)'), fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false });
  cloudMat.uniforms.uAmp = U.uAmp;
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 120), cloudMat);
  group.add(clouds);

  // atmosphere glow shell
  const lightWorld = new THREE.Vector3(-3, 3.2, 5).normalize();
  const AU = { uCol: { value: col('#6fb4ff') }, uLight: { value: lightWorld }, uPow: { value: 3 }, uStr: { value: 1 }, uLevel: U.uLevel };
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.085, 96, 72),
    new THREE.ShaderMaterial({ uniforms: AU, vertexShader: ATM_VERT, fragmentShader: ATM_FRAG, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  group.add(atm);

  // rings (Sarin)
  const RU = { uCol: { value: col('#d6b8ff') }, uTime: U.uTime, uLevel: U.uLevel };
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.9, 256, 1),
    new THREE.ShaderMaterial({ uniforms: RU, vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  ringMesh.rotation.set(Math.PI / 2 - 0.42, 0, -0.28);
  ringMesh.visible = false;
  group.add(ringMesh);

  // pulse rings
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.014, 160),
      new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
    m.userData.phase = i / 3;
    group.add(m);
    rings.push(m);
  }

  // stars
  const N = 1400;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 30 + Math.random() * 50;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    pos[i * 3 + 2] = r * Math.cos(ph);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x9fb4cc, size: 0.11, sizeAttenuation: true, transparent: true, opacity: 0.75, depthWrite: false }));
  scene.add(stars);

  // state
  const cur = { fy: 0.3, r: 0.8 };
  const tgt = { fy: 0.3, r: 0.8 };
  const glowTarget = new THREE.Color(0x66aaff);
  // look: numbers and colours glide toward the target world
  const NUM = { uSea: 0, uBands: 0, uCrater: 0, uIce: 0, uHaze: 0, uBump: 1, uScale: 1.7, uGlow: 0, uStorm: 0, uSpec: 0 };
  const numT = { ...NUM };
  const colT = { uLow: col('#000'), uMid: col('#888'), uHigh: col('#fff'), uAtm: col('#6fb4ff') };
  const cloudT = { cover: 0.5, stretch: 1, col: col('#fff'), atmStr: 1, atmPow: 3, ring: 0, ringCol: col('#d6b8ff'), scale: 1 };
  let level = 0;
  let levelTarget = 0;
  let pop = 0;
  let timeOffset = 0;
  let frozen = false;
  let currentWorld = null;
  let groupScale = 1;
  let frameHook = null;

  function fit() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    placeCamera();
  }
  function placeCamera() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const rpx = cur.r * Math.min(W * 0.34, H * 0.21);
    const h = H / rpx; // world units visible across the screen height at the planet's depth
    const d = h / (2 * Math.tan((camera.fov * Math.PI) / 360));
    camera.position.set(0, 0, d);
    camera.lookAt(0, 0, 0);
    group.position.y = (0.5 - cur.fy) * h;
  }
  window.addEventListener('resize', fit);
  fit();

  function setWorld(w, instant = false) {
    currentWorld = w;
    const L = lookFor(w);
    numT.uSea = L.sea; numT.uBands = L.bands; numT.uCrater = L.crater; numT.uIce = L.ice; numT.uHaze = L.haze;
    numT.uBump = L.bump; numT.uScale = L.scale; numT.uGlow = L.glow; numT.uStorm = L.storm || 0; numT.uSpec = L.spec;
    colT.uLow.set(L.low); colT.uMid.set(L.mid); colT.uHigh.set(L.high); colT.uAtm.set(L.atm);
    cloudT.cover = L.cloud; cloudT.stretch = L.stretch || 1; cloudT.col.set(L.cloudCol);
    cloudT.atmStr = L.atmStr; cloudT.atmPow = L.atmPow; cloudT.ring = L.ring ? 1 : 0; if (L.ring) cloudT.ringCol.set(L.ring);
    U.uSeed.value = hash(w.id === 'yours' ? w.name : w.id);
    CU.uSeed.value = U.uSeed.value + 3.3;
    U.uTilt.value = (U.uSeed.value % 6) - 3;
    glowTarget.set(w.a);
    if (L.ring) ringMesh.visible = true;
    if (instant) {
      Object.assign(NUM, numT);
      Object.keys(NUM).forEach((k) => (U[k].value = NUM[k]));
      ['uLow', 'uMid', 'uHigh', 'uAtm'].forEach((k) => U[k].value.copy(colT[k]));
      CU.uCover.value = cloudT.cover; CU.uStretch.value = cloudT.stretch; CU.uCol.value.copy(cloudT.col);
      AU.uStr.value = cloudT.atmStr; AU.uPow.value = cloudT.atmPow; AU.uCol.value.copy(colT.uAtm);
      groupScale = cloudT.ring ? 0.74 : 1;
      rings.forEach((r) => r.material.color.copy(glowTarget));
    } else {
      pop = 1;
    }
  }

  function setLayout(fy, r) {
    tgt.fy = fy;
    tgt.r = r;
  }

  let last = performance.now();
  function frame(now, dtOverride) {
    const dt = dtOverride ?? Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    if (!frozen) timeOffset += dt;
    const k = 1 - Math.exp(-dt * 4.5);
    cur.fy += (tgt.fy - cur.fy) * k;
    cur.r += (tgt.r - cur.r) * k;
    level += (levelTarget - level) * (1 - Math.exp(-dt * 12));
    pop = Math.max(0, pop - dt * 2.2);
    const popScale = 1 - Math.sin(pop * Math.PI) * 0.1 + (pop > 0 ? Math.pow(pop, 3) * 0.04 : 0);
    const s = popScale * (1 + level * 0.045);

    const kk = 1 - Math.exp(-dt * 2.6);
    for (const key of Object.keys(NUM)) { NUM[key] += (numT[key] - NUM[key]) * kk; U[key].value = NUM[key]; }
    for (const key of ['uLow', 'uMid', 'uHigh', 'uAtm']) U[key].value.lerp(colT[key], kk);
    CU.uCover.value += (cloudT.cover - CU.uCover.value) * kk;
    CU.uStretch.value += (cloudT.stretch - CU.uStretch.value) * kk;
    CU.uCol.value.lerp(cloudT.col, kk);
    AU.uStr.value += (cloudT.atmStr - AU.uStr.value) * kk;
    AU.uPow.value += (cloudT.atmPow - AU.uPow.value) * kk;
    AU.uCol.value.lerp(colT.uAtm, kk);
    RU.uCol.value.lerp(cloudT.ringCol, kk);
    groupScale += ((cloudT.ring ? 0.74 : 1) - groupScale) * kk;
    if (!cloudT.ring && groupScale > 0.9) ringMesh.visible = false;
    rings.forEach((r) => r.material.color.lerp(glowTarget, 1 - Math.exp(-dt * 5)));

    U.uTime.value = timeOffset;
    U.uLevel.value = level;
    U.uAmp.value = 0.022 + level * 0.1 + pop * 0.05;
    planet.rotation.y += dt * (0.1 + level * 0.3);
    planet.rotation.x = 0.22;
    clouds.rotation.y = planet.rotation.y * 1.06;
    clouds.rotation.x = 0.22;
    planet.scale.setScalar(s);
    clouds.scale.setScalar(s);
    atm.scale.setScalar(s);
    group.scale.setScalar(groupScale);
    // light and view vectors in the planet's own frame, so the surface shader stays cheap
    const inv = planet.quaternion.clone().invert();
    U.uLightObj.value.copy(lightWorld).applyQuaternion(inv);
    U.uViewObj.value.set(0, 0, 1).applyQuaternion(inv);
    planet.updateMatrixWorld();
    clouds.updateMatrixWorld();

    rings.forEach((r) => {
      r.userData.phase = (r.userData.phase + dt * (0.18 + level * 0.5)) % 1;
      const p = r.userData.phase;
      r.scale.setScalar(1.1 + p * 0.85);
      r.material.opacity = (1 - p) * (1 - p) * (0.08 + level * 0.8);
    });
    stars.rotation.y += dt * 0.004;
    stars.rotation.x += dt * 0.0015;

    placeCamera();
    renderer.render(scene, camera);
    if (frameHook) frameHook(renderer.domElement);
  }

  let raf = 0;
  function loop(now) {
    frame(now);
    raf = requestAnimationFrame(loop);
  }

  return {
    start() { raf = requestAnimationFrame(loop); },
    stop() { cancelAnimationFrame(raf); },
    setWorld,
    setLayout,
    setLevel(l) { levelTarget = l; },
    renderOnce(dt = 0.016) { frame(performance.now(), dt); },
    get world() { return currentWorld; },
    // a tap on the planet: little pop (0..1)
    poke(s = 0.5) { pop = Math.max(pop, s); },
    // planet centre and radius in CSS pixels, for the video recorder and tap mapping
    planetRect() {
      const W = window.innerWidth, H = window.innerHeight;
      return { cx: W / 2, cy: cur.fy * H, r: cur.r * Math.min(W * 0.34, H * 0.21), dpr: renderer.getPixelRatio() };
    },
    // called right after each draw, while the canvas still holds the frame
    onFrame(fn) { frameHook = fn; },
    fit,
    renderer,
    debug() { return { cur: { ...cur }, tgt: { ...tgt }, z: camera.position.z, gy: group.position.y, scale: planet.scale.x, amp: U.uAmp.value, level, pop }; }
  };
}
