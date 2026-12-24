// ============================================================
// CONFIG
// ============================================================
const GAS_URL = 'https://script.google.com/macros/s/AKfycbwQmcHc6u5o3cTeuA99CupPk62ntkSiX1rokiDLey99ZfNwvOcLJoAXaJ6Xzz08Hlhe/exec';

// ============================================================
// 평가 항목
// ============================================================
const EVAL_ITEMS = [
  { id:'q01', title:'기계·기구 또는 설비의\n안전·보건 점검 및 이상 유무 확인',
    desc:'멀티콘센트, 전등, 자동문, 에어컨, 사다리, 소화기, 리프트, 승강기, 소방설비 등',
    scores:{high:10,mid:null,low:0},
    criteria:{high:'해당 매장 보유 설비의 점검 또는 유지보수 이력 확인 가능', low:'점검자료 없음 또는 이상사항 미조치'} },
  { id:'q02', title:'작업복·보호구 및 방호장치\n점검과 착용·사용 교육·지도',
    desc:'보호구 지급대장, TBM 실시, 신규채용 시 교육 실시 여부 확인',
    scores:{high:10,mid:5,low:0},
    criteria:{high:'보호구 지급대장 6개월, TBM 실시, 신규채용 시 교육 실시 완료', mid:'위 항목 중 1가지 미흡', low:'보호구 지급대장과 교육·지도 기록 모두 없음'} },
  { id:'q03', title:'산업재해 보고 및 응급조치',
    desc:'산업재해 발생 시 즉시 보고, 응급조치, 산업재해조사표 등',
    scores:{high:15,mid:null,low:0},
    criteria:{high:'산업재해 발생 건 전부 즉시 보고 및 조치 완료', low:'미보고 또는 지연 보고가 1건이라도 발생'} },
  { id:'q04', title:'작업장 정리·정돈 및\n통로 확보 확인·감독',
    desc:'순회점검일지 작성, 통로·비상통로 확보, 후방공간 정리정돈 확인',
    scores:{high:10,mid:null,low:0},
    criteria:{high:'순회점검표 월 4회 이상 작성', low:'순회점검일지 미작성 월이 있음'} },
  { id:'q05', title:'안전·보건관리자 또는\n기관에 대한 협조',
    desc:'안전보건팀 요청사항, 비상대피훈련, 개선요청 사항 협조 및 이행 여부',
    scores:{high:10,mid:null,low:0},
    criteria:{high:'비상대피훈련 결과보고 1건 이상 완료', low:'훈련은 실시했으나 결과보고 자료 없음'} },
  { id:'q06', title:'위험성평가 참여 및 실행',
    desc:'위험성평가 참여자료, 위험요인 확인, 개선조치 실행 내역 확인',
    scores:{high:15,mid:8,low:0},
    criteria:{high:'위험성평가 참여자료 및 개선조치 완료 내역 확인', mid:'위험성평가는 참여했으나 개선조치 완료 내역 없음', low:'위험성평가 미참여 또는 개선조치 미실행'} },
  { id:'q07', title:'법규 및 지침 준수 여부',
    desc:'ISO 가이드 PDF 확인 후 매장 안전보건 절차서, 실행문서, 서류, 위험표지 확인',
    scores:{high:5,mid:3,low:0},
    criteria:{high:'안전보건 절차서·실행문서·서류·표지 보관/게시 상태 확인 가능', mid:'일부 자료 누락 또는 최신화 필요', low:'확인 가능한 안전보건 문서·서류·표지 없음'},
    guide:{href:'assets/ISO_guide.pdf', label:'📘 ISO 가이드'} }
];

// ============================================================
// 전역 상태
// ============================================================
let orgTree = {};
let answers = {};
let currentIdx = 0;
let selectedOrg = { hq:'', dept:'', team:'', store:'' };
let selectedHalf = '';   // '상반기' | '하반기'
let signCanvas, signCtx, isDrawing = false, hasSigned = false;
let orgLoaded = false;
let guideStepsAllShown = false;

// ============================================================
// 초기화
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  // 서명 화면 제거했으므로 initSignCanvas 호출 안 함
  // 평가 기간 기본값: 현재 월 기준 (1~6월 상반기, 7~12월 하반기). 사용자가 바꿀 수 있음
  setHalf(new Date().getMonth() >= 6 ? '하반기' : '상반기');
  startGuideAndLoad();
  // 임시저장 확인 (가이드 스텝 다 나온 뒤 약간 늦게)
  setTimeout(checkDraft, 3500);
});

// ============================================================
// 가이드 팝업 — 처음 접속한 기기에서만 자동 표시
// 이후에는 상단 '가이드' 버튼으로만 열림
// ============================================================
// v2: 가이드에 '자주 묻는 질문'을 추가해서, 이전에 가이드를 본 사람에게도 한 번 더 보이도록 키 변경
const GUIDE_SEEN_KEY = 'daiso_eval_guide_seen_v2';
const GUIDE_STEPS = [0, 1, 2, 3, 4];   // gs-0 ~ gs-3: 이용 순서, gs-4: 자주 묻는 질문

function isGuideSeen() {
  try { return !!localStorage.getItem(GUIDE_SEEN_KEY); } catch(_) { return false; }
}
function markGuideSeen() {
  try { localStorage.setItem(GUIDE_SEEN_KEY, '1'); } catch(_) {}
}

function startGuideAndLoad() {
  loadOrgTree();  // GitHub assets/org.json 로드 (거의 즉시)

  if (isGuideSeen()) {
    // 이미 본 사용자: 팝업은 숨겨진 상태. 다시 열 때 바로 보이도록 스텝만 미리 표시
    GUIDE_STEPS.forEach(i => {
      const el = document.getElementById(`gs-${i}`);
      if (el) { el.classList.remove('guide-step-hidden'); el.classList.add('guide-step-visible'); }
    });
    guideStepsAllShown = true;
    tryActivateGuideBtn();
    return;
  }

  // 스텝 4개를 0.6초 간격으로 순차 등장 (팝업 등장 후 0.4초 뒤 시작)
  GUIDE_STEPS.forEach(i => {
    setTimeout(() => {
      const el = document.getElementById(`gs-${i}`);
      if (el) { el.classList.remove('guide-step-hidden'); el.classList.add('guide-step-visible'); }
      if (i === GUIDE_STEPS[GUIDE_STEPS.length - 1]) { guideStepsAllShown = true; tryActivateGuideBtn(); }
    }, 400 + 600 * (i + 1));
  });
}

function tryActivateGuideBtn() {
  if (!orgLoaded || !guideStepsAllShown) return;
  const btn = document.getElementById('guide-btn');
  if (btn) btn.disabled = false;
}

function closeGuide() {
  document.getElementById('guide-overlay').style.display = 'none';
  markGuideSeen();
}

// 상단 '가이드' 버튼 — 언제든 다시 보기
function openGuide() {
  GUIDE_STEPS.forEach(i => {
    const el = document.getElementById(`gs-${i}`);
    if (el) { el.classList.remove('guide-step-hidden'); el.classList.add('guide-step-visible'); }
  });
  guideStepsAllShown = true;
  const btn = document.getElementById('guide-btn');
  if (btn) { btn.disabled = false; btn.textContent = '확인'; }
  document.getElementById('guide-overlay').style.display = 'flex';
}

// ============================================================
// 조직도 로드 — GitHub assets/org.json (GAS 호출 없음 → 안정적)
// 구조: { 부문: { 부서: [팀1, 팀2, ...] } }
// ============================================================
async function loadOrgTree() {
  try {
    const res = await fetch('assets/org.json');
    orgTree = await res.json();
  } catch(e) {
    console.error('조직도 로드 실패', e);
    orgTree = {};
  }
  orgLoaded = true;
  tryActivateGuideBtn();
}

// ============================================================
// 평가 기간(상/하반기) 선택
// ============================================================
function setHalf(half) {
  selectedHalf = (half === '상반기' || half === '하반기') ? half : '';
  document.querySelectorAll('.half-btn').forEach(b => {
    b.classList.toggle('sel', b.dataset.half === selectedHalf);
  });
}

function selectHalf(btn) {
  setHalf(btn.dataset.half);
  checkReady();  // 반기가 바뀌면 중복 여부도 다시 확인
}

// ============================================================
// 계단식 조직도 선택
// 영업본부 → 부서 → 팀 → 매장명 직접 입력
// ============================================================
function selectHq(btn) {
  document.querySelectorAll('.hq-btn').forEach(b => b.classList.remove('sel'));
  btn.classList.add('sel');
  selectedOrg.hq = btn.dataset.val;
  selectedOrg.dept = ''; selectedOrg.team = ''; selectedOrg.store = '';

  // 공통 초기화
  hide('fg-dept'); hide('fg-team'); hide('fg-dept-text'); hide('fg-team-text');
  hide('fg-store'); hide('fg-empid'); hide('fg-name'); hide('divider-person');

  if (selectedOrg.hq === '본사') {
    // 본사: 조직이 매우 다양하므로 부서/팀 모두 직접 입력. 매장 개념 없음(fg-store 숨김 유지)
    document.getElementById('inp-dept').value = '';
    document.getElementById('inp-team').value = '';
    show('fg-dept-text');
    show('fg-team-text');
  } else {
    // 영업본부: 기존 계단식 드롭다운
    const depts = Object.keys(orgTree[selectedOrg.hq] || {});
    fillSelect('sel-dept', depts, '부서를 선택하세요');
    show('fg-dept');
  }
  checkReady();
}

function selectDept() {
  selectedOrg.dept = document.getElementById('sel-dept').value;
  if (!selectedOrg.dept) return;
  selectedOrg.team = ''; selectedOrg.store = '';

  // org.json 구조: { 부서: [팀 배열] }
  const teams = orgTree[selectedOrg.hq]?.[selectedOrg.dept] || [];
  fillSelect('sel-team', teams, '팀을 선택하세요');
  show('fg-team');
  hide('fg-store'); hide('fg-empid'); hide('fg-name'); hide('divider-person');
  checkReady();
}

function selectTeam() {
  selectedOrg.team = document.getElementById('sel-team').value;
  if (!selectedOrg.team) return;
  selectedOrg.store = '';

  // 팀 선택 완료 → 매장명 직접 입력창 표시
  show('fg-store');
  hide('fg-empid'); hide('fg-name'); hide('divider-person');
  document.getElementById('inp-store').value = '';
  document.getElementById('inp-store').focus();
  checkReady();
}

// 본사: 부서명/팀명 직접 입력 시 처리 (본사는 매장 개념이 없어 store=team으로 대체)
function onHqTextInput() {
  selectedOrg.dept = document.getElementById('inp-dept').value.trim();
  selectedOrg.team = document.getElementById('inp-team').value.trim();
  if (selectedOrg.dept && selectedOrg.team) {
    selectedOrg.store = selectedOrg.team; // 매장명 칸 없이, 팀명을 매장명 값으로 사용(시트/중복확인/PDF 호환)
    show('divider-person');
    show('fg-empid');
    show('fg-name');
  } else {
    selectedOrg.store = '';
    hide('fg-empid'); hide('fg-name'); hide('divider-person');
  }
  checkReady();
}

function onStoreInput() {
  selectedOrg.store = document.getElementById('inp-store').value.trim();
  if (selectedOrg.store) {
    show('divider-person');
    show('fg-empid');
    show('fg-name');
  }
  checkReady();
}

function fillSelect(id, opts, placeholder) {
  const sel = document.getElementById(id);
  sel.innerHTML = `<option value="">${placeholder}</option>`;
  opts.forEach(v => {
    const o = document.createElement('option');
    o.value = v; o.textContent = v; sel.appendChild(o);
  });
}

function show(id) { const el = document.getElementById(id); if (el) el.style.display = ''; }
// 사용자가 입력한 글자를 화면(innerHTML)에 넣을 때 태그로 해석되지 않게 변환
function escHtml(s) {
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function hide(id) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }

// ============================================================
// 시작 버튼 활성화 조건
// ============================================================
function checkReady() {
  const ok = selectedHalf &&
             selectedOrg.hq && selectedOrg.dept && selectedOrg.team &&
             selectedOrg.store &&
             document.getElementById('inp-empid')?.value.trim() &&
             document.getElementById('inp-name')?.value.trim();
  const btn = document.getElementById('btn-start');
  if (btn) btn.disabled = !ok;

  const empNum = document.getElementById('inp-empid')?.value.trim();
  if (ok && empNum) {
    checkDuplicate('AD' + empNum, selectedOrg.store, selectedHalf);
  } else {
    // 입력이 덜 된 상태: 진행 중인 확인은 무효화하고 이전 경고는 숨김
    clearTimeout(dupTimer); dupSeq++;
    const msg = document.getElementById('dup-msg');
    if (msg) msg.style.display = 'none';
  }
}

let dupTimer = null;
let dupSeq = 0;   // 가장 최근 입력에 대한 응답만 반영하기 위한 번호

// 서버에 중복 여부 확인: true(중복) / false(없음) / null(확인 실패)
async function fetchDuplicate(empId, store, half) {
  try {
    const res = await fetch(`${GAS_URL}?mode=duplicate&empId=${encodeURIComponent(empId)}&store=${encodeURIComponent(store)}&half=${encodeURIComponent(half)}`);
    const json = await res.json();
    return json.ok ? !!json.isDuplicate : null;
  } catch(_) { return null; }
}

function applyDupResult(isDup, empId, store, half) {
  const msg = document.getElementById('dup-msg');
  const btn = document.getElementById('btn-start');
  if (isDup === true) {
    msg.textContent = `⚠️ [${half}] "${store}" / ${empId}로 이미 제출된 평가가 있습니다.`;
    msg.style.display = 'block';
    if (btn) btn.disabled = true;
  } else {
    msg.style.display = 'none';
  }
}

function checkDuplicate(empId, store, half) {
  clearTimeout(dupTimer);
  const seq = ++dupSeq;
  dupTimer = setTimeout(async () => {
    const isDup = await fetchDuplicate(empId, store, half);
    if (seq !== dupSeq) return;   // 그 사이 입력이 바뀌었으면 이 응답은 버림
    applyDupResult(isDup, empId, store, half);
  }, 600);
}

// ============================================================
// 평가 시작 — 시작 직전에 중복 여부를 한 번 더 확인
// (확인이 끝나기 전에 눌러서, 사진을 다 올린 뒤에야 중복으로 막히는 일 방지)
// ============================================================
async function startEval() {
  const btn   = document.getElementById('btn-start');
  const empId = 'AD' + (document.getElementById('inp-empid')?.value.trim() || '');
  const store = selectedOrg.store, half = selectedHalf;
  if (btn) {
    if (btn.dataset.busy === '1') return;
    btn.dataset.busy = '1'; btn.disabled = true;
    btn.dataset.label = btn.dataset.label || btn.innerHTML;
    btn.innerHTML = '확인 중...';
  }
  clearTimeout(dupTimer); dupSeq++;
  const isDup = await fetchDuplicate(empId, store, half);
  if (btn) { btn.innerHTML = btn.dataset.label; btn.dataset.busy = ''; btn.disabled = false; }
  if (isDup === true) { applyDupResult(true, empId, store, half); return; }

  answers = {};
  EVAL_ITEMS.forEach(item => { answers[item.id] = { score: null, photoUrl: '', photoUrls: [], photoPreviews: [], memo: '' }; });
  currentIdx = 0;
  buildCards();
  showScreen('screen-eval');
  updateProgress();
  updateNav();
  saveDraft();
  maybeAutoFaq(EVAL_ITEMS[0].id);
}

// ============================================================
// 평가 카드 빌드
// ============================================================
function buildCards() {
  const wrap = document.getElementById('eval-wrap');
  wrap.innerHTML = '';
  EVAL_ITEMS.forEach((item, idx) => {
    const hasMid = item.scores.mid !== null;
    const criteria = [
      `<div class="c-row"><span class="c-lbl hi">상</span><span>${item.criteria.high}</span></div>`,
      hasMid ? `<div class="c-row"><span class="c-lbl mid">중</span><span>${item.criteria.mid}</span></div>` : '',
      `<div class="c-row"><span class="c-lbl lo">하</span><span>${item.criteria.low}</span></div>`,
    ].join('');
    const guideHtml = item.guide
      ? `<a href="${item.guide.href}" target="_blank" class="guide-link-btn">${item.guide.label}</a>` : '';

    const card = document.createElement('div');
    card.className = 'eval-card' + (idx === 0 ? ' active' : '');
    card.id = `card-${item.id}`;
    card.innerHTML = `
      <div class="card-head">
        <div class="card-step">항목 ${idx+1} / ${EVAL_ITEMS.length}</div>
        <div class="card-title">${item.title.replace(/\n/g,'<br>')}</div>
        <div class="card-desc">${item.desc}</div>
      </div>
      <div class="card-body">
        <div class="criteria-box">${criteria}</div>
        ${guideHtml}
        ${FAQ[item.id] ? `<button type="button" class="faq-btn" onclick="openFaq('${item.id}')">💬 자주 묻는 질문 <span class="faq-dot">필독</span></button>` : ''}
        <div class="action-row two-col">
          <button type="button" class="action-btn ex-btn" onclick="openExPopup('${item.id}')">
            🖼 증빙 예시
          </button>
          <button type="button" class="action-btn photo-add-btn" onclick="openPhotoSheet('${item.id}')">
            📎 사진 첨부
          </button>
        </div>
        <input type="file" id="photo-cam-${item.id}"  accept="image/*" capture="environment" style="display:none" data-qid="${item.id}" onchange="addPhoto(this)">
        <input type="file" id="photo-alb-${item.id}"  accept="image/*" multiple style="display:none" data-qid="${item.id}" onchange="addPhoto(this)">
        <input type="file" id="photo-file-${item.id}" accept="image/*" multiple style="display:none" data-qid="${item.id}" onchange="addPhoto(this)">
        <div class="photo-preview-list" id="photo-list-${item.id}"></div>
        <div class="level-btns">
          <button class="lv-btn" data-qid="${item.id}" data-lv="상" onclick="pickLevel(this)">
            상<span class="lv-pt">${item.scores.high}점</span>
          </button>
          <button class="lv-btn ${hasMid?'':'lv-disabled'}" data-qid="${item.id}" data-lv="중"
                  onclick="${hasMid?'pickLevel(this)':''}" ${hasMid?'':'disabled'}>
            중<span class="lv-pt">${hasMid ? item.scores.mid+'점' : '—'}</span>
          </button>
          <button class="lv-btn" data-qid="${item.id}" data-lv="하" onclick="pickLevel(this)">
            하<span class="lv-pt">0점</span>
          </button>
        </div>
        ${item.id === ICHK_QID ? `
        <div class="ichk-box" id="ichk-box">
          <div class="ichk-title">📅 상반기 통합점검일</div>
          <div class="ichk-help">상반기에 통합점검을 받은 날짜를 선택해 주세요.</div>
          <div class="ichk-row">
            <input type="date" id="ichk-date" class="ichk-date" onchange="onIchkDate(this.value)">
            <button type="button" id="ichk-none" class="ichk-none" onclick="onIchkNone()">안 받음</button>
          </div>
          <div class="ichk-status" id="ichk-status"></div>
        </div>` : ''}
        <div class="memo-box" id="memo-box-${item.id}">
          <div class="memo-lbl" id="memo-lbl-${item.id}">📝 미흡 사유 (선택)</div>
          <textarea id="memo-${item.id}" rows="2" placeholder="간략히 적어주세요"
                    oninput="answers['${item.id}'].memo=this.value;saveDraft()"></textarea>
        </div>
      </div>`;
    wrap.appendChild(card);
  });
}

function toggleEx(qid) {
  const w = document.getElementById(`ex-${qid}`);
  w.classList.toggle('open');
}

// ============================================================
// 증빙 예시 팝업 — [📸 사진 첨부 예시] / [📋 기준 예시] 탭
// 사진 출처: 2. 관리감독자 업무수행평가 가이드.pptx 슬라이드 4~10
// ============================================================
const PHOTO_EX_DIR = 'assets/photo_examples/';
const PHOTO_EX = {
  q01: { scope: 'some', cases: [
    { title: 'E/V·E/S·리프트가 <b>있는</b> 매장', photos: [['q01_1.jpg', '안전검사 합격증명서 · 위험기계 QR']] },
    { title: '해당 설비가 <b>없는</b> 매장 (예시)', photos: [['q01_2.jpg', '시설 점검 일지'], ['q01_3.jpg', '소화기 점검표']] },
  ]},
  q02: { scope: 'all', cases: [ { photos: [['q02_1.jpg', '안전보호구 지급대장']] } ] },
  q03: { scope: 'all', cases: [
    { title: '재해가 <b>발생한</b> 매장', photos: [['q03_1.jpg', '수시위험성평가 공유 서명록']] },
    { title: '재해가 <b>없는</b> 매장', none: "<b>'상'</b> 체크 후 사진 <b>첨부 안 해도 됩니다</b>" },
  ]},
  q04: { scope: 'all', cases: [ { photos: [['q04_1.jpg', '통로 확보 사진'], ['q04_2.jpg', '매장 순회 점검 일지']] } ] },
  q05: { scope: 'all', tip: '📱 <b>비상훈련 실시내역 URL</b>에서 결과 화면을 캡처해 첨부',
         cases: [ { photos: [['q05_1.jpg', '훈련 결과 화면 캡처'], ['q05_2.jpg', '훈련 실시 사진']] } ],
         after: "2인 이하 매장·유통행사점은 제외 대상 → <b>'상'</b> 체크" },
  q06: { scope: 'all', tip: '📱 <b>위험성평가 실시 URL</b>에서 결과 화면을 캡처해 첨부',
         cases: [ { photos: [['q06_1.jpg', '위험성평가 결과 요약 화면'], ['q06_2.jpg', '참여 내역 화면']] } ] },
  q07: { scope: 'all', cases: [ { photos: [['q07_1.jpg', '안전보건 서류 보관철'], ['q07_2.jpg', '안전보건 게시판']] } ] },
};

function openExPopup(qid) {
  const existing = document.getElementById('ex-popup');
  if (existing) existing.remove();

  const idx  = EVAL_ITEMS.findIndex(i => i.id === qid);
  const item = EVAL_ITEMS[idx];
  const ex   = PHOTO_EX[qid];
  const title = (FAQ[qid] && FAQ[qid].title) || item.title.replace(/\n/g, ' ');

  // 이 항목의 사진 목록 (크게 보기에서 좌우로 넘기기용)
  const flat = [];
  const caseHtml = !ex ? '' : ex.cases.map((c, ci) => {
    const head = c.title ? `<div class="pe-case-t"><span class="pe-k">${String.fromCharCode(65 + ci)}</span>${c.title}</div>` : '';
    if (c.none) return `<div class="pe-case">${head}<div class="pe-none">${c.none}</div></div>`;
    const cells = c.photos.map(([file, label]) => {
      const n = flat.push({ src: PHOTO_EX_DIR + file, label }) - 1;
      return `<button type="button" class="pe-ph" data-n="${n}">
                <img src="${PHOTO_EX_DIR + file}" alt="${label}" loading="lazy">
                <span class="pe-zoom">🔍</span><span class="pe-lb">${label}</span>
              </button>`;
    }).join('');
    return `<div class="pe-case${c.title ? '' : ' plain'}">${head}<div class="pe-grid${c.photos.length === 1 ? ' one' : ''}">${cells}</div></div>`;
  }).join('');

  const popup = document.createElement('div');
  popup.id = 'ex-popup';
  popup.className = 'ex-popup';
  popup.innerHTML = `
    <div class="pe-pop">
      <div class="pe-top">
        <span class="pe-title">${idx + 1}번 · ${title}</span>
        <button type="button" class="pe-x" data-act="close">✕</button>
      </div>
      <div class="pe-tabs">
        <button type="button" class="pe-tab on" data-tab="photo">📸 사진 첨부 예시</button>
        <button type="button" class="pe-tab" data-tab="guide">📋 기준 예시</button>
      </div>
      <div class="pe-body">
        <div class="pe-pane" data-pane="photo">
          <div class="pe-head">이 사진을 첨부해 주세요</div>
          <span class="pe-scope ${ex && ex.scope === 'some' ? 'some' : 'all'}">${ex && ex.scope === 'some' ? '해당 매장만' : '모든 매장'}</span>
          ${ex && ex.tip ? `<div class="pe-tip">${ex.tip}</div>` : ''}
          ${caseHtml}
          ${ex && ex.after ? `<div class="pe-tip">${ex.after}</div>` : ''}
        </div>
        <div class="pe-pane" data-pane="guide" hidden>
          <img class="pe-guide-img" src="assets/examples/example_${idx + 1}.png" alt="기준 예시">
        </div>
      </div>
      <div class="pe-foot">
        <button type="button" class="btn btn-primary btn-full" data-act="attach">📎 바로 사진 첨부하기</button>
      </div>
    </div>`;

  popup.addEventListener('click', e => {
    if (e.target === popup) return popup.remove();
    const t = e.target.closest('[data-act],[data-tab],[data-n]');
    if (!t) return;
    if (t.dataset.act === 'close') return popup.remove();
    if (t.dataset.act === 'attach') { popup.remove(); return openPhotoSheet(qid); }
    if (t.dataset.tab) {
      popup.querySelectorAll('.pe-tab').forEach(b => b.classList.toggle('on', b === t));
      popup.querySelectorAll('.pe-pane').forEach(p => { p.hidden = p.dataset.pane !== t.dataset.tab; });
      popup.querySelector('.pe-body').scrollTop = 0;
      return;
    }
    if (t.dataset.n != null) openPhotoZoom(flat, Number(t.dataset.n));
  });
  document.body.appendChild(popup);
}

// 사진 크게 보기 (좌우 버튼 / 밀어서 넘기기)
function openPhotoZoom(list, start) {
  let i = start;
  const z = document.createElement('div');
  z.className = 'pe-zoom-ov';
  z.innerHTML = `
    <button type="button" class="pe-zx">✕</button>
    ${list.length > 1 ? '<button type="button" class="pe-nav prev">‹</button><button type="button" class="pe-nav next">›</button>' : ''}
    <img class="pe-zimg" alt="">
    <div class="pe-zlb"></div>`;
  const img = z.querySelector('.pe-zimg'), lb = z.querySelector('.pe-zlb');
  const render = () => {
    img.src = list[i].src; img.alt = list[i].label;
    lb.textContent = list[i].label + (list.length > 1 ? `  (${i + 1}/${list.length})` : '');
  };
  const go = d => { i = (i + d + list.length) % list.length; render(); };
  z.addEventListener('click', e => {
    if (e.target.closest('.pe-nav.prev')) return go(-1);
    if (e.target.closest('.pe-nav.next')) return go(1);
    if (e.target === img) return;
    z.remove();
  });
  let sx = null;
  z.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  z.addEventListener('touchend', e => {
    if (sx == null || list.length < 2) return;
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  });
  render();
  document.body.appendChild(z);
}

function pickLevel(btn) {
  const qid = btn.dataset.qid, lv = btn.dataset.lv;
  document.querySelectorAll(`.lv-btn[data-qid="${qid}"]`).forEach(b => b.classList.remove('sel'));
  btn.classList.add('sel');
  answers[qid].score = lv;
  const mb = document.getElementById(`memo-box-${qid}`);
  const memoLbl = document.getElementById(`memo-lbl-${qid}`);
  const memoInput = document.getElementById(`memo-${qid}`);

  // 6번 위험성평가: '상'/'중' → 상반기 통합점검일 입력, '하' → 미흡 사유 메모
  if (qid === ICHK_QID) {
    if (lv === '하') {
      // 통합점검일만 지우고, 미흡 사유는 입력칸에 적힌 내용을 그대로 유지 ('하'를 두 번 눌러도 안 지워짐)
      answers[qid].ichk = { date: '', none: false };
      syncIchkMemo();
      showIchk(false);
      answers[qid].memo = memoInput.value;
      memoLbl.textContent = '📝 미흡 사유 (선택)';
      memoInput.placeholder = '간략히 적어주세요';
      mb.classList.add('open');
    } else {
      mb.classList.remove('open');
      memoInput.value = '';
      showIchk(true);
      syncIchkMemo();
    }
    updateProgress();
    saveDraft();
    return;
  }

  // 그 외 항목: '하' 선택 시에만 미흡 사유 메모 표시
  if (lv === '하') {
    memoLbl.textContent = '📝 미흡 사유 (선택)';
    memoInput.placeholder = '간략히 적어주세요';
    mb.classList.add('open');
  } else {
    mb.classList.remove('open');
    answers[qid].memo = '';
    memoInput.value = '';
  }
  updateProgress();
  saveDraft();
}

function goPrev() { if (currentIdx > 0) showCard(currentIdx - 1); }
function goNext() {
  const item = EVAL_ITEMS[currentIdx];
  if (!answers[item.id]?.score) {
    const g = document.querySelector(`#card-${item.id} .level-btns`);
    g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake');
    return;
  }
  if (item.id === ICHK_QID && !isIchkValid()) { warnIchk(); return; }
  if (currentIdx < EVAL_ITEMS.length - 1) showCard(currentIdx + 1);
  else {
    // 제출 전 최종 확인: 6번 통합점검일 미입력이면 6번으로 이동
    if (!isIchkValid()) {
      showCard(EVAL_ITEMS.findIndex(i => i.id === ICHK_QID));
      warnIchk();
      return;
    }
    // 최종 제출 화면 진입 시 요약 정보 표시
    buildSubmitSummary();
    showScreen('screen-sign');
  }
}
function jumpToLast() { showCard(EVAL_ITEMS.length - 1); }

// 최종 제출 전 요약 카드 생성
function buildSubmitSummary() {
  const el = document.getElementById('submit-summary');
  if (!el) return;
  const SCORES = {q01:{상:10,중:0,하:0},q02:{상:10,중:5,하:0},q03:{상:15,중:0,하:0},
                  q04:{상:10,중:0,하:0},q05:{상:10,중:0,하:0},q06:{상:15,중:8,하:0},q07:{상:5,중:3,하:0}};
  let raw = 0;
  EVAL_ITEMS.forEach(item => { const lv = answers[item.id]?.score; if (lv) raw += SCORES[item.id][lv] || 0; });
  const score = Math.round((raw / 75) * 1000) / 10;
  const grade = score >= 90 ? '우수' : score >= 70 ? '양호' : '미흡';
  const gradeColor = score >= 90 ? '#E60012' : score >= 70 ? '#f59e0b' : '#64748b';

  const rows = EVAL_ITEMS.map(item => {
    const lv = answers[item.id]?.score || '-';
    const lvColor = lv==='상'?'#2F855A':lv==='중'?'#D89B00':'#E60012';
    const shortTitle = item.title.replace(/\n/g,' ').substring(0, 18) + '…';
    return `<div class="summary-row">
      <span class="summary-title">${shortTitle}</span>
      <span class="summary-badge" style="background:${lvColor}">${lv}</span>
    </div>`;
  }).join('');

  el.innerHTML = `
    <div class="summary-score-row">
      <span class="summary-score-num" style="color:${gradeColor}">${score}점</span>
      <span class="summary-grade" style="border-color:${gradeColor};color:${gradeColor}">${grade}</span>
    </div>
    <div class="summary-info">
      <span>평가기간: ${escHtml(selectedHalf)}</span>
      <span>${selectedOrg.hq === '본사' ? '팀' : '매장'}: ${escHtml(selectedOrg.store)}</span>
      <span>${escHtml(document.getElementById('inp-name').value)}</span>
    </div>
    <div class="summary-items">${rows}</div>`;
}

function showCard(idx) {
  document.querySelectorAll('.eval-card').forEach(c => c.classList.remove('active'));
  document.getElementById(`card-${EVAL_ITEMS[idx].id}`).classList.add('active');
  currentIdx = idx;
  window.scrollTo(0, 0);
  updateProgress();
  updateNav();
  maybeAutoFaq(EVAL_ITEMS[idx].id);
}

function updateProgress() {
  const done = EVAL_ITEMS.filter(i => answers[i.id]?.score).length;
  const pct  = Math.round(done / EVAL_ITEMS.length * 100);
  const fill  = document.getElementById('progress-fill');
  const label = document.getElementById('progress-label');
  if (fill)  fill.style.width = pct + '%';

  // 누적 점수 계산
  const SCORES = {q01:{상:10,중:0,하:0}, q02:{상:10,중:5,하:0}, q03:{상:15,중:0,하:0},
                  q04:{상:10,중:0,하:0}, q05:{상:10,중:0,하:0}, q06:{상:15,중:8,하:0}, q07:{상:5,중:3,하:0}};
  let raw = 0;
  EVAL_ITEMS.forEach(item => {
    const lv = answers[item.id]?.score;
    if (lv) raw += SCORES[item.id][lv] || 0;
  });
  const score100 = done > 0 ? Math.round((raw / 75) * 1000) / 10 : 0;

  if (label) label.textContent = done > 0
    ? `${done}/${EVAL_ITEMS.length} 완료 · 현재 ${score100}점`
    : `${done}/${EVAL_ITEMS.length} 완료`;
}

function updateNav() {
  const prev = document.getElementById('btn-prev');
  const next = document.getElementById('btn-next');
  if (prev) prev.style.visibility = currentIdx === 0 ? 'hidden' : 'visible';
  if (next) next.textContent = currentIdx === EVAL_ITEMS.length - 1 ? '제출하기 →' : '다음 →';
}

// ============================================================
// 사진 바텀시트
// ============================================================
function openPhotoSheet(qid) {
  const existing = document.getElementById('photo-sheet');
  if (existing) existing.remove();

  const sheet = document.createElement('div');
  sheet.id = 'photo-sheet';
  sheet.className = 'photo-sheet-overlay';
  sheet.innerHTML = `
    <div class="photo-sheet">
      <div class="photo-sheet-title">사진 첨부 방식 선택</div>
      <button class="photo-sheet-btn" onclick="document.getElementById('photo-cam-${qid}').click();closePhotoSheet()">📷 카메라 촬영</button>
      <button class="photo-sheet-btn" onclick="document.getElementById('photo-alb-${qid}').click();closePhotoSheet()">🖼 앨범 / 보관함</button>
      <button class="photo-sheet-btn" onclick="document.getElementById('photo-file-${qid}').click();closePhotoSheet()">📁 파일 선택</button>
      <button class="photo-sheet-cancel" onclick="closePhotoSheet()">취소</button>
    </div>`;
  sheet.addEventListener('click', e => { if (e.target === sheet) closePhotoSheet(); });
  document.body.appendChild(sheet);
  requestAnimationFrame(() => sheet.classList.add('open'));
}
function closePhotoSheet() {
  const s = document.getElementById('photo-sheet');
  if (s) { s.classList.remove('open'); setTimeout(() => s.remove(), 250); }
}

// ============================================================
// 사진 추가 — 즉시 업로드 안 함. Base64만 로컬 보관 (제출 시 업로드)
// ============================================================
function addPhoto(input) {
  const qid   = input.dataset.qid;
  const files = Array.from(input.files);
  if (!files.length) return;
  input.value = '';

  if (!answers[qid].photoPreviews) answers[qid].photoPreviews = [];

  const startIdx = answers[qid].photoPreviews.length;
  files.forEach(() => {
    answers[qid].photoPreviews.push({ b64: null, compressing: true });
  });
  renderPhotoPreviews(qid);

  // 순차 압축 (용량 최소화: 800px, 품질 0.5)
  (async () => {
    for (let i = 0; i < files.length; i++) {
      const idx = startIdx + i;
      try {
        const b64 = await compress(files[i], 800, 0.5);
        answers[qid].photoPreviews[idx] = { b64: b64, compressing: false };
      } catch(e) {
        answers[qid].photoPreviews[idx] = { b64: null, compressing: false, error: true };
      }
      renderPhotoPreviews(qid);
      saveDraft(); // 사진 추가될 때마다 임시저장
    }
  })();
}

function removePhoto(qid, idx) {
  answers[qid].photoPreviews.splice(idx, 1);
  renderPhotoPreviews(qid);
  saveDraft();
}

function renderPhotoPreviews(qid) {
  const list = document.getElementById(`photo-list-${qid}`);
  if (!list) return;
  const previews = answers[qid].photoPreviews || [];
  if (previews.length === 0) { list.innerHTML = ''; return; }
  list.innerHTML = previews.map((p, i) => `
    <div class="photo-thumb">
      ${p.b64 ? `<img src="${p.b64}" alt="사진${i+1}">` : '<div class="photo-thumb-overlay"><span class="spinner"></span></div>'}
      ${p.error ? '<div class="photo-thumb-overlay error">⚠️</div>' : ''}
      <button class="photo-thumb-del" onclick="removePhoto('${qid}',${i})">✕</button>
    </div>`).join('');
}

// 기존 onPhoto는 더 이상 사용 안 하지만 호환성을 위해 빈 함수로 유지
function onPhoto(input) {}

function compress(file, max, q) {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > max || h > max) {
          if (w > h) { h = Math.round(h * max / w); w = max; }
          else       { w = Math.round(w * max / h); h = max; }
        }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        const result = c.toDataURL('image/jpeg', q);
        // 메모리 해제
        c.width = 0; c.height = 0;
        img.src = '';
        res(result);
      };
      img.onerror = rej;
      img.src = ev.target.result;
    };
    reader.onerror = rej;
    reader.readAsDataURL(file);
  });
}

// ============================================================
// 서명 캔버스 — 화면 진입 시점에 초기화
// ============================================================
function initSignCanvas() {
  signCanvas = document.getElementById('sign-canvas');
  signCtx = signCanvas.getContext('2d');

  function setupCtx() {
    signCtx.strokeStyle = '#0D1B36';
    signCtx.lineWidth = 2.5;
    signCtx.lineCap = 'round';
    signCtx.lineJoin = 'round';
  }

  // 캔버스 크기 세팅 — 화면에 보일 때만 유효한 rect를 얻을 수 있음
  function resize() {
    // display:none 상태면 크기가 0 → 건너뜀
    const rect = signCanvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const dpr = window.devicePixelRatio || 1;
    signCanvas.width  = rect.width  * dpr;
    signCanvas.height = rect.height * dpr;
    signCtx.scale(dpr, dpr);
    setupCtx();
  }

  // screen-sign이 active될 때마다 리사이즈
  const observer = new MutationObserver(() => {
    const screen = document.getElementById('screen-sign');
    if (screen && screen.classList.contains('active')) {
      // 렌더링 완료 후 실행
      requestAnimationFrame(() => resize());
    }
  });
  const screen = document.getElementById('screen-sign');
  if (screen) observer.observe(screen, { attributes: true, attributeFilter: ['class'] });

  window.addEventListener('resize', resize);

  const getPos = e => {
    const r = signCanvas.getBoundingClientRect();
    const s = e.touches ? e.touches[0] : e;
    return { x: s.clientX - r.left, y: s.clientY - r.top };
  };

  const down = e => {
    // 캔버스 크기가 0이면 먼저 초기화
    if (signCanvas.width === 0) resize();
    e.preventDefault();
    isDrawing = true; hasSigned = true;
    const hint = document.getElementById('canvas-hint');
    if (hint) hint.style.display = 'none';
    signCtx.beginPath();
    const p = getPos(e);
    signCtx.moveTo(p.x, p.y);
  };
  const move = e => {
    if (!isDrawing) return;
    e.preventDefault();
    const p = getPos(e);
    signCtx.lineTo(p.x, p.y);
    signCtx.stroke();
  };
  const up = () => { isDrawing = false; };

  signCanvas.addEventListener('mousedown',  down, { passive: false });
  signCanvas.addEventListener('mousemove',  move, { passive: false });
  signCanvas.addEventListener('mouseup',    up);
  signCanvas.addEventListener('mouseleave', up);
  signCanvas.addEventListener('touchstart', down, { passive: false });
  signCanvas.addEventListener('touchmove',  move, { passive: false });
  signCanvas.addEventListener('touchend',   up);
}

function clearSign() {
  const dpr = window.devicePixelRatio||1;
  signCtx.clearRect(0,0,signCanvas.width/dpr,signCanvas.height/dpr);
  hasSigned = false;
  document.getElementById('canvas-hint').style.display = '';
}

function showConfirmPopup() {
  return new Promise(resolve => {
    const pop = document.createElement('div');
    pop.className = 'confirm-overlay';
    pop.innerHTML = `
      <div class="confirm-box">
        <div class="confirm-icon">⚠️</div>
        <div class="confirm-title">최종 제출하시겠습니까?</div>
        <div class="confirm-desc">
          제출 후에는 <b>내용 변경이 불가능</b>합니다.<br>
          평가 내용을 다시 한번 확인해주세요.
        </div>
        <div class="confirm-btns">
          <button class="btn btn-gray" id="confirm-cancel">다시 확인</button>
          <button class="btn btn-primary" id="confirm-ok">제출하기</button>
        </div>
      </div>`;
    document.body.appendChild(pop);
    document.getElementById('confirm-cancel').onclick = () => { pop.remove(); resolve(false); };
    document.getElementById('confirm-ok').onclick    = () => { pop.remove(); resolve(true);  };
  });
}

// ============================================================
// 제출 — 사진을 이 시점에 순차 업로드 후 데이터 전송
// ============================================================
async function submitEval() {
  const confirmed = await showConfirmPopup();
  if (!confirmed) return;

  showOverlay(true);

  const empId   = 'AD' + document.getElementById('inp-empid').value.trim();
  const empName = document.getElementById('inp-name').value.trim();
  const store   = selectedOrg.store;
  const org     = { headquarter: selectedOrg.hq, department: selectedOrg.dept, team: selectedOrg.team };

  // 업로드할 사진 총 개수 계산
  let totalPhotos = 0;
  EVAL_ITEMS.forEach(item => {
    const pv = answers[item.id].photoPreviews || [];
    totalPhotos += pv.filter(p => p.b64).length;
  });

  try {
    // ── 1단계: 사진 순차 업로드 ──
    setSubmitPhase('사진 업로드 중', totalPhotos > 0 ? 0 : 100);
    let uploaded = 0;

    for (const item of EVAL_ITEMS) {
      const qid = item.id;
      const previews = (answers[qid].photoPreviews || []).filter(p => p.b64);
      const urls = [];
      for (let i = 0; i < previews.length; i++) {
        const base64 = previews[i].b64.split(',')[1];
        const res = await fetch(GAS_URL, {
          method: 'POST',
          body: JSON.stringify({
            action: 'uploadPhoto', base64, mimeType: 'image/jpeg',
            empId, store, org, half: selectedHalf, questionId: qid, photoIndex: i + 1
          })
        });
        const r = await res.json();
        if (r.ok) urls.push(r.fileUrl);
        uploaded++;
        const pct = totalPhotos > 0 ? Math.round((uploaded / totalPhotos) * 70) : 70;
        setSubmitPhase(`사진 업로드 중 (${uploaded}/${totalPhotos})`, pct);
      }
      answers[qid].photoUrls = urls;
      answers[qid].photoUrl  = urls[0] || '';
    }

    // ── 2단계: 평가 데이터 전송 ──
    setSubmitPhase('평가 데이터 저장 중', 80);
    // Base64 미리보기 데이터는 제외하고 전송
    const cleanAnswers = {};
    EVAL_ITEMS.forEach(item => {
      const a = answers[item.id];
      cleanAnswers[item.id] = {
        score: a.score,
        memo: a.memo || '',
        photoUrl: a.photoUrl || '',
        photoUrls: a.photoUrls || []
      };
    });
    const payload = {
      action: 'submit', org, empName, empId, store, half: selectedHalf,
      answers: cleanAnswers, userAgent: navigator.userAgent,
    };
    const res  = await fetch(GAS_URL, { method:'POST', body: JSON.stringify(payload) });
    const json = await res.json();

    if (!json.ok) {
      showOverlay(false);
      if (json.error === 'DUPLICATE') { alert('이미 제출된 평가입니다.'); return; }
      alert('오류: ' + (json.error||'서버 오류')); return;
    }

    // ── 3단계: 완료 ──
    setSubmitPhase('완료', 100);
    await wait(500);
    clearDraft(); // 임시저장 삭제
    showOverlay(false);
    showResult(json);
    showScreen('screen-done');

  } catch(e) {
    showOverlay(false);
    alert('제출 오류: ' + e.message + '\n다시 시도해주세요.');
  }
}

// 제출 진행 상태 표시
function setSubmitPhase(text, pct) {
  const bar     = document.getElementById('submit-bar');
  const label   = document.getElementById('submit-phase');
  const percent = document.getElementById('submit-percent');
  if (bar)     bar.style.width = pct + '%';
  if (label)   label.textContent = text;
  if (percent) percent.textContent = pct + '%';
}

function showResult(json) {
  document.getElementById('res-score').textContent = json.score;
  const grade = json.grade || (json.score>=90?'우수':json.score>=70?'양호':'미흡');
  const el = document.getElementById('res-grade');
  el.textContent = grade;
  el.className = 'grade-badge grade-' + grade;
  document.getElementById('res-sub').textContent = `원점수 ${json.rawScore} / 75점`;

  // 점수 계산 가이드
  const guideEl = document.getElementById('score-guide');
  if (guideEl) {
    guideEl.innerHTML = `
      <details class="score-guide-box">
        <summary>📊 점수가 왜 이렇게 나왔나요?</summary>
        <div class="score-guide-body">
          <p>총 75점 만점을 100점으로 환산한 점수예요.</p>
          <table class="score-table">
            <thead><tr><th>항목</th><th>상</th><th>중</th><th>하</th></tr></thead>
            <tbody>
              <tr><td>기계·기구 설비 점검</td><td>10점</td><td>—</td><td>0점</td></tr>
              <tr><td>보호구·교육 지도</td><td>10점</td><td>5점</td><td>0점</td></tr>
              <tr><td>산업재해 보고</td><td>15점</td><td>—</td><td>0점</td></tr>
              <tr><td>작업장 정리·정돈</td><td>10점</td><td>—</td><td>0점</td></tr>
              <tr><td>안전보건관리자 협조</td><td>10점</td><td>—</td><td>0점</td></tr>
              <tr><td>위험성평가 참여</td><td>15점</td><td>8점</td><td>0점</td></tr>
              <tr><td>법규·지침 준수</td><td>5점</td><td>3점</td><td>0점</td></tr>
              <tr class="total-row"><td><b>합계</b></td><td colspan="3"><b>75점 만점 → 100점 환산</b></td></tr>
            </tbody>
          </table>
          <p style="margin-top:8px">
            <b>등급 기준:</b> 우수 90점↑ / 양호 70~89점 / 미흡 69점↓
          </p>
        </div>
      </details>`;
  }
}

// ============================================================
// 화면 전환
// ============================================================
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo(0, 0);

  const pw = document.getElementById('progress-wrap');
  pw.style.display = id === 'screen-eval' ? 'block' : 'none';
  if (id === 'screen-eval') updateProgress();

  const titles = {
    'screen-info': '반기 업무수행 평가',
    'screen-eval': '평가 항목',
    'screen-sign': '제출 확인',
    'screen-done': '제출 완료',
  };
  const ht = document.getElementById('header-title');
  if (ht) ht.textContent = titles[id] || '';
}

// ============================================================
// 오버레이 / 로딩
// ============================================================
function showOverlay(v) {
  const el = document.getElementById('submit-overlay');
  if (el) el.style.display = v ? 'flex' : 'none';
}
function setStep(idx, s) {
  const el = document.getElementById(`st-${idx}`);
  if (!el) return;
  el.classList.remove('done','active');
  if (s) el.classList.add(s);
  if (s === 'done') el.querySelector('.st-icon').textContent = '✅';
}
function setBar(p) {
  const el = document.getElementById('submit-bar');
  if (el) el.style.width = p + '%';
}
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

// ============================================================
// 임시저장 (localStorage) — 각자 브라우저에 저장, 사용자 간 안 섞임
// ============================================================
const DRAFT_KEY = 'daiso_eval_draft_v1';

function saveDraft() {
  try {
    const draft = {
      ts: Date.now(),
      selectedOrg: selectedOrg,
      half: selectedHalf,
      empId: document.getElementById('inp-empid')?.value || '',
      empName: document.getElementById('inp-name')?.value || '',
      currentIdx: currentIdx,
      answers: answers,
      started: document.getElementById('screen-eval')?.classList.contains('active')
            || document.getElementById('screen-sign')?.classList.contains('active'),
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch(e) {
    // 용량 초과 시 사진 제외하고 저장 시도
    try {
      const lite = JSON.parse(JSON.stringify(answers));
      Object.keys(lite).forEach(k => { if (lite[k].photoPreviews) lite[k].photoPreviews = []; });
      const draft = {
        ts: Date.now(), selectedOrg, half: selectedHalf, currentIdx,
        empId: document.getElementById('inp-empid')?.value || '',
        empName: document.getElementById('inp-name')?.value || '',
        answers: lite, started: true, photoDropped: true,
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch(_) {}
  }
}

function clearDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch(_) {}
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch(_) { return null; }
}

// 앱 시작 시 임시저장 확인
function checkDraft() {
  const draft = loadDraft();
  if (!draft || !draft.started) return;

  // 30일 지난 draft는 무시
  if (Date.now() - draft.ts > 30 * 24 * 60 * 60 * 1000) { clearDraft(); return; }

  const when = new Date(draft.ts);
  const timeStr = `${when.getMonth()+1}/${when.getDate()} ${String(when.getHours()).padStart(2,'0')}:${String(when.getMinutes()).padStart(2,'0')}`;

  const pop = document.createElement('div');
  pop.className = 'confirm-overlay';
  pop.innerHTML = `
    <div class="confirm-box">
      <div class="confirm-icon">📝</div>
      <div class="confirm-title">작성하던 평가가 있어요</div>
      <div class="confirm-desc">
        ${draft.half ? '[' + escHtml(draft.half) + '] ' : ''}${escHtml(draft.selectedOrg?.store || '')} · ${escHtml(draft.empName || '')}<br>
        <span style="font-size:12px;color:#999">저장 시각: ${timeStr}</span>
        ${draft.photoDropped ? '<br><span style="font-size:11px;color:#E60012">※ 사진은 용량 문제로 복원되지 않습니다</span>' : ''}
      </div>
      <div class="confirm-btns">
        <button class="btn btn-gray" id="draft-new">새로 시작</button>
        <button class="btn btn-primary" id="draft-resume">이어서 하기</button>
      </div>
    </div>`;
  document.body.appendChild(pop);

  document.getElementById('draft-new').onclick = () => {
    clearDraft(); pop.remove();
  };
  document.getElementById('draft-resume').onclick = () => {
    restoreDraft(draft); pop.remove();
  };
}

function restoreDraft(draft) {
  // 가이드 팝업 닫기 (임시저장이 있다는 건 이미 이용한 사용자 → 다음부터 자동 표시 안 함)
  const guide = document.getElementById('guide-overlay');
  if (guide) guide.style.display = 'none';
  markGuideSeen();

  selectedOrg = draft.selectedOrg || { hq:'', dept:'', team:'', store:'' };
  // 반기 정보가 없는 임시저장 = 이전 버전(상반기 전용)에서 만든 것 → 상반기로 복원
  setHalf(draft.half || '상반기');
  answers = draft.answers || {};
  // photoPreviews 누락 방어
  EVAL_ITEMS.forEach(item => {
    if (!answers[item.id]) answers[item.id] = { score:null, photoUrl:'', photoUrls:[], photoPreviews:[], memo:'' };
    if (!answers[item.id].photoPreviews) answers[item.id].photoPreviews = [];
  });

  const inpEmpId = document.getElementById('inp-empid');
  const inpName  = document.getElementById('inp-name');
  if (inpEmpId) inpEmpId.value = (draft.empId || '').replace(/^AD/, '');
  if (inpName)  inpName.value  = draft.empName || '';

  currentIdx = draft.currentIdx || 0;
  buildCards();

  // 저장된 선택값 카드에 반영
  EVAL_ITEMS.forEach(item => {
    const a = answers[item.id];
    if (a.score) {
      const btn = document.querySelector(`.lv-btn[data-qid="${item.id}"][data-lv="${a.score}"]`);
      if (btn) {
        btn.classList.add('sel');
        const mb = document.getElementById(`memo-box-${item.id}`);
        if (a.score === '하' && mb) mb.classList.add('open');
      }
    }
    if (a.memo && !(item.id === ICHK_QID && a.score !== '하')) {
      const mi = document.getElementById(`memo-${item.id}`); if (mi) mi.value = a.memo;
    }
    renderPhotoPreviews(item.id);
  });
  restoreIchkUI();

  showScreen('screen-eval');
  showCard(currentIdx);
}

// ============================================================
// 자주 묻는 질문 팝업 (1·3·5·6번 항목)
// - 항목 진입 시 자동 표시, 같은 항목은 30분 동안 다시 자동 표시 안 함
// - 카드의 [💬 자주 묻는 질문] 버튼으로 언제든 다시 보기
// ============================================================
const FAQ = {
  q01: { title: '기계·기구 설비 점검', qa: [
    ['어떤 매장이 작성하나요?', 'E/V(승강기), E/S(에스컬레이터), 리프트 등 <b>안전인증 대상 설비를 보유한 매장</b>만 점검 이력을 작성합니다.'],
    ['해당 설비가 없는 매장은요?', '<b>\'상\'</b>으로 체크하고, <b>소화기 또는 콘센트 커버 설치 사진</b> 등을 첨부해 주세요.'],
  ]},
  q03: { title: '산업재해 보고 및 응급조치', qa: [
    ['어떤 사진을 올리나요?', '<b>사고경위서 사진 1장</b> 또는 <b>수시위험성평가 공유 서명록 사진 1장</b>을 첨부해 주세요.'],
    ['재해가 없었던 매장은요?', '그냥 <b>\'상\'</b>으로 체크하면 됩니다.'],
  ]},
  q05: { title: '안전·보건관리자 협조', qa: [
    ['비상대응훈련 제외 대상이 있나요?', '<b>2인 이하 매장</b>, <b>유통행사점</b>은 제외 대상입니다.<br>제외 대상 매장은 <b>\'상\'</b>으로 체크해 주세요.'],
  ]},
  q06: { title: '위험성평가 참여 및 실행', qa: [
    ['무엇을 작성하나요?', '위험성평가는 <b>상·하반기 실적을 모두</b> 작성합니다.'],
    ['하반기 실적은요?', '하반기에 <b>실행한 내역을 촬영</b>해 사진으로 첨부해 주세요.'],
    ['상반기 실적은요?', '<b>\'상\' 또는 \'중\'</b>을 누르면 나오는 칸에 <b>상반기 통합점검 받은 날짜</b>를 적어주세요.<br>통합점검을 받지 않았다면 <b>[안 받음]</b>을 눌러주세요.'],
  ]},
};
const FAQ_SEEN_KEY  = 'daiso_eval_faq_seen_v1';
const FAQ_REPEAT_MS = 30 * 60 * 1000;   // 30분

function getFaqSeen() {
  try { return JSON.parse(localStorage.getItem(FAQ_SEEN_KEY) || '{}'); } catch(_) { return {}; }
}
function markFaqSeen(qid) {
  try { const s = getFaqSeen(); s[qid] = Date.now(); localStorage.setItem(FAQ_SEEN_KEY, JSON.stringify(s)); } catch(_) {}
}
function maybeAutoFaq(qid) {
  if (!FAQ[qid]) return;
  const last = getFaqSeen()[qid] || 0;
  if (Date.now() - last < FAQ_REPEAT_MS) return;
  openFaq(qid, true);
}

function openFaq(qid, auto) {
  const f = FAQ[qid];
  if (!f) return;
  const old = document.getElementById('faq-overlay');
  if (old) old.remove();
  const no = EVAL_ITEMS.findIndex(i => i.id === qid) + 1;
  const pop = document.createElement('div');
  pop.id = 'faq-overlay';
  pop.className = 'faq-overlay';
  pop.innerHTML = `
    <div class="faq-pop">
      <div class="faq-head">
        <div class="faq-kicker">💬 자주 묻는 질문 · 항목 ${no}</div>
        <div class="faq-title">${f.title}</div>
      </div>
      <div class="faq-body">
        ${f.qa.map(([q, a]) => `<div class="faq-qa"><div class="faq-q">${q}</div><div class="faq-a">${a}</div></div>`).join('')}
      </div>
      <div class="faq-foot">
        ${auto ? '<div class="faq-note">이 안내는 30분 동안 다시 뜨지 않아요</div>' : ''}
        <button type="button" class="btn btn-primary btn-full" id="faq-ok">확인했습니다</button>
      </div>
    </div>`;
  document.body.appendChild(pop);
  document.getElementById('faq-ok').onclick = () => { markFaqSeen(qid); pop.remove(); };
}

// ============================================================
// 6번 위험성평가 — 상반기 통합점검일 ('상'/'중' 선택 시 필수)
// 저장: answers.q06.ichk = { date:'YYYY-MM-DD', none:true|false }
//       answers.q06.memo = "상반기 통합점검일: 2026-05-04" | "상반기 통합점검: 안 받음"
//       → 시트 q06_메모 열, PDF '평가의견'에 그대로 표시됨 (서버 수정 불필요)
// ============================================================
const ICHK_QID = 'q06';

function getIchk() {
  const a = answers[ICHK_QID];
  if (!a) return { date: '', none: false };
  if (!a.ichk) a.ichk = { date: '', none: false };
  return a.ichk;
}
function showIchk(v) {
  const box = document.getElementById('ichk-box');
  if (box) box.classList.toggle('open', v);
}
function isIchkValid() {
  const a = answers[ICHK_QID];
  if (!a || (a.score !== '상' && a.score !== '중')) return true;
  const c = getIchk();
  return !!(c.date || c.none);
}
function syncIchkMemo() {
  const a = answers[ICHK_QID];
  if (!a) return;
  const c = getIchk();
  a.memo = c.none ? '상반기 통합점검: 안 받음' : c.date ? '상반기 통합점검일: ' + c.date : '';
  const dateEl = document.getElementById('ichk-date');
  const noneEl = document.getElementById('ichk-none');
  const st     = document.getElementById('ichk-status');
  if (dateEl) dateEl.value = c.date || '';
  if (noneEl) noneEl.classList.toggle('sel', !!c.none);
  if (st) {
    st.className = 'ichk-status' + (a.memo ? ' ok' : '');
    st.textContent = a.memo ? '✓ ' + a.memo : '';
  }
}
function onIchkDate(v) {
  const c = getIchk();
  c.date = v || '';
  if (c.date) c.none = false;
  syncIchkMemo();
  saveDraft();
}
function onIchkNone() {
  const c = getIchk();
  c.none = !c.none;
  if (c.none) c.date = '';
  syncIchkMemo();
  saveDraft();
}
function clearIchk() {
  const a = answers[ICHK_QID];
  if (!a) return;
  a.ichk = { date: '', none: false };
  syncIchkMemo();
  a.memo = '';
  showIchk(false);
}
function warnIchk() {
  const box = document.getElementById('ichk-box');
  const st  = document.getElementById('ichk-status');
  if (st) { st.className = 'ichk-status err'; st.textContent = "⚠ 상반기 통합점검일을 입력하거나 '안 받음'을 눌러주세요."; }
  if (box) { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
}
function restoreIchkUI() {
  const a = answers[ICHK_QID];
  if (a && (a.score === '상' || a.score === '중')) { showIchk(true); syncIchkMemo(); }
}

// ============================================================
// 정정(반려) 요청 — 담당자 팀즈로 알림 (Apps Script 경유)
// 팀즈 연결 주소는 Apps Script '스크립트 속성'에만 저장 (이 파일에는 없음)
// ============================================================
const FIX_REASONS = ['점수 잘못 선택', '사진 잘못 첨부', '소속·매장 잘못 입력', '기타'];

function openFixRequest(from) {
  const old = document.getElementById('fix-overlay');
  if (old) old.remove();

  const store   = selectedOrg.store || document.getElementById('inp-store')?.value.trim() || '';
  const empName = document.getElementById('inp-name')?.value.trim() || '';
  const empNum  = (document.getElementById('inp-empid')?.value.trim() || '').replace(/^AD/i, '');
  let half   = selectedHalf || '하반기';
  let reason = '';

  const ov = document.createElement('div');
  ov.id = 'fix-overlay';
  ov.className = 'fix-overlay';
  ov.innerHTML = `
    <div class="fix-sheet">
      <div class="fix-title">정정 요청</div>
      <div class="fix-sub">담당자(안전보건팀)에게 바로 전달됩니다.<br>확인 후 기존 제출을 삭제하면 다시 제출할 수 있어요.</div>

      <div class="field-label">평가 기간</div>
      <div class="hq-grid fix-half">
        <button type="button" class="half-btn" data-half="상반기">상반기</button>
        <button type="button" class="half-btn" data-half="하반기">하반기</button>
      </div>

      <div class="field-label">매장명 <span class="req">*</span></div>
      <input type="text" id="fix-store" class="text-input" maxlength="50" placeholder="매장명 (본사는 팀명)" autocomplete="off">

      <div class="fix-two">
        <div>
          <div class="field-label">성명 <span class="req">*</span></div>
          <input type="text" id="fix-name" class="text-input" maxlength="30" placeholder="이름" autocomplete="off">
        </div>
        <div>
          <div class="field-label">사번 <span class="req">*</span></div>
          <div class="empid-box">
            <span class="empid-ad">AD</span>
            <input type="text" id="fix-empid" inputmode="numeric" maxlength="10" placeholder="숫자만" autocomplete="off">
          </div>
        </div>
      </div>

      <div class="field-label">사유 (선택)</div>
      <div class="fix-chips">${FIX_REASONS.map(r => `<button type="button" class="fix-chip" data-r="${r}">${r}</button>`).join('')}</div>
      <textarea id="fix-detail" class="fix-detail" rows="2" maxlength="300" placeholder="추가로 남길 내용 (선택)"></textarea>

      <div id="fix-err" class="alert-msg" style="display:none;margin-bottom:10px"></div>
      <div class="fix-btns">
        <button type="button" class="btn btn-gray" id="fix-cancel">취소</button>
        <button type="button" class="btn btn-primary" id="fix-send">요청 보내기</button>
      </div>
    </div>`;
  document.body.appendChild(ov);

  document.getElementById('fix-store').value = store;
  document.getElementById('fix-name').value  = empName;
  document.getElementById('fix-empid').value = empNum;

  const setFixHalf = h => {
    half = h;
    ov.querySelectorAll('.fix-half .half-btn').forEach(b => b.classList.toggle('sel', b.dataset.half === h));
  };
  setFixHalf(half);
  ov.querySelectorAll('.fix-half .half-btn').forEach(b => { b.onclick = () => setFixHalf(b.dataset.half); });
  ov.querySelectorAll('.fix-chip').forEach(b => {
    b.onclick = () => {
      reason = reason === b.dataset.r ? '' : b.dataset.r;
      ov.querySelectorAll('.fix-chip').forEach(x => x.classList.toggle('sel', x.dataset.r === reason));
    };
  });
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  document.getElementById('fix-cancel').onclick = () => ov.remove();

  document.getElementById('fix-send').onclick = async () => {
    const err  = document.getElementById('fix-err');
    const send = document.getElementById('fix-send');
    const s = document.getElementById('fix-store').value.trim();
    const n = document.getElementById('fix-name').value.trim();
    const e = document.getElementById('fix-empid').value.trim().replace(/^AD/i, '');
    const showErr = m => { err.textContent = m; err.style.display = 'block'; };
    if (!s || !n || !e) return showErr('매장명, 성명, 사번을 모두 입력해 주세요.');
    if (!/^\d{1,10}$/.test(e)) return showErr('사번은 AD 뒤 숫자만 입력해 주세요.');
    err.style.display = 'none';
    send.disabled = true; send.textContent = '보내는 중...';
    try {
      const res = await fetch(GAS_URL, { method: 'POST', body: JSON.stringify({
        action: 'fixRequest', half, store: s, empName: n, empId: 'AD' + e,
        reason, detail: document.getElementById('fix-detail').value.trim(),
        from: from === 'done' ? '제출 완료 화면' : '첫 화면',
        userAgent: navigator.userAgent
      })});
      const json = await res.json();
      if (!json.ok) {
        send.disabled = false; send.textContent = '요청 보내기';
        if (json.error === 'TOO_SOON') return showErr('같은 매장으로 방금 요청을 보내셨어요. 10분 뒤에 다시 시도해 주세요.');
        if (json.error === 'BUSY')     return showErr('요청이 많아 잠시 후 다시 시도해 주세요.');
        return showErr('전송에 실패했습니다. 잠시 후 다시 시도해 주세요. (' + (json.message || json.error || '서버 오류') + ')');
      }
      ov.remove();
      showFixDone(json.notified !== false);
    } catch(ex) {
      send.disabled = false; send.textContent = '요청 보내기';
      showErr('네트워크 오류로 전송하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  };
}

function showFixDone(notified) {
  const pop = document.createElement('div');
  pop.className = 'confirm-overlay';
  const body = notified
    ? `<div class="confirm-icon">📨</div>
       <div class="confirm-title">정정 요청을 보냈어요</div>
       <div class="confirm-desc">담당자가 확인 후 처리하면<br>다시 제출할 수 있습니다.<br>전화는 안 하셔도 돼요.</div>`
    : `<div class="confirm-icon">📝</div>
       <div class="confirm-title">요청이 접수됐어요</div>
       <div class="confirm-desc">요청은 기록됐지만 담당자 알림이<br><b>전달되지 않았습니다.</b><br>안전보건팀 담당자에게 직접 알려주세요.</div>`;
  pop.innerHTML = `
    <div class="confirm-box">
      ${body}
      <button class="btn btn-primary btn-full" id="fix-done-ok">확인</button>
    </div>`;
  document.body.appendChild(pop);
  document.getElementById('fix-done-ok').onclick = () => pop.remove();
}
