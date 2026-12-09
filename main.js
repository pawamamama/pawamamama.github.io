// 补丁单：读 data/projects.json，渲染成一页页打印纸，再按滚动位置逐行“打印”
import { startTrail } from './trail.js';
import { mountTerminal } from './terminal.js';

const LOGIN = 'pawamamama';
const REMOTE_DATA = `https://raw.githubusercontent.com/${LOGIN}/${LOGIN}/main/data/projects.json`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- DOM 小工具 ----------
function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null) node.append(kid);
  return node;
}

const cmdLine = (text) => el('div', { class: 'ln cmd', 'data-type': text },
  el('span', { class: 'ps1', text: `${LOGIN}@desk:~$ ` }), el('span', { class: 'typed' }));

const arrow = () => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 46 18');
  const path = document.createElementNS(ns, 'path');
  // 手画的弯箭头，指向左边的正文
  path.setAttribute('d', 'M44 12 C 32 2, 18 2, 4 9 M4 9 L 11 3 M4 9 L 12 13');
  svg.append(path);
  return svg;
};

const note = (text, cls = '') => el('aside', { class: `note ${cls}`.trim() }, arrow(), text);

// ---------- 各页内容 ----------
function heroPage(profile) {
  const { before, after } = profile.hero;
  return el('section', { class: 'page', 'aria-label': '我是谁' },
    el('div', { class: 'row' },
      el('div', { class: 'main' },
        cmdLine('whoami'),
        el('h1', { class: 'ln name' }, profile.login, el('span', { class: 'caret', 'aria-hidden': 'true' }))),
      note(profile.intro, 'blue')),
    el('div', { class: 'diff' },
      cmdLine('git diff 别人的工具 我补过的版本'),
      el('div', { class: 'ln meta', text: '--- a/别人的工具（还差一点）' }),
      el('div', { class: 'ln meta', text: '+++ b/我补过的版本（刚好能用）' }),
      el('div', { class: 'ln del', text: `- ${before}` }),
      el('div', { class: 'ln add', text: `+ ${after}` })),
    el('div', { class: 'ln comment', text: '# 往下翻是这份补丁的明细，每一条都能点进 GitHub 核对。' }));
}

function projectLinks(p) {
  const own = p.repo.startsWith(`${LOGIN}/`);
  const links = [el('a', { href: `https://github.com/${p.repo}`, text: `github.com/${p.repo}` })];
  if (p.upstream) {
    links.push(el('a', { href: `https://github.com/${p.upstream}`, text: `上游 ${p.upstream}` }));
  }
  if (!own || p.upstream) {
    const repo = p.upstream ?? p.repo;
    links.push(el('a', { href: `https://github.com/${repo}/pulls?q=is%3Apr+author%3A${LOGIN}`, text: '我的 PR' }));
  }
  return links;
}

function statLine(p) {
  if (p.status === 'archived') return el('div', { class: 'ln hstat' }, el('span', { class: 'stamp', text: p.stat }));
  const plus = p.stat.startsWith('+');
  return el('div', { class: 'ln hstat' },
    plus ? el('span', { class: 'plus', text: '+' }) : null, plus ? p.stat.slice(1) : p.stat);
}

function hunk(p) {
  return el('article', { class: 'row hunk' },
    el('div', { class: 'main' },
      el('div', { class: 'ln hhead' },
        el('a', { class: 'pname', href: `https://github.com/${p.repo}`, text: p.name }),
        el('span', { class: 'lang', text: p.lang })),
      statLine(p),
      el('p', { class: 'ln hsum', text: p.summary, style: 'margin:0' }),
      el('div', { class: 'ln hlinks' }, projectLinks(p))),
    p.note ? note(p.note) : null);
}

function rolePage(role, projects, no) {
  return el('section', { class: 'page', 'aria-label': role.title },
    el('span', { class: 'pageno', text: `第 ${no} 页` }),
    cmdLine(role.command),
    el('div', { class: 'ln comment', text: `# ${role.title}，${projects.length} 项` }),
    projects.map(hunk));
}

function terminalPage(no) {
  return el('section', { class: 'page term', 'aria-label': '终端' },
    el('span', { class: 'pageno', text: `第 ${no} 页` }),
    el('div', { class: 'ln comment', text: '# 打印到这里结束。这一页能打字：试试 help、ls、cat newTank、sudo' }),
    el('div', { class: 'term-out' }),
    el('label', { class: 'ln prompt-line' },
      el('span', { class: 'ps1', text: `${LOGIN}@desk:~$` }),
      el('input', { type: 'text', spellcheck: 'false', autocomplete: 'off', 'aria-label': '输入命令' })),
    el('div', { class: 'ln comment' }, '# 源码和数据都在 ',
      el('a', { href: `https://github.com/${LOGIN}/${LOGIN}.github.io`, text: `${LOGIN}.github.io` }),
      '，改 data/projects.json 就能加项目。'));
}

function snakePage(no) {
  // 贡献蛇由个人页仓库的 Action 每天生成，这里直接引用；本地预览时用同目录的临时副本
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const src = local ? '_snake.svg' : `https://raw.githubusercontent.com/${LOGIN}/${LOGIN}/main/assets/snake.svg`;
  return el('section', { class: 'page', 'aria-label': '贡献热力图' },
    el('span', { class: 'pageno', text: `第 ${no} 页` }),
    cmdLine(`gh api graphql -f query='contributionsCollection' | render snake`),
    el('div', { class: 'ln comment', text: '# 这一年的提交，蛇吃掉的每一格都是一次贡献' }),
    el('div', { class: 'ln snake' },
      el('img', { src, alt: 'GitHub 贡献热力图上的贪吃蛇动画', loading: 'lazy', width: '816', height: '112' })),
    el('div', { class: 'ln snake-note' }, '由 ',
      el('a', { href: `https://github.com/${LOGIN}/${LOGIN}/actions`, text: 'GitHub Action' }),
      ' 每天自动生成，数据来自 GitHub 的贡献记录。'));
}

function render(sheet, data) {
  // 顺序：介绍 → 贡献蛇热力图 → 各分组 → 终端
  const pages = [heroPage(data.profile), snakePage(2)];
  for (const role of data.roles) {
    const list = data.projects.filter((p) => p.role === role.id);
    if (list.length) pages.push(rolePage(role, list, pages.length + 1));
  }
  pages.push(terminalPage(pages.length + 1));
  sheet.replaceChildren(...pages);
  return pages;
}

// ---------- 打印机 ----------
// 标准做法（参考 george-m8/chris-birthday-card 的 print.js）：
// 纸不动，每个内容元素用 max-height 从 0 一格一格长到自身高度，形成出纸的顿挫感。
// 不做任何坐标计算，所以滚动、缩放、字体加载都不会让它错位。
function makePrinter(pages, bar) {
  const st = { done: -1, want: 0, busy: false, skip: calm };
  const status = bar.querySelector('.status');
  const wait = (ms) => (st.skip ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));

  // 页高度跟着"已展开内容的底部"走：纸只长到已打印的那一行，不会提前铺开
  function growPage(page) {
    if (st.skip) return;
    // 先放开页高再测量，否则页被 max-height 限制时子元素位置会偏小
    page.style.maxHeight = 'none';
    const top = page.getBoundingClientRect().top;
    let bottom = top;
    for (const node of page.querySelectorAll('.ln.on, .note.on')) {
      const b = node.getBoundingClientRect().bottom;
      if (b > bottom) bottom = b;
    }
    page.style.maxHeight = `${Math.max(0, Math.ceil(bottom - top))}px`;
  }

  // 一行从 0 长到自身高度：每 26ms 走一格，一格 8px；页高同步跟着长
  async function feed(line, page) {
    line.classList.add('on');
    if (st.skip) return;
    const target = line.scrollHeight;
    const STEP = 8;
    const TICK = 26;
    for (let h = STEP; h < target; h += STEP) {
      line.style.maxHeight = `${h}px`;
      growPage(page);
      await wait(TICK);
    }
    line.style.maxHeight = `${target}px`;
    growPage(page);
    await wait(TICK);
  }

  // 命令行：等这一行出纸到位，文字再按字符数一格一格显出来
  async function typeLine(line, page) {
    const target = line.querySelector('.typed');
    const text = line.dataset.type;
    target.textContent = text;
    await feed(line, page);
    if (st.skip) return;
    line.classList.add('typing');
    const perChar = Math.max(1, Math.round(text.length / 14));
    for (let i = perChar; i < text.length; i += perChar) {
      line.style.setProperty('--chars', String(i));
      await wait(24);
    }
    line.style.setProperty('--chars', String(text.length));
    line.classList.remove('typing');
  }

  async function printPage(page) {
    // 页容器先显示（高度仍是 0），行逐格展开时页高同步增长
    page.classList.add('on');
    for (const line of page.querySelectorAll('.ln, .note')) {
      // 手写批注不是打印出来的：等这一行出纸到位后淡入
      if (line.classList.contains('note')) {
        line.classList.add('on');
        growPage(page);
        await wait(140);
        continue;
      }
      if (line.dataset.type) await typeLine(line, page);
      else await feed(line, page);
      await wait(40);
    }
  }

  async function pump() {
    if (st.busy) return;
    st.busy = true;
    while (st.done < st.want) {
      status.textContent = `正在打印第 ${st.done + 2} 页，共 ${pages.length} 页`;
      await printPage(pages[++st.done]);
    }
    st.busy = false;
    if (st.done === pages.length - 1) {
      bar.classList.add('done');
      status.textContent = `打印完成，共 ${pages.length} 页`;
    } else {
      status.textContent = `已打印 ${st.done + 1} 页，往下翻继续打印`;
    }
  }

  return {
    request(i) {
      st.want = Math.max(st.want, i);
      pump();
    },
    skipAll() {
      st.skip = true;
      st.want = pages.length - 1;
      pump();
    },
  };
}

function watchPages(pages, printer) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) printer.request(pages.indexOf(e.target));
  }, { rootMargin: '0px 0px -15% 0px' });
  pages.forEach((p) => io.observe(p));
}

async function loadData() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  // 线上优先读个人页仓库里的唯一数据源；本地预览直接读镜像，省一次网络往返
  if (!local) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const res = await fetch(REMOTE_DATA, { signal: ctrl.signal, cache: 'no-cache' });
      if (res.ok) return await res.json();
    } catch {
      // 网络不通就用仓库里的副本
    } finally {
      clearTimeout(timer);
    }
  }
  const res = await fetch('data/projects.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const sheet = document.getElementById('sheet');
  const bar = document.querySelector('.printer');
  let data;
  try {
    data = await loadData();
  } catch (err) {
    bar.querySelector('.status').textContent = `卡纸了：读不到项目数据（${err.message}）`;
    sheet.replaceChildren(el('p', { class: 'noscript', text: '项目数据没加载出来。刷新试试，或者直接去 github.com/pawamamama 看。' }));
    return;
  }
  const pages = render(sheet, data);
  const printer = makePrinter(pages, bar);
  document.getElementById('skip').addEventListener('click', () => printer.skipAll());
  if (calm) printer.skipAll();
  else watchPages(pages, printer);
  const trail = startTrail(document.getElementById('trail'));
  mountTerminal(pages[pages.length - 1], data, trail);
}

main();
