/**
 * Dán vào Google Sheet "Tài khoản đăng ký" (Tiện ích mở rộng > Apps Script), rồi Triển khai > Ứng dụng web
 * (Thực thi với tư cách: Tôi; Ai có quyền truy cập: Bất kỳ ai). Máy chủ Supabase gửi tài khoản mới tới địa chỉ ứng dụng web này
 * ngay khi có người đăng ký. Đặt SECRET trong Cài đặt dự án > Thuộc tính tập lệnh, tên SECRET, cùng giá trị đã lưu trên máy chủ.
 */
function doPost(e) {
  const body = JSON.parse(e.postData.contents || '{}')
  const secret = PropertiesService.getScriptProperties().getProperty('SECRET')
  if (!secret || body.secret !== secret) return ContentService.createTextOutput('denied')
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName('Tài khoản')
    const last = Math.max(sh.getLastRow(), 1)
    const have = new Set(sh.getRange(2, 3, last, 1).getDisplayValues().flat().map(String).filter(Boolean))
    let added = 0
    for (const r of body.rows || []) {
      const code = String(r.code || '')
      if (!code || have.has(code)) continue
      sh.appendRow(['=ROW()-1', String(r.username || ''), "'" + code, "'" + String(r.at || '')])
      have.add(code); added++
    }
    return ContentService.createTextOutput('ok ' + added)
  } finally { lock.releaseLock() }
}
