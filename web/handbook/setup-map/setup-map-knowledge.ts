// Scope notes (where things live, who shares them) for the setup map detail panel.
// How each component WORKS lives in claude-component-mechanisms.js.
// Checked against code.claude.com/docs on 2026-10-03 (Claude Code 2.1.288). HTML is static (trusted).
const DOCS = 'https://code.claude.com/docs/en/';
const link = (page: string, text: string): string => `<a href="${DOCS}${page}" target="_blank" rel="noopener noreferrer">${text}</a>`;

export const KNOWLEDGE: Readonly<Record<string, string>> = {
  intro: `<p>Mỗi lần gõ <code>claude</code>, Claude Code ghép 3 lớp theo thứ tự trên sơ đồ:</p>
    <ol><li><b>Account</b>: tại một thời điểm chỉ <b>một</b> account đang dùng (token nằm trong <code>~/.claude</code>), đổi bằng <code>claude-switch</code>.</li>
    <li><b>Global</b> <code>~/.claude</code>: skills, CLAUDE.md, settings dùng cho <b>mọi dự án</b>.</li>
    <li><b>Dự án</b>: thứ nằm trong thư mục dự án, <b>chỉ</b> áp dụng khi chạy <code>claude</code> ở đó.</li></ol>
    <p>Mỗi ô có nhãn <b>cơ chế</b> (Luôn nạp, Khi cần, Thực thi…): các thành phần KHÔNG hoạt động giống nhau. Chọn <b>Màu theo: Cơ chế</b> để thấy rõ. Click một dự án để xem <b>cấu hình thực sự có hiệu lực</b> khi chạy ở đó.</p>`,
  account: `<p>Máy này dùng <b>một account tại một thời điểm</b>. Mọi session dùng chung <code>~/.claude</code>
    (lịch sử, memory, trust, MCP, settings); <code>claude-switch</code> chỉ đổi token + hồ sơ bên trong. Account không dùng
    cất token trong kho <code>~/.claude-&lt;id&gt;</code>.</p>`,
  vault: `<p>Kho chỉ giữ <code>.credentials.json</code> + hồ sơ của account khi nó không được dùng. Dashboard đọc hạn mức
    <code>/usage</code> và chạy Activate bằng kho này. Không mở <code>claude</code> làm việc bằng kho.</p>`,
  login: `<p>Token nằm trong <code>.credentials.json</code> của thư mục config (Windows). Kiểm tra: <code>claude auth status --text</code> hoặc <code>/status</code>.</p>`,
  mcp: `<p>MCP cấp <b>user</b> lưu trong <code>~/.claude.json</code>, dùng chung cho mọi account (switch không đổi MCP). Ưu tiên khi trùng tên:
    local (theo dự án) → <code>.mcp.json</code> → user. ${link('mcp', 'Docs MCP')}</p>`,
  history: `<p><code>projects/&lt;slug&gt;/</code>: transcript từng session (tự xoá sau 30 ngày) và <b>auto memory mặc định</b>
    (<code>memory/MEMORY.md</code>, nạp 200 dòng đầu mỗi session). Nằm trong <code>~/.claude</code> nên đổi account vẫn còn nguyên.</p>`,
  global: `<p><code>~/.claude</code> là tầng <b>user</b>: áp dụng cho mọi dự án và mọi account (chỉ có một config).</p>`,
  claudeLocalMd: `<p>Như CLAUDE.md nhưng cá nhân, không commit (thêm vào <code>.gitignore</code>).</p>`,
  agentsMd: `<p>Claude đọc <code>AGENTS.md</code> khi thư mục <b>không có</b> CLAUDE.md / CLAUDE.local.md.</p>`,
  synced: `<p>Skill đồng bộ từ account claude.ai (Cowork / claude.ai). Nếu trùng tên ngắn với skill khác thì skill kia thắng, skill đồng bộ chỉ chạy bằng tên đầy đủ.</p>`,
  unused: `<p>Các loại cấu hình Claude Code hỗ trợ ở tầng global nhưng máy này chưa dùng. Tạo thư mục tương ứng trong <code>~/.claude</code> là có hiệu lực cho mọi dự án.</p>`,
  projects: `<p>Mọi thứ trong thư mục dự án đi theo dự án (commit được) và <b>dùng chung cho mọi account</b>. Chỉ có hiệu lực khi chạy <code>claude</code> trong thư mục đó.</p>`,
  project: `<p>Khi chạy <code>claude</code> ở đây, Claude Code dùng: global + những gì dự án thêm vào. Hooks/<code>autoMemoryDirectory</code> trong settings dự án cần thư mục đã được <b>trust</b> (trust lưu trong <code>~/.claude.json</code>, dùng chung).</p>`,
  mcpProject: `<p><code>.mcp.json</code> ở gốc dự án: MCP dùng chung team. Lần đầu dùng sẽ hỏi phê duyệt.</p>`,
  memory: `<p>Dự án đã bật <b>memory dùng chung</b> (trên dashboard): <code>autoMemoryDirectory</code> trỏ vào <code>&lt;dự án&gt;/.claude/memory</code>, nên mọi account đọc/ghi cùng một memory.</p>`,
  others: `<p>Các thư mục đã từng chạy <code>claude</code> nhưng không có cấu hình riêng (không CLAUDE.md, không <code>.claude/</code>…), nên chỉ dùng cấu hình global.</p>`,
};
