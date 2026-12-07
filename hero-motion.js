(() => {
  const cover = document.querySelector('.hero-photo');
  if (!cover) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-motion-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  const program = gl.createProgram();
  try {
    gl.attachShader(program, compile(gl.VERTEX_SHADER, `
      attribute vec2 position;
      varying mediump vec2 screenUV;
      void main() {
        screenUV = vec2(position.x + 1.0, 1.0 - position.y) * 0.5;
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      varying mediump vec2 screenUV;
      uniform vec2 crop;
      uniform vec2 focal;
      uniform float time;
      uniform sampler2D photo;

      float feather(vec2 p, vec2 center, vec2 radius) {
        return 1.0 - smoothstep(0.26, 1.0, length((p - center) / radius));
      }

      vec2 paper(vec2 p, vec2 center, vec2 radius, float phase, float strength) {
        vec2 local = (p - center) / radius;
        float flutter = sin(time * 2.15 + phase + local.x * 2.6);
        float drift = sin(time * 1.18 + phase);
        return feather(p, center, radius) * strength *
          vec2(drift + 0.48 * local.y * flutter, flutter * 0.85 + drift * 0.45);
      }

      void main() {
        vec2 p = screenUV * crop + (1.0 - crop) * focal;
        vec2 wind = paper(p, vec2(0.639,0.151), vec2(0.051,0.068), 0.3, 0.011);
        wind += paper(p, vec2(0.733,0.204), vec2(0.047,0.065), 1.4, 0.009);
        wind += paper(p, vec2(0.662,0.310), vec2(0.078,0.069), 2.2, 0.010);
        wind += paper(p, vec2(0.401,0.460), vec2(0.073,0.089), 3.6, 0.011);
        wind += paper(p, vec2(0.818,0.785), vec2(0.139,0.159), 4.9, 0.013);
        wind += paper(p, vec2(0.512,0.807), vec2(0.105,0.101), 5.5, 0.011);

        // The coat is anchored at the shoulders. The loose hem moves last.
        float coat = feather(p, vec2(0.342,0.766), vec2(0.129,0.109));
        float fold = sin(time * 1.04 - p.x * 17.0 + p.y * 3.0);
        wind += coat * vec2(0.009 * fold, 0.018 * fold);

        // Keep the face still and give the windward crown a small, quick response.
        float hair = feather(p, vec2(0.507,0.272), vec2(0.054,0.052));
        float strands = sin(time * 3.1 + p.x * 64.0);
        wind += hair * vec2(0.0038 * strands, 0.0047 * sin(time * 2.6 + p.x * 48.0));
        gl_FragColor = texture2D(photo, p + wind);
      }
    `));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  } catch {
    return;
  }

  const image = new Image();
  image.onload = () => {
    gl.useProgram(program);
    const vertices = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(gl.getUniformLocation(program, 'photo'), 0);
    const crop = gl.getUniformLocation(program, 'crop');
    const focal = gl.getUniformLocation(program, 'focal');
    const time = gl.getUniformLocation(program, 'time');
    let inView = false;
    let frame = 0;

    function draw(now) {
      frame = 0;
      if (!inView || document.hidden || reducedMotion.matches || gl.isContextLost()) return;
      const width = cover.clientWidth;
      const height = cover.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(devicePixelRatio || 1, 1440 / width, 1000 / height);
      const targetWidth = Math.round(width * ratio);
      const targetHeight = Math.round(height * ratio);
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        gl.viewport(0, 0, targetWidth, targetHeight);
        const aspect = (width / height) / (image.width / image.height);
        gl.uniform2f(crop, Math.min(1, aspect), Math.min(1, 1 / aspect));
        gl.uniform2f(focal, innerWidth <= 760 ? 0.60 : 0.50, innerWidth <= 760 ? 0.50 : 0.48);
      }
      gl.uniform1f(time, (now % 600000) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      canvas.hidden = false;
      frame = requestAnimationFrame(draw);
    }

    function update() {
      if (reducedMotion.matches) canvas.hidden = true;
      if (inView && !document.hidden && !reducedMotion.matches && !frame) {
        frame = requestAnimationFrame(draw);
      }
    }

    canvas.hidden = true;
    cover.append(canvas);
    canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        update();
      }).observe(cover.closest('.hero'));
    } else {
      inView = true;
      update();
    }
    document.addEventListener('visibilitychange', update);
    reducedMotion.addEventListener('change', update);
  };
  image.src = new URL('./hero-policy.png', document.currentScript.src);
})();
