'use strict';
const $=id=>document.getElementById(id);
let session=null,running=false,generation=0,inserted=null;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function api(route,data={}){
  const response=await fetch(session.origin+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:session.token,...data})});
  if(!response.ok){const error=Error('Máy chủ trả về '+response.status);error.status=response.status;throw error;}
  return response.json();
}
function drawPair(){
  const url=session.origin+'/mobile/#pair='+session.token;
  const matrix=new ZXing.QRCodeWriter().encode(url,ZXing.BarcodeFormat.QR_CODE,340,340,new Map());
  const canvas=$('qr');canvas.width=matrix.getWidth();canvas.height=matrix.getHeight();
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(matrix.get(x,y))ctx.fillRect(x,y,1,1);
  canvas.hidden=false;$('pair-help').hidden=false;$('disconnect').hidden=false;
  $('state').textContent='Quét QR bằng Camera iPhone để ghép nối.';
  $('origin').value=session.origin;
}
function insertCode(value){
  const el=globalThis.scanPocketTarget;
  if(!el || !el.isConnected || el.disabled || el.readOnly)return false;
  if(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement){
    let start=el.value.length,end=start;
    try{if(el.selectionStart!==null){start=el.selectionStart;end=el.selectionEnd;}}catch{}
    const next=el.value.slice(0,start)+value+el.value.slice(end);
    const proto=el instanceof HTMLInputElement?HTMLInputElement.prototype:HTMLTextAreaElement.prototype;
    Object.getOwnPropertyDescriptor(proto,'value').set.call(el,next);
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('change',{bubbles:true}));
  }else if(el.isContentEditable){
    el.textContent=(el.textContent||'')+value;
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }else return false;
  return true;
}
async function poll(){
  if(running||!session)return;
  const ticket=generation;running=true;
  try{
    while(session && ticket===generation){
      const {targetTab}=await chrome.storage.session.get('targetTab');
      if(!targetTab){$('target-state').textContent='Chưa chọn ô nhận.';break;}
      $('target-state').textContent='Đang chờ mã cho ô đã chọn.';
      try{
        const {item}=await api('poll');
        if(!item)continue;
        if(inserted!==item.id){
          const current=await chrome.storage.session.get('targetTab');
          if(!current.targetTab)break;
          let result;
          try{result=await chrome.scripting.executeScript({target:{tabId:current.targetTab},func:insertCode,args:[item.value]});}
          catch{}
          if(!result?.[0]?.result){
            await chrome.storage.session.remove('targetTab');
            $('target-state').textContent='Ô nhận không còn khả dụng. Hãy chọn lại.';break;
          }
          inserted=item.id;$('last').textContent=item.value+' · '+item.format;
        }
        await api('ack',{id:item.id});inserted=null;
      }catch(error){
        if(error.status===404){$('state').textContent='Phiên đã hết hạn. Hãy tạo QR mới.';break;}
        $('state').textContent='Mất kết nối máy chủ. Đang thử lại…';await delay(2000);
      }
    }
  }finally{running=false;if(session && ticket!==generation)poll();}
}
$('connect').onclick=async()=>{
  let origin;
  try{
    const url=new URL($('origin').value.trim());
    if(url.protocol!=='https:' && !(url.protocol==='http:' && url.hostname==='localhost'))throw Error();
    origin=url.origin;
  }catch{$('state').textContent='Nhập địa chỉ HTTPS hợp lệ của máy chủ.';return;}
  try{
    const permission=await chrome.permissions.request({origins:[origin+'/*']});
    if(!permission)throw Error('Chưa được cấp quyền kết nối.');
    const response=await fetch(origin+'/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    if(!response.ok)throw Error('Không tạo được phiên.');
    const data=await response.json();
    if(session){try{await api('close');}catch{}}
    generation++;session={origin,token:data.token};inserted=null;
    await chrome.storage.session.set({pairSession:session});drawPair();
    await poll();
  }catch(error){$('state').textContent=error.message||'Không kết nối được máy chủ.';}
};
$('disconnect').onclick=async()=>{
  generation++;
  if(session){try{await api('close');}catch{}}
  session=null;inserted=null;await chrome.storage.session.remove(['pairSession','targetTab']);
  $('qr').hidden=true;$('pair-help').hidden=true;$('disconnect').hidden=true;
  $('state').textContent='Đã ngắt kết nối.';$('target-state').textContent='Chưa chọn ô nhận.';
};
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='session' && changes.targetTab && session)poll();
});
chrome.storage.session.get('pairSession').then(data=>{
  if(data.pairSession){session=data.pairSession;drawPair();poll();}
});
