/* 第八期 AI 员工挑战赛现场投票：每人 2 票，投 2 个不同的其他组。GitHub Pages + Abacus 共享计数，无管理密钥。 */
(() => {
  'use strict';
  const API = 'https://abacus.jasoncameron.dev';
  const NS = 'vivian-ws08-20261216-v1';
  const LIVE = 'https://vivianai.cn/workshop-08/';
  const GROUPS = [
    ['01', '产品与研发', '改单参谋 / 新品参谋'],
    ['02', '食品出海', '出海跟单员 / 采购比价员'],
    ['03', '展会与商业空间', '空间初审官 / 改图复核员'],
    ['04', '无人零售与获客', '获客导演 / 商机接力员'],
    ['05', '内容运营与商务', '排期主编 / 复盘编辑']
  ];
  const KEY = NS + ':receipt';
  const $ = s => document.querySelector(s);
  const app = () => $('#app');
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } };
  const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {} };
  const head = sub => `<header class="bar"><b>1°</b><span>一号位 AI 工作坊 · 第八期</span><em>${sub}</em></header>`;

  function votePage() {
    const r = read();
    if (r && r.status === 'done') return done(r.picks);
    let mine = null, picks = [];
    app().innerHTML = head('现场投票') + `
      <main class="phone">
        <p class="kicker">AI 员工挑战赛 · 发布会</p>
        <h1>你愿意带哪 <span>2 位 AI 员工</span>回去试岗？</h1>
        <ol class="rules"><li>每人 <b>2 票</b>，投 2 个不同的组</li><li>不投本组，每人只交一次</li><li>看三件事：问题值不值得做？结果信不信得过？同事接不接得住？</li></ol>
        <h2>① 你在哪一组？</h2>
        <div class="mine">${GROUPS.map(g => `<button data-mine="${g[0]}">${g[0]} 组</button>`).join('')}<button data-mine="none">不参赛</button></div>
        <h2>② 选 2 个其他组 <small id="cnt">已选 0 / 2</small></h2>
        <div class="opts">${GROUPS.map(g => `<button class="opt" data-g="${g[0]}" disabled><span class="no">${g[0]}</span><span class="t"><strong>${g[1]}</strong><small>${g[2]}</small></span><span class="ck">✓</span></button>`).join('')}</div>
        <button id="go" class="primary" disabled>先选你的组</button>
        <p id="err" class="err" role="alert"></p>
        <p class="fine">不收集姓名 · 本手机只能投一次 · 以主持人宣布的开始与截止为准</p>
      </main>`;
    const opts = [...document.querySelectorAll('.opt')];
    const sync = () => {
      opts.forEach(b => { const g = b.dataset.g; b.disabled = !mine || g === mine; b.classList.toggle('on', picks.includes(g)); b.classList.toggle('own', g === mine); });
      $('#cnt').textContent = `已选 ${picks.length} / 2`;
      const go = $('#go');
      go.disabled = !mine || picks.length !== 2;
      go.textContent = !mine ? '先选你的组' : picks.length < 2 ? `还差 ${2 - picks.length} 票` : `确认投给 ${picks.join('、')} 组 →`;
    };
    document.querySelectorAll('[data-mine]').forEach(b => b.onclick = () => {
      mine = b.dataset.mine; picks = picks.filter(g => g !== mine);
      document.querySelectorAll('[data-mine]').forEach(x => x.classList.toggle('on', x === b)); sync();
    });
    opts.forEach(b => b.onclick = () => {
      const g = b.dataset.g;
      if (picks.includes(g)) picks = picks.filter(x => x !== g);
      else if (picks.length < 2) picks.push(g);
      sync();
    });
    $('#go').onclick = async () => {
      if (picks.length !== 2 || read()) return;
      if (!confirm(`确认投给 ${picks.join('、')} 组？提交后不能修改。`)) return;
      const go = $('#go'); go.disabled = true; go.textContent = '正在提交…';
      save({ status: 'pending', picks, at: Date.now() });
      try {
        for (const g of picks) {
          const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
          let res; try { res = await fetch(`${API}/hit/${NS}/g${g}`, { cache: 'no-store', signal: c.signal }); } finally { clearTimeout(t); }
          if (!res.ok) throw Error(res.status === 429 ? '请求太多，请等几秒' : '计票服务没响应');
        }
        save({ status: 'done', picks, at: Date.now() }); done(picks);
      } catch (e) {
        $('#err').textContent = (e.message || '网络异常') + '。可能已部分入票，请不要重复提交，直接告诉助教。';
        go.textContent = '提交状态待确认';
      }
    };
    sync();
  }

  function done(picks) {
    app().innerHTML = head('现场投票') + `<main class="phone center"><div class="big">✓</div><h1>这 2 票，收到了。</h1><p class="receipt">已投给 ${picks.join('、')} 组</p><p class="fine">谢谢你认真看每一组的发布。等待现场公布结果。</p></main>`;
  }

  async function get(g) {
    const r = await fetch(`${API}/get/${NS}/g${g}`, { cache: 'no-store' });
    if (r.status === 404) return 0;
    if (!r.ok) throw Error('读取失败');
    return (await r.json()).value || 0;
  }

  function resultPage() {
    app().innerHTML = head('实时结果') + `<main class="stage"><p class="kicker">AI 员工挑战赛 · 全员投票</p><h1>谁最值得<span>带回去上岗？</span></h1><div id="bars"></div><p class="fine" id="st">读取中…</p><p class="fine">每人 2 票 · 共 <b id="tot">—</b> 票（约 <b id="ppl">—</b> 人）· 并列最高共同获选 · 每 10 秒刷新</p></main>`;
    const load = async () => {
      try {
        const v = await Promise.all(GROUPS.map(g => get(g[0])));
        const max = Math.max(1, ...v), tot = v.reduce((a, b) => a + b, 0);
        $('#bars').innerHTML = GROUPS.map((g, i) => `<div class="row${v[i] === max && v[i] > 0 ? ' top' : ''}"><span class="no">${g[0]}</span><span class="nm">${g[1]}</span><span class="tr"><i style="width:${v[i] / max * 100}%"></i></span><b>${v[i]}</b></div>`).join('');
        $('#tot').textContent = tot; $('#ppl').textContent = Math.round(tot / 2);
        $('#st').textContent = '更新于 ' + new Date().toLocaleTimeString('zh-CN');
      } catch (e) { $('#st').textContent = '网络波动，保留上次结果，稍后自动重试'; }
    };
    load(); setInterval(load, 10000);
  }

  document.addEventListener('DOMContentLoaded', () => (document.body.dataset.page === 'result' ? resultPage : votePage)());
})();
