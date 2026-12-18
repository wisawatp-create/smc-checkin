// 1. ตั้งค่า LINE LIFF ID และ URL ของ Google Apps Script Web App
const LIFF_ID = "2013277405-LJzfWTAr";
const GAS_URL = "https://script.google.com/macros/s/AKfycbwE1w9Njv8UlAnpz_WpgPdrudzxhmdI3wPSOZkPckQc5PsXe3CHuQLyxsa6Lvc7ph64mg/exec";

let currentUser = null;
let staffData = [];

// เริ่มต้นการทำงานเมื่อเปิดหน้าเว็บ
async function main() {
  try {
    await liff.init({ liffId: LIFF_ID });

    if (!liff.isLoggedIn()) {
      liff.login();
      return;
    }

    currentUser = await liff.getProfile();
    document.getElementById("user-name").innerText = `สวัสดีคุณ ${currentUser.displayName}`;

    // อ่านค่าจาก URL Parameter (?page=register / checkin / checkout)
    const urlParams = new URLSearchParams(window.location.search);
    const page = urlParams.get("page") || "register";

    await renderPage(page);

    document.getElementById("loading").style.display = "none";
    document.getElementById("app").style.display = "block";
  } catch (err) {
    console.error(err);
    document.getElementById("loading").innerHTML = `<p class="error-text">เกิดข้อผิดพลาด: ${err.message}</p>`;
  }
}

// แสดงเนื้อหาตามหน้าที่กดมาจาก Rich Menu
async function renderPage(page) {
  const titleEl = document.getElementById("page-title");
  const contentEl = document.getElementById("content");

  if (page === "register") {
    titleEl.innerText = "ลงทะเบียนใช้งาน";
    contentEl.innerHTML = `<p style="text-align:center; color:#666;">กำลังโหลดรายชื่อบุคลากร...</p>`;

    try {
      const response = await fetch(GAS_URL);
      const result = await response.json();

      if (result.status !== "success") {
        throw new Error(result.message);
      }

      staffData = result.data;
      const groups = ["เภสัชกร", "จพ.เภสัชกรรม", "เจ้าหน้าที่สนับสนุน"];

      contentEl.innerHTML = `
        <label for="group">กลุ่มงาน / ตำแหน่ง</label>
        <select id="group" onchange="updateNameOptions()" required>
          <option value="">-- เลือกกลุ่ม --</option>
          ${groups.map(g => `<option value="${g}">${g}</option>`).join("")}
        </select>

        <label for="staffName">ชื่อ - นามสกุล</label>
        <select id="staffName" disabled required>
          <option value="">-- กรุณาเลือกกลุ่มก่อน --</option>
        </select>

        <button id="submit-btn" onclick="sendData('register')">ยืนยันลงทะเบียน</button>
      `;
    } catch (err) {
      contentEl.innerHTML = `<p class="error-text">โหลดรายชื่อไม่สำเร็จ: ${err.message}</p>`;
    }

  } else if (page === "checkin") {
    titleEl.innerText = "Check-in (เข้างาน)";
    contentEl.innerHTML = `
      <button id="submit-btn" onclick="sendData('checkin')">กดยืนยัน Check-in</button>
    `;

  } else if (page === "checkout") {
    titleEl.innerText = "Check-out (ออกงาน)";
    contentEl.innerHTML = `
      <button id="submit-btn" class="btn-checkout" onclick="sendData('checkout')">กดยืนยัน Check-out</button>
    `;
  }
}

// กรองรายชื่อให้ตรงกับกลุ่มที่เลือก
function updateNameOptions() {
  const selectedGroup = document.getElementById("group").value;
  const nameSelect = document.getElementById("staffName");

  if (!selectedGroup) {
    nameSelect.innerHTML = `<option value="">-- กรุณาเลือกกลุ่มก่อน --</option>`;
    nameSelect.disabled = true;
    return;
  }

  const filteredStaff = staffData.filter(item => item.group === selectedGroup);

  if (filteredStaff.length === 0) {
    nameSelect.innerHTML = `<option value="">-- ไม่พบรายชื่อในกลุ่มนี้ --</option>`;
    nameSelect.disabled = true;
    return;
  }

  nameSelect.innerHTML = `<option value="">-- เลือกชื่อ-นามสกุล --</option>` +
    filteredStaff.map(person => `<option value="${person.name}">${person.name}</option>`).join("");

  nameSelect.disabled = false;
}

// ส่งข้อมูลไปยัง Google Apps Script
async function sendData(actionType) {
  const btn = document.getElementById("submit-btn");

  const payload = {
    userId: currentUser.userId,
    displayName: currentUser.displayName,
    action: actionType
  };

  if (actionType === "register") {
    const group = document.getElementById("group").value;
    const name = document.getElementById("staffName").value;

    if (!group || !name) {
      alert("กรุณาเลือกกลุ่มและชื่อ-นามสกุลให้ครบถ้วน");
      return;
    }

    payload.group = group;
    payload.name = name;
  }

  btn.disabled = true;
  const originalText = btn.innerText;
  btn.innerText = "กำลังบันทึกข้อมูล...";

  try {
    const response = await fetch(GAS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (result.status === "success") {
      if (liff.isInClient()) {
        try {
          await liff.sendMessages([
            {
              type: "text",
              text: "ลงทะเบียน"
            }
          ]);
        } catch (msgErr) {
          console.error("Send message error:", msgErr);
          alert("ลงทะเบียนสำเร็จแล้ว แต่ส่งข้อความเข้าแชทไม่สำเร็จ: " + msgErr.message);
        }
        liff.closeWindow();
      } else {
        alert("ลงทะเบียนเรียบร้อยแล้ว กรุณากลับไปที่ห้องแชท LINE");
      }
    } else {
      alert("เกิดข้อผิดพลาด: " + result.message);

      // ปิดหน้าต่างอัตโนมัติเมื่อเปิดอยู่ในแอป LINE และเป็นข้อความแจ้งเตือนว่าเคยลงทะเบียนแล้ว/ชื่อซ้ำ
      if (
        liff.isInClient() &&
        (result.message.includes("เคยลงทะเบียน") || result.message.includes("ถูกใช้ลงทะเบียน"))
      ) {
        liff.closeWindow();
      }
    }
  } catch (error) {
    console.error("Error:", error);
    alert("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
  } finally {
    btn.disabled = false;
    btn.innerText = originalText;
  }
}

main();
