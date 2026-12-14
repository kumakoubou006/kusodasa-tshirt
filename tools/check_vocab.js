/* =========================================================
   クソダサTシャツ製造機  語彙チェッカー
   使い方：リポジトリ直下で  node tools/check_vocab.js
   - 英語の語彙・テンプレート・フレーズに和訳が揃っているか
   - テンプレートのスロット名と和訳の {番号} が合っているか
   - 英文に小文字・日本語が混ざっていないか
   を調べ、最後に各種類の生成例を表示します。
   エラーが1件でもあれば終了コード1で終わります。
   ========================================================= */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(root, 'vocab.js'), 'utf8') +
  '\n' + fs.readFileSync(path.join(root, 'vocab_ja.js'), 'utf8') +
  '\nthis.VOCAB=VOCAB;this.VOCAB_JA=VOCAB_JA;',
  ctx
);
const V = ctx.VOCAB, J = ctx.VOCAB_JA;

/* index.html から SENT（文章型）と SUBT（サブ英文）を取り出す */
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const grab = (name, open, close) => {
  const a = html.indexOf(`const ${name}=${open}`);
  if (a < 0) throw new Error(`index.html に const ${name} が見つかりません`);
  const b = html.indexOf(`\n${close};`, a);
  return vm.runInNewContext('(' + html.slice(a + `const ${name}=`.length, b + 1 + close.length) + ')');
};
const SENT = grab('SENT', '[', ']');
const SUBT = grab('SUBT', '{', '}');

const errors = [], warns = [];
const err = m => errors.push(m), warn = m => warns.push(m);
const JA_RE = /[　-〿぀-ヿ㐀-鿿ｦ-ﾟ]/;
const toAscii = t => t.replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' ');
const NOUNK = ['FOOD', 'ANIMAL', 'THING', 'PLACE', 'CONCEPT', 'BODY', 'JOB', 'NATURE', 'TECH', 'FAMILY'];
const SLOTS = new Set([...NOUNK, 'NOUN', 'ADJ', 'VERB', 'VERBING', 'VERBED', 'NUM', 'YEAR', 'COLOR', 'DAY', 'NAME', 'WORD', 'CITY', 'SP', 'ELEV']);

/* 1. 単語の和訳 */
const need = (label, words, dict) => words.forEach(w => { if (!(w in dict)) err(`[${label}] 和訳がありません: ${w}`); });
need('名詞(N)', [...new Set(NOUNK.flatMap(k => V[k]))], J.N);
need('形容詞(ADJ)', V.ADJ, J.ADJ);
need('動詞(VERB)', V.VERB, J.VERB);
need('過去分詞(VERBED)', V.VERBED, J.VERBED);
need('色(COLOR)', V.COLOR, J.COLOR);
need('曜日(DAY)', V.DAY, J.DAY);
need('人名(NAME)', V.NAME, J.NAME);
for (const [g, G] of Object.entries(V.GENRES))
  G.words.forEach(w => { if (!(w in J.WORD) && !(w in J.N) && !(w in J.ADJ)) err(`[ジャンル語 ${g}] 和訳がありません: ${w}`); });

/* 2. 形の書式 */
for (const [k, v] of Object.entries(J.VERB)) if (v.split(',').length !== 2) err(`[動詞] 「辞書形,意向形」の2つが必要です: ${k}=${v}`);
for (const [k, v] of Object.entries(J.ADJ)) if (v.split(',').length > 2) err(`[形容詞] 形は2つまでです: ${k}=${v}`);

/* 3. VERBING は VERB の原形にたどれること */
const vbase = w => [w.slice(0, -3), w.slice(0, -3) + 'E', w.slice(0, -4)].find(c => c in J.VERB);
V.VERBING.forEach(w => { if (!vbase(w)) err(`[VERBING] 原形が VERB に見つかりません: ${w}（-ING を外す / +E / 子音の重なりを外す、のどれかで VERB の単語になる必要があります）`); });

/* 4. テンプレート */
const slotsOf = t => [...t.matchAll(/\{([A-Z]+)\}/g)].map(m => m[1]);
function checkTpl(label, en, ja) {
  const sl = slotsOf(en);
  sl.forEach(k => { if (!SLOTS.has(k)) err(`[${label}] 使えないスロット {${k}}: ${en}`); });
  if (/[a-z]/.test(en.replace(/\{[A-Z]+\}/g, ''))) err(`[${label}] 英語に小文字があります（すべて大文字に）: ${en}`);
  if (JA_RE.test(en)) err(`[${label}] 英語側に日本語があります: ${en}`);
  if (ja == null) { err(`[${label}] 和訳がありません: ${en}`); return; }
  const used = [...ja.matchAll(/\{(\d+)([pvas]?)\}/g)];
  used.forEach(m => { if (+m[1] >= sl.length) err(`[${label}] 和訳の {${m[1]}} に対応するスロットがありません: ${en} = ${ja}`); });
  const idx = new Set(used.map(m => +m[1]));
  sl.forEach((k, i) => { if (!idx.has(i)) warn(`[${label}] スロット{${i}}(${k}) が和訳で使われていません: ${en} = ${ja}`); });
  used.forEach(m => {
    const k = sl[+m[1]], f = m[2];
    if (f === 'v' && k !== 'VERB') err(`[${label}] {${m[1]}v} は VERB にだけ使えます（${k}）: ${en}`);
    if (f === 'p' && !['ADJ', 'COLOR'].includes(k)) err(`[${label}] {${m[1]}p} は ADJ / COLOR にだけ使えます（${k}）: ${en}`);
    if (f === 'a' && k !== 'WORD') err(`[${label}] {${m[1]}a} は WORD にだけ使えます（${k}）: ${en}`);
    if (f === 's' && k !== 'ADJ') err(`[${label}] {${m[1]}s} は ADJ にだけ使えます（${k}）: ${en}`);
  });
}
V.TEMPLATES.forEach(t => checkTpl('汎用テンプレート', t, J.T[t]));
for (const [g, G] of Object.entries(V.GENRES)) G.templates.forEach(t => checkTpl(`ジャンル ${g}`, t, J.T[t]));
for (let i = 0; i < SENT.length; i++) if (!(i in SENT)) err(`[文章型 SENT] ${i + 1}番目が空です（カンマが2つ続いている可能性）。直前: ${JSON.stringify(SENT[i - 1])}`);
for (const [g, list] of Object.entries(SUBT)) for (let i = 0; i < list.length; i++) if (!(i in list)) err(`[サブ英文 ${g}] ${i + 1}番目が空です（カンマが2つ続いている可能性）`);
SENT.forEach(([en, ja, tier, disp]) => {
  checkTpl('文章型 SENT', en, ja);
  if (![0, 1, 2].includes(tier)) err(`[文章型 SENT] 格は 0(並) 1(上) 2(特上) のどれか: ${en}`);
  if (disp !== undefined && disp !== 'ja') err(`[文章型 SENT] 4つ目は 'ja'（日本語で印刷）か省略: ${en}`);
  if (disp === 'ja' && [...ja].length > 24) warn(`[文章型 SENT] 日本語表示は24文字以内がおすすめ（おもしろTに1〜2行で収めるため）: ${ja}`);
});
for (const [g, list] of Object.entries(SUBT)) list.forEach(([en, ja]) => { if (en) checkTpl(`サブ英文 ${g}`, en, ja); });

/* 5. 固定フレーズ */
const phrases = [...V.PHRASES, ...Object.values(V.GENRES).flatMap(G => G.phrases)];
phrases.forEach(p => {
  if (JA_RE.test(p)) return; // 日本語入りはアプリ側で出ないので対象外
  const k = toAscii(p);
  if (!(k in J.P)) err(`[固定フレーズ] 和訳がありません: ${p}`);
  if (/[a-z]/.test(k)) err(`[固定フレーズ] 小文字があります: ${p}`);
});
V.SMALL_PRINT.forEach(p => { if (!(p in J.P)) err(`[SMALL_PRINT] 和訳がありません: ${p}`); });

/* 6. 生成例 */
const pick = a => a[Math.floor(Math.random() * a.length)];
const two = (e, second) => { const [a, b] = e.split(','); return second ? (b || a) : a; };
function jaOf(k, v, f) {
  if (k === 'NOUN' || k === 'CITY' || NOUNK.includes(k)) return J.N[v] || v;
  if (k === 'ADJ' || k === 'COLOR') { const e = (k === 'ADJ' ? J.ADJ : J.COLOR)[v]; if (!e) return v; if (f === 's') { const b = two(e); return b.endsWith('い') ? b.slice(0, -1) : b; } return two(e, f !== 'p'); }
  if (k === 'VERB') { const e = J.VERB[v]; return e ? two(e, f === 'v') : v; }
  if (k === 'VERBING') { const b = vbase(v); return b ? two(J.VERB[b]) : v; }
  if (k === 'VERBED') return J.VERBED[v] || v;
  if (k === 'DAY') return J.DAY[v] || v;
  if (k === 'NAME') return J.NAME[v] || v;
  if (k === 'WORD') { const e = J.WORD[v] || J.N[v] || J.ADJ[v]; return e ? two(e, f === 'a') : v; }
  return v;
}
function fill(en, ja, g) {
  const vals = [];
  const out = en.replace(/\{([A-Z]+)\}/g, (_, k) => {
    let v;
    if (k === 'NOUN') v = pick(V[pick(NOUNK.filter(x => x !== 'PLACE'))]);
    else if (k === 'WORD') v = pick(g.words);
    else if (k === 'CITY') v = pick(V.PLACE.slice(0, 20));
    else if (k === 'SP') v = pick(V.SMALL_PRINT);
    else if (k === 'ELEV') v = '2000';
    else v = pick(V[k]);
    vals.push([k, v]); return v;
  });
  return `${out}  ＝  ${ja.replace(/\{(\d+)([pvas]?)\}/g, (_, i, f) => vals[+i] ? jaOf(vals[+i][0], vals[+i][1], f) : '')}`;
}
const anyG = V.GENRES.street;
console.log('\n--- 生成例（目で見て日本語が変でないか確認してください） ---');
for (let i = 0; i < 5; i++) { const [en, ja, t, d] = pick(SENT); console.log(`文章型[${['並', '上', '特上'][t]}${d === 'ja' ? '・日本語表示' : ''}] ` + fill(en, ja, anyG)); }
SENT.filter(x => x[3] === 'ja' && /\{/.test(x[0])).forEach(([en, ja]) => console.log('日本語表示 ' + fill(en, ja, anyG)));
for (let i = 0; i < 3; i++) { const t = pick(V.TEMPLATES); if (J.T[t]) console.log('汎用 ' + fill(t, J.T[t], anyG)); }
for (const [g, G] of Object.entries(V.GENRES)) { const t = pick(G.templates); if (J.T[t]) console.log(`${g} ` + fill(t, J.T[t], G)); }

console.log(`\n--- 結果：エラー ${errors.length} 件 / 注意 ${warns.length} 件 ---`);
errors.forEach(m => console.log('エラー ' + m));
warns.forEach(m => console.log('注意   ' + m));
process.exit(errors.length ? 1 : 0);
