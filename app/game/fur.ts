/**
 * Fur on the GPU: each tuft is one instance of a tapered, curved blade.
 * Layers are drawn off screen, then stamped into the 2D canvas so the face can sit between them.
 */
export interface Tuft {
  x: number;
  y: number;
  dx: number;
  dy: number;
  len: number;
  w: number;
  color: string;
  depth: number;
}

export interface Layer {
  data: Float32Array<ArrayBuffer>;
  buffer: WebGLBuffer;
  vao: WebGLVertexArrayObject;
  count: number;
}

const FLOATS = 9;
const STEPS = 5;

const VERTEX = `#version 300 es
in vec2 corner; in vec2 root; in vec2 dir; in vec2 size; in vec3 tint;
uniform mat3 view; uniform vec2 screen; uniform vec2 span; uniform float time; uniform float sway; uniform sampler2D comb;
out vec3 color;
void main() {
  vec2 push = textureLod(comb, root / span, 0.0).rg;
  vec2 bent = normalize(dir + push + vec2(sin(time * 1.3 + root.x * 0.013 + root.y * 0.02) * sway, 0.0) + 1e-5);
  vec2 mid = dir * size.x * 0.45;
  vec2 tip = bent * size.x;
  float v = corner.y;
  vec2 p = 2.0 * v * (1.0 - v) * mid + v * v * tip;
  vec2 along = normalize((1.0 - v) * mid + v * (tip - mid) + 1e-5);
  p += vec2(-along.y, along.x) * corner.x * size.y * (1.0 - v) * (1.0 + 0.8 * v);
  vec2 at = (view * vec3(root + p, 1.0)).xy / screen * 2.0 - 1.0;
  gl_Position = vec4(at.x, -at.y, 0.0, 1.0);
  color = tint;
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in vec3 color; out vec4 pixel;
void main() { pixel = vec4(color, 1.0); }`;

export type Fur = NonNullable<ReturnType<typeof createFur>>;

/** `span` is the size of the area the comb field covers. Returns null without WebGL 2, which leaves him short-haired. */
export function createFur(cols: number, rows: number, span: [number, number]) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Fur shader failed to link", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = { view: uniform("view"), screen: uniform("screen"), time: uniform("time"), sway: uniform("sway") };
  gl.uniform2f(uniform("span"), ...span);

  const strip = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, strip);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: STEPS + 1 }, (_, i) => [-1, i / STEPS, 1, i / STEPS]).flat()), gl.STATIC_DRAW);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);

  function plant(tufts: Tuft[]): Layer {
    const data = new Float32Array(tufts.length * FLOATS);
    tufts.forEach((t, i) => {
      const c = parseInt(t.color.slice(1), 16);
      data.set([t.x, t.y, t.dx, t.dy, t.len, t.w, (c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], i * FLOATS);
    });
    const vao = gl!.createVertexArray();
    const buffer = gl!.createBuffer();
    gl!.bindVertexArray(vao);
    const attribute = (name: string, from: WebGLBuffer, size: number, stride: number, offset: number, divisor: number) => {
      const at = gl!.getAttribLocation(program, name);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, from);
      gl!.enableVertexAttribArray(at);
      gl!.vertexAttribPointer(at, size, gl!.FLOAT, false, stride * 4, offset * 4);
      gl!.vertexAttribDivisor(at, divisor);
    };
    attribute("corner", strip, 2, 2, 0, 0);
    attribute("root", buffer, 2, FLOATS, 0, 1);
    attribute("dir", buffer, 2, FLOATS, 2, 1);
    attribute("size", buffer, 2, FLOATS, 4, 1);
    attribute("tint", buffer, 3, FLOATS, 6, 1);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
    gl!.bufferData(gl!.ARRAY_BUFFER, data, gl!.DYNAMIC_DRAW);
    return { data, buffer, vao, count: tufts.length };
  }

  return {
    plant,

    /** Moves a layer's tufts; only the tail needs this. */
    replant(layer: Layer, i: number, x: number, y: number, dx: number, dy: number) {
      const at = i * FLOATS;
      layer.data[at] = x;
      layer.data[at + 1] = y;
      layer.data[at + 2] = dx;
      layer.data[at + 3] = dy;
    },
    commit(layer: Layer) {
      gl.bindBuffer(gl.ARRAY_BUFFER, layer.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, layer.data);
    },

    resize(width: number, height: number) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(u.screen, width, height);
    },

    comb(field: Float32Array) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, cols, rows, 0, gl.RG, gl.FLOAT, field);
    },

    /** Draws one layer into `ctx`, using whatever transform and clip it currently has. */
    draw(ctx: CanvasRenderingContext2D, layer: Layer, time: number, sway: number) {
      const m = ctx.getTransform();
      gl.uniformMatrix3fv(u.view, false, [m.a, m.b, 0, m.c, m.d, 0, m.e, m.f, 1]);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.sway, sway);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindVertexArray(layer.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2, layer.count);
      ctx.save();
      ctx.resetTransform();
      ctx.drawImage(canvas, 0, 0);
      ctx.restore();
    },

    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
