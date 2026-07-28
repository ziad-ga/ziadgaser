<script lang="ts">
  // A travelling scanline plus a phosphor grid, composited over the page.
  //
  // Two fixes over the reference implementation:
  //   1. It sat at `z-index: -1`, behind every element, so the effect was
  //      invisible. It now sits above content (below the terminal) and
  //      blends with `screen` — see `crt-overlay` in retro.css for why the
  //      blend mode is what makes a high z-index safe here.
  //   2. The render loop ran forever, even in a hidden tab and even for
  //      visitors who asked for reduced motion. It now parks itself.
  import { onMount } from 'svelte';

  let canvas: HTMLCanvasElement;

  const VERTEX_SHADER = `
    attribute vec2 a_position;
    varying vec2 v_uv;
    void main() {
      v_uv = a_position * 0.5 + 0.5;
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  const FRAGMENT_SHADER = `
    precision mediump float;
    uniform float u_time;
    uniform vec2 u_resolution;
    uniform vec3 u_phosphor;
    varying vec2 v_uv;

    void main() {
      vec2 uv = v_uv;

      // Near-black base. Under screen blending this contributes almost
      // nothing, which is what keeps the page underneath readable.
      vec3 color = vec3(0.005, 0.015, 0.005);

      // One thin line sweeping top to bottom.
      float scanPos = mod(u_time * 0.1, 1.0);
      float line = smoothstep(0.002, 0.0, abs(uv.y - (1.0 - scanPos)));

      // Fixed-pitch phosphor stripes.
      float grid = sin(uv.y * u_resolution.y * 1.5) * 0.05;

      color += line * u_phosphor * 0.4;
      color += grid * u_phosphor * 0.2;

      gl_FragColor = vec4(color, 1.0);
    }
  `;

  function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
    const shader = gl.createShader(type);

    if (!shader) {
      return null;
    }

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('[crt] shader failed to compile', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }

    return shader;
  }

  /** Reads the live phosphor colour from the theme so the overlay tracks
   *  the palette instead of hardcoding the reference's lime. */
  function phosphorColor(): Float32Array {
    const raw = getComputedStyle(canvas).getPropertyValue('--glow-primary-rgb').trim();
    const parts = raw.split(/[\s,]+/).map(Number);

    if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
      return new Float32Array([0.75, 1, 0]);
    }

    return new Float32Array([parts[0] / 255, parts[1] / 255, parts[2] / 255]);
  }

  onMount(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });

    // No WebGL (or a blocked context) simply means no scanline — the view
    // is fully legible without it.
    if (!gl) {
      return;
    }

    const program = gl.createProgram();
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);

    if (!program || !vertex || !fragment) {
      return;
    }

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('[crt] program failed to link', gl.getProgramInfoLog(program));
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const position = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const timeUniform = gl.getUniformLocation(program, 'u_time');
    const resolutionUniform = gl.getUniformLocation(program, 'u_resolution');
    const phosphorUniform = gl.getUniformLocation(program, 'u_phosphor');

    // Capped at 2x: the overlay is a soft effect, so a 3x buffer costs
    // fill rate for no visible gain.
    const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

    function resize(): void {
      const width = Math.floor(window.innerWidth * dpr());
      const height = Math.floor(window.innerHeight * dpr());

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl!.viewport(0, 0, width, height);
      }
    }

    function draw(elapsed: number): void {
      gl!.uniform1f(timeUniform, elapsed * 0.001);
      gl!.uniform2f(resolutionUniform, canvas.width, canvas.height);
      gl!.uniform3fv(phosphorUniform, phosphorColor());
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    }

    let frame = 0;

    function loop(elapsed: number): void {
      resize();
      draw(elapsed);
      frame = requestAnimationFrame(loop);
    }

    function stop(): void {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }

    // Reduced motion keeps the phosphor grid and vignette but drops the
    // sweep — one static frame rather than a loop nobody asked for.
    function renderStaticFrame(): void {
      resize();
      draw(0);
    }

    function syncActivity(): void {
      if (reduceMotion.matches) {
        stop();
        renderStaticFrame();
        return;
      }

      if (document.hidden) {
        stop();
        return;
      }

      if (!frame) {
        frame = requestAnimationFrame(loop);
      }
    }

    function handleResize(): void {
      if (!frame) {
        renderStaticFrame();
      }
    }

    document.addEventListener('visibilitychange', syncActivity);
    reduceMotion.addEventListener('change', syncActivity);
    window.addEventListener('resize', handleResize);

    syncActivity();

    return () => {
      stop();
      document.removeEventListener('visibilitychange', syncActivity);
      reduceMotion.removeEventListener('change', syncActivity);
      window.removeEventListener('resize', handleResize);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  });
</script>

<canvas bind:this={canvas} class="crt-overlay h-full w-full" aria-hidden="true"></canvas>
<div class="crt-vignette" aria-hidden="true"></div>
