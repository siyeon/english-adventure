(function(){
 const base=new URL('.',document.currentScript.src);let current=null;const key=t=>String(t).trim().replace(/\s+/g,' ').replace(/[‘’]/g,"'").toLowerCase();
 function cancel(){if(current){const a=current;current=null;a.pause();a.onended=a.onerror=null;}}
 function play(text,done,fail){const f=(window.EA_AUDIO_FILES||{})[key(text)];if(!f){try{let m=JSON.parse(localStorage.getItem('ea-audio-missing')||'[]');if(!m.includes(String(text))){m.push(String(text));localStorage.setItem('ea-audio-missing',JSON.stringify(m));}}catch{}return false;}cancel();const a=new Audio(new URL(f,base));current=a;let finish=cb=>{if(current!==a)return;current=null;cb&&cb();};a.onended=()=>finish(done);a.onerror=()=>finish(fail);a.play().catch(()=>finish(fail));return true;}
 window.EAAudio={play,cancel,key};
})();
