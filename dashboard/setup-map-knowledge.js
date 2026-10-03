// Scope notes (where things live, who shares them) for the setup map detail panel.
// How each component WORKS lives in claude-component-mechanisms.js.
// Checked against code.claude.com/docs on 2026-10-03 (Claude Code 2.1.288). HTML is static (trusted).
const DOCS = 'https://code.claude.com/docs/en/';
const link = (page, text) => `<a href="${DOCS}${page}" target="_blank" rel="noopener noreferrer">${text}</a>`;

export const KNOWLEDGE = {
  intro: `<p>Mỗi lần gõ <code>claude</code>, Claude Code ghép 3 lớp theo thứ tự trên sơ đồ:</p>
    <ol><li><b>Account</b>: thư mục config (<code>CLAUDE_CONFIG_DIR</code>) quyết định đăng nhập ai, MCP cá nhân, lịch sử.</li>
    <li><b>Global</b> <code>~/.claude</code>: skills, CLAUDE.md, settings dùng cho <b>mọi dự án</b>.</li>
    <li><b>Dự án</b>: thứ nằm trong thư mục dự án, <b>chỉ</b> áp dụng khi chạy <code>claude</code> ở đó.</li></ol>
    <p>Mỗi ô có nhãn <b>cơ chế</b> (Luôn nạp, Khi cần, Thực thi…): các thành phần KHÔNG hoạt động giống nhau. Chọn <b>Màu theo: Cơ chế</b> để thấy rõ. Click một dự án để xem <b>cấu hình thực sự có hiệu lực</b> khi chạy ở đó.</p>`,
  account: `<p>Một account = một thư mục config. Claude Code không có lệnh switch: chạy <code>claude</code> với
    <code>CLAUDE_CONFIG_DIR</code> khác là dùng account khác. Riêng từng account: token, <code>.claude.json</code>
    (hồ sơ, trust thư mục, MCP cá nhân), <code>projects/</code> (lịch sử, memory mặc định).</p>`,
  login: `<p>Token nằm trong <code>.credentials.json</code> của thư mục config (Windows). Kiểm tra: <code>claude auth status --text</code> hoặc <code>/status</code>.</p>`,
  mcp: `<p>MCP cấp <b>user</b> lưu trong <code>.claude.json</code> của từng account, nên account khác <b>không</b> thấy.
    Muốn dùng chung: thêm lại cho account kia, hoặc khai báo trong <code>.mcp.json</code> của dự án. Ưu tiên khi trùng tên:
    local (theo dự án) → <code>.mcp.json</code> → user. ${link('mcp', 'Docs MCP')}</p>`,
  history: `<p><code>projects/&lt;slug&gt;/</code>: transcript từng session (tự xoá sau 30 ngày) và <b>auto memory mặc định</b>
    (<code>memory/MEMORY.md</code>, nạp 200 dòng đầu mỗi session). Vì nằm trong thư mục account nên mặc định không chia sẻ giữa các account.</p>`,
  copies: `<p>Account phụ có <b>bản copy</b> <code>settings.json</code> và <code>CLAUDE.md</code> từ lúc tạo. Sửa ở <code>~/.claude</code> thì bản copy <b>không</b> tự cập nhật.</p>`,
  global: `<p><code>~/.claude</code> là tầng <b>user</b>: áp dụng cho mọi dự án. Account phụ dùng chung nhờ junction (skills, hooks, plugins…).</p>`,
  claudeLocalMd: `<p>Như CLAUDE.md nhưng cá nhân, không commit (thêm vào <code>.gitignore</code>).</p>`,
  agentsMd: `<p>Claude đọc <code>AGENTS.md</code> khi thư mục <b>không có</b> CLAUDE.md / CLAUDE.local.md.</p>`,
  synced: `<p>Skill đồng bộ từ account claude.ai (Cowork / claude.ai). Nếu trùng tên ngắn với skill khác thì skill kia thắng, skill đồng bộ chỉ chạy bằng tên đầy đủ.</p>`,
  unused: `<p>Các loại cấu hình Claude Code hỗ trợ ở tầng global nhưng máy này chưa dùng. Tạo thư mục tương ứng trong <code>~/.claude</code> là có hiệu lực cho mọi dự án.</p>`,
  projects: `<p>Mọi thứ trong thư mục dự án đi theo dự án (commit được) và <b>dùng chung cho mọi account</b>. Chỉ có hiệu lực khi chạy <code>claude</code> trong thư mục đó.</p>`,
  project: `<p>Khi chạy <code>claude</code> ở đây, Claude Code dùng: global + những gì dự án thêm vào. Hooks/<code>autoMemoryDirectory</code> trong settings dự án cần thư mục đã được <b>trust</b> (mỗi account trust riêng).</p>`,
  mcpProject: `<p><code>.mcp.json</code> ở gốc dự án: MCP dùng chung team. Lần đầu dùng sẽ hỏi phê duyệt.</p>`,
  memory: `<p>Dự án đã bật <b>memory dùng chung</b> (trên dashboard): <code>autoMemoryDirectory</code> trỏ vào <code>&lt;dự án&gt;/.claude/memory</code>, nên mọi account đọc/ghi cùng một memory.</p>`,
  others: `<p>Các thư mục đã từng chạy <code>claude</code> nhưng không có cấu hình riêng (không CLAUDE.md, không <code>.claude/</code>…), nên chỉ dùng cấu hình global.</p>`,
};
