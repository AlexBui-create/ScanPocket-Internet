'use strict';
(()=>{
  const el=id=>document.getElementById(id), key='scanpocket.internet.pair.v1';
  let token=null,pending=[],busy=false;
  try{
    const incoming=new URLSearchParams(location.hash.slice(1)).get('pair');
    if(incoming && /^[a-f0-9]{64}$/.test(incoming)){
      token=incoming;localStorage.setItem(key,token);history.replaceState(null,'',location.pathname);
    }else token=localStorage.getItem(key);
  }catch{}
  const show=(id,on)=>el(id).classList.toggle('hidden',!on);
  function render(){
    el('pair-badge').textContent=token?'Đã ghép':'Chưa kết nối';
    el('pair-status').textContent=token?'Đã ghép với máy tính. Quét mã sản phẩm để gửi.':'Mở Camera iPhone hoặc trình quét QR trên Android và quét QR trên tiện ích ScanPocket của máy tính.';
    show('auto-label',!!token);show('unpair',!!token);show('retry-send',false);
  }
  async function send(){
    if(!token||!pending.length||busy)return;
    busy=true;el('pair-status').textContent='Đang gửi mã…';show('retry-send',false);
    try{
      while(token && pending.length){
        const response=await fetch('/api/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,...pending[0]})});
        if(!response.ok)throw Error(response.status===404?'Phiên ghép đã hết hạn. Hãy ghép lại.':'Chưa gửi được. Hãy thử lại.');
        pending.shift();
      }
      el('pair-status').textContent='Đã gửi mã đến máy tính.';
    }catch(error){
      el('pair-status').textContent=error.message==='Failed to fetch'?'Mất kết nối. Hãy thử gửi lại.':error.message;
      show('retry-send',true);
    }finally{busy=false;}
  }
  window.scanPocketSend=entry=>{
    if(!token)return;
    pending.push({id:crypto.randomUUID(),value:entry.value,format:entry.format});
    if(el('auto-send').checked)send();
    else {el('pair-status').textContent='Mã đã sẵn sàng để gửi.';show('retry-send',true);}
  };
  el('retry-send').onclick=()=>send();
  el('unpair').onclick=()=>{token=null;pending=[];try{localStorage.removeItem(key);}catch{}render();};
  render();
})();

