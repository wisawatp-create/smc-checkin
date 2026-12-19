// 1. ตั้งค่า LINE LIFF ID และ URL ของ Google Apps Script Web App
const LIFF_ID = "2013277405-LJzfWTAr";
const GAS_URL = "https://script.google.com/macros/s/AKfycbwE1w9Njv8UlAnpz_WpgPdrudzxhmdI3wPSOZkPckQc5PsXe3CHuQLyxsa6Lvc7ph64mg/exec";

// =========================================================
// ตั้งค่าหลัก (เปลี่ยนให้ตรงกับของจริง)
// =========================================================

let currentProfile = null;
let allStaffData = [];

const form = document.getElementById('smc-register-form');
const groupSelect = document.getElementById('department');
const nameSelect = document.getElementById('full-name');
const submitBtn = document.getElementById('submit-btn');
const submitBtnText = document.getElementById('submit-btn-text');
const errorMsg = document.getElementById('form-error-msg');
const successBanner = document.getElementById('register-success-banner');
const successDetail = document.getElementById('register-success-detail');

const dupBackdrop = document.getElementById('duplicate-modal-backdrop');
const dupDescEl = document.getElementById('dup-modal-desc');
const dupGroupEl = document.getElementById('dup-modal-group');
const closeDupBtn = document.getElementById('close-dup-modal-btn');
const confirmDupBtn = document.getElementById('confirm-dup-modal-btn');
const dismissDupBtn = document.getElementById('dismiss-dup-modal-btn');

// เปิด Modal แจ้งเตือนลงทะเบียนซ้ำ
function openDuplicateModal(message, groupText) {
  dupDescEl.textContent = message;
  dupGroupEl.textContent = groupText || '-';
  dupBackdrop.hidden = false;
}

// ปิด Modal และปิดหน้าต่าง LIFF เมื่อเปิดอยู่ในแอป LINE
function closeModalAndExitIfInClient() {
  dupBackdrop.hidden = true;
  if (typeof liff !== 'undefined' && liff.isInClient()) {
    liff.closeWindow();
  }
}

closeDupBtn.addEventListener('click', closeModalAndExitIfInClient);
confirmDupBtn.addEventListener('click', closeModalAndExitIfInClient);

dismissDupBtn.addEventListener('click', function () {
  dupBackdrop.hidden = true;
  nameSelect.selectedIndex = 0;
  nameSelect.focus();
});

// กรองรายชื่อใน Dropdown ตามกลุ่มที่เลือก
groupSelect.addEventListener('change', function () {
  const selectedGroup = groupSelect.value;
  nameSelect.innerHTML = '<option value="" disabled selected>เลือกรายชื่อพนักงาน</option>';
  const filtered = allStaffData.filter(item => item.group === selectedGroup);
  filtered.forEach(item => {
    const opt = document.createElement('option');
    opt.value = item.name;
    opt.textContent = item.name;
    nameSelect.appendChild(opt);
  });
  nameSelect.disabled = false;
});

// โหลดรายชื่อทั้งหมดจากแท็บ StaffList
async function loadStaffList() {
  try {
    const res = await fetch(`${GAS_URL}?t=${Date.now()}`);
    const result = await res.json();
    if (result.status === "success" && Array.isArray(result.data)) {
      allStaffData = result.data;
      const uniqueGroups = [...new Set(allStaffData.map(item => item.group))];

      groupSelect.innerHTML = '<option value="" disabled selected>เลือกกลุ่มที่สังกัด</option>';
      uniqueGroups.forEach(group => {
        const opt = document.createElement('option');
        opt.value = group;
        opt.textContent = group;
        groupSelect.appendChild(opt);
      });
      groupSelect.disabled = false;
      nameSelect.innerHTML = '<option value="" disabled selected>กรุณาเลือกกลุ่มก่อน</option>';
      submitBtn.disabled = false;
    } else {
      throw new Error(result.message || "ไม่สามารถโหลดรายชื่อได้");
    }
  } catch (err) {
    console.error("Load staff error:", err);
    groupSelect.innerHTML = '<option value="" disabled selected>โหลดข้อมูลไม่สำเร็จ</option>';
    errorMsg.textContent = "ไม่สามารถดึงรายชื่อจากระบบได้ กรุณาปิดแล้วเปิดใหม่อีกครั้ง";
    errorMsg.hidden = false;
  }
}

// เริ่มต้นการทำงานของ LINE LIFF
async function main() {
  try {
    await liff.init({ liffId: LIFF_ID });
    if (!liff.isLoggedIn()) {
      liff.login({ redirectUri: window.location.href });
      return;
    }
    currentProfile = await liff.getProfile();
    document.getElementById('line-status-text').textContent = 'เชื่อมต่อบัญชี LINE แล้ว';
    document.getElementById('line-display-name').textContent = currentProfile.displayName;
    if (currentProfile.pictureUrl) {
      document.getElementById('line-avatar').src = currentProfile.pictureUrl;
    }
    await loadStaffList();
  } catch (err) {
    console.error("LIFF Init Error:", err);
    document.getElementById('line-status-text').textContent = 'เชื่อมต่อ LINE ไม่สำเร็จ';
  }
}

// ส่งข้อมูลลงทะเบียนไป Google Apps Script
form.addEventListener('submit', async function (e) {
  e.preventDefault();
  const selectedGroup = groupSelect.value;
  const selectedName = nameSelect.value;

  if (!selectedGroup || !selectedName) {
    errorMsg.textContent = 'กรุณาเลือกรายชื่อพนักงานและกลุ่มที่สังกัดให้ครบถ้วน';
    errorMsg.hidden = false;
    successBanner.hidden = true;
    return;
  }

  errorMsg.hidden = true;
  submitBtn.disabled = true;
  const originalText = submitBtnText.textContent;
  submitBtnText.textContent = 'กำลังบันทึกข้อมูล...';

  const payload = {
    action: "register",
    userId: currentProfile ? currentProfile.userId : "",
    displayName: currentProfile ? currentProfile.displayName : "",
    group: selectedGroup,
    name: selectedName
  };

  try {
    const response = await fetch(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (result.status === "success") {
      successDetail.textContent = 'ลงทะเบียน ' + selectedName + ' (' + selectedGroup + ') เรียบร้อยแล้ว';
      successBanner.hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });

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
      const msg = String(result.message || "เกิดข้อผิดพลาดในการลงทะเบียน");
      successBanner.hidden = true;
      openDuplicateModal(msg, selectedGroup);
    }
  } catch (error) {
    console.error("Submit Error:", error);
    errorMsg.textContent = "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง";
    errorMsg.hidden = false;
  } finally {
    submitBtn.disabled = false;
    submitBtnText.textContent = originalText;
  }
});

main();
