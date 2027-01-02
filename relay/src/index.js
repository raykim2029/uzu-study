// 우주방랑자 공부게임 중계 방
// 친구와 바로 이어지지 않을 때(학교 와이파이 같은 곳) 게임 글을 가까운 곳에서 건네줘요.
// 글은 저장하지도 적어 두지도 않아요. 우리 게임에서 승인된 사람이, 자기가 들어가 있는 방에서만 쓸 수 있어요.
import { DurableObject } from 'cloudflare:workers';

const DB = 'https://uzu-study-default-rtdb.asia-southeast1.firebasedatabase.app';
const SITE = o => o === 'https://raykim2029.github.io' || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o || '');
const MAX_LEN = 24000, MAX_RATE = 60, MAX_ROOM = 12; // 글 길이, 한 사람이 1초에 보내는 글, 한 방의 사람

export default {
  async fetch(req, env){
    const m = /^\/r\/([A-Z0-9]{4})$/.exec(new URL(req.url).pathname);
    if(!m) return new Response('중계 방이 켜져 있어요.', {headers:{'content-type':'text/plain; charset=utf-8', 'access-control-allow-origin':'*'}});
    if(req.headers.get('Upgrade') !== 'websocket') return new Response(null, {status:426});
    if(!SITE(req.headers.get('Origin'))) return new Response(null, {status:403});
    return env.ROOM.get(env.ROOM.idFromName(m[1]), {locationHint:'apac-ne'}).fetch(req); // 한국과 가까운 곳에 방을 열어요
  }
};

const who = ws => { try{ return ws.deserializeAttachment() || {}; }catch(e){ return {}; } };
// 로그인 표에서 누구인지 읽어요. 진짜 표인지는 아래에서 게임 서버가 확인해 줘요
const uidOf = t => { try{ return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; }catch(e){ return ''; } };

export class Room extends DurableObject {
  constructor(ctx, env){ super(ctx, env); this.rate = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  async fetch(req){
    const now = Date.now(), all = this.ctx.getWebSockets(), anon = all.filter(w => !who(w).u).sort((a, b) => (who(a).at || 0) - (who(b).at || 0));
    anon.forEach((ws, i) => { if(now - (who(ws).at || 0) > 10000 || i <= anon.length - 6) this.bye(ws, 4001); }); // 누구인지 밝히지 않은 사람은 오래된 차례로 내보내요
    if(all.length - anon.length >= MAX_ROOM) return new Response(null, {status:429});
    const [a, b] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(b); b.serializeAttachment({u:'', at:now, code:new URL(req.url).pathname.slice(3)});
    return new Response(null, {status:101, webSocket:a});
  }
  bye(ws, code){ try{ ws.close(code, ''); }catch(e){} }
  members(not){ return this.ctx.getWebSockets().filter(w => w !== not && who(w).u && w.readyState === 1); }
  tell(not){ const L = this.members(not), q = 'M|' + L.map(w => who(w).u).join(';'); for(const w of L) try{ w.send(q); }catch(e){} }
  async webSocketMessage(ws, msg){
    if(typeof msg !== 'string' || msg.length > MAX_LEN) return;
    const me = who(ws);
    if(!me.u){ // 첫 글은 로그인 표예요: A|표
      if(!msg.startsWith('A|') || me.busy) return this.bye(ws, 4001);
      ws.serializeAttachment({...me, busy:1});
      const t = msg.slice(2), u = uidOf(t); let ok = false;
      if(/^[\w-]{3,64}$/.test(u)) try{ const r = await fetch(`${this.env.DB || DB}/mp/rooms/${me.code}/pl/${u}/n.json?auth=${encodeURIComponent(t)}`); ok = r.ok && typeof await r.json() === 'string'; }catch(e){}
      if(!ok) return this.bye(ws, 4003);
      for(const w of this.members(ws)) if(who(w).u === u) this.bye(w, 4000); // 같은 사람이 다시 들어오면 예전 것은 닫아요
      ws.serializeAttachment({u, at:me.at, code:me.code}); this.tell(); return;
    }
    // 너무 자주 보내면 넘친 글은 버려요
    const now = Date.now(), r = this.rate.get(me.u) || [now, 0]; if(now - r[0] > 1000){ r[0] = now; r[1] = 0; } r[1]++; this.rate.set(me.u, r); if(r[1] > MAX_RATE) return;
    if(msg.startsWith('T|')){ // T|받는사람;받는사람|글
      const i = msg.indexOf('|', 2); if(i < 0) return;
      const to = new Set(msg.slice(2, i).split(';')), q = 'V|' + me.u + '|' + msg.slice(i + 1);
      for(const w of this.members(ws)) if(to.has(who(w).u)) try{ w.send(q); }catch(e){}
    }
  }
  webSocketClose(ws){ this.rate.delete(who(ws).u); this.bye(ws, 1000); this.tell(ws); }
  webSocketError(ws){ this.webSocketClose(ws); }
}
