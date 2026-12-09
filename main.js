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

function render(sheet, data) {
  const pages = [heroPage(data.profile)];
  for (const role of data.roles) {
    const list = data.projects.filter((p) => p.role === role.id);
    if (list.length) pages.push(rolePage(role, list, pages.length + 1));
  }
  pages.push(terminalPage(pages.length + 1));
  sheet.replaceChildren(...pages);
  return pages;
}

// ---------- 打印机 ----------
function makePrinter(pages, bar) {
  const st = { done: -1, want: 0, busy: false, skip: calm };
  const status = bar.querySelector('.status');
  const wait = (ms) => (st.skip ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));

  async function typeLine(line) {
    const target = line.querySelector('.typed');
    const text = line.dataset.type;
    line.classList.add('on');
    for (let i = 1; i <= text.length; i++) {
      target.textContent = text.slice(0, i);
      await wait(26);
    }
  }

  async function printPage(page) {
    for (const line of page.querySelectorAll('.ln, .note')) {
      if (line.dataset.type) await typeLine(line);
      else line.classList.add('on');
      await wait(line.classList.contains('note') ? 160 : 60);
    }
  }

  async function pump() {
    if (st.busy) return;
    st.busy = true;
    while (st.done < st.want) {
      if (st.done >= 0) {
        status.textContent = `换页中，准备打印第 ${st.done + 2} 页`;
        await wait(650);
      }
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
    request(i) { st.want = Math.max(st.want, i); pump(); },
    skipAll() { st.skip = true; st.want = pages.length - 1; pump(); },
  };
}

function watchPages(pages, printer) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) printer.request(pages.indexOf(e.target));
  }, { rootMargin: '0px 0px -55% 0px' });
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
  document.getElementById('skip').addEventListener('click', () => {
    // 跳过时连出纸动画一起收掉，避免纸还在裁切、内容已经在下面打印
    sheet.getAnimations?.().forEach((a) => { try { a.finish(); } catch { /* 已结束 */ } });
    printer.skipAll();
  });
  if (!calm) {
    // 等纸张出纸动画结束再开始打印，否则前几行会被裁切遮住，最后一起冒出来
    const feed = sheet.getAnimations?.()[0];
    if (feed) await feed.finished.catch(() => {});
  }
  if (calm) printer.skipAll();
  else watchPages(pages, printer);
  const trail = startTrail(document.getElementById('trail'));
  mountTerminal(pages[pages.length - 1], data, trail);
}

main();
