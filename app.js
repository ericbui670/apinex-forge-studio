const $ = id => document.getElementById(id);
const base = 'https://api.apinex.bond/v1';
let apiKey = '', files = [];
function resetConnection() {
  apiKey = ''; $('model').replaceChildren(new Option('Connect to load models'));
  $('model').disabled = true; $('generateBtn').disabled = true;
  $('status').textContent = '●  Disconnected'; $('status').classList.remove('online');
  $('connection').textContent = '';
}
$('key').addEventListener('input', resetConnection);
async function request(path, key, body) {
  const res = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: {Authorization: 'Bearer ' + key, ...(body ? {'Content-Type':'application/json'} : {})},
    ...(body ? {body: JSON.stringify(body)} : {}),
    redirect: 'error'
  });
  if (!res.ok) throw new Error('APInex returned HTTP ' + res.status + '. Check your key and account access.');
  return res.json();
}
function message(e) {
  return e instanceof TypeError ? 'Could not reach APInex. Check your connection or whether the API allows browser requests.' : e.message;
}
$('connect').addEventListener('submit', async e => {
  e.preventDefault(); resetConnection();
  const key = $('key').value.trim(); if (!key) return;
  $('connectBtn').disabled = true; $('key').disabled = true; $('connection').textContent = 'Loading models…';
  try {
    const data = await request('/models', key);
    const ids = [...new Set((data.data || []).map(m => m.id).filter(id => typeof id === 'string'))].sort();
    if (!ids.length) throw new Error('The API returned no model IDs.');
    apiKey = key;
    $('model').replaceChildren(...ids.map(id => new Option(id, id)));
    $('model').disabled = false; $('generateBtn').disabled = false;
    $('status').textContent = '●  Connected'; $('status').classList.add('online');
    $('connection').textContent = ids.length + ' model IDs returned by APInex. Access and pricing may vary by model.';
  } catch (err) { $('connection').textContent = message(err); }
  finally { $('connectBtn').disabled = false; $('key').disabled = false; }
});
document.querySelectorAll('[data-prompt]').forEach(b => b.addEventListener('click', () => {
  $('prompt').value = b.dataset.prompt; $('prompt').focus();
}));
function parseFiles(text) {
  const clean = text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  let obj;
  try { obj = JSON.parse(clean); } catch { throw new Error('The model did not return valid project JSON. Try generating again.'); }
  if (!Array.isArray(obj.files) || !obj.files.length || obj.files.length > 80) throw new Error('Invalid project file list.');
  const seen = new Set();
  return obj.files.map(f => {
    if (!f || typeof f.path !== 'string' || typeof f.content !== 'string' ||
      !/^[a-zA-Z0-9_. /-]+$/.test(f.path) || f.path.startsWith('/') ||
      f.path.split('/').some(p => !p || p === '.' || p === '..') || seen.has(f.path))
      throw new Error('The model returned an invalid or duplicate file path.');
    seen.add(f.path); return {path:f.path, content:f.content};
  });
}
function showFile() { $('code').textContent = files[Number($('files').value)]?.content || ''; }
$('files').addEventListener('change', showFile);
$('generate').addEventListener('submit', async e => {
  e.preventDefault(); if (!apiKey || !$('prompt').value.trim()) return;
  $('error').textContent = ''; $('generateBtn').disabled = true; $('connectBtn').disabled = true; $('key').disabled = true;
  $('generateBtn').textContent = 'Generating…';
  try {
    const response = await request('/chat/completions', apiKey, {
      model: $('model').value,
      messages: [
        {role:'system', content:'You are a coding assistant. Return only valid JSON of the form {"files":[{"path":"index.html","content":"complete file content"}]}. Build a complete functional browser project. Use relative paths. Include all necessary HTML, CSS and JavaScript files. No markdown fences, no external dependencies, no server required. Escape JSON strings correctly.'},
        {role:'user', content:$('prompt').value.trim()}
      ]
    });
    const content = response.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error('No text returned by the model.');
    files = parseFiles(content);
    $('files').replaceChildren(...files.map((f,i) => new Option(f.path, String(i))));
    const index = files.findIndex(f => f.path === 'index.html'); if (index >= 0) $('files').value = String(index);
    showFile(); $('results').hidden = false; $('resultStatus').textContent = files.length + ' files generated.';
    $('results').scrollIntoView({behavior:'smooth'});
  } catch (err) { $('error').textContent = message(err); }
  finally { $('generateBtn').textContent = 'Generate code ↗'; $('generateBtn').disabled = !apiKey; $('connectBtn').disabled = false; $('key').disabled = false; }
});
function save(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], {type}));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('code').textContent); $('resultStatus').textContent = 'Copied to clipboard.'; }
  catch { $('resultStatus').textContent = 'Clipboard unavailable. Select the code to copy it.'; }
};
$('download').onclick = () => { const f = files[Number($('files').value)]; if(f) save(f.content, f.path.split('/').pop(), 'text/plain'); };
// Store-only ZIP writer, using standard ZIP headers and CRC-32.
function zipProject(items) {
  const enc = new TextEncoder(), parts = [], directory = []; let offset = 0, dirSize = 0;
  function crc32(bytes) {
    let c = 0xffffffff;
    for (const b of bytes) { c ^= b; for(let k=0;k<8;k++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); }
    return (c ^ 0xffffffff) >>> 0;
  }
  for (const f of items) {
    const name = enc.encode(f.path), data = enc.encode(f.content), crc = crc32(data);
    const local = new Uint8Array(30 + name.length), l = new DataView(local.buffer);
    l.setUint32(0,0x04034b50,true); l.setUint16(4,20,true); l.setUint16(6,0x800,true);
    l.setUint32(14,crc,true); l.setUint32(18,data.length,true); l.setUint32(22,data.length,true);
    l.setUint16(26,name.length,true); local.set(name,30);
    const central = new Uint8Array(46 + name.length), c = new DataView(central.buffer);
    c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x800,true);
    c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true);
    c.setUint16(28,name.length,true); c.setUint32(42,offset,true); central.set(name,46);
    parts.push(local,data); directory.push(central); offset += local.length + data.length; dirSize += central.length;
  }
  const end = new Uint8Array(22), v = new DataView(end.buffer);
  v.setUint32(0,0x06054b50,true); v.setUint16(8,items.length,true); v.setUint16(10,items.length,true);
  v.setUint32(12,dirSize,true); v.setUint32(16,offset,true);
  return new Blob([...parts,...directory,end], {type:'application/zip'});
}
$('zip').onclick = () => save(zipProject(files), 'forge-project.zip', 'application/zip');
$('preview').onclick = () => {
  const index = files.find(f => f.path === 'index.html');
  if (!index) { $('resultStatus').textContent = 'Preview requires an index.html file.'; return; }
  let html = index.content;
  html = html.replace(/<link\b[^>]*href=["'](?:\.\/)?([^"']+\.css)["'][^>]*>/gi, (all,path) => {
    const f = files.find(x => x.path === path); return f ? '<style>' + f.content.replace(/<\/style/gi,'<\\/style') + '</style>' : '';
  });
  html = html.replace(/<script\b[^>]*src=["'](?:\.\/)?([^"']+\.js)["'][^>]*>\s*<\/script>/gi, (all,path) => {
    const f = files.find(x => x.path === path); return f ? '<script>' + f.content.replace(/<\/script/gi,'<\\/script') + '<' + '/script>' : '';
  });
  $('frame').srcdoc = html; $('previewDialog').showModal();
};
$('closePreview').onclick = () => $('previewDialog').close();
$('previewDialog').addEventListener('close', () => { $('frame').srcdoc = ''; });
