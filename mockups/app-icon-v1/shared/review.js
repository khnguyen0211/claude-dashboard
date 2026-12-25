// Review page of the icon round: choose one, see it at every size and place, score it, copy the notes.
(function () {
  const $ = (s) => document.querySelector(s), KEY = 'app-icon-v1';
  const METER = '<svg viewBox="0 0 64 64"><path d="M14 14H8V50H14M50 14H56V50H50" fill="none" stroke="currentColor" stroke-width="4"/><path d="M14.5 20h6v24h-6zM22.5 20h6v24h-6zM30.5 20h6v24h-6z" fill="currentColor"/><path d="M38.5 20h6v24h-6zM46.5 20h3v24h-3z" fill="var(--acc2)"/></svg>';
  const TERMINAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M7 9l3 2.5L7 14M12.5 14H17"/></svg>';
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* blocked storage */ }
  const state = { at: Math.min(ICONS.length, Math.max(1, Number(location.hash.match(/v(\d+)/)?.[1]) || saved.at || 1)), scores: saved.scores || {}, text: saved.text || '' };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* blocked storage */ } };
  const tab = (n, title) => `<span class="tab"><img src="v${n}/small.svg" alt="">${title}</span>`;

  $('#now-list').innerHTML = [
    ['<img src="shared/current/tab-home.svg" alt="">', 'Tab của trang chủ', 'Ngôi sao trên nền hoàng hôn'],
    ['<img src="shared/current/tab-manage.svg" alt="">', 'Tab các trang quản trị', 'Dấu nhắc lệnh trên nền đất nung'],
    [METER, 'Menu và trang chủ', 'Thước đo hạn mức, một màu'],
    [TERMINAL, 'Bầu trời, Bàn điều khiển', 'Khung terminal'],
    ['<img src="shared/current/brand-file.svg" alt="">', 'File logo đã duyệt tháng 11', 'Không nơi nào trong app dùng'],
  ].map(([pic, where, what]) => `<div><span class="pic">${pic}</span><span><b>${where}</b><br><small>${what}</small></span></div>`).join('');

  function grid() {
    $('#grid').innerHTML = ICONS.map((i, k) => `<button class="card" type="button" data-v="${k + 1}" aria-pressed="${k + 1 === state.at}"><img src="v${k + 1}/icon.svg" alt=""><b>${k + 1}. ${i.name}</b><small>${i.vibe}${state.scores[k + 1] ? `<br>${state.scores[k + 1]}/10` : ''}</small></button>`).join('');
  }
  function one() {
    const n = state.at, i = ICONS[n - 1];
    document.querySelector('link[rel=icon]').href = `v${n}/small.svg`;
    $('#one').innerHTML = `<div class="one"><div><img class="hero" src="v${n}/icon.svg" alt="${i.name}">
      <div class="sizes">${[64, 48, 32, 24, 16].map((s) => `<span><img src="v${n}/${s > 24 ? 'icon' : 'small'}.svg" width="${s}" height="${s}" alt="">${s}</span>`).join('')}</div><div class="colors">${i.colors.map((c) => `<i style="background:${c}" title="${c}"></i>`).join('')}</div></div>
      <div><h2>${n}. ${i.name}</h2><p class="lead">${i.vibe}</p><div class="words"><p><b>Ý tưởng</b>${i.idea}</p><p><b>Mạnh</b>${i.good}</p><p><b>Đánh đổi</b>${i.cost}</p></div>
      <div class="places"><div><small>Tab trình duyệt</small><div class="browser l">${tab(n, 'Overview')}</div></div><div><small>Tab, trình duyệt tối</small><div class="browser d">${tab(n, 'Overview')}</div></div>
      <div><small>Menu, theme Sáng</small><div class="menu l">${i.mark}Workspace</div></div><div><small>Menu, theme Tối</small><div class="menu d">${i.mark}Workspace</div></div>
      <div><small>Trang chủ, trên nền trời</small><div class="menu sea">${i.mark}Workspace</div></div><div><small>Thanh taskbar Windows</small><div class="task"><i></i><i></i><img src="v${n}/icon.svg" alt=""><i></i><i></i></div></div></div>
      <div class="score"><b>Điểm</b>${Array.from({ length: 10 }, (_, k) => `<button type="button" data-score="${k + 1}" aria-pressed="${state.scores[n] === k + 1}">${k + 1}</button>`).join('')}</div></div></div>`;
  }
  $('#strips').innerHTML = ['l', 'd'].map((t) => `<div class="strip browser ${t}">${ICONS.map((i, k) => tab(k + 1, `${k + 1}. ${i.name}`)).join('')}</div>`).join('');

  function choose(n) { state.at = n; history.replaceState(null, '', `#v${n}`); save(); grid(); one(); }
  document.addEventListener('click', (e) => {
    const card = e.target.closest('[data-v]'), score = e.target.closest('[data-score]');
    if (card) { choose(Number(card.dataset.v)); $('#one').scrollIntoView(); }
    if (score) { state.scores[state.at] = Number(score.dataset.score); save(); grid(); one(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('textarea') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    choose(((state.at - 1 + (e.key === 'ArrowRight' ? 1 : -1) + ICONS.length) % ICONS.length) + 1);
  });
  $('#theme').addEventListener('click', () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark'; });
  $('#text').value = state.text; $('#text').addEventListener('input', (e) => { state.text = e.target.value; save(); });
  $('#copy').addEventListener('click', async () => {
    const text = [...Object.entries(state.scores).map(([n, s]) => `v${n} ${ICONS[n - 1].name}: ${s}/10`), state.text].filter(Boolean).join('\n');
    try { await navigator.clipboard.writeText(text); $('#copied').textContent = 'Đã sao chép'; } catch { $('#copied').textContent = text; }
  });
  grid(); one();
})();
