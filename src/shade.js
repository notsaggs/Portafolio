import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Ambient occlusion at half resolution, multiplied over the frame
export function createShade(renderer, scene, camera) {
  const deep = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
  const soft = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  const uniforms = { depth: { value: deep.depthTexture }, shade: { value: soft.texture }, px: { value: new THREE.Vector2() }, inv: { value: camera.projectionMatrixInverse }, proj: { value: camera.projectionMatrix }, far: { value: 60 } };
  const vertexShader = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const common = `varying vec2 vUv; uniform sampler2D depth, shade; uniform vec2 px; uniform mat4 inv, proj; uniform float far;
    vec3 at(vec2 uv) { vec4 p = inv * vec4(uv * 2.0 - 1.0, textureLod(depth, uv, 0.0).r * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;
  const find = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader, depthTest: false, depthWrite: false, fragmentShader: `${common}
    const float R = 1.5;
    void main() {
      vec3 p = at(vUv);
      if (-p.z > far) { gl_FragColor = vec4(1.0); return; }
      vec3 l = p - at(vUv - vec2(px.x, 0.0)), r = at(vUv + vec2(px.x, 0.0)) - p, d = p - at(vUv - vec2(0.0, px.y)), u = at(vUv + vec2(0.0, px.y)) - p;
      vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
      ivec2 c = ivec2(gl_FragCoord.xy) & 3;
      float turn = float((c.x * 4 + c.y * 9 + (c.x & c.y) * 2) & 15) / 16.0 * 6.2832, slide = float((c.x + c.y * 2) & 3) / 4.0, sum = 0.0;
      vec2 reach = R * 0.5 * vec2(proj[0][0], proj[1][1]) / -p.z;
      for (int i = 0; i < 14; i++) {
        float k = (float(i) + 0.125 + slide) / 14.0, a = turn + float(i) * 2.39996;
        vec3 v = at(vUv + vec2(cos(a), sin(a)) * k * reach) - p;
        float dd = dot(v, v), f = max(0.0, 1.0 - dd / (R * R));
        sum += f * max(0.0, dot(v, n) - 0.03) / (sqrt(dd) + 0.08);
      }
      gl_FragColor = vec4(vec3(1.0 - min(1.0, sum / 14.0 * 1.9)), 1.0);
    }` }));
  const lay = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, fragmentShader: `${common}
    void main() {
      float z = at(vUv).z, sum = 0.0, all = 0.0;
      vec2 home = floor(vUv / px - 0.5);
      for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) {
        vec2 q = (home + vec2(float(x), float(y)) + 0.5) * px;
        float w = exp(-abs(at(q).z - z) * 3.0) + 0.0001;
        sum += textureLod(shade, q, 0.0).r * w; all += w;
      }
      float ao = mix(sum / all, 1.0, smoothstep(far * 0.8, far, -z));
      gl_FragColor = vec4(mix(vec3(0.34, 0.2, 0.42), vec3(1.0), ao), 1.0);
    }` }));
  scene.traverse((o) => { if ([].concat(o.material || []).some((m) => m.transparent && !m.isShadowMaterial)) o.layers.set(1); });
  camera.layers.enable(1);
  const size = new THREE.Vector2();
  return {
    resize() {
      renderer.getDrawingBufferSize(size).multiplyScalar(0.5).ceil();
      deep.setSize(size.x, size.y); soft.setSize(size.x, size.y);
      uniforms.px.value.set(1 / size.x, 1 / size.y);
    },
    render(dist) {
      const sky = scene.background, auto = renderer.autoClear;
      uniforms.far.value = dist + 14;
      scene.background = null; scene.overrideMaterial = flat;
      renderer.shadowMap.autoUpdate = false;
      camera.layers.disable(1);
      renderer.setRenderTarget(deep); renderer.clear(); renderer.render(scene, camera);
      camera.layers.enable(1);
      renderer.shadowMap.autoUpdate = true;
      scene.background = sky; scene.overrideMaterial = null;
      renderer.setRenderTarget(soft); find.render(renderer);
      renderer.setRenderTarget(null);
      renderer.autoClear = false; lay.render(renderer); renderer.autoClear = auto;
    }
  };
}
