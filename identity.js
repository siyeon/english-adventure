'use strict';
window.EAIdentity = (async()=>{
 const id=new URLSearchParams(location.search).get('id');
 const fail=msg=>{document.body.replaceChildren();document.body.style.visibility='visible';const m=document.createElement('main');m.style.cssText='max-width:540px;margin:12vh auto;padding:24px;font:18px system-ui';const h=document.createElement('h1');h.textContent='English Adventure';const p=document.createElement('p');p.textContent=msg;m.append(h,p);document.body.append(m);};
 try {
  if(!id||! /^[A-Za-z0-9_-]{1,64}$/.test(id))throw Error('등록된 학습자 전용 주소 (?id=...)를 확인해 주세요.');
  const root=new URL('.',document.currentScript.src);const response=await fetch(new URL('users.json',root),{cache:'no-store'});if(!response.ok)throw Error('학습자 목록을 불러올 수 없습니다.');const data=await response.json();const user=data.users.find(u=>u.id===id&&u.enabled===true);if(!user)throw Error('등록되지 않았거나 비활성화된 학습자입니다.');
  const prefix='english-adventure:'+id+':';
  const key=k=>prefix+k;
  const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(key(k)))??d}catch{return d}};
  const set=(k,v)=>{try{localStorage.setItem(key(k),JSON.stringify(v));return true}catch(e){alert('학습 기록을 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.');return false}};
  const link=(url)=>{const u=new URL(url,location.href);u.searchParams.set('id',id);return u.href};
  const rewrite=()=>document.querySelectorAll('a[href]').forEach(a=>{const raw=a.getAttribute('href');if(!raw||raw.startsWith('#'))return;const u=new URL(raw,location.href);if(u.origin===location.origin&&u.pathname.startsWith(root.pathname)&&/\.html$/.test(u.pathname))a.href=link(u.href)});
  const identity={id,name:user.name||id,prefix,key,get,set,link,rewrite};window.EA=identity;document.body.style.visibility='visible';rewrite();new MutationObserver(rewrite).observe(document.body,{childList:true,subtree:true});const label=document.getElementById('learner');if(label)label.textContent=identity.name+' · '+id;return identity;
 }catch(e){fail(e.message);return null}
})();
