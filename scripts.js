/* rAIn Consulting — scripts.js */

// A reload always starts at the top of the page
(function () {
  var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var reload = nav ? nav.type === 'reload' : (performance.navigation && performance.navigation.type === 1);
  if ('scrollRestoration' in history) history.scrollRestoration = reload ? 'manual' : 'auto';
  if (reload) {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo(0, 0);
    window.addEventListener('load', function () { window.scrollTo(0, 0); });
  }
})();

document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOBILE = () => window.innerWidth <= 960;

  /* ---- Footer year ---- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---- Headline: split into lines that rise once fonts are in ---- */
  document.querySelectorAll('.hero h1').forEach(h1 => {
    if (h1.querySelector('.line')) return;
    const parts = h1.innerHTML.split(/<br\s*\/?>/i);
    h1.innerHTML = parts.map((p, i) => `<span class="line" style="--i:${i}"><span>${p.trim()}</span></span>`).join('');
  });
  const ready = () => requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add('is-ready'); setTimeout(() => root.classList.add('lines-done'), 1700); }));
  (window.__fontsReady || Promise.resolve()).then(ready, ready);

  /* ---- Scene: Pacific Northwest ridgelines at night, a glow on the horizon, rain on still water ---- */
  const VERT = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const DROP = `precision highp float;uniform sampler2D t;uniform vec2 c;uniform float r,s;varying vec2 vUv;
    void main(){vec4 i=texture2D(t,vUv);float d=max(0.,1.-length(c-vUv)/r);d=.5-cos(d*3.14159265)*.5;i.r+=d*s;gl_FragColor=i;}`;
  const STEP = `precision highp float;uniform sampler2D t;uniform vec2 d;varying vec2 vUv;
    void main(){vec4 i=texture2D(t,vUv);vec2 dx=vec2(d.x,0.),dy=vec2(0.,d.y);
    float a=(texture2D(t,vUv-dx).r+texture2D(t,vUv-dy).r+texture2D(t,vUv+dx).r+texture2D(t,vUv+dy).r)*.25;
    i.g+=(a-i.r)*2.;i.g*=.974;i.r+=i.g;
    vec2 e=min(vUv,1.-vUv);i.r*=smoothstep(0.,.03,min(e.x,e.y));gl_FragColor=i;}`;
  const VIEW = `precision highp float;
    uniform sampler2D uSim;uniform vec2 uRes;uniform float uTime,uHorizon,uGlowX,uSeed,uSim0,uShade,uLift,uFloor;
    varying vec2 vUv;
    const vec3 NIGHT=vec3(.048,.102,.098),TIDE=vec3(.055,.2,.265),AMBER=vec3(.98,.64,.3);
    float h1(float n){return fract(sin(n)*43758.5453);}
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
    float f1(float x){return n1(x)*.5+n1(x*2.03+7.)*.25+n1(x*4.01+13.)*.125+n1(x*8.1+3.)*.0625;}
    float f2(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n2(p);p=p*2.02+vec2(3.1,1.7);a*=.5;}return v;}
    vec3 scene(vec2 p,float asp){
      float y=p.y-uHorizon;
      vec3 col=mix(TIDE*1.1,NIGHT*.7,smoothstep(0.,.55,y));
      vec2 g=vec2(uGlowX*asp,uHorizon);
      vec2 d=(p-g)*vec2(.62,1.7);
      float glow=exp(-dot(d,d)*6.);
      float halo=exp(-dot(d,d)*1.4);
      col+=(AMBER*glow*.8+vec3(1.,.5,.22)*halo*.07+vec3(1.,.9,.7)*exp(-dot(d,d)*40.)*.35)*uLift;
      col+=AMBER*.16*exp(-y*16.)*exp(-pow((p.x-g.x)*.7,2.))*uLift;
      float fog=f2(vec2(p.x*1.1+uTime*.018,y*4.5-uTime*.008)+uSeed);
      float cloud=f2(vec2(p.x*.7-uTime*.01,y*2.2)+uSeed*2.+9.);
      col+=(TIDE*.6+AMBER*halo*.18)*fog*smoothstep(.55,0.,y)*.55;
      col*=mix(1.,.72,smoothstep(.35,.75,cloud)*smoothstep(.05,.5,y));
      for(int i=0;i<3;i++){
        float fi=float(i);
        float h=(.085-fi*.03)+(.085-fi*.016)*f1(p.x*(1.1+fi*.9)+uSeed*(fi+1.)*3.7+fi*11.);
        if(i>0){h+=(.011+.007*fi)*abs(fract(p.x*(34.+fi*20.)+n1(p.x*9.)*1.5)-.5)*2.*(.35+n1(p.x*(13.+fi*5.)+fi));}
        float m=smoothstep(h+.0022,h-.0012,y);
        vec3 rc=mix(col,NIGHT*(.62-.2*fi),.5+.24*fi)+AMBER*halo*.018*(2.-fi);
        col=mix(col,rc,m);
        col+=(TIDE*.6+AMBER*glow*.25)*.16*exp(-max(y,0.)*(28.+fi*18.))*(.6+fog)*(1.-fi*.25);
      }
      return col;
    }
    void main(){
      vec2 uv=vUv;float asp=uRes.x/uRes.y;vec2 p=vec2(uv.x*asp,uv.y);vec3 col;
      if(uv.y>=uHorizon){col=scene(p,asp);}
      else{
        float d=(uHorizon-uv.y)/uHorizon;
        float z=1./max(d,.02);
        vec2 w=vec2((uv.x-.5)*asp*z,z);
        float t=uTime;
        vec2 n=(vec2(n2(w*vec2(7.,24.)+vec2(t*.1,t*.18)),n2(w*vec2(7.,24.)+vec2(5.2-t*.08,1.3+t*.15)))-.5)*.06;
        if(uSim0>.5){
          vec2 s=vec2(w.x/8.+.5,(w.y-1.)/8.);
          if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.){
            float e=1./512.;
            float hx=texture2D(uSim,s+vec2(e,0.)).r-texture2D(uSim,s-vec2(e,0.)).r;
            float hz=texture2D(uSim,s+vec2(0.,e)).r-texture2D(uSim,s-vec2(0.,e)).r;
            n+=vec2(hx,hz)*20.*smoothstep(9.,3.5,z);
          }
        }
        vec2 rp=vec2(p.x+n.x*.06*(.25+d),uHorizon+(uHorizon-uv.y)+n.y*.07*(.04+d));
        rp.y=max(rp.y,uHorizon+.0006);
        vec3 refl=scene(rp,asp);
        col=mix(vec3(.04,.078,.058),refl,mix(.9,.5,d));
        float gl=exp(-pow((p.x-uGlowX*asp)/(.16+d*.6),2.));
        col+=AMBER*pow(max(0.,n.y*1.3-abs(n.x)*.2),1.3)*(gl*1.05+.05)*uLift;
        col+=vec3(.55,.8,.82)*pow(max(0.,-n.y),1.6)*.1;
        col*=mix(1.,.6,d*d);
        col+=TIDE*.25*exp(-d*60.);
      }
      col*=mix(1.-uShade,1.,smoothstep(0.,.62,uv.x+ (uv.y-.5)*.1));
      col*=mix(1.-uFloor,1.,smoothstep(0.,.55,uv.y));
      vec2 v=uv-.5;col*=1.-dot(v,v)*.55;
      col+=(h2(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022;
      gl_FragColor=vec4(col,1.);
    }`;

  // A real photograph: still water below the shoreline takes the same rain and pointer ripples
  const PHOTO = `precision highp float;
    uniform sampler2D uSim,uImg;uniform vec2 uRes;uniform vec4 uMap;uniform float uTime,uHorizon,uSim0,uShade,uFloor,uReady;
    varying vec2 vUv;
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
    vec3 img(vec2 s){return texture2D(uImg,uMap.xy+clamp(s,0.,1.)*uMap.zw).rgb;}
    void main(){
      vec2 uv=vUv;float asp=uRes.x/uRes.y;vec3 col;
      if(uv.y>=uHorizon){col=img(uv);}
      else{
        float d=(uHorizon-uv.y)/uHorizon;
        float z=1./max(d,.02);
        vec2 w=vec2((uv.x-.5)*asp*z,z);
        float t=uTime;
        vec2 n=(vec2(n2(w*vec2(7.,24.)+vec2(t*.1,t*.18)),n2(w*vec2(7.,24.)+vec2(5.2-t*.08,1.3+t*.15)))-.5)*.05;
        if(uSim0>.5){
          vec2 s=vec2(w.x/8.+.5,(w.y-1.)/8.);
          if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.){
            float e=1./512.;
            float hx=texture2D(uSim,s+vec2(e,0.)).r-texture2D(uSim,s-vec2(e,0.)).r;
            float hz=texture2D(uSim,s+vec2(0.,e)).r-texture2D(uSim,s-vec2(0.,e)).r;
            n+=vec2(hx,hz)*20.*smoothstep(9.,3.5,z);
          }
        }
        vec2 q=uv+vec2(n.x*.012,n.y*.016)*(.3+d);
        q.y=min(q.y,uHorizon-.002);
        col=img(q);
        col+=vec3(1.,.82,.58)*pow(max(0.,n.y*1.4-abs(n.x)*.2),1.4)*.32;
        col*=1.-max(0.,-n.y)*.35;
      }
      col=mix(vec3(.043,.063,.047),col,uReady);
      col*=mix(1.-uShade,1.,smoothstep(0.,.7,uv.x+(uv.y-.5)*.1));
      col*=mix(1.-uFloor,1.,smoothstep(0.,.6,uv.y));
      vec2 v=uv-.5;col*=1.-dot(v,v)*.5;
      col+=(h2(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.016;
      gl_FragColor=vec4(col,1.);
    }`;

  function Scene(host, o) {
    const canvas = document.createElement('canvas');
    canvas.className = 'scene';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const prog = fs => {
      const v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, fs); if (!v || !f) return null;
      const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    const view = prog(o.photo ? PHOTO : VIEW); if (!view) return false;
    let photo = null;
    if (o.photo) {
      photo = { tex: gl.createTexture(), w: 1920, h: 992, ready: 0 };
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, photo.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([11, 16, 12, 255]));
      const im = new Image();
      im.onload = () => {
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, photo.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        ['TEXTURE_MIN_FILTER', 'TEXTURE_MAG_FILTER'].forEach(k => gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.LINEAR));
        ['TEXTURE_WRAP_S', 'TEXTURE_WRAP_T'].forEach(k => gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.CLAMP_TO_EDGE));
        photo.w = im.naturalWidth; photo.h = im.naturalHeight; photo.ready = 1;
        resize();
        requestAnimationFrame(() => canvas.classList.add('is-live'));
      };
      im.src = o.photo;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // ripple simulation needs a float render target; without one the water still shimmers
    const N = 512; let sim = null;
    (function () {
      const drop = prog(DROP), step = prog(STEP); if (!drop || !step) return;
      const tries = [];
      if (gl.getExtension('OES_texture_float')) tries.push([gl.FLOAT, !!gl.getExtension('OES_texture_float_linear')]);
      const hf = gl.getExtension('OES_texture_half_float');
      if (hf) tries.push([hf.HALF_FLOAT_OES, !!gl.getExtension('OES_texture_half_float_linear')]);
      gl.getExtension('WEBGL_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float');
      for (const [type, linear] of tries) {
        const make = () => {
          const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
          const f = linear ? gl.LINEAR : gl.NEAREST;
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, type, null);
          const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
          const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          return ok ? { t, fb } : null;
        };
        const a = make(), b = a && make();
        if (a && b) { sim = { drop, step, a, b }; break; }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    })();
    const pass = (pr, src, dst) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, N, N);
      gl.useProgram(pr.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(pr.u.t, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const swap = () => { const t = sim.a; sim.a = sim.b; sim.b = t; };
    let w = 1, h = 1, horizon = .6;
    // a point on screen (0..1, y up) to its place on the water
    function toWater(sx, sy) {
      const d = (horizon - sy) / horizon; if (d <= .03) return null;
      const z = 1 / d, x = (sx - .5) * (w / h) * z;
      const u = x / 8 + .5, v = (z - 1) / 8;
      return (u > .01 && u < .99 && v >= 0 && v < .99) ? [u, v] : null;
    }
    function addDrop(sx, sy, radius, strength) {
      if (!sim) return; const c = toWater(sx, sy); if (!c) return;
      gl.useProgram(sim.drop.p); gl.uniform2f(sim.drop.u.c, c[0], c[1]); gl.uniform1f(sim.drop.u.r, radius); gl.uniform1f(sim.drop.u.s, strength);
      pass(sim.drop, sim.a, sim.b); swap();
    }
    function resize() {
      const r = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, r.width * r.height > 1.6e6 ? 1 : 1.5);
      w = Math.max(1, Math.round(r.width * dpr)); h = Math.max(1, Math.round(r.height * dpr));
      canvas.width = w; canvas.height = h;
      horizon = (r.width < 700 ? o.horizonNarrow : o.horizon);
      if (photo) {
        const A = w / h, I = photo.w / photo.h;
        const z = o.zoom || 1, zw = (A > I ? [1, I / A] : [A / I, 1]).map(v => v / z);
        const x0 = Math.min(Math.max(o.fx - zw[0] / 2, 0), 1 - zw[0]);
        const y0 = Math.min(Math.max(o.fy - zw[1] / 2, 0), 1 - zw[1]);
        photo.map = [x0, y0, zw[0], zw[1]];
        horizon = Math.min(.95, Math.max(.05, (o.water - y0) / zw[1]));
      }
      if (!running) render(clock);
    }
    let running = false, raf = 0, last = 0, clock = o.seed * 10, acc = 0;
    function render(t) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
      gl.useProgram(view.p);
      if (sim) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sim.a.t); gl.uniform1i(view.u.uSim, 0); }
      gl.uniform2f(view.u.uRes, w, h); gl.uniform1f(view.u.uTime, t); gl.uniform1f(view.u.uHorizon, horizon);
      if (photo) {
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, photo.tex); gl.uniform1i(view.u.uImg, 1);
        const m = photo.map || [0, 0, 1, 1];
        gl.uniform4f(view.u.uMap, m[0], m[1], m[2], m[3]); gl.uniform1f(view.u.uReady, photo.ready);
        gl.uniform1f(view.u.uSim0, sim ? 1 : 0);
        gl.uniform1f(view.u.uShade, w < h ? .2 : o.shade); gl.uniform1f(view.u.uFloor, w < h ? .7 : o.floor);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return;
      }
      gl.uniform1f(view.u.uGlowX, w < h ? .62 : o.glowX); gl.uniform1f(view.u.uSeed, o.seed); gl.uniform1f(view.u.uSim0, sim ? 1 : 0);
      gl.uniform1f(view.u.uShade, w < h ? 0 : o.shade); gl.uniform1f(view.u.uLift, w < h ? o.lift * .7 : o.lift); gl.uniform1f(view.u.uFloor, w < h ? .62 : .22);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function frame(now) {
      const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; clock += dt;
      if (sim) {
        acc += dt * o.rain;
        while (acc > 1) { acc -= 1; const sy = horizon * (1 - Math.pow(Math.random(), 1.6) * .97); addDrop(Math.random(), sy, .006 + Math.random() * .006, .06 + Math.random() * .07); }
        gl.useProgram(sim.step.p); gl.uniform2f(sim.step.u.d, 1 / N, 1 / N);
        pass(sim.step, sim.a, sim.b); swap();
      }
      render(clock);
      raf = requestAnimationFrame(frame);
    }
    const start = () => { if (running || reduced) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
    const stop = () => { running = false; cancelAnimationFrame(raf); };
    host.prepend(canvas); host.classList.add('has-scene');
    new ResizeObserver(resize).observe(host);
    let seen = false;
    new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; (seen && !document.hidden) ? start() : stop(); })).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden || !seen) ? stop() : start());
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); host.classList.remove('has-scene'); canvas.classList.remove('is-live'); });
    // the pointer leaves a wake on the water
    let lx = -1, ly = -1;
    host.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect(), sx = (e.clientX - r.left) / r.width, sy = 1 - (e.clientY - r.top) / r.height;
      if (Math.hypot(sx - lx, sy - ly) < .006) return; lx = sx; ly = sy;
      addDrop(sx, sy, .011, .03);
    });
    host.addEventListener('pointerdown', e => {
      const r = host.getBoundingClientRect();
      addDrop((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, .022, .2);
    });
    return true;
  }

  /* ---- Rain falling in front of the scene ---- */
  function Rain(host, density) {
    const canvas = document.createElement('canvas');
    canvas.className = 'rain';
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, drops = [], raf = 0, running = false, last = 0, seen = false;
    let wind = 0.12, windTarget = 0.12;
    const LAYERS = [
      { speed: 520, len: 12, alpha: .09, width: 1 },
      { speed: 820, len: 22, alpha: .15, width: 1 },
      { speed: 1250, len: 40, alpha: .24, width: 1.25 }
    ];
    function resize() {
      const r = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(380, Math.round(w * h / 5600 * density));
      drops = Array.from({ length: count }, () => {
        const r = Math.random();
        return { x: Math.random() * (w + 400) - 200, y: Math.random() * h, l: r < .5 ? 0 : r < .85 ? 1 : 2, j: .75 + Math.random() * .5 };
      });
      if (!running) draw(0);
    }
    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      wind += (windTarget - wind) * Math.min(1, dt * 2.5);
      for (let li = 0; li < 3; li++) {
        const L = LAYERS[li];
        ctx.beginPath(); ctx.lineWidth = L.width; ctx.strokeStyle = `rgba(214, 232, 230, ${L.alpha})`;
        for (const d of drops) {
          if (d.l !== li) continue;
          const v = L.speed * d.j;
          d.y += v * dt; d.x += v * wind * dt;
          if (d.y > h + 40) { d.y = -40 - Math.random() * 80; d.x = Math.random() * (w + 400) - 200; }
          const len = L.len * d.j;
          ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - len * wind, d.y - len);
        }
        ctx.stroke();
      }
    }
    function frame(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; draw(dt); raf = requestAnimationFrame(frame); }
    const start = () => { if (running || reduced) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
    const stop = () => { running = false; cancelAnimationFrame(raf); };
    new ResizeObserver(resize).observe(host);
    new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; (seen && !document.hidden) ? start() : stop(); })).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden || !seen) ? stop() : start());
    host.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = host.getBoundingClientRect();
      windTarget = ((e.clientX - r.left) / r.width - .5) * .8;
    });
    host.addEventListener('pointerleave', () => { windTarget = .12; });
  }
  if ('ResizeObserver' in window && 'IntersectionObserver' in window) {
    document.querySelectorAll('.hero').forEach(el => {
      const opts = el.dataset.photo
        ? { photo: (el.dataset.photoM && window.matchMedia('(max-width: 700px)').matches) ? el.dataset.photoM : el.dataset.photo, zoom: +(el.dataset.zoom || 1), water: +(el.dataset.water || .4), fx: +(el.dataset.fx || .5), fy: +(el.dataset.fy || .5), shade: .38, floor: .5, horizon: .4, horizonNarrow: .4, seed: .37, rain: 2.5 }
        : { horizon: .6, horizonNarrow: .7, glowX: .72, seed: .37, shade: .42, lift: 1, rain: 5 };
      try { Scene(el, opts); } catch (e) {}
      Rain(el, el.dataset.photo ? .4 : .8);
    });
    document.querySelectorAll('.cta-band').forEach(el => Rain(el, .45));
  }

  /* ---- Header: clear at the very top of a page, solid everywhere else ---- */
  const header = document.querySelector('.site-header');
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  let lastY = window.scrollY, ticking = false;
  function onScroll() {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.setProperty('--progress', max > 0 ? Math.min(1, y / max) : 0);
    if (header) header.classList.toggle('is-solid', y > 8);
    lastY = y; ticking = false;
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---- Mobile nav toggle ---- */
  const toggle = document.querySelector('.nav-toggle');
  const menu   = document.querySelector('.menu');
  function closeMenu() {
    menu.classList.remove('open');
    toggle.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    root.classList.remove('menu-locked');
  }
  if (toggle && menu) {
    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      toggle.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open);
      root.classList.toggle('menu-locked', open);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) closeMenu(); });
    menu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => { if (MOBILE()) closeMenu(); });
    });
    window.addEventListener('resize', () => { if (!MOBILE() && menu.classList.contains('open')) closeMenu(); });
  }

  /* ---- Dropdown menus ---- */
  const dropdowns = document.querySelectorAll('.menu-dropdown');
  // The open menu shows each page's own header photo
  const MENU_PHOTO = {
    'ai.html': 'photo-1506905925346-21bda4d32df4', 'supply-chain.html': 'photo-1462275646964-a0e3386b89fa',
    'project-management.html': 'photo-1519681393784-d120267933ba', 'strategy-operations.html': 'photo-1516912481808-3406841bd33c',
    'technology.html': 'photo-1470770841072-f978cf4d019e', 'footwear-apparel.html': 'photo-1441974231531-c6227db76b6e',
    'success-stories.html': 'photo-1501854140801-50d01698950b', 'meet-the-team.html': 'photo-1464822759023-fed622ff2c3b',
    'our-mission.html': 'photo-1526772662000-3f88f10405ff'
  };
  const scrim = document.createElement('div');
  scrim.className = 'menu-scrim';
  const pageHero = document.querySelector('.page-hero');
  if (header && dropdowns.length) {
    const sheet = document.createElement('div');
    sheet.className = 'menu-sheet';
    sheet.setAttribute('aria-hidden', 'true');
    header.appendChild(sheet);
    header.after(scrim);
    const label = dropdowns[0].querySelector('.menu-link');
    const place = () => header.style.setProperty('--menu-x', label.getBoundingClientRect().left + parseFloat(getComputedStyle(label).paddingLeft) + 'px');
    place();
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);

    const all = [];
    dropdowns.forEach(dd => {
      const sets = [...dd.querySelectorAll('.dropdown a')].map(a => {
        const page = (a.getAttribute('href') || '').split('#')[0].replace('/', '');
        const i = document.createElement('i');
        sheet.appendChild(i);
        const s = { a, i, src: MENU_PHOTO[page] };
        all.push(s);
        const show = () => all.forEach(o => { o.a.classList.toggle('is-shown', o === s); o.i.classList.toggle('is-shown', o === s); });
        a.addEventListener('mouseenter', show);
        a.addEventListener('focus', show);
        // The open photo becomes the next page's header
        a.addEventListener('click', () => { if (MOBILE()) return; if (pageHero) pageHero.style.viewTransitionName = 'none'; sheet.style.viewTransitionName = 'page-photo'; });
        return { show };
      });
      dd.showFirst = () => sets[0] && sets[0].show();
    });
    // Photos load the first time someone reaches for the menu, not with the page
    const load = () => { if (!MOBILE()) all.forEach(s => { if (s.src && !s.i.style.backgroundImage) s.i.style.backgroundImage = `url("assets/photos/${s.src}.webp")`; }); };
    ['mouseenter', 'focusin', 'touchstart'].forEach(ev => menu && menu.addEventListener(ev, load, { passive: true }));
    window.addEventListener('pageshow', e => { if (e.persisted) { sheet.style.viewTransitionName = ''; dropdowns.forEach(d => setOpen(d, false)); } });
  }
  // Only an arriving page shares its header photo; leaving by any other link is a plain fade
  if (pageHero) window.addEventListener('load', () => setTimeout(() => { pageHero.style.viewTransitionName = 'none'; }, 900));
  const setOpen = (dd, open) => {
    dd.classList.toggle('open', open);
    const c = dd.querySelector('.menu-caret');
    if (c) c.setAttribute('aria-expanded', open ? 'true' : 'false');
    const list = dd.querySelector('.dropdown');
    if (open && list) { dd.showFirst && dd.showFirst(); dd.style.setProperty('--open-h', list.scrollHeight + 24 + 'px'); }
    const any = !MOBILE() && [...dropdowns].some(d => d.classList.contains('open'));
    if (header) header.classList.toggle('menu-on', any);
    scrim.classList.toggle('is-on', any);
  };
  let openTimer = null;
  dropdowns.forEach(dd => {
    const caret = dd.querySelector('.menu-caret');
    if (!caret) return;
    let closeTimer = null;
    dd.addEventListener('mouseenter', () => {
      if (MOBILE()) return;
      clearTimeout(closeTimer);
      clearTimeout(openTimer);
      if (dd.classList.contains('open')) return;
      openTimer = setTimeout(() => {
        setOpen(dd, true);
        dropdowns.forEach(o => { if (o !== dd) setOpen(o, false); });
      }, 90);
    });
    dd.addEventListener('mouseleave', () => {
      if (MOBILE()) return;
      clearTimeout(closeTimer);
      clearTimeout(openTimer);
      closeTimer = setTimeout(() => setOpen(dd, false), 220);
    });
    // Mobile: tapping the label opens the submenu instead of leaving the page
    const label = dd.querySelector('.menu-link');
    if (label) label.addEventListener('click', e => {
      if (MOBILE()) { e.preventDefault(); e.stopImmediatePropagation(); caret.click(); }
    }, true);
    caret.addEventListener('click', e => {
      e.stopPropagation();
      const isOpen = dd.classList.contains('open');
      dropdowns.forEach(o => { if (o !== dd) setOpen(o, false); });
      setOpen(dd, !isOpen);
    });
    document.addEventListener('click', e => { if (!MOBILE() || !menu || !menu.contains(e.target)) setOpen(dd, false); });
    dd.addEventListener('keydown', e => { if (e.key === 'Escape') { setOpen(dd, false); caret.focus(); } });
  });

  /* ---- Jumps to a section: its content always lands the same distance below the header ---- */
  const jumpTop = el => {
    const gap = MOBILE() ? 28 : 44;
    const bar = header ? header.offsetHeight : 0;
    const y = el.getBoundingClientRect().top + window.scrollY + parseFloat(getComputedStyle(el).paddingTop) - bar - gap;
    return Math.max(0, Math.round(Math.min(y, root.scrollHeight - window.innerHeight)));
  };
  let stopJump = () => {};
  function jumpTo(el, instant) {
    stopJump();
    const settle = () => { const t = jumpTop(el); if (Math.abs(t - window.scrollY) > 1) window.scrollTo({ top: t, behavior: 'instant' }); };
    const timers = [], ac = new AbortController();
    stopJump = () => { timers.forEach(clearTimeout); ac.abort(); };
    // Anyone who starts scrolling takes over at once
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(ev => window.addEventListener(ev, () => stopJump(), { passive: true, signal: ac.signal }));
    if (instant || reduced) {
      // Fonts and photos can still move the page just after it opens, so hold the spot until they are in
      settle();
      [60, 200, 450, 900].forEach(t => timers.push(setTimeout(settle, t)));
      window.addEventListener('load', settle, { signal: ac.signal });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!ac.signal.aborted) settle(); });
      timers.push(setTimeout(() => stopJump(), 2500));
    } else {
      window.scrollTo({ top: jumpTop(el), behavior: 'smooth' });
      let last = -1;
      const watch = () => { const y = window.scrollY; if (y === last) { settle(); stopJump(); return; } last = y; timers.push(setTimeout(watch, 120)); };
      timers.push(setTimeout(watch, 200));
    }
  }
  const pathOf = p => p.replace(/index\.html$/, '');
  document.querySelectorAll('a[href*="#"]').forEach(a => {
    a.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      const u = new URL(a.href, location.href);
      const el = u.hash.length > 1 && document.getElementById(u.hash.slice(1));
      if (!el || u.origin !== location.origin || pathOf(u.pathname) !== pathOf(location.pathname)) return;
      if (u.hash === '#main') return;
      e.preventDefault();
      dropdowns.forEach(d => setOpen(d, false));
      if (location.hash !== u.hash) history.pushState(null, '', u.hash);
      jumpTo(el, false);
    });
  });
  if (location.hash.length > 1) {
    const el = document.getElementById(location.hash.slice(1));
    if (el && location.hash !== '#main' && !(performance.getEntriesByType('navigation')[0] || {}).type?.startsWith('back')) jumpTo(el, true);
  }

  /* ---- Thank-you message after form redirect ---- */
  const params = new URLSearchParams(window.location.search);
  if (params.get('sent') === '1') {
    // The confirmation takes the form's place, so it is on screen wherever the browser lands
    const form = document.getElementById('contact-form');
    const contactSection = document.getElementById('contact');
    if (form) {
      const done = document.createElement('div');
      done.className = 'contact-form form-sent';
      done.setAttribute('role', 'status');
      done.tabIndex = -1;
      done.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><h3>Message sent.</h3><p>Thank you. We\'ll be in touch soon.</p>';
      form.replaceWith(done);
      done.focus({ preventScroll: true });
      const show = () => done.scrollIntoView({ behavior: 'instant', block: 'center' });
      setTimeout(show, 120);
      if (document.readyState !== 'complete') window.addEventListener('load', () => setTimeout(show, 60), { once: true });
    } else if (contactSection) contactSection.scrollIntoView();
    window.history.replaceState({}, '', window.location.pathname);
  }

  /* ---- Active nav link ---- */
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  const whatWeDo = ['ai.html', 'supply-chain.html', 'project-management.html', 'strategy-operations.html', 'technology.html', 'footwear-apparel.html'];
  const whoWeAre = ['our-mission.html', 'meet-the-team.html'];
  const navLinks = document.querySelectorAll('.menu > li > a.menu-link');
  document.querySelectorAll('.dropdown a').forEach(a => {
    if ((a.getAttribute('href') || '').split('#')[0] === currentPage) a.setAttribute('aria-current', 'page');
  });
  const setActive = fn => navLinks.forEach(l => l.classList.toggle('nav-active', !!fn(l.getAttribute('href') || '')));
  setActive(href => {
    if (href.includes('#services')) return whatWeDo.includes(currentPage);
    if (href.includes('#how-we-work')) return currentPage === 'success-stories.html' || currentPage.startsWith('story-');
    if (href === 'our-mission.html') return whoWeAre.includes(currentPage);
    return false;
  });
  if ((currentPage === 'index.html' || currentPage === '') && 'IntersectionObserver' in window) {
    const map = { services: h => h.includes('#services'), 'how-we-work': h => h.includes('#how-we-work'), about: h => h === 'our-mission.html' };
    const so = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && map[e.target.id]) setActive(map[e.target.id]); }), { threshold: .3 });
    Object.keys(map).forEach(id => { const el = document.getElementById(id); if (el) so.observe(el); });
  }

  /* ---- Content rises as it arrives ---- */
  if ('IntersectionObserver' in window && !reduced) {
    const groups = [
      '.section-head', '.practice__head', '.svc', '.result', '.step', '.about__grid > *',
      '.split > div:not(.media-wrap)', '.contact-info', '.contact-form',
      '.lab-card', '.story-card', '.team-card', '.cta-band .container > *',
      '.story-meta-bar', '.story-headline-stat', '.container--narrow.text-center > *'
    ];
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll(groups.join(',')).forEach(el => {
      const sibs = Array.from(el.parentElement.children).filter(s => s.matches(groups.join(',')));
      el.style.setProperty('--d', Math.min(sibs.indexOf(el), 5) % 6);
      el.classList.add('rv');
      io.observe(el);
    });
    // How we work plays as a sequence: the line travels and each step wakes in turn
    const steps = document.querySelector('.steps');
    if (steps) {
      const list = Array.from(steps.querySelectorAll('.step'));
      new IntersectionObserver((es, o) => es.forEach(e => {
        if (!e.isIntersecting) return; o.disconnect();
        steps.classList.add('in');
        list.forEach((s, i) => setTimeout(() => {
          s.classList.add('is-on');
          steps.style.setProperty('--p', i === list.length - 1 ? 1 : (i + .5) / list.length);
        }, 250 + i * 850));
      }), { threshold: .35 }).observe(steps);
    }
    // filtered cards must not stay hidden if they were never scrolled to
    document.querySelectorAll('.filter-btn').forEach(b => b.addEventListener('click', () =>
      document.querySelectorAll('.story-card.rv, .lab-card.rv').forEach(c => c.classList.add('in'))));
  } else {
    const steps = document.querySelector('.steps');
    if (steps) { steps.classList.add('in'); steps.style.setProperty('--p', 1); steps.querySelectorAll('.step').forEach(s => s.classList.add('is-on')); }
  }

  /* ---- Numbers count to their value ---- */
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !reduced) {
    const fmt = (n, dec) => n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const co = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      co.unobserve(e.target);
      const el = e.target, to = parseFloat(el.dataset.count), from = parseFloat(el.dataset.from || '0');
      const dec = (el.dataset.count.split('.')[1] || '').length, dur = 1600, t0 = performance.now();
      (function tick(t) {
        const p = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - p, 4);
        el.textContent = fmt(from + (to - from) * k, dec);
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
    }), { threshold: .6 });
    counters.forEach(el => { el.textContent = (parseFloat(el.dataset.from || '0')).toLocaleString('en-US'); co.observe(el); });
  }

  /* ---- Light follows the pointer across cards ---- */
  if (window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.svc, .story-card, .team-card, .story-next a').forEach(card => {
      card.classList.add('glow');
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---- Proof ticker: duplicate the track so it loops without a seam ---- */
  document.querySelectorAll('.ticker__track').forEach(track => {
    if (reduced) return;
    Array.from(track.children).forEach(li => {
      const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true');
      c.querySelectorAll('a').forEach(a => a.setAttribute('tabindex', '-1'));
      track.appendChild(c);
    });
    track.classList.add('is-running');
  });

  /* ---- Statement: words light up as you read down the page ---- */
  const statements = Array.from(document.querySelectorAll('.statement'));
  statements.forEach(el => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map(wd => `<span>${wd}</span>`).join(' ');
  });
  if (statements.length && !reduced) {
    const paint = () => statements.forEach(el => {
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      const p = Math.max(0, Math.min(1, (vh * .86 - r.top) / (r.height + vh * .36)));
      const words = el.children, n = Math.round(p * words.length);
      for (let i = 0; i < words.length; i++) words[i].classList.toggle('on', i < n);
    });
    window.addEventListener('scroll', () => requestAnimationFrame(paint), { passive: true });
    paint();
  } else statements.forEach(el => Array.from(el.children).forEach(s => s.classList.add('on')));

  /* ---- The time in Portland ---- */
  document.querySelectorAll('.footer-bottom p:last-child').forEach(p => {
    if (/Portland/.test(p.textContent) && !p.querySelector('.pdx-time')) p.insertAdjacentHTML('beforeend', ', <span class="pdx-time"></span>');
  });
  const clocks = document.querySelectorAll('.pdx-time');
  if (clocks.length) {
    const tf = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' });
    const tickClock = () => clocks.forEach(c => { c.textContent = tf.format(new Date()); });
    tickClock(); setInterval(tickClock, 15000);
  }
});

// Contact form: return to whatever address the site is served from
(function () {
  var next = document.querySelector('#contact-form input[name="_next"]');
  if (next && /^https?:/.test(location.protocol)) {
    next.value = location.origin + location.pathname + '?sent=1#contact';
  }
})();
