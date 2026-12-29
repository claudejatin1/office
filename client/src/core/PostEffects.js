import * as THREE from 'three';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** Darkens corners and places where things touch (ambient occlusion), from the depth picture. */
const OCCLUSION = /* glsl */ `
  uniform sampler2D tDepth; uniform vec2 uPixel; uniform mat4 uInverse; uniform mat4 uProjection;
  varying vec2 vUv;
  vec3 placeAt(vec2 uv) {
    vec4 clip = vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0);
    vec4 view = uInverse * clip;
    return view.xyz / view.w;
  }
  void main() {
    vec3 place = placeAt(vUv);
    if (-place.z > 40.0) { gl_FragColor = vec4(1.0); return; }
    vec3 right = placeAt(vUv + vec2(uPixel.x, 0.0)) - place;
    vec3 left = place - placeAt(vUv - vec2(uPixel.x, 0.0));
    vec3 up = placeAt(vUv + vec2(0.0, uPixel.y)) - place;
    vec3 down = place - placeAt(vUv - vec2(0.0, uPixel.y));
    vec3 normal = normalize(cross(abs(right.z) < abs(left.z) ? right : left, abs(up.z) < abs(down.z) ? up : down));
    float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
    float radius = 0.42;
    float shade = 0.0;
    for (int i = 0; i < 10; i++) {
      float turn = spin + float(i) * 2.39996;
      float reach = radius * sqrt((float(i) + 0.6) / 10.0);
      vec2 offset = vec2(cos(turn), sin(turn)) * reach * uProjection[0][0] * 0.5 / max(-place.z, 0.4);
      offset.y *= uPixel.y / uPixel.x;
      vec3 other = placeAt(vUv + offset) - place;
      float away = length(other);
      shade += max(0.0, dot(normal, other / max(away, 0.001)) - 0.12) * smoothstep(radius * 1.6, radius * 0.2, away);
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - shade * 0.17, 0.0, 1.0)), 1.0);
  }
`;

const BLUR = /* glsl */ `
  uniform sampler2D tInput; uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec4 sum = texture2D(tInput, vUv) * 0.227;
    sum += (texture2D(tInput, vUv + uStep * 1.385) + texture2D(tInput, vUv - uStep * 1.385)) * 0.316;
    sum += (texture2D(tInput, vUv + uStep * 3.231) + texture2D(tInput, vUv - uStep * 3.231)) * 0.0703;
    gl_FragColor = sum;
  }
`;

const BRIGHT = /* glsl */ `
  uniform sampler2D tInput;
  varying vec2 vUv;
  void main() {
    vec3 colour = texture2D(tInput, vUv).rgb;
    float light = max(colour.r, max(colour.g, colour.b));
    gl_FragColor = vec4(colour * smoothstep(1.05, 2.0, light), 1.0);
  }
`;

const FINAL = /* glsl */ `
  uniform sampler2D tColour; uniform sampler2D tShade; uniform sampler2D tBloom;
  uniform float uBloom; uniform float uAlarm;
  varying vec2 vUv;
  void main() {
    vec3 colour = texture2D(tColour, vUv).rgb;
    float shade = texture2D(tShade, vUv).r;
    colour *= mix(vec3(0.42, 0.36, 0.42), vec3(1.0), shade);
    colour += texture2D(tBloom, vUv).rgb * uBloom;
    vec2 centre = vUv - 0.5;
    float edge = dot(centre, centre);
    colour *= 1.0 - edge * 0.42;
    colour = mix(colour, colour * vec3(1.25, 0.55, 0.5), uAlarm * smoothstep(0.12, 0.5, edge));
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Finishing touches for the High and Ultra settings. */
export class PostEffects {
  constructor(renderer, quality) {
    this.renderer = renderer;
    this.quality = quality;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flatScene = new THREE.Scene().add(this.quad);
    this.flatCamera = new THREE.Camera();

    const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.picture = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.shadeA = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.shadeB = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.bloomA = new THREE.WebGLRenderTarget(4, 4, half);
    this.bloomB = new THREE.WebGLRenderTarget(4, 4, half);

    const material = (fragmentShader, uniforms, toneMapped = false) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, toneMapped, depthTest: false, depthWrite: false });
    this.occlusion = material(OCCLUSION, { tDepth: { value: this.picture.depthTexture }, uPixel: { value: new THREE.Vector2() }, uInverse: { value: new THREE.Matrix4() }, uProjection: { value: new THREE.Matrix4() } });
    this.blur = material(BLUR, { tInput: { value: null }, uStep: { value: new THREE.Vector2() } });
    this.bright = material(BRIGHT, { tInput: { value: this.picture.texture } });
    this.final = material(FINAL, {
      tColour: { value: this.picture.texture }, tShade: { value: this.shadeA.texture }, tBloom: { value: this.bloomA.texture },
      uBloom: { value: quality.effects.bloom ? 0.5 : 0 }, uAlarm: { value: 0 },
    }, true);
  }

  setSize(width, height) {
    this.picture.setSize(width, height);
    const half = [Math.max(1, width >> 1), Math.max(1, height >> 1)];
    const quarter = [Math.max(1, width >> 2), Math.max(1, height >> 2)];
    this.shadeA.setSize(...half);
    this.shadeB.setSize(...half);
    this.bloomA.setSize(...quarter);
    this.bloomB.setSize(...quarter);
    this.occlusion.uniforms.uPixel.value.set(1 / half[0], 1 / half[1]);
  }

  /** Red edges while the boss is on to somebody (0-1). */
  setAlarm(value) { this.final.uniforms.uAlarm.value = value; }

  render(scene, camera) {
    const { renderer } = this;
    renderer.setRenderTarget(this.picture);
    renderer.render(scene, camera);

    this.occlusion.uniforms.uInverse.value.copy(camera.projectionMatrixInverse);
    this.occlusion.uniforms.uProjection.value.copy(camera.projectionMatrix);
    this.#draw(this.occlusion, this.shadeA);
    this.#soften(this.shadeA, this.shadeB, 1);

    if (this.quality.effects.bloom) {
      this.#draw(this.bright, this.bloomA);
      this.#soften(this.bloomA, this.bloomB, 1);
      this.#soften(this.bloomA, this.bloomB, 2.2);
    }
    this.#draw(this.final, null);
  }

  #soften(target, helper, spread) {
    const step = this.blur.uniforms.uStep.value;
    this.blur.uniforms.tInput.value = target.texture;
    step.set(spread / target.width, 0);
    this.#draw(this.blur, helper);
    this.blur.uniforms.tInput.value = helper.texture;
    step.set(0, spread / target.height);
    this.#draw(this.blur, target);
  }

  #draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.flatScene, this.flatCamera);
  }

  dispose() {
    for (const target of [this.picture, this.shadeA, this.shadeB, this.bloomA, this.bloomB]) target.dispose();
    for (const material of [this.occlusion, this.blur, this.bright, this.final]) material.dispose();
    this.quad.geometry.dispose();
  }
}
