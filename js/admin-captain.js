/**
 * 隊長／副隊長：LINE 登入、申請權限；主辦：核准與移除。
 * 這裡只管畫面，權限由伺服器（api/captain.js、api/save-game.js）和 GAS 檢查。
 * 名字來自 LINE，是別人填的內容，一律用 textContent 放進畫面。
 */
const LOGIN_MESSAGES = {
    cancel: '你取消了 LINE 登入。',
    expired: '登入逾時或換了瀏覽器，請在同一個瀏覽器再按一次「用 LINE 登入」。',
    failed: 'LINE 登入失敗，請再試一次。',
    setup: 'LINE 登入還沒設定完成，請聯絡主辦。'
};

function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
}

async function captainApi(body) {
    try {
        const r = await fetch('/api/captain', body
            ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
            : { cache: 'no-store' });
        return await r.json();
    } catch (e) {
        return { status: 'error', message: '連線失敗，請檢查網路' };
    }
}

let closeTimer = null; // 送出申請後的倒數；換到別的畫面就取消

function captainPanel(...children) {
    clearInterval(closeTimer);
    const panel = document.getElementById('captainPanel');
    panel.replaceChildren(...children);
    panel.style.display = children.length ? 'block' : 'none';
    document.getElementById('loginChoices').style.display = children.length ? 'none' : 'block';
}

const switchAccount = () => el('button', { type: 'button', className: 'captain-link', textContent: '登出 LINE', onclick: captainLogout });

async function captainLogout() {
    const r = await captainApi({ action: 'logout' });
    if (r.status !== 'success') return alert(r.message);
    captainPanel();
}

async function initCaptain() {
    const reason = new URLSearchParams(location.search).get('login');
    if (reason) {
        history.replaceState(null, '', location.pathname);
        const note = document.getElementById('lineMessage');
        note.textContent = LOGIN_MESSAGES[reason] || LOGIN_MESSAGES.failed;
        note.style.display = 'block';
    }
    const r = await captainApi();
    if (window.__adminPass) return; // 等待期間主辦已經用密碼登入
    if (r.status !== 'success') {
        // 有登入但查不到權限時才需要說明；本機預覽沒有 API 就維持登入畫面
        if (r.message && !r.message.startsWith('連線失敗')) {
            captainPanel(el('p', { textContent: r.message }),
                el('button', { type: 'button', className: 'btn login-btn', textContent: '重試', onclick: initCaptain }), switchAccount());
        }
        return;
    }
    if (!r.user) return captainPanel();
    showCaptain(r.user, r.member);
}

/** 送出申請後倒數 5 秒關閉視窗；瀏覽器不准網頁自己關視窗時，改回首頁 */
function startCloseCountdown() {
    let left = 5;
    const note = el('p', { className: 'close-note' });
    const show = () => { note.textContent = `已送出，${left} 秒後自動關閉`; };
    show();
    document.querySelector('#captainPanel h2').after(note);
    closeTimer = setInterval(() => {
        left -= 1;
        if (left > 0) return show();
        clearInterval(closeTimer);
        window.close();
        setTimeout(() => location.replace('/'), 300);
    }, 1000);
}

function showCaptain(user, member) {
    if (member && member.status === 'approved') {
        // 隊長在網站的賽程頁排陣，不進後台
        location.replace('/#scheduleS1');
        return;
    }
    if (member) {
        captainPanel(
            el('h2', { textContent: '等待主辦核准' }),
            el('p', { textContent: `${member.team} ${member.role} ${member.nick}` }),
            el('p', { textContent: member.role === '管理員' ? '用主辦密碼進後台「隊長權限」核准後，再用 LINE 登入。' : '核准後再用 LINE 登入，就能在賽程頁排陣。' }),
            el('button', { type: 'button', className: 'btn login-btn', textContent: '重新整理', onclick: initCaptain }),
            el('button', { type: 'button', className: 'captain-link', textContent: '修改申請', onclick: () => showApplyForm(user, member) }),
            switchAccount()
        );
        return;
    }
    showApplyForm(user);
}

async function showApplyForm(user, old = {}) {
    let roster;
    try {
        roster = await (await fetch('../data/player.json')).json();
    } catch (e) {
        return captainPanel(el('p', { textContent: '名單載入失敗，請重新整理。' }), switchAccount());
    }
    const select = (id, first, options, value) => {
        const s = el('select', { id, className: 'add-player-select', required: true }, new Option(first, ''), ...options.map(o => new Option(o, o)));
        s.value = value || '';
        return s;
    };
    const group = (text, control) => el('div', { className: 'form-group' }, el('label', { htmlFor: control.id, textContent: text }), control);

    const team = select('applyTeam', '請選擇隊伍', Object.keys(roster), old.team);
    const role = select('applyRole', '請選擇身分', ['隊長', '副隊長'], old.role);
    const nick = select('applyNick', '請選擇暱稱', roster[old.team] || [], old.nick);
    team.onchange = () => nick.replaceChildren(new Option('請選擇暱稱', ''), ...(roster[team.value] || []).map(n => new Option(n, n)));

    const error = el('div', { className: 'error-message' });
    const submit = el('button', { type: 'submit', className: 'btn login-btn', textContent: '送出申請' });
    const form = el('form', {}, group('隊伍', team), group('身分', role), group('你的暱稱', nick), submit, error);
    form.onsubmit = async (e) => {
        e.preventDefault();
        submit.disabled = true;
        const r = await captainApi({ action: 'apply', team: team.value, role: role.value, nick: nick.value });
        submit.disabled = false;
        if (r.status === 'success') {
            showCaptain(user, r.member);
            startCloseCountdown();
            return;
        }
        error.textContent = r.message;
        error.style.display = 'block';
    };
    captainPanel(
        el('h2', { textContent: '申請隊長權限' }),
        el('p', { textContent: `${user.name}，請選擇你的隊伍和身分。主辦核准後，就能在賽程頁排陣。` }),
        form,
        el('button', { type: 'button', className: 'captain-link', textContent: '我是主辦，不屬於任何隊伍', onclick: async () => {
            if (!confirm('以主辦身分申請管理員？要用主辦密碼進後台核准。')) return;
            const r = await captainApi({ action: 'apply', role: '管理員' });
            if (r.status !== 'success') return alert(r.message);
            showCaptain(user, r.member);
        } }),
        switchAccount()
    );
}

// ===== 主辦：核准與移除 =====
function renderMembers(members) {
    const box = document.getElementById('captainList');
    const rows = (status) => members.filter(m => m.status === status)
        .sort((a, b) => a.team.localeCompare(b.team, 'zh-TW'))
        .map(m => {
            const button = (text, decision, cls) => el('button', {
                type: 'button', className: `captain-act ${cls}`, textContent: text,
                onclick: () => decideCaptain(m, decision, text)
            });
            return el('div', { className: 'captain-row' },
                el('div', { className: 'captain-who' },
                    el('b', { textContent: `${m.team}　${m.nick}${m.admin ? '（管理員）' : ''}` }),
                    el('span', { textContent: `${m.role}｜LINE 名稱：${m.name || '（沒有名稱）'}｜${m.at}` })),
                el('div', { className: 'captain-acts' },
                    ...(status === 'pending'
                        ? [button('核准', 'approve', 'ok'), button('拒絕', 'remove', '')]
                        : [m.admin ? button('取消管理員', 'unadmin', '') : button('設為管理員', 'admin', ''), button('移除權限', 'remove', '')])));
        });
    const block = (title, list, empty) => [
        el('h3', { textContent: `${title}（${list.length}）` }),
        ...(list.length ? list : [el('p', { className: 'captain-empty', textContent: empty })])
    ];
    box.replaceChildren(...block('等待核准', rows('pending'), '目前沒有新的申請。'), ...block('可以登錄比賽', rows('approved'), '還沒有核准任何人。'));
}

async function initCaptainAdmin() {
    const box = document.getElementById('captainList');
    box.textContent = '載入中...';
    const r = await postToAdminApi({ action: 'captainList' });
    if (r.status === 'success') renderMembers(r.members);
    else box.textContent = r.message;
}

async function decideCaptain(m, decision, label) {
    if (!confirm(`${label}：${m.team} ${m.role} ${m.nick}（LINE 名稱：${m.name}）？`)) return;
    const decide = d => postToAdminApi({ action: 'captainDecide', decision: d, sub: m.sub, team: m.team, role: m.role, nick: m.nick });
    let r = await decide(decision);
    // 主辦身分的申請，核准就直接設為管理員
    if (r.status === 'success' && decision === 'approve' && m.role === '管理員') {
        r = await decide('admin');
        if (r.status !== 'success') { alert(r.message); return initCaptainAdmin(); }
    }
    if (r.status === 'success') renderMembers(r.members);
    else alert(r.message);
}

document.addEventListener('DOMContentLoaded', initCaptain);
