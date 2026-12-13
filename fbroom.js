/* fbroom.js: a drop-in replacement for claude.ai's `room` capability, built on Firebase Realtime Database.
   Same calls the hub uses: join(name) -> { presence(patch), peers(), onPeers(fn), leave() }.
   Every player owns rooms/<name>/<peerId>; each presence field is stored as a JSON string so Firebase's
   array / empty-value rules can't change its shape. onDisconnect removes a player who closes the tab. */
(function(){
  const SDK='https://www.gstatic.com/firebasejs/10.12.2/';
  const load=src=>new Promise((ok,ng)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ng;document.head.appendChild(s)});
  let dbP=null;
  const getDb=()=>dbP||(dbP=(async()=>{
    await load(SDK+'firebase-app-compat.js');await load(SDK+'firebase-database-compat.js');
    if(!firebase.apps.length)firebase.initializeApp(window.FIREBASE_CONFIG);
    return firebase.database();
  })());
  const me=Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-3);
  window.fbRoomApi=async function(){
    if(!window.FIREBASE_CONFIG||!window.FIREBASE_CONFIG.databaseURL)return null;
    const db=await getDb();
    return{join:async name=>{
      const base=db.ref('rooms/'+name),mine=base.child(me);
      const state={},dirty={},handlers=[];let list=[],timer=0,alive=true,peersRaw={};
      const decode=raw=>{const o={};for(const k in raw||{}){if(k==='_t')continue;try{o[k]=JSON.parse(raw[k])}catch(e){}}return o};
      const rebuild=()=>{
        const out=[{peer:me,isMe:true,sameTab:true,presence:Object.assign({},state),updatedAt:Date.now()}];
        for(const id in peersRaw)if(id!==me)out.push({peer:id,isMe:false,sameTab:false,presence:decode(peersRaw[id]),updatedAt:Date.now()});
        list=out;
      };
      const fire=()=>{rebuild();handlers.forEach(h=>h({peers:list,joined:[],left:[],updated:[]}))};
      const onVal=base.on('value',snap=>{if(!alive)return;peersRaw=snap.val()||{};fire()});
      mine.onDisconnect().remove();
      const flush=()=>{timer=0;if(!alive)return;const up={_t:firebase.database.ServerValue.TIMESTAMP};
        for(const k in dirty)up[k]=dirty[k];for(const k in dirty)delete dirty[k];mine.update(up).catch(()=>{})};
      return{
        async presence(patch){
          for(const k in patch){const v=patch[k];if(v===null||v===undefined){delete state[k];dirty[k]=null}else{state[k]=v;dirty[k]=JSON.stringify(v)}}
          if(!timer)timer=setTimeout(flush,40);
          fire();
        },
        peers(){return list},
        onPeers(h){handlers.push(h);setTimeout(()=>h({peers:list,joined:[],left:[],updated:[]}),0);return()=>{const i=handlers.indexOf(h);if(i>=0)handlers.splice(i,1)}},
        emit(){},on(){return()=>{}},connected(){return true},onConnection(){return()=>{}},
        async leave(){if(!alive)return;alive=false;clearTimeout(timer);base.off('value',onVal);try{await mine.remove()}catch(e){}}
      };
    }};
  };
})();
