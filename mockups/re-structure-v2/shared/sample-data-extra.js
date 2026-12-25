// Additions to sample-data-en.js for this round: what the app gained after 22/11 (plan 10, "/usage" details) and the
// numeric times the three versions draw with. Nothing here is a new kind of figure: `progress` and `contributors` are
// printed by /usage; window start = reset − length (5 h / 7 d, both printed by /usage as "3h 48m of 5h", "day 4 of 7").
(function () {
  const HOUR = 3600e3, DAY = 24 * HOUR;
  const MONTHS = { Nov: 10, Dec: 11, Oct: 9 };
  const at = (day, month, hh = 0, mm = 0) => new Date(2026, month, day, hh, mm).getTime();

  const progress = {
    work: { session: '3h 48m of 5h', week: 'day 4 of 7' },
    personal: { session: '4h 23m of 5h', week: 'day 6 of 7' },
    team: { session: '3h 18m of 5h', week: 'day 5 of 7' },
    side: { week: 'day 5 of 7' },
  };
  /** "15:40" (today) or "Thu 26 Nov · 09:00" → ms */
  function resetAt(text) {
    const m = /^(?:\w{3} (\d+) (\w{3}) · )?(\d+):(\d+)$/.exec(text);
    return m[1] ? at(+m[1], MONTHS[m[2]], +m[3], +m[4]) : at(22, 10, +m[3], +m[4]);
  }
  for (const a of CAD.accounts) {
    for (const [key, len] of [['session', 5 * HOUR], ['week', 7 * DAY]]) {
      const l = a[key];
      if (!l) continue;
      l.end = resetAt(l.resets);
      l.start = l.end - len;
      l.progress = progress[a.id][key];
    }
  }
  /** Conversation day + "14:02" → ms */
  for (const c of CAD.conversations) {
    const [hh, mm] = c.at.split(':').map(Number);
    const m = /(\d+) (\w{3})$/.exec(c.day);
    c.t = c.day === 'Today' ? at(22, 10, hh, mm) : c.day === 'Yesterday' ? at(21, 10, hh, mm) : at(+m[1], MONTHS[m[2]], hh, mm);
  }
  for (const d of CAD.usage.daily) {
    const [dd, mo] = d.d.split('/').map(Number);
    d.t = at(dd, mo - 1);
  }

  CAD.contributors = {
    note: 'Approximate · sessions on this machine only · shares overlap',
    periods: [
      {
        label: 'Last 24 h', requests: '688', sessions: 8,
        tips: [
          { percent: 64, text: 'Start fresh when you switch tasks', detail: 'run /clear' },
          { percent: 23, text: 'Turn off skills you don’t use', detail: '22k tokens per request' },
        ],
        top: [{ kind: 'MCP server', items: [['playwright', 4]] }],
      },
      {
        label: 'Last 7 d', requests: '4,380', sessions: 41,
        tips: [
          { percent: 71, text: 'Start fresh when you switch tasks', detail: 'run /clear' },
          { percent: 28, text: 'Check which models your subagents use', detail: 'share covers whole sessions' },
          { percent: 21, text: 'Trim sample-app\\AGENTS.md', detail: '5k tokens per request' },
        ],
        top: [
          { kind: 'Skill', items: [['/release-notes', 4], ['/db-migration', 3]] },
          { kind: 'Subagent', items: [['code-reviewer', 8], ['Explore', 3]] },
          { kind: 'MCP server', items: [['playwright', 2]] },
        ],
      },
    ],
  };

  /** Mockup state: a switch really changes which account is active, so every page follows (nothing is saved). */
  CAD.switchTo = function (id) {
    for (const a of CAD.accounts) {
      if (a.state === 'active') a.state = 'ready';
      if (a.id === id) a.state = 'active';
    }
    for (const c of CAD.conversations) c.running = false; // a switch closes every Claude Code process
    for (const p of CAD.projects) p.running = 0;
  };
  /** The account the switch popup is about (default: the first ready one). */
  CAD.switchTarget = 'side';
  CAD.time = { HOUR, DAY };
})();
