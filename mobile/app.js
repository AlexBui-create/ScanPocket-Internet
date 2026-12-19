'use strict';
const $ = id => document.getElementById(id);
const video = $('video'), canvas = $('canvas'), ctx = canvas.getContext('2d', {willReadFrequently:true});
const reader = new ZXing.MultiFormatReader();
const hints = new Map([[ZXing.DecodeHintType.TRY_HARDER, true]]);
reader.setHints(hints);
const serialReader = new ZXing.MultiFormatReader();
serialReader.setHints(new Map([
  [ZXing.DecodeHintType.TRY_HARDER,true],
  [ZXing.DecodeHintType.POSSIBLE_FORMATS,[
    ZXing.BarcodeFormat.CODE_128,ZXing.BarcodeFormat.CODE_39,ZXing.BarcodeFormat.CODE_93,
    ZXing.BarcodeFormat.ITF,ZXing.BarcodeFormat.CODABAR
  ]]
]));
const qrReader=new ZXing.MultiFormatReader();
qrReader.setHints(new Map([[ZXing.DecodeHintType.TRY_HARDER,true],
  [ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.QR_CODE]]]));
let scanMode='general';
document.querySelectorAll('input[name="mode"]').forEach(input=>input.onchange=()=>{
  scanMode=input.value;
  const scanner=document.querySelector('.scanner');
  scanner.classList.toggle('serial',scanMode==='serial');
  scanner.classList.toggle('serial-qr',scanMode==='serial-qr');
  $('mode-tip').textContent=scanMode==='serial'?'Canh riêng barcode S/N vào dải ngang. Giữ cả hai đầu mã trong khung.':scanMode==='serial-qr'?'Canh toàn bộ QR vào khung vuông, giữ cả viền quanh mã.':'Quét QR và barcode thông thường.';
});
let stream = null, timer = 0, active = false, facing = 'environment', generation = 0, torchOn = false, installPrompt = null;
let zoom=1, focusTimer=0;
function setZoom(value){
  zoom=value;
  video.style.transform='scale('+zoom+')';
  $('zoom').textContent=zoom+'×';
}
const storageKey = 'scanpocket.history.v1';
let entries = [];
try { const data = JSON.parse(localStorage.getItem(storageKey) || '[]'); if(Array.isArray(data)) entries = data.filter(x => x && typeof x.value === 'string' && typeof x.format === 'string' && typeof x.time === 'number').slice(0,50); } catch {}
const visible = (id, show) => $(id).classList.toggle('hidden', !show);
const status = message => { $('status').textContent = message; };
function persist(){ try { localStorage.setItem(storageKey, JSON.stringify(entries)); } catch { status('Không thể lưu lịch sử trên thiết bị này.'); } }
function renderHistory(){
  const list = $('history'); list.replaceChildren();
  $('clear').disabled = !entries.length;
  if(!entries.length){ const p = document.createElement('div'); p.className='empty'; p.textContent='Chưa có mã nào được quét.'; list.append(p); return; }
  entries.forEach(entry => {
    const row=document.createElement('div'); row.className='entry';
    const button=document.createElement('button'), value=document.createElement('b'), meta=document.createElement('small');
    value.textContent=entry.value; meta.textContent=entry.format+' · '+new Date(entry.time).toLocaleString('vi-VN');
    button.append(value,meta); button.onclick=()=>{stopCamera(); showResult(entry); $('result').scrollIntoView({behavior:'smooth',block:'nearest'});};
    row.append(button); list.append(row);
  });
}
function readCanvas(selectedReader){
  const source=new ZXing.HTMLCanvasElementLuminanceSource(canvas);
  function attempt(luminance){
    const bitmap=new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(luminance));
    try{return selectedReader.decodeWithState(bitmap);}finally{selectedReader.reset();}
  }
  try{return attempt(source);}catch(error){
    if(scanMode==='serial-qr')return attempt(new ZXing.InvertedLuminanceSource(source));
    throw error;
  }
}
function enhanceBarcode(){
  const w=canvas.width,h=canvas.height;
  if(w<40||h<20||w*h>2400000)return;
  const image=ctx.getImageData(0,0,w,h),p=image.data;
  const gray=new Uint8ClampedArray(w*h);
  for(let i=0;i<gray.length;i++){const j=i*4;gray[i]=Math.round(.299*p[j]+.587*p[j+1]+.114*p[j+2]);}
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x, j=i*4;
    const sharpen=scanMode==='serial-qr'
      ?gray[i]*2-(gray[i-1]+gray[i+1]+gray[i-w]+gray[i+w])*.25
      :gray[i]*2-(gray[i-1]+gray[i+1])*.5;
    const value=Math.max(0,Math.min(255,(sharpen-128)*1.2+128));
    p[j]=p[j+1]=p[j+2]=value;
  }
  ctx.putImageData(image,0,0);
}
function decode(source, width, height){
  canvas.width=width; canvas.height=height;
  ctx.drawImage(source,0,0,width,height);
  const selected=scanMode==='serial'?serialReader:scanMode==='serial-qr'?qrReader:reader;
  try{return readCanvas(selected);}catch(error){
    if(scanMode!=='general'){enhanceBarcode();return readCanvas(selected);}
    throw error;
  }
}
function decodeViewportVideo(){
  const frame=video.getBoundingClientRect(), guide=(scanMode==='general'?document.querySelector('.scanner'):$('guide')).getBoundingClientRect();
  const scale=Math.max(frame.width/video.videoWidth,frame.height/video.videoHeight);
  if(!Number.isFinite(scale)||scale<=0)throw Error('frame');
  const offsetX=(video.videoWidth*scale-frame.width)/2;
  const offsetY=(video.videoHeight*scale-frame.height)/2;
  const x=Math.max(0,(guide.left-frame.left+offsetX)/scale);
  const y=Math.max(0,(guide.top-frame.top+offsetY)/scale);
  const w=Math.min(video.videoWidth-x,guide.width/scale);
  const h=Math.min(video.videoHeight-y,guide.height/scale);
  if(w<=0||h<=0)throw Error('crop');
  const ratio=Math.min(1,2200/w);
  canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
  ctx.drawImage(video,x,y,w,h,0,0,canvas.width,canvas.height);
  const selected=scanMode==='serial-qr'?qrReader:scanMode==='serial'?serialReader:reader;
  try{return readCanvas(selected);}catch(error){
    if(scanMode!=='general'){enhanceBarcode();return readCanvas(selected);}
    throw error;
  }
}
function showResult(entry){
  $('format').textContent=entry.format; $('value').textContent=entry.value;
  let safe = false;
  try { const url = new URL(entry.value); if(url.protocol==='https:' || url.protocol==='http:'){ $('open').href=url.href; safe=true; } } catch {}
  if(!safe) $('open').removeAttribute('href');
  visible('open',safe); visible('result',true);
}
function accept(result){
  const entry={value:result.getText(), format:ZXing.BarcodeFormat[result.getBarcodeFormat()] || 'Barcode', time:Date.now()};
  stopCamera(); showResult(entry);
  entries=[entry,...entries.filter(x=>x.value!==entry.value || x.format!==entry.format)].slice(0,50);
  persist(); renderHistory(); status('Đã đọc mã thành công.');
  if(window.scanPocketSend) window.scanPocketSend(entry);
  $('result').scrollIntoView({behavior:'smooth',block:'nearest'});
}
function stopCamera(){
  generation++; active=false; clearTimeout(timer);
  if(stream) stream.getTracks().forEach(t=>t.stop());
  stream=null; video.srcObject=null; video.style.display='none';
  setZoom(1); visible('zoom',false); visible('focus-mark',false); clearTimeout(focusTimer);
  $('placeholder').style.display='flex'; visible('guide',false); visible('switch',false); visible('torch',false);
  $('start').textContent='Bật camera'; torchOn=false; $('torch').textContent='Đèn';
}
async function startCamera(){
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){status('Camera cần HTTPS hoặc localhost và trình duyệt hỗ trợ. Bạn vẫn có thể chọn ảnh.'); return;}
  stopCamera(); const ticket=generation; visible('result',false); status('Đang xin quyền camera…');
  try{
    const next = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1080}},audio:false});
    if(ticket!==generation){next.getTracks().forEach(t=>t.stop());return;}
    stream=next; video.srcObject=stream; video.style.display='block'; $('placeholder').style.display='none';
    await video.play();
    if(ticket!==generation) return;
    active=true; visible('guide',true); visible('switch',true); visible('zoom',true);
    const track=stream.getVideoTracks()[0];
    try{
      const modes=track.getCapabilities?.().focusMode;
      if(Array.isArray(modes) && modes.includes('continuous')) await track.applyConstraints({advanced:[{focusMode:'continuous'}]});
    }catch{}
    if(ticket!==generation)return;
    if(track.getCapabilities && track.getCapabilities().torch) visible('torch',true);
    $('start').textContent='Tắt camera'; status('Giữ mã trong khung và giữ điện thoại ổn định.');
    function scan(){
      if(!active || ticket!==generation) return;
      if(video.readyState>=2 && video.videoWidth){
        try { const result=decodeViewportVideo(); accept(result); return; } catch {}
      }
      timer=setTimeout(scan,scanMode==='general'?220:400);
    }
    scan();
  } catch(err){
    if(ticket!==generation) return;
    stopCamera();
    status(err.name==='NotAllowedError' ? 'Quyền camera bị từ chối. Hãy kiểm tra quyền của trang web.' : 'Không mở được camera. Hãy kiểm tra thiết bị hoặc chọn ảnh.');
  }
}
$('start').onclick=()=>{ if(active) {stopCamera();status('Camera đã tắt.');} else startCamera(); };
$('switch').onclick=()=>{facing=facing==='environment'?'user':'environment'; startCamera();};
$('zoom').onclick=()=>setZoom(zoom===1?1.5:zoom===1.5?2:1);
document.querySelector('.scanner').addEventListener('click',async event=>{
  if(!active || event.target.closest('button'))return;
  const scanner=document.querySelector('.scanner'), rect=scanner.getBoundingClientRect();
  const mark=$('focus-mark');
  mark.style.left=(event.clientX-rect.left)+'px';mark.style.top=(event.clientY-rect.top)+'px';
  visible('focus-mark',true);clearTimeout(focusTimer);
  focusTimer=setTimeout(()=>visible('focus-mark',false),1200);
  const track=stream?.getVideoTracks()[0], bounds=video.getBoundingClientRect();
  const supported=navigator.mediaDevices?.getSupportedConstraints?.();
  if(track && supported?.pointsOfInterest){
    try{
      const x=Math.max(0,Math.min(1,(event.clientX-bounds.left)/bounds.width));
      const y=Math.max(0,Math.min(1,(event.clientY-bounds.top)/bounds.height));
      await track.applyConstraints({advanced:[{pointsOfInterest:[{x,y}]}]});
      status('Đã yêu cầu lấy nét tại vị trí chạm.');
      return;
    }catch{}
  }
  status('Camera tự lấy nét trên thiết bị này. Di chuyển máy chậm để mã rõ hơn.');
});
$('torch').onclick=async()=>{
  const track=stream && stream.getVideoTracks()[0]; if(!track) return;
  try { await track.applyConstraints({advanced:[{torch:!torchOn}]}); torchOn=!torchOn; $('torch').textContent=torchOn?'Tắt đèn':'Bật đèn'; } catch {status('Không thể bật đèn trên camera này.');}
};
function decodeQrPhoto(img){
  const w=img.naturalWidth,h=img.naturalHeight;
  const regions=[[0,0,w,h],[w*.15,h*.15,w*.7,h*.7],
    [0,0,w*.6,h*.6],[w*.4,0,w*.6,h*.6],
    [0,h*.4,w*.6,h*.6],[w*.4,h*.4,w*.6,h*.6]];
  for(const [x,y,rw,rh] of regions){
    const scale=Math.min(1,1600/Math.max(rw,rh));
    canvas.width=Math.max(1,Math.round(rw*scale));canvas.height=Math.max(1,Math.round(rh*scale));
    ctx.drawImage(img,x,y,rw,rh,0,0,canvas.width,canvas.height);
    try{return readCanvas(qrReader);}catch{}
    enhanceBarcode();
    try{return readCanvas(qrReader);}catch{}
  }
  throw Error('Không tìm thấy QR');
}
$('file').onchange=async e=>{
  const file=e.target.files[0]; e.target.value=''; if(!file) return;
  stopCamera(); visible('result',false); status('Đang đọc ảnh…');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image(); img.src=url; await img.decode();
    const scale=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
    const result=scanMode==='serial-qr'?decodeQrPhoto(img):decode(img,Math.max(1,Math.round(img.naturalWidth*scale)),Math.max(1,Math.round(img.naturalHeight*scale)));
    accept(result);
  } catch {status('Không tìm thấy mã trong ảnh. Hãy thử ảnh rõ hơn.');}
  finally {URL.revokeObjectURL(url);}
};
$('copy').onclick=async()=>{
  const value=$('value').textContent;
  try {await navigator.clipboard.writeText(value); status('Đã sao chép.');}
  catch {const range=document.createRange();range.selectNodeContents($('value'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);status('Đã chọn văn bản. Hãy sao chép bằng trình duyệt.');}
};
$('again').onclick=()=>{visible('result',false);startCamera();};
$('clear').onclick=()=>{if(entries.length && confirm('Xóa toàn bộ lịch sử quét trên thiết bị?')){entries=[];persist();renderHistory();}};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
$('install').onclick=async()=>{
  if(installPrompt){await installPrompt.prompt();installPrompt=null;}
  else {status('Để cài đặt, mở menu trình duyệt và chọn Cài ứng dụng hoặc Thêm vào màn hình chính nếu có. Trên iPhone, dùng Chia sẻ → Thêm vào Màn hình chính.');}
};
window.addEventListener('appinstalled',()=>status('Đã cài ứng dụng.'));
document.addEventListener('visibilitychange',()=>{if(document.hidden && (active || stream)){stopCamera();status('Camera đã tắt khi chuyển ứng dụng.');}});
if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost' || location.hostname==='127.0.0.1')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
renderHistory();
