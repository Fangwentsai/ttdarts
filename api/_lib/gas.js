/**
 * 呼叫 Apps Script（scripts/gas_ttdarts.js）的共用出口，自動補上密鑰。
 * 一律回 { httpStatus, result }，result 是 { status, message?, ... }，不會丟例外。
 */
const error = (httpStatus, message) => ({ httpStatus, result: { status: 'error', message } });

async function callGas(payload) {
    let text;
    try {
        const r = await fetch(process.env.GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ ...payload, secret: process.env.GAS_SECRET })
        });
        text = await r.text();
    } catch (err) {
        console.error('callGas: 連不上 GAS', err);
        return error(502, '連不上試算表服務，請稍後再試');
    }

    let result;
    try {
        result = JSON.parse(text);
    } catch {
        // GAS 出錯時回的是 HTML 頁面
        console.error('callGas: GAS 回應不是 JSON', text.slice(0, 300));
        return error(502, '試算表服務回應異常，請先確認試算表有沒有寫入再重試');
    }
    if (result.message === 'unauthorized') {
        console.error('callGas: GAS_SECRET 與 WRITE_SECRET 不一致');
        return error(502, '伺服器密鑰設定不一致，請聯絡主辦');
    }
    return { httpStatus: 200, result };
}

module.exports = { callGas };
