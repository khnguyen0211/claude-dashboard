// How each Claude Code component actually works — they do NOT share one mechanism.
// Single source for the setup map (mechanism colours + "Cơ chế" card) and the lifecycle page.
// Facts checked against code.claude.com/docs (features-overview, memory, skills, hooks, mcp,
// sub-agents, output-styles, plugins, settings) on 2026-10-04, Claude Code 2.1.288.

import type { ClaudeComponent, ComponentKey, Mechanism, MechanismKey, StageKey } from './claude-component-types.ts';

export type { ClaudeComponent, ComponentKey, Mechanism, MechanismKey, StageKey };

/** Mechanism families: the first question to ask about any component. */
export const MECHANISMS: Readonly<Record<MechanismKey, Mechanism>> = {
  always: {
    label: 'Luôn trong context',
    short: 'Luôn nạp',
    hint: 'Đưa vào context đầu session và nằm trong MỌI request. Tốn context liên tục.',
  },
  onDemand: {
    label: 'Nạp khi cần',
    short: 'Khi cần',
    hint: 'Lúc đầu chỉ có tên/mô tả (hoặc không gì). Nội dung vào context khi được gọi hoặc khi đụng file khớp.',
  },
  isolated: { label: 'Context riêng', short: 'Riêng', hint: 'Chạy trong một context window khác, chỉ trả bản tóm tắt về hội thoại chính.' },
  enforced: {
    label: 'Claude Code thực thi',
    short: 'Thực thi',
    hint: 'Chương trình tự áp dụng/chạy, không phụ thuộc Claude có "nghe lời" hay không. Không tốn context (trừ output trả về).',
  },
  external: {
    label: 'Tool bên ngoài',
    short: 'Tool',
    hint: 'Kết nối tới server khác, cho Claude thêm tool. Chỉ tên tool nằm sẵn trong context.',
  },
  package: {
    label: 'Đóng gói',
    short: 'Gói',
    hint: 'Không tự hoạt động: là gói chứa skills/agents/hooks/MCP, mỗi phần chạy theo cơ chế của nó.',
  },
  state: {
    label: 'Trạng thái account',
    short: 'Trạng thái',
    hint: 'Dữ liệu Claude Code tự quản lý (đăng nhập, lịch sử). Không phải hướng dẫn cho Claude.',
  },
};

/** Moments of a session, in order (columns of the lifecycle table). */
export const STAGES: ReadonlyArray<{ readonly key: StageKey; readonly label: string }> = [
  { key: 'start', label: 'Mở session' },
  { key: 'prompt', label: 'Bạn gửi prompt' },
  { key: 'tool', label: 'Claude dùng tool' },
  { key: 'after', label: 'Sau tool / trả lời xong' },
  { key: 'compact', label: 'Hết chỗ → compact' },
];

const DOCS = 'https://code.claude.com/docs/en/';

/** One entry per component. `stages` says what it does at each moment (missing = nothing). */
export const COMPONENTS: Readonly<Record<ComponentKey, ClaudeComponent>> = {
  claudeMd: {
    name: 'CLAUDE.md',
    mechanism: 'always',
    strength: 'Hướng dẫn',
    what: 'Hướng dẫn bạn viết: lệnh build/test, convention, kiến trúc.',
    trigger: 'Tự động, không ai gọi.',
    context: 'Toàn bộ nội dung, mọi request. Nên dưới ~200 dòng.',
    conflict: 'Không ghi đè: global + thư mục cha + dự án được NỐI lại. Mâu thuẫn thì Claude tự cân nhắc.',
    verify: '/memory (xem file nào đang nạp)',
    docs: `${DOCS}memory`,
    stages: { start: 'Nạp toàn bộ: ~/.claude → thư mục cha → dự án', tool: 'Đọc file trong thư mục con có CLAUDE.md → nạp thêm file đó' },
  },
  rules: {
    name: 'Rules (.claude/rules)',
    mechanism: 'always',
    strength: 'Hướng dẫn',
    what: 'CLAUDE.md chia nhỏ theo chủ đề.',
    trigger: 'Tự động.',
    context: 'Rule không có paths: như CLAUDE.md (mọi request). Rule có paths: chỉ khi Claude đụng file khớp → tiết kiệm context.',
    conflict: 'Nối lại như CLAUDE.md.',
    verify: '/memory',
    docs: `${DOCS}memory#organize-rules-with-claude/rules/`,
    stages: { start: 'Nạp các rule KHÔNG có paths:', tool: 'Đọc/sửa file khớp paths: → nạp rule đó' },
  },
  autoMemory: {
    name: 'Auto memory (MEMORY.md)',
    mechanism: 'always',
    strength: 'Hướng dẫn',
    what: 'Ghi chú CLAUDE tự viết khi bạn sửa nó hoặc bảo "nhớ…".',
    trigger: 'Claude tự đọc/ghi.',
    context: '200 dòng đầu hoặc 25KB của MEMORY.md mỗi session. File chủ đề chỉ đọc khi cần. Subagent không nhận.',
    conflict: 'Một thư mục memory cho mỗi dự án (gốc git repo), trong ~/.claude/projects — dùng chung mọi account trên máy này.',
    verify: '/memory',
    docs: `${DOCS}memory#auto-memory`,
    stages: { start: 'Nạp 200 dòng / 25KB đầu của MEMORY.md', tool: 'Đọc file chủ đề khi liên quan; ghi memory mới ("Saved memories")' },
  },
  outputStyle: {
    name: 'Output style',
    mechanism: 'always',
    strength: 'Hướng dẫn',
    what: 'Vai trò, giọng điệu, độ dài câu trả lời cho cả session.',
    trigger: 'Bạn chọn: /output-style hoặc outputStyle trong settings.',
    context:
      'Gửi kèm mọi request (Default thì không có gì). Style tự viết bỏ hướng dẫn coding mặc định trừ khi keep-coding-instructions: true.',
    conflict: 'Chỉ 1 style hoạt động tại một thời điểm.',
    verify: '/output-style',
    docs: `${DOCS}output-styles`,
    stages: { start: 'Gửi hướng dẫn của style đang chọn với mọi request' },
  },
  skills: {
    name: 'Skills',
    mechanism: 'onDemand',
    strength: 'Hướng dẫn',
    what: 'Thư mục có SKILL.md: kiến thức hoặc quy trình (/deploy, /review…).',
    trigger: 'Bạn gõ /tên, hoặc Claude tự gọi khi task khớp mô tả (tắt bằng disable-model-invocation: true).',
    context:
      'Đầu session: chỉ tên + mô tả (ngân sách ~1% context, mô tả cắt ở 1.536 ký tự). Khi gọi: nội dung SKILL.md vào hội thoại và Ở LẠI các lượt sau.',
    conflict: 'Trùng tên: managed > cá nhân (~/.claude) > dự án. Skill plugin có namespace /plugin:tên.',
    verify: 'Gõ / để xem danh sách',
    docs: `${DOCS}skills`,
    stages: {
      start: 'Chỉ nạp TÊN + MÔ TẢ',
      prompt: 'Bạn gõ /tên → nạp nội dung SKILL.md',
      tool: 'Claude thấy task khớp mô tả → tự nạp skill',
      compact: 'Giữ lại 5.000 token đầu mỗi skill đã gọi (tổng 25.000)',
    },
  },
  agents: {
    name: 'Subagents',
    mechanism: 'isolated',
    strength: 'Hướng dẫn',
    what: 'Trợ lý chuyên biệt có system prompt, tool, model riêng.',
    trigger: 'Claude tự giao việc dựa trên description, hoặc bạn @-mention.',
    context:
      'Context MỚI: nhận CLAUDE.md, git status, skill khai báo trong skills:. KHÔNG nhận lịch sử chat hay auto memory. Chỉ bản tóm tắt cuối quay về.',
    conflict: 'Trùng tên: managed > --agents > dự án > cá nhân > plugin (dự án thắng cá nhân — ngược với skills).',
    verify: '/agents',
    docs: `${DOCS}sub-agents`,
    stages: {
      start: 'Chỉ tên + mô tả để Claude biết có agent nào',
      tool: 'Claude giao việc → agent chạy ở context riêng',
      after: 'Chỉ bản tóm tắt quay về hội thoại chính',
    },
  },
  hooks: {
    name: 'Hooks',
    mechanism: 'enforced',
    strength: 'Bắt buộc',
    what: 'Lệnh/HTTP/MCP tool/prompt/agent chạy tại một sự kiện (khai báo trong settings.json → hooks).',
    trigger: 'Claude Code tự chạy khi sự kiện xảy ra — luôn luôn, không phụ thuộc Claude.',
    context: 'Không tốn context, trừ khi hook trả output (vd stdout của SessionStart, additionalContext).',
    conflict: 'GỘP: hook ở mọi tầng (user, dự án, local, plugin, managed) đều chạy. Hook dự án cần thư mục đã trust.',
    verify: '/hooks',
    docs: `${DOCS}hooks`,
    stages: {
      start: 'SessionStart (thêm context được)',
      prompt: 'UserPromptSubmit (chặn được prompt)',
      tool: 'PreToolUse (chặn được tool), PermissionRequest',
      after: 'PostToolUse, Stop (bắt Claude làm tiếp được)',
      compact: 'PreCompact / PostCompact',
    },
  },
  permissions: {
    name: 'Settings & permissions',
    mechanism: 'enforced',
    strength: 'Bắt buộc',
    what: 'settings.json: permissions allow/deny/ask, model, env, autoMemoryDirectory…',
    trigger: 'Claude Code tự áp dụng.',
    context: 'Không nằm trong context (Claude không "đọc" settings, chương trình thi hành).',
    conflict:
      'Managed > dòng lệnh > settings.local.json > settings.json dự án > ~/.claude/settings.json. Danh sách (permissions.allow…) được gộp.',
    verify: '/status (Setting sources), /permissions',
    docs: `${DOCS}settings`,
    stages: {
      start: 'Áp model, env, outputStyle, autoMemoryDirectory…',
      tool: 'Mỗi lần gọi tool: kiểm tra deny → ask → allow, hỏi bạn nếu cần',
    },
  },
  mcp: {
    name: 'MCP servers',
    mechanism: 'external',
    strength: 'Tool',
    what: 'Kết nối dịch vụ ngoài (browser, database, Slack…) → Claude có thêm tool mcp__server__tool.',
    trigger: 'Claude gọi tool khi cần; tool vẫn qua permissions và hooks.',
    context:
      'Đầu session: tên tool + hướng dẫn server; schema đầy đủ chỉ khi cần (tool search). Output > 10.000 token bị cảnh báo, mặc định tối đa 25.000.',
    conflict: 'Trùng tên: local (theo dự án) > .mcp.json > user > plugin > connector claude.ai. Lấy nguyên entry.',
    verify: '/mcp',
    docs: `${DOCS}mcp`,
    stages: { start: 'Kết nối server, nạp TÊN tool', tool: 'Claude gọi tool → qua permissions + PreToolUse hook → server chạy' },
  },
  plugins: {
    name: 'Plugins',
    mechanism: 'package',
    strength: 'Gói',
    what: 'Gói gồm skills, agents, hooks, MCP… cài 1 lần từ marketplace.',
    trigger: 'Bật/tắt bằng /plugin. Mỗi thành phần bên trong chạy theo cơ chế riêng của nó.',
    context: 'Tên + mô tả của skill/agent trong gói nằm trong context mọi lượt, kể cả khi không dùng.',
    conflict: 'Skill có namespace /plugin:tên nên không đụng tên.',
    verify: '/plugin',
    docs: `${DOCS}plugins`,
    stages: { start: 'Nạp thành phần của gói: skills (mô tả), hooks, MCP server' },
  },
  account: {
    name: 'Account (token trong ~/.claude)',
    mechanism: 'state',
    strength: 'Trạng thái',
    what: 'Đăng nhập + hồ sơ của account đang dùng. Máy này: một account cho cả máy, đổi bằng claude-switch (chuyển token giữa ~/.claude và kho ~/.claude-<id>).',
    trigger: 'Claude Code đọc token trong thư mục config (~/.claude, hoặc CLAUDE_CONFIG_DIR nếu đặt — máy này không đặt).',
    context: 'Không phải hướng dẫn cho Claude.',
    conflict: 'Không gộp: tại một thời điểm chỉ một token trong ~/.claude.',
    verify: 'claude auth status --text, /status',
    docs: `${DOCS}settings`,
    stages: { start: 'Chọn token đăng nhập + .claude.json theo thư mục config' },
  },
};
