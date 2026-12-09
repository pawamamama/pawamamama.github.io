// 荧光笔拖尾：思路和 neovim 拖尾光标一样，光标“头”用指数平滑追鼠标，身后留一段会褪掉的笔迹
const LIFE_MS = 280;      // 笔迹存活时间
const WIDTH = 20;         // 笔头最粗处的宽度（CSS 像素）
const FOLLOW = 26;        // 追随速度，越大越跟手

export function startTrail(canvas) {
  const touchOnly = matchMedia('(hover: none)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (touchOnly || calm) return { toggle: () => false };

  const ctx = canvas.getContext('2d');
  const state = { on: true, pts: [], head: null, target: null, last: 0, running: false };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // 用画布实际可见尺寸，不用 innerWidth：innerWidth 含滚动条，会和 CSS 的 100% 差十几像素
    const w = canvas.clientWidth || document.documentElement.clientWidth || innerWidth;
    const h = canvas.clientHeight || document.documentElement.clientHeight || innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener('resize', resize);

  addEventListener('pointermove', (e) => {
    if (!state.on || e.pointerType !== 'mouse') return;
    state.target = { x: e.clientX, y: e.clientY };
    if (!state.head) state.head = { ...state.target };
    if (!state.running) {
      state.running = true;
      state.last = performance.now();
      requestAnimationFrame((t) => frame(t, state, ctx));
    }
  }, { passive: true });

  return {
    toggle() {
      state.on = !state.on;
      if (!state.on) { state.pts = []; ctx.clearRect(0, 0, innerWidth, innerHeight); }
      return state.on;
    },
  };
}

function frame(now, state, ctx) {
  const dt = Math.min((now - state.last) / 1000, 0.05);
  state.last = now;
  const { head, target } = state;
  const k = 1 - Math.exp(-dt * FOLLOW);
  head.x += (target.x - head.x) * k;
  head.y += (target.y - head.y) * k;

  const prev = state.pts[state.pts.length - 1];
  if (!prev || Math.hypot(prev.x - head.x, prev.y - head.y) > 1) {
    state.pts.push({ x: head.x, y: head.y, t: now });
  }
  state.pts = state.pts.filter((p) => now - p.t < LIFE_MS);
  draw(ctx, state.pts, now);

  const settled = Math.hypot(target.x - head.x, target.y - head.y) < 0.5;
  if (state.pts.length > 1 || !settled) {
    requestAnimationFrame((t) => frame(t, state, ctx));
  } else {
    state.running = false; // 没有笔迹就停帧，不在后台空转
    ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
}

// 不透明的同色线段叠在一起不会变深，整体透明度交给 CSS，这样像真的荧光笔
function draw(ctx, pts, now) {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.strokeStyle = '#F4F06A';
  ctx.lineCap = 'round'; // 每段单独画，用圆头把拐角的缝补上
  for (let i = 1; i < pts.length; i++) {
    const life = 1 - (now - pts[i].t) / LIFE_MS;
    ctx.lineWidth = Math.max(2, WIDTH * life);
    ctx.beginPath();
    ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
    ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
}
