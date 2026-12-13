/* net.js: the game side of online play.
   The hub page owns the room connection; a game only talks to the hub through postMessage.
   - hub -> game  {t:'init', cfg}  once, when the match starts (cfg.role 'host'|'guest', cfg.mySeat, cfg.seats {peer: seat}, ...)
   - hub -> game  {t:'peers', peers:[{peer,isMe,presence}], seats}  whenever anyone's state changes
   - game -> hub  {t:'set', patch}  merge fields into this player's shared state (only keys g and a)
   - game -> hub  {t:'quit'}        leave the room
   The host runs the game and publishes snapshots in presence.g; everyone sends their own inputs in presence.a
   (the last few, numbered, so none is lost when updates are merged). */
(function(){
  const NET=window.NET={on:false,cfg:null,isHost:false,mySeat:0,peers:[],seats:{},off:0,_init:[],_peers:[],_acts:[],_snap:[]};
  const sid=Math.random().toString(36).slice(2,8);
  let actSeq=0,ring=[],seen={},lastQ=-1,offKnown=false,hostTimer=0,hostQ=0,hostLast='',hostSent=0;
  const hostPeer=()=>NET.peers.find(p=>p.presence&&p.presence.role==='host')||null;
  NET.hostPeer=hostPeer;
  NET.meta=cfg=>cfg;
  NET.seatOf=peer=>NET.seats[peer];
  NET.peerOfSeat=seat=>NET.peers.find(p=>NET.seats[p.peer]===seat)||null;
  NET.nameOfSeat=seat=>{const p=NET.peerOfSeat(seat);return p&&p.presence&&p.presence.nm?String(p.presence.nm):''};
  NET.onInit=f=>NET._init.push(f);
  NET.onPeers=f=>NET._peers.push(f);
  NET.onAct=f=>NET._acts.push(f);      /* f(act, seat, peer) for each new input from another player */
  NET.onSnap=f=>NET._snap.push(f);     /* f(snapshot, recvTime) for each new host snapshot (guests only) */
  NET.set=patch=>{try{parent.postMessage({t:'set',patch},'*')}catch(e){}};
  NET.quit=()=>{try{parent.postMessage({t:'quit'},'*')}catch(e){}};
  /* send one input; the last 6 stay in presence so a coalesced update never drops one */
  NET.act=obj=>{ring.push(Object.assign({n:++actSeq,sid},obj));if(ring.length>6)ring.shift();NET.set({a:ring.slice()})};
  /* host clock -> this device's clock (guests): snapshots carry the host's time h; keep the smallest offset seen */
  NET.local=t=>t+NET.off;
  /* host: publish buildFn() about 20 times a second, but only when it changed (plus a heartbeat) */
  NET.host=(buildFn,ms=50)=>{
    clearInterval(hostTimer);hostLast='';
    hostTimer=setInterval(()=>{
      if(!NET.on||!NET.isHost)return;
      const s=buildFn(),j=JSON.stringify(s),now=performance.now();
      if(j===hostLast&&now-hostSent<500)return;
      hostLast=j;hostSent=now;s.h=Math.round(now);s.q=++hostQ;
      NET.set({g:s});
    },ms);
  };
  function onPeers(d){
    NET.peers=d.peers;NET.seats=d.seats||NET.seats;
    NET._peers.forEach(f=>f(d.peers));
    const h=hostPeer();
    if(h&&!NET.isHost&&h.presence.g&&h.presence.g.q!==lastQ){
      const g=h.presence.g,rv=performance.now(),o=rv-g.h;
      lastQ=g.q;
      if(!offKnown||o<NET.off){NET.off=o;offKnown=true}else NET.off+=(o-NET.off)*.03;
      NET._snap.forEach(f=>f(g,rv));
    }
    d.peers.forEach(p=>{
      if(p.isMe||!p.presence||!Array.isArray(p.presence.a))return;
      p.presence.a.forEach(a=>{
        const k=p.peer+':'+a.sid;
        if(a.n>(seen[k]||0)){seen[k]=a.n;NET._acts.forEach(f=>f(a,NET.seats[p.peer],p.peer))}
      });
    });
  }
  addEventListener('message',e=>{
    if(e.source!==parent||!e.data)return;const d=e.data;
    if(d.t==='init'){if(NET.on&&NET.cfg&&NET.cfg.rid===d.cfg.rid)return;
      NET.on=true;NET.cfg=d.cfg;NET.isHost=d.cfg.role==='host';NET.mySeat=d.cfg.mySeat;NET.seats=d.cfg.seats||{};
      seen={};lastQ=-1;offKnown=false;ring=[];NET.set({a:[],g:null});
      NET._init.forEach(f=>f(d.cfg));
    }else if(d.t==='peers'&&NET.on)onPeers(d);
  });
  const ping=()=>{if(NET.on)return;try{parent.postMessage({t:'ready'},'*')}catch(e){}};
if(parent!==window){ping();const iv=setInterval(()=>{if(NET.on)clearInterval(iv);else ping()},600)}
})();
