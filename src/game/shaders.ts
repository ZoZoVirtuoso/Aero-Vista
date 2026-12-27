import * as THREE from 'three';

/**
 * Balanced Frutiger Aero Sky Dome Shader: vivid cobalt zenith, rich azure mid-sky,
 * soft cyan horizon, crisp cumulus cloud bank, and controlled solar bloom halo (never washed out!).
 */
export function createAeroSkyMaterial(sunDir: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color('#00329e') },
      uMidSky: { value: new THREE.Color('#0978e0') },
      uHorizon: { value: new THREE.Color('#8ad8f5') },
      uSunColor: { value: new THREE.Color('#fff5df') },
      uCloudTint: { value: new THREE.Color('#eef7ff') },
      uSunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uCloudTint;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -1.0, 1.0);

        vec3 sky = mix(uHorizon, uMidSky, smoothstep(-0.02, 0.3, h));
        sky = mix(sky, uZenith, smoothstep(0.24, 0.9, h));

        if (h < 0.0) {
          sky = mix(uHorizon, vec3(0.04, 0.36, 0.62), smoothstep(0.0, -0.45, h));
        }

        // Crisp controlled solar disc & gentle glow halo
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunHaloWide = pow(sunDot, 9.0) * 0.2;
        float sunHaloTight = pow(sunDot, 72.0) * 0.48;
        float sunDisc = smoothstep(0.997, 0.9992, sunDot) * 1.45;
        sky += uSunColor * (sunHaloWide + sunHaloTight + sunDisc);

        // Fluffy billowing Frutiger Aero cumulus clouds
        if (h > 0.015) {
          vec2 uv = dir.xz / (h + 0.24);
          vec2 drift = vec2(uTime * 0.006, uTime * 0.0025);
          float c1 = fbm(uv * 1.15 + drift);
          float c2 = fbm(uv * 2.7 - drift * 0.7 + vec2(4.2, 1.9));
          float density = smoothstep(0.51, 0.8, c1 * 0.78 + c2 * 0.3);

          float horizonFade = smoothstep(0.015, 0.14, h) * (1.0 - smoothstep(0.52, 0.92, h) * 0.52);
          density *= horizonFade;

          float sunEdge = fbm((uv + normalize(uSunDir.xz) * 0.07) * 1.15 + drift);
          float shade = clamp(0.42 + (c1 - sunEdge) * 2.6 + sunDot * 0.34, 0.0, 1.0);
          vec3 cloudShadow = mix(uMidSky * 0.7 + vec3(0.24, 0.32, 0.4), uCloudTint, 0.45);
          vec3 cloudColor = mix(cloudShadow, uCloudTint * 1.02, shade);
          cloudColor += uSunColor * pow(sunDot, 16.0) * 0.28 * density;

          sky = mix(sky, cloudColor, density * 0.9);
        }

        float mist = exp(-abs(h) * 16.0);
        sky = mix(sky, uHorizon * 0.98, mist * 0.38);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/**
 * Glossy Iridescent Soap Bubble Shader reflecting sky & clouds with subtle rainbow thin-film rim.
 */
export function createBubbleMaterial(
  skyEnvMap: THREE.Texture,
  sunDir: THREE.Vector3
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uEnvMap: { value: skyEnvMap },
      uSunDir: { value: sunDir.clone().normalize() },
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      void main() {
        vec3 p = position;
        float w = sin(p.y * 3.8 + uTime * 2.1) * 0.016 + cos(p.x * 3.4 - uTime * 1.7) * 0.012;
        p += normal * w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vLocalPos = p;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uEnvMap;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uOpacity;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      const float PI = 3.14159265;

      vec2 dirToEquirect(vec3 d) {
        float u = atan(d.z, d.x) / (2.0 * PI) + 0.5;
        float v = asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5;
        return vec2(u, v);
      }

      vec3 thinFilm(float t) {
        return vec3(
          0.5 + 0.5 * cos(6.28318 * (t + 0.0)),
          0.5 + 0.5 * cos(6.28318 * (t + 0.33)),
          0.5 + 0.5 * cos(6.28318 * (t + 0.67))
        );
      }

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.55);

        vec3 R = reflect(-V, N);
        vec3 envRefl = texture2D(uEnvMap, dirToEquirect(R)).rgb;
        vec3 envInner = texture2D(uEnvMap, dirToEquirect(refract(-V, N, 0.94))).rgb;

        float swirl = sin(vLocalPos.x * 4.5 + uTime * 0.65) * 0.12 + cos(vLocalPos.y * 5.2 - uTime * 0.5) * 0.12;
        vec3 irid = thinFilm(ndv * 1.65 + swirl + 0.52);

        vec3 L1 = normalize(uSunDir);
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 110.0) * 1.65;
        float specSoft = pow(max(dot(N, H1), 0.0), 22.0) * 0.28;

        vec3 L2 = normalize(vec3(-0.6, 0.72, 0.35));
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(dot(N, H2), 0.0), 48.0) * 0.62;

        vec3 rimGlow = mix(vec3(0.45, 0.84, 1.0), irid, 0.52) * (0.38 + fresnel * 1.15);
        vec3 col = mix(envInner * 0.94, envRefl * 1.08, 0.38 + fresnel * 0.5);
        col = mix(col, rimGlow, 0.32 + fresnel * 0.52);
        col += vec3(1.0) * (spec1 + specSoft + spec2 * 0.65);

        float alpha = clamp(0.14 + fresnel * 0.74 + (spec1 + spec2) * 0.48, 0.0, 0.92) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Authentic Frutiger Aqua glossy turquoise-to-sapphire water shader with crisp caustic web,
 * silky dual-wave ripples, deep teal absorption, crisp sky reflection, and bubbly sun glints.
 */
export function createAeroWaterMaterial(
  skyEnvMap: THREE.Texture,
  sunDir: THREE.Vector3,
  isWaterfall = false
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: !isWaterfall,
    side: isWaterfall ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uEnvMap: { value: skyEnvMap },
      uSunDir: { value: sunDir.clone().normalize() },
      uShallowColor: { value: new THREE.Color('#00d8ec') },
      uMidColor: { value: new THREE.Color('#0098d8') },
      uDeepColor: { value: new THREE.Color('#004ea8') },
      uIsWaterfall: { value: isWaterfall ? 1.0 : 0.0 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uIsWaterfall;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec3 vNormalWorld;

      void main() {
        vUv = uv;
        vec3 pos = position;
        if (uIsWaterfall < 0.5) {
          float wave = sin(pos.x * 0.16 + uTime * 1.55) * 0.08 + cos(pos.y * 0.19 - uTime * 1.25) * 0.06;
          pos.z += wave;
        }
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uEnvMap;
      uniform vec3 uSunDir;
      uniform vec3 uShallowColor;
      uniform vec3 uMidColor;
      uniform vec3 uDeepColor;
      uniform float uIsWaterfall;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec3 vNormalWorld;

      const float PI = 3.14159265;

      vec2 dirToEquirect(vec3 d) {
        float u = atan(d.z, d.x) / (2.0 * PI) + 0.5;
        float v = asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5;
        return vec2(u, v);
      }

      // Crisp shimmering aqua Voronoi-style caustic web
      float causticLayer(vec2 p, float t) {
        float a = sin(p.x * 2.4 + cos(p.y * 2.1 + t * 0.9) * 1.2 + t * 1.15);
        float b = cos(p.y * 2.6 + sin(p.x * 2.3 - t * 1.05) * 1.2 - t * 0.95);
        float d = abs(a + b) * 0.5;
        return pow(clamp(1.0 - d, 0.0, 1.0), 4.2);
      }

      void main() {
        if (uIsWaterfall > 0.5) {
          vec2 flow = vec2(vUv.x * 5.0, vUv.y * 3.0 + uTime * 1.6);
          float streak = sin(flow.x * 4.8 + sin(flow.y * 3.2)) * 0.5 + 0.5;
          float foam = smoothstep(0.42, 0.92, streak) * 0.58;
          float edgeFade = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
          float botFade = smoothstep(0.0, 0.25, vUv.y);
          vec3 col = mix(uMidColor, vec3(0.68, 0.96, 1.0), 0.36 + foam * 0.6);
          col += vec3(0.95, 1.0, 1.0) * smoothstep(0.84, 1.0, vUv.y) * 0.4;
          float alpha = (0.48 + foam * 0.38) * edgeFade * botFade;
          gl_FragColor = vec4(col, alpha);
          return;
        }

        vec2 wp = vWorldPos.xz;
        float nx = cos(wp.x * 0.42 + uTime * 1.5) * 0.055 + sin((wp.x - wp.y) * 0.85 - uTime * 1.9) * 0.036;
        float nz = sin(wp.y * 0.46 - uTime * 1.4) * 0.055 + cos((wp.x + wp.y) * 0.82 + uTime * 1.7) * 0.036;
        vec3 N = normalize(vNormalWorld + vec3(nx, 0.0, nz));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.2 + 0.8 * pow(1.0 - ndv, 3.1);

        vec3 R = reflect(-V, N);
        vec3 refl = texture2D(uEnvMap, dirToEquirect(R)).rgb;

        // Authentic Frutiger Aqua dual caustic web over rich turquoise -> deep cerulean water
        float c1 = causticLayer(wp * 0.22, uTime);
        float c2 = causticLayer(wp * 0.38 + vec2(3.4, -2.1), -uTime * 0.82);
        float caust = clamp(c1 * 0.72 + c2 * 0.52, 0.0, 1.0);

        float distFade = smoothstep(30.0, 320.0, length(wp - vec2(0.0, 20.0)));
        vec3 aquaBase = mix(uShallowColor, uMidColor, clamp(0.32 + distFade * 0.45, 0.0, 1.0));
        aquaBase = mix(aquaBase, uDeepColor, clamp(distFade * 0.65 - caust * 0.28, 0.0, 0.8));

        // Add crisp luminous turquoise-white caustic web highlights
        aquaBase += vec3(0.42, 0.96, 1.0) * caust * (0.44 - distFade * 0.22);

        vec3 col = mix(aquaBase, refl * 0.96, fresnel * 0.62);

        // Crisp sun-path shimmer sparkles across ripples
        vec3 H = normalize(normalize(uSunDir) + V);
        float specSharp = pow(max(dot(N, H), 0.0), 210.0) * 1.95;
        float specGlow = pow(max(dot(N, H), 0.0), 28.0) * 0.22;
        col += vec3(0.98, 0.99, 1.0) * (specSharp + specGlow);

        // Soft glossy white shoreline shimmer near shallow edges
        float foamBand = sin(wp.x * 0.35 + wp.y * 0.22 + uTime * 1.2) * 0.5 + 0.5;
        float nearShore = 1.0 - smoothstep(0.0, 32.0, abs(wp.y - 68.0));
        col += vec3(0.75, 0.96, 1.0) * nearShore * pow(foamBand, 4.0) * 0.14;

        gl_FragColor = vec4(col, clamp(0.84 + fresnel * 0.14, 0.84, 0.96));
      }
    `,
  });
}
