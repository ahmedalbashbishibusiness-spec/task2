"use strict";

const STRUGGLING_MIN = 40;
const STRUGGLING_MAX = 49;
const GRACE_MARKS = 5;
const MAX_FINAL_AVERAGE = 50;

const MIN_STUDENT_ID = 1;
const MAX_STUDENT_ID = 9999;
const MIN_NAME_LETTERS = 3;
const MAX_NAME_LENGTH = 60;

const STRICT_ID_REGEX = /^[1-9]\d{0,3}$/;
const STUDENT_NAME_REGEX =
  /^[\u0621-\u064A\u0671a-zA-Z][\u0621-\u064A\u0671\u064B-\u0652a-zA-Z]*(?:\s+[\u0621-\u064A\u0671a-zA-Z][\u0621-\u064A\u0671\u064B-\u0652a-zA-Z]*)*$/;
const STRICT_AVERAGE_REGEX = /^\d+(?:\.\d{1,2})?$/;

// البيانات الافتراضية من السكشن الرابع مع أسماء الطلاب
const SAMPLE_STUDENTS = [
  { id: 1, name: "احمد ممدوح السيد", average: 85 },
  { id: 2, name: "سارة محمود حسن", average: 42 },
  { id: 3, name: "يوسف خالد إبراهيم", average: 90 },
  { id: 4, name: "مريم طارق عبدالله", average: 48 },
];

let students = SAMPLE_STUDENTS.map((student) => ({ ...student }));

const studentForm = document.getElementById("studentForm");
const studentIdInput = document.getElementById("studentId");
const studentNameInput = document.getElementById("studentName");
const studentAverageInput = document.getElementById("studentAverage");
const formErrorEl = document.getElementById("formError");

const studentsTableEl = document.getElementById("studentsTable");
const studentsTableBody = document.getElementById("studentsTableBody");
const emptyStudentsState = document.getElementById("emptyStudentsState");
const totalStudentsCount = document.getElementById("totalStudentsCount");

const resetSampleBtn = document.getElementById("resetSampleBtn");
const clearAllBtn = document.getElementById("clearAllBtn");

const statTotalStudents = document.getElementById("statTotalStudents");
const statStrugglingCount = document.getElementById("statStrugglingCount");
const statBeforeAverage = document.getElementById("statBeforeAverage");
const statAfterAverage = document.getElementById("statAfterAverage");

const guardNotice = document.getElementById("guardNotice");
const strugglingTableWrapper = document.getElementById("strugglingTableWrapper");
const strugglingTableBody = document.getElementById("strugglingTableBody");
const breakdownList = document.getElementById("breakdownList");

function roundToTwo(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatNumber(value) {
  const rounded = roundToTwo(value);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function getStudentStatus(average) {
  if (average >= STRUGGLING_MIN && average <= STRUGGLING_MAX) {
    return { label: "متعثر (يستحق الرأفة)", badgeClass: "badge-struggling" };
  }
  if (average >= MAX_FINAL_AVERAGE) {
    return { label: "ناجح", badgeClass: "badge-passed" };
  }
  return { label: "أقل من حد الرأفة (< 40)", badgeClass: "badge-below" };
}

/**
 * تحليل بيانات الطلاب المتعثرين باستخدام filter و map و reduce مع درع الحماية وسقف 50.
 */
function analyzeStrugglingStudents(studentList) {
  // 1. استخدام filter لاستخراج الطلاب المتعثرين (40 إلى 49)
  const strugglingStudents = studentList.filter(
    (s) => s.average >= STRUGGLING_MIN && s.average <= STRUGGLING_MAX
  );

  // 2. استخدام map لإضافة 5 درجات رأفة مع مراعاة ألا يتجاوز المتوسط 50
  const upgradedDetails = strugglingStudents.map((s) => {
    const rawUpgraded = roundToTwo(s.average + GRACE_MARKS);
    const newAverage = Math.min(rawUpgraded, MAX_FINAL_AVERAGE);
    return {
      id: s.id,
      name: s.name,
      originalAverage: s.average,
      appliedGrace: roundToTwo(newAverage - s.average),
      newAverage,
      isCapped: rawUpgraded > MAX_FINAL_AVERAGE,
    };
  });

  const upgradedGrades = upgradedDetails.map((item) => item.newAverage);

  // 3. استخدام reduce لجمع الدرجات قبل التعديل وبعده
  const totalBefore = roundToTwo(
    strugglingStudents.reduce((sum, s) => sum + s.average, 0)
  );
  const totalUpgraded = roundToTwo(
    upgradedGrades.reduce((sum, grade) => sum + grade, 0)
  );

  // 4. حساب المتوسط مع تفعيل "درع الحماية" لتجنب القسمة على صفر
  let beforeAverage = 0;
  let upgradedAverage = 0;
  if (strugglingStudents.length > 0) {
    beforeAverage = roundToTwo(totalBefore / strugglingStudents.length);
    upgradedAverage = Math.min(
      roundToTwo(totalUpgraded / strugglingStudents.length),
      MAX_FINAL_AVERAGE
    );
  }

  return {
    strugglingStudents,
    upgradedDetails,
    upgradedGrades,
    totalBefore,
    totalUpgraded,
    beforeAverage,
    upgradedAverage,
  };
}

function showFormError(message, invalidInput = null) {
  clearFieldValidationStyles();
  if (invalidInput) {
    invalidInput.classList.add("input-invalid");
    invalidInput.setAttribute("aria-invalid", "true");
    invalidInput.focus();
  }
  formErrorEl.textContent = message;
  formErrorEl.hidden = false;
}

function clearFieldValidationStyles() {
  [studentIdInput, studentNameInput, studentAverageInput].forEach((input) => {
    input.classList.remove("input-invalid");
    input.removeAttribute("aria-invalid");
  });
}

function clearFormError() {
  clearFieldValidationStyles();
  formErrorEl.textContent = "";
  formErrorEl.hidden = true;
}

function validateStudentId(rawId) {
  if (rawId === "") {
    return { valid: false, message: "يرجى إدخال رقم الطالب (ID)." };
  }
  if (!STRICT_ID_REGEX.test(rawId)) {
    return {
      valid: false,
      message: `رقم الطالب غير صالح: أدخل رقماً صحيحاً محدداً من ${MIN_STUDENT_ID} إلى ${MAX_STUDENT_ID} فقط (بدون حروف أو رموز أو أصفار بادئة).`,
    };
  }
  const id = Number(rawId);
  if (id < MIN_STUDENT_ID || id > MAX_STUDENT_ID) {
    return {
      valid: false,
      message: `رقم الطالب يجب أن يكون بين ${MIN_STUDENT_ID} و ${MAX_STUDENT_ID}.`,
    };
  }
  if (students.some((student) => student.id === id)) {
    return {
      valid: false,
      message: `رقم الطالب (${id}) مسجل بالفعل، يرجى إدخال رقم ID غير مكرر.`,
    };
  }
  return { valid: true, value: id };
}

function validateStudentName(rawName) {
  const normalized = rawName.replace(/\s+/g, " ").trim();
  if (normalized === "") {
    return { valid: false, message: "يرجى إدخال اسم الطالب." };
  }
  if (normalized.length > MAX_NAME_LENGTH) {
    return {
      valid: false,
      message: `اسم الطالب طويل جداً (الحد الأقصى ${MAX_NAME_LENGTH} حرفاً).`,
    };
  }
  if (!STUDENT_NAME_REGEX.test(normalized)) {
    return {
      valid: false,
      message: "اسم الطالب يجب أن يحتوي على حروف عربية أو إنجليزية فقط (ممنوع الأرقام أو الرموز).",
    };
  }
  const words = normalized.split(" ");
  const hasShortWord = words.some(
    (word) => word.replace(/[\u064B-\u0652]/g, "").length < 2
  );
  const compactLetters = normalized
    .replace(/\s+/g, "")
    .replace(/[\u064B-\u0652]/g, "");
  if (compactLetters.length < MIN_NAME_LETTERS || hasShortWord) {
    return {
      valid: false,
      message: "يرجى إدخال اسم طالب حقيقي (كل كلمة حرفان على الأقل وبإجمالي 3 أحرف فأكثر).",
    };
  }
  if (/^(.)\1+$/i.test(compactLetters)) {
    return {
      valid: false,
      message: "يرجى إدخال اسم طالب صحيح وليس حروفاً مكررة.",
    };
  }
  return { valid: true, value: normalized };
}

function validateStudentAverage(rawAverage, hasBadInput) {
  if (hasBadInput) {
    return {
      valid: false,
      message: "متوسط الدرجات يجب أن يكون رقماً صحيحاً أو عشرياً فقط بين 0 و 100.",
    };
  }
  if (rawAverage === "") {
    return { valid: false, message: "يرجى إدخال متوسط الدرجات (Average)." };
  }
  if (!STRICT_AVERAGE_REGEX.test(rawAverage)) {
    return {
      valid: false,
      message: "متوسط الدرجات يجب أن يكون رقماً صالحاً من 0 إلى 100 (بحد أقصى خانتان عشريتان).",
    };
  }
  const average = Number(rawAverage);
  if (!Number.isFinite(average) || average < 0 || average > 100) {
    return { valid: false, message: "متوسط الدرجات يجب أن يكون بين 0 و 100." };
  }
  return { valid: true, value: roundToTwo(average) };
}

function createTextCell(text, className = "", label = "") {
  const td = document.createElement("td");
  if (className) {
    td.className = className;
  }
  if (label) {
    td.dataset.label = label;
  }
  td.textContent = text;
  return td;
}

function renderAllStudentsTable() {
  studentsTableBody.replaceChildren();
  totalStudentsCount.textContent = String(students.length);

  if (students.length === 0) {
    studentsTableEl.hidden = true;
    emptyStudentsState.hidden = false;
    return;
  }

  studentsTableEl.hidden = false;
  emptyStudentsState.hidden = true;

  students.forEach((student) => {
    const tr = document.createElement("tr");

    tr.appendChild(createTextCell(String(student.id), "num-cell", "رقم الطالب (ID)"));
    tr.appendChild(createTextCell(student.name, "name-cell", "اسم الطالب"));
    tr.appendChild(createTextCell(formatNumber(student.average), "num-cell", "متوسط الدرجات"));

    const statusTd = document.createElement("td");
    statusTd.dataset.label = "الحالة";
    const statusInfo = getStudentStatus(student.average);
    const badge = document.createElement("span");
    badge.className = `status-badge ${statusInfo.badgeClass}`;
    badge.textContent = statusInfo.label;
    statusTd.appendChild(badge);
    tr.appendChild(statusTd);

    const actionTd = document.createElement("td");
    actionTd.dataset.label = "إجراء";
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-outline-danger btn-sm";
    deleteBtn.textContent = "حذف";
    deleteBtn.dataset.deleteId = String(student.id);
    deleteBtn.setAttribute("aria-label", `حذف الطالب رقم ${student.id}`);
    actionTd.appendChild(deleteBtn);
    tr.appendChild(actionTd);

    studentsTableBody.appendChild(tr);
  });
}

function renderBreakdown(analysis) {
  breakdownList.replaceChildren();

  const items = [];

  if (analysis.strugglingStudents.length === 0) {
    items.push({
      chip: "filter()",
      text: `عدد الطلاب ضمن النطاق (40 – 49): 0 طالب.`,
    });
    items.push({
      chip: "Guard Clause",
      text: `بما أن عدد الطلاب المتعثرين = 0، تم تفعيل درع الحماية لتفادي القسمة على صفر وتعيين المتوسط النهائي إلى 0.`,
    });
  } else {
    const originalListText = analysis.strugglingStudents
      .map((s) => formatNumber(s.average))
      .join("، ");
    const upgradedListText = analysis.upgradedGrades
      .map((g) => formatNumber(g))
      .join("، ");

    items.push({
      chip: "filter()",
      text: `استخراج ${analysis.strugglingStudents.length} طالب متعثر بمتوسطات: [${originalListText}].`,
    });
    items.push({
      chip: "map()",
      text: `إضافة 5 درجات رأفة بحد أقصى 50 لكل طالب لتصبح الدرجات الجديدة: [${upgradedListText}].`,
    });
    items.push({
      chip: "reduce()",
      text: `مجموع الدرجات المعدلة = ${formatNumber(analysis.totalUpgraded)} (بدلاً من ${formatNumber(analysis.totalBefore)} قبل الرأفة).`,
    });
    items.push({
      chip: "Guard Clause",
      text: `المتوسط الجديد النهائي = ${formatNumber(analysis.totalUpgraded)} ÷ ${analysis.strugglingStudents.length} = ${formatNumber(analysis.upgradedAverage)} (لا يتجاوز 50).`,
    });
  }

  items.forEach(({ chip, text }) => {
    const li = document.createElement("li");
    const chipEl = document.createElement("span");
    chipEl.className = "code-chip";
    chipEl.textContent = chip;

    li.appendChild(chipEl);
    li.appendChild(document.createTextNode(` ${text}`));
    breakdownList.appendChild(li);
  });
}

function renderResults(analysis) {
  statTotalStudents.textContent = String(students.length);
  statStrugglingCount.textContent = String(analysis.strugglingStudents.length);
  statBeforeAverage.textContent = formatNumber(analysis.beforeAverage);
  statAfterAverage.textContent = formatNumber(analysis.upgradedAverage);

  strugglingTableBody.replaceChildren();

  if (analysis.upgradedDetails.length === 0) {
    guardNotice.hidden = false;
    strugglingTableWrapper.hidden = true;
  } else {
    guardNotice.hidden = true;
    strugglingTableWrapper.hidden = false;

    analysis.upgradedDetails.forEach((item) => {
      const tr = document.createElement("tr");

      tr.appendChild(createTextCell(String(item.id), "num-cell", "رقم الطالب (ID)"));
      tr.appendChild(createTextCell(item.name, "name-cell", "اسم الطالب"));
      tr.appendChild(createTextCell(formatNumber(item.originalAverage), "num-cell", "المتوسط الأصلي"));

      const graceTd = document.createElement("td");
      graceTd.className = "num-cell";
      graceTd.dataset.label = "درجات الرأفة المضافة";
      if (item.isCapped) {
        graceTd.textContent = `+${formatNumber(item.appliedGrace)} (من أصل +${GRACE_MARKS})`;
      } else {
        graceTd.textContent = `+${formatNumber(item.appliedGrace)}`;
      }
      tr.appendChild(graceTd);

      const newAvgTd = document.createElement("td");
      newAvgTd.className = "num-cell";
      newAvgTd.dataset.label = "المتوسط الجديد بعد الرأفة";
      const valueGroup = document.createElement("span");
      valueGroup.className = "cell-value-group";
      valueGroup.appendChild(document.createTextNode(formatNumber(item.newAverage)));
      if (item.isCapped) {
        const capBadge = document.createElement("span");
        capBadge.className = "status-badge badge-cap";
        capBadge.textContent = "سقف 50";
        valueGroup.appendChild(capBadge);
      }
      newAvgTd.appendChild(valueGroup);
      tr.appendChild(newAvgTd);

      strugglingTableBody.appendChild(tr);
    });
  }

  renderBreakdown(analysis);
}

function renderApp() {
  renderAllStudentsTable();
  const analysis = analyzeStrugglingStudents(students);
  renderResults(analysis);
}

function handleAddStudent(event) {
  event.preventDefault();
  clearFormError();

  const idResult = validateStudentId(studentIdInput.value.trim());
  if (!idResult.valid) {
    showFormError(idResult.message, studentIdInput);
    return;
  }

  const nameResult = validateStudentName(studentNameInput.value);
  if (!nameResult.valid) {
    showFormError(nameResult.message, studentNameInput);
    return;
  }

  const avgHasBadInput = Boolean(
    studentAverageInput.validity && studentAverageInput.validity.badInput
  );
  const avgResult = validateStudentAverage(
    studentAverageInput.value.trim(),
    avgHasBadInput
  );
  if (!avgResult.valid) {
    showFormError(avgResult.message, studentAverageInput);
    return;
  }

  students.push({
    id: idResult.value,
    name: nameResult.value,
    average: avgResult.value,
  });

  studentForm.reset();
  studentIdInput.focus();
  renderApp();
}

[studentIdInput, studentNameInput, studentAverageInput].forEach((input) => {
  input.addEventListener("input", () => {
    if (input.classList.contains("input-invalid")) {
      clearFormError();
    }
  });
});

studentForm.addEventListener("submit", handleAddStudent);

studentsTableBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-delete-id]");
  if (!button) return;

  const targetId = Number(button.dataset.deleteId);
  students = students.filter((student) => student.id !== targetId);
  clearFormError();
  renderApp();
});

resetSampleBtn.addEventListener("click", () => {
  students = SAMPLE_STUDENTS.map((student) => ({ ...student }));
  clearFormError();
  renderApp();
});

clearAllBtn.addEventListener("click", () => {
  students = [];
  clearFormError();
  renderApp();
});

renderApp();
