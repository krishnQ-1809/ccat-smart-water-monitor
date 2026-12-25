#pragma once

// Setup page pieces. The network list is built in wifi_setup.cpp between
// SETUP_PAGE_TOP and SETUP_PAGE_BOTTOM. System fonts only: the phone has no
// internet while it is connected to CCat-Setup.

static const char SETUP_PAGE_HEAD[] = R"HTML(<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ตั้ง Wi-Fi ให้ชาม CCat</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#171717;font-family:system-ui,sans-serif;font-size:14px;line-height:22px}
.wrap{max-width:420px;margin:0 auto;padding:28px 16px 32px}
.ip{font-size:13px;line-height:20px;color:#737373;font-family:ui-monospace,monospace}
h1{font-size:24px;font-weight:500;line-height:1.2;margin:4px 0 0}
p{margin:0}
.lead{color:#525252;margin-top:8px}
.list{margin-top:16px}
.net{display:block;position:relative;cursor:pointer}
.net input{position:absolute;opacity:0;width:0;height:0}
.row{display:flex;justify-content:space-between;align-items:center;height:44px;padding:0 12px;border-radius:10px}
.net input:checked + .row{background:#eef6f7;outline:1px solid #0f6f7a}
.bars{font-size:12px;color:#737373;font-family:ui-monospace,monospace}
.empty{color:#525252;padding:8px 12px}
.lbl{font-size:13px;line-height:20px;color:#737373}
input.txt{display:block;width:100%;height:44px;border-radius:10px;border:1px solid rgba(23,23,23,.14);background:#fff;padding:0 12px;font:inherit;color:#171717;margin-top:8px}
input.txt::placeholder{color:#a3a3a3}
input.txt:focus{outline:2px solid #0f6f7a;outline-offset:0}
.btn{display:block;width:100%;height:44px;margin-top:16px;border:0;border-radius:10px;background:#0f6f7a;color:#fff;font:inherit;font-weight:500;cursor:pointer}
.err{margin-top:16px;color:#b91c1c;font-size:14px}
.sp{margin-top:16px}
</style>
</head>
<body>
<div class="wrap">
<div class="ip">192.168.4.1</div>
<h1>ตั้ง Wi-Fi ให้ชาม CCat</h1>
<p class="lead">เลือก Wi-Fi ที่ชามจะใช้ส่งข้อมูล ต้องเป็น 2.4 GHz</p>
<form method="post" action="/save">
<div class="list">
)HTML";

// Between the head and the list: error message (if any) is inserted by code.

static const char SETUP_PAGE_FORM[] = R"HTML(</div>
<div class="lbl sp">ไม่เห็นชื่อ Wi-Fi ของคุณ (เช่น Wi-Fi ที่ซ่อนชื่อ) พิมพ์ชื่อเองได้ที่นี่</div>
<input class="txt" type="text" name="custom" placeholder="พิมพ์ชื่อเอง" autocapitalize="none" autocorrect="off" maxlength="32">
<input class="txt sp" type="password" name="pass" placeholder="รหัส Wi-Fi" maxlength="63">
<button class="btn" type="submit">เชื่อมต่อ</button>
<p class="lbl sp">ชามจะรีสตาร์ตแล้วต่อ Wi-Fi ที่เลือก จากนั้นกลับไปเปิดแอป CCat ได้เลย</p>
</form>
</div>
</body>
</html>
)HTML";

static const char SETUP_PAGE_SAVED_HEAD[] = R"HTML(<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ชามกำลังรีสตาร์ต</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#171717;font-family:system-ui,sans-serif;font-size:14px;line-height:22px}
.wrap{max-width:420px;margin:0 auto;padding:28px 16px 32px}
h1{font-size:24px;font-weight:500;line-height:1.2;margin:4px 0 0}
p{margin:8px 0 0;color:#525252}
</style>
</head>
<body>
<div class="wrap">
<h1>ชามกำลังรีสตาร์ต</h1>
<p>บันทึก Wi-Fi 
)HTML";

static const char SETUP_PAGE_SAVED_TAIL[] = R"HTML( แล้ว ชามจะต่อ Wi-Fi นี้ภายในไม่กี่วินาที จากนั้นกลับไปเปิดแอป CCat ได้เลย</p>
<p>ถ้าต่อไม่ได้ ชามจะกลับมาเปิด CCat-Setup ให้ตั้งค่าใหม่</p>
</div>
</body>
</html>
)HTML";
