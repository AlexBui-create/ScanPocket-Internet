'use strict';
const msg=document.getElementById('message');
document.getElementById('receiver').onclick=async()=>{
  const url=chrome.runtime.getURL('receiver.html');
  const tabs=(await chrome.tabs.query({})).filter(tab=>tab.url===url);
  if(tabs.length)await chrome.tabs.update(tabs[0].id,{active:true});
  else await chrome.tabs.create({url});
  window.close();
};
document.getElementById('target').onclick=async()=>{
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.id)throw Error();
    const result=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
      const el=document.activeElement;
      const ok=el && ((el instanceof HTMLInputElement && ['text','search','tel','email','url','number'].includes(el.type)) || el instanceof HTMLTextAreaElement || el.isContentEditable) && !el.disabled && !el.readOnly;
      if(ok)globalThis.scanPocketTarget=el;
      return !!ok;
    }});
    if(!result[0]?.result){msg.textContent='Hãy bấm vào ô nhập trên trang web, rồi mở lại tiện ích.';return;}
    await chrome.storage.session.set({targetTab:tab.id});
    msg.textContent='Đã chọn ô nhận. Giữ bảng kết nối mở để nhận mã.';
  }catch{msg.textContent='Không thể nhập vào trang này. Hãy mở một trang web thông thường và chọn ô nhập.';}
};
