// 最后一页的小终端：能 help / ls / cat / open 等
const esc = (s) => s.toLowerCase();

export function mountTerminal(root, data, trail) {
  const out = root.querySelector('.term-out');
  const input = root.querySelector('input');
  const history = [];
  let cursor = 0;

  const print = (text, cls = '') => {
    const div = document.createElement('div');
    div.className = `out ${cls}`.trim();
    div.textContent = text;
    out.appendChild(div);
  };

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const line = input.value.trim();
      input.value = '';
      if (!line) return;
      history.push(line);
      cursor = history.length;
      print(`pawamamama@desk:~$ ${line}`, 'echo');
      run(line, { data, print, out, trail });
      input.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp' && cursor > 0) {
      input.value = history[--cursor];
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      cursor = Math.min(cursor + 1, history.length);
      input.value = history[cursor] ?? '';
    } else if (e.key === 'Tab') {
      e.preventDefault();
      input.value = complete(input.value, data.projects);
    }
  });
}

function complete(value, projects) {
  const m = value.match(/^(\S+\s+)(\S*)$/);
  if (!m) return value;
  const hits = projects.filter((p) => esc(p.name).startsWith(esc(m[2])));
  return hits.length === 1 ? m[1] + hits[0].name : value;
}

function find(projects, name) {
  if (!name) return null;
  return projects.find((p) => esc(p.name) === esc(name))
    ?? projects.find((p) => esc(p.name).startsWith(esc(name)));
}

const COMMANDS = {
  help: ({ print }) => print([
    'ls              列出所有项目',
    'cat <项目名>     看这个项目的说明',
    'open <项目名>    在新标签页打开它的 GitHub',
    'whoami          我是谁',
    'trail           开关鼠标的荧光笔拖尾',
    'clear           清屏',
    '按 Tab 补全项目名，↑ ↓ 翻历史命令',
  ].join('\n')),
  ls: ({ data, print }) => {
    for (const role of data.roles) {
      const names = data.projects.filter((p) => p.role === role.id).map((p) => p.name);
      if (names.length) print(`${role.title}：${names.join('  ')}`);
    }
  },
  whoami: ({ data, print }) => print(`${data.profile.login}\n${data.profile.intro}`),
  cat: ({ data, print, arg }) => {
    const p = find(data.projects, arg);
    if (!p) return print(arg ? `没有叫 ${arg} 的项目。输入 ls 看全部。` : '用法：cat <项目名>', 'err');
    print(`${p.name}  (${p.lang})\n${p.stat}\n${p.summary}\nhttps://github.com/${p.repo}`);
  },
  open: ({ data, print, arg }) => {
    const p = find(data.projects, arg);
    if (!p) return print(arg ? `没有叫 ${arg} 的项目。输入 ls 看全部。` : '用法：open <项目名>', 'err');
    window.open(`https://github.com/${p.repo}`, '_blank', 'noopener');
    print(`已在新标签页打开 github.com/${p.repo}`);
  },
  trail: ({ print, trail }) => print(trail.toggle() ? '荧光笔拖尾：开' : '荧光笔拖尾：关'),
  clear: ({ out }) => { out.textContent = ''; },
  sudo: ({ print }) => print('没有写权限。所以我一般先 fork，再提 PR。', 'err'),
};

function run(line, ctx) {
  const [cmd, ...rest] = line.split(/\s+/);
  const fn = COMMANDS[esc(cmd)];
  if (!fn) return ctx.print(`找不到命令：${cmd}。输入 help 看能用的命令。`, 'err');
  fn({ ...ctx, arg: rest.join(' ') });
}
