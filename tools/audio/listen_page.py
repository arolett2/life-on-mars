"""Cuts twelve moments out of the recordings of tools/listen.mjs and puts them on one page to listen to and judge.
uv run --offline --with numpy --with scipy python tools/audio/listen_page.py <folder with recordings> <folder with pictures> <page.html>
Nothing is made louder or softer: the clips stand to each other as in the game. Needs afconvert (part of macOS)."""
import base64, html, json, os, subprocess, sys, tempfile
import numpy as np
from scipy.io import wavfile
REC, PIC, OUT = sys.argv[1:4]
# title, recording, (mark, seconds from it) to (mark, seconds from it), picture, what one should hear, where in the trip
M = [
 ('The hall at dawn', 'hall', ('walk in the hall', -3), ('use Take a coffee', 2.5), 'earth_hall_wide', 'Your own steps on hard stone in a big room, other people far off, soft music that stays behind it all. At the end, the coffee.', 'Port Meridian'),
 ('The helmet closes', 'suit', ('dressed', -14.5), ('dressed', 7), 'suited_player', 'The last pieces click shut. Then the room goes dull, a small fan starts, and you hear yourself breathe.', 'Suit room'),
 ('Under the ship', 'outside', ('under the ship', -6.5), ('under the ship', 12), 'earth_base', 'Open air: wind, sea, morning birds. As you come up to the ship, cold oxygen hisses from its side.', 'The pad'),
 ('Lift-off, from the seat', 'launch_seat', ('T-3 ignition', -3), ('T0 lift-off', 16), 'ship_liftoff', 'The last beeps, then the engines come up from below until everything shakes. Huge and deep, never a harsh hiss.', 'Countdown'),
 ('The same lift-off, from across the water', 'launch_ground', ('T0 lift-off', -4), ('T0 lift-off', 18), 'far', 'Only the shore at first. The roar reaches you a moment after the light, then rolls and crackles.', 'A mile away'),
 ('Engines off', 'launch_seat', ('cutoff', -8), ('cutoff', 12), 'ship_coast', 'The roar stops at once. A thump in the frame, a few ticks of cooling metal, your breath, quiet. The stop should make you hold still.', 'Orbit'),
 ('Day 97', 'day97', ('day 97', 6), ('day 97', 24), 'ship_middle_day97', 'A small room far from anything: steady air, a fan, a relay now and then. At the end, the tape deck.', 'Between the planets'),
 ('Down on Mars', 'landing', ('down', -14), ('down', 9), 'ship_dust', 'The landing engine works hard under you, then the legs take the weight, the engine stops, and things settle.', 'Concord Field'),
 ('First steps', 'mars_from_earth', ('walk', -6), ('rest', 5), 'mars_landing', 'Mostly you: breath, fan, boots felt through the suit. Outside only a thin wind. Mars should sound almost empty.', 'Mars'),
 ('The rover', 'rover', ('drive', -3.5), ('roll', 7), 'mars_seat', 'Electric motors that climb as you speed up, gravel and knocks through the seat, then rolling out and braking.', 'On the road north'),
 ('Through the airlock', 'gate', ('open', -2), ('in the city', 11), 'city_gate', 'A heavy door and a pump. The dull sound of the suit opens up into a large, living space with people in it.', 'New Dawn'),
 ('The way home', 'reentry', ('reentry', 7), ('reentry', 30), 'ship_plasma', 'Quiet, then a roar that grows without a jump until it fills the cabin, with loose things rattling in it.', 'Back to Earth'),
]
def at(j, m, first=True):
    for t, name in j['marks']:
        if name.startswith(m): return t - j['lead']
    raise SystemExit(f'no mark {m} in {j["name"]}')
cards, total = [], 0
for i, (title, rec, a, b, pic, line, where) in enumerate(M):
    sr, x = wavfile.read(f'{REC}/{rec}.wav'); j = json.load(open(f'{REC}/{rec}.json')); s, e = at(j, a[0]) + a[1], at(j, b[0]) + b[1]
    y = x[int(max(0, s) * sr):int(e * sr)].astype(np.float32) / 32768; n = len(y); d = n / sr; assert 10 <= d <= 25.05, (title, d)
    env = np.ones(n); k = int(.25 * sr); env[:k] = np.linspace(0, 1, k) ** 2; k = int(.9 * sr); env[-k:] = np.linspace(1, 0, k) ** 2; y *= env[:, None]
    q = np.abs(y).max(1); w = int(.1 * sr); quiet = [20 * np.log10(np.sqrt((y[p:p + w] ** 2).mean()) + 1e-9) for p in range(k, n - k, w)]
    with tempfile.TemporaryDirectory() as t:
        wavfile.write(t + '/a.wav', sr, (y * 32767).astype(np.int16)); subprocess.run(['/usr/bin/afconvert', '-f', 'm4af', '-d', 'aac', '-b', '160000', '-q', '127', t + '/a.wav', t + '/a.m4a'], check=True); au = open(t + '/a.m4a', 'rb').read()
        subprocess.run(['/usr/bin/sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '72', '-Z', '720', f'{PIC}/{pic}.jpg', '--out', t + '/p.jpg'], check=True, capture_output=True); im = open(t + '/p.jpg', 'rb').read()
    total += len(au); print(f'{i + 1:2d} {title:42s} {rec:16s} {max(0, s):6.1f} to {e:6.1f} s = {d:4.1f} s, peak {20 * np.log10(q.max()):5.1f} dB, softest 0.1 s {min(quiet):6.1f} dB, digital silence {sum(v < -100 for v in quiet) / 10:.1f} s, {len(au) // 1024} kB')
    h = html.escape; b64 = lambda z: base64.b64encode(z).decode()
    cards.append(f'''<li class="card" data-title="{h(title)}"><figure><img alt="" src="data:image/jpeg;base64,{b64(im)}"></figure><div class="body">
<p class="where"><b>{i + 1}</b> {h(where)}</p><h2>{h(title)}</h2><p class="line">{h(line)}</p>
<div class="player"><button class="play" type="button" aria-label="Play {h(title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="tri" d="M8 5.2v13.6L19 12z"/><path class="bars" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg></button><input class="seek" type="range" min="0" max="1000" value="0" aria-label="Position in {h(title)}"><span class="time">0:{round(d):02d}</span></div>
<div class="ask" role="radiogroup" aria-label="How is it?">{''.join(f'<label><input type="radio" name="q{i}" value="{v}"><span>{v.capitalize()}</span></label>' for v in ('right', 'nearly', 'wrong'))}</div>
<input class="word" type="text" placeholder="A word about it, if you like" aria-label="A word about {h(title)}"></div><script type="text/plain" class="clip">{b64(au)}</script></li>''')
page = '''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Life on Mars: twelve moments to hear</title><style>
:root{color-scheme:dark;--bg:#17110e;--card:#221915;--line:#3b2c25;--ink:#f6ebdf;--soft:#c3ad9c;--accent:#f08a4b;--ok:#8fc79a;--mid:#efc067;--bad:#f0806f}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
main{max-width:980px;margin:0 auto;padding:56px 20px 80px}h1{font:600 clamp(32px,6vw,52px)/1.08 "Iowan Old Style","Palatino Linotype",Georgia,serif;margin:0 0 14px;text-wrap:balance}
.intro{color:var(--soft);max-width:58ch;margin:0 0 40px}ol{list-style:none;margin:0;padding:0;display:grid;gap:22px}
.card{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden}.card.on{border-color:var(--accent)}
figure{margin:0;min-height:100%}img{display:block;width:100%;height:100%;object-fit:cover}.body{padding:22px 24px 24px;min-width:0}
.where{margin:0 0 4px;color:var(--soft);font-size:15px}.where b{color:var(--accent);font-variant-numeric:tabular-nums;margin-right:6px}h2{font:600 25px/1.2 "Iowan Old Style","Palatino Linotype",Georgia,serif;margin:0 0 8px;text-wrap:balance}.line{margin:0 0 16px}
.player{display:flex;align-items:center;gap:14px;margin-bottom:16px}.play{flex:none;width:54px;height:54px;border-radius:50%;border:0;background:var(--accent);color:#1c100a;cursor:pointer;display:grid;place-items:center}.play:hover{background:#ffa066}.play svg{width:28px;height:28px;fill:currentColor}.bars,.on .tri{display:none}.on .bars{display:block}
.seek{flex:1;min-width:0;accent-color:var(--accent);height:28px;margin:0}.time{color:var(--soft);font-variant-numeric:tabular-nums;font-size:15px;min-width:36px;text-align:right}
.ask{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}.ask label{position:relative;cursor:pointer}.ask input{position:absolute;opacity:0;inset:0}.ask span{display:block;text-align:center;padding:10px 4px;border:1px solid #5a453a;border-radius:9px}.ask span:hover{border-color:var(--soft)}
.ask input:checked+span{color:#17110e;font-weight:600}.ask input[value=right]:checked+span{background:var(--ok);border-color:var(--ok)}.ask input[value=nearly]:checked+span{background:var(--mid);border-color:var(--mid)}.ask input[value=wrong]:checked+span{background:var(--bad);border-color:var(--bad)}
.word,textarea{width:100%;font:inherit;font-size:16px;color:var(--ink);background:#17110e;border:1px solid #5a453a;border-radius:9px;padding:10px 12px}.word::placeholder{color:#a38f80}
:focus-visible,.ask input:focus-visible+span{outline:3px solid var(--ink);outline-offset:2px}
.end{margin-top:36px;display:flex;flex-wrap:wrap;align-items:center;gap:16px}.copy{font:inherit;font-weight:600;font-size:18px;line-height:1;padding:17px 26px;border:0;border-radius:10px;background:var(--ink);color:#1c100a;cursor:pointer}.copy:hover{background:#fff}.said{color:var(--soft);margin:0}textarea{height:260px;margin-top:16px}
@media(max-width:700px){main{padding:32px 14px 60px}.card{grid-template-columns:1fr}figure{aspect-ratio:16/9;min-height:0}.body{padding:18px 16px 20px}.copy{width:100%}}
</style></head><body><main><h1>Twelve moments to hear</h1><p class="intro">Recorded from the game, in the order of the trip. Put on headphones, set the volume so that the hall is comfortable, and then leave it: the loud and the quiet moments stand to each other as they do in the game. Your answers stay on this page until you copy them at the end.</p><ol>'''+'\n'.join(cards)+'''</ol>
<div class="end"><button class="copy" type="button">Copy all answers</button><p class="said" role="status"></p></div><textarea hidden readonly aria-label="Your answers as text"></textarea></main><script>
const cards=[...document.querySelectorAll('.card')],KEY='lom.listen.1',$=(c,s)=>c.querySelector(s),mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');let kept={};try{kept=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const all=[];cards.forEach((c,i)=>{let au=null;const seek=$(c,'.seek'),time=$(c,'.time'),long=time.textContent;
 const get=()=>{if(au)return au;const b=atob($(c,'.clip').textContent.trim()),u=new Uint8Array(b.length);for(let k=0;k<b.length;k++)u[k]=b.charCodeAt(k);au=new Audio(URL.createObjectURL(new Blob([u],{type:'audio/mp4'})));all[i]=au;
  au.onplay=()=>c.classList.add('on');au.onpause=()=>c.classList.remove('on');au.onended=()=>{c.classList.remove('on');au.currentTime=0;seek.value=0;time.textContent=long};au.ontimeupdate=()=>{if(au.duration&&!au.ended){seek.value=au.currentTime/au.duration*1000;time.textContent=au.currentTime?mmss(au.currentTime):long}};au.onerror=()=>{time.textContent='';$(c,'.line').append(' (This browser cannot play the clip.)')};return au};
 $(c,'.play').onclick=()=>{const a=get();if(!a.paused)return a.pause();all.forEach(x=>x&&x!==a&&x.pause());a.play().catch(()=>{})};
 seek.oninput=()=>{const a=get(),go=()=>{a.currentTime=seek.value/1000*a.duration};a.duration?go():a.addEventListener('loadedmetadata',go,{once:true})};
 const k=kept[i]||{};if(k.q){const r=$(c,'input[value='+k.q+']');if(r)r.checked=true}$(c,'.word').value=k.w||'';
 c.addEventListener('input',()=>{kept[i]={q:$(c,'.ask input:checked')?.value,w:$(c,'.word').value};try{localStorage.setItem(KEY,JSON.stringify(kept))}catch{}})});
document.querySelector('.copy').onclick=async()=>{let n=0;const text='Life on Mars, the sound\\n'+cards.map((c,i)=>{const q=$(c,'.ask input:checked')?.value,w=$(c,'.word').value.trim();if(q)n++;return (i+1)+'. '+c.dataset.title+': '+(q||'no answer')+(w?'. '+w:'')}).join('\\n'),said=document.querySelector('.said'),box=document.querySelector('textarea');box.value=text;
 let ok=false;try{await navigator.clipboard.writeText(text);ok=true}catch{box.hidden=false;box.focus();box.select();try{ok=document.execCommand('copy')}catch{}}
 said.textContent=(ok?'Copied. ':'Copying was not allowed here: the text is below, marked. ')+n+' of '+cards.length+' answered.';box.hidden=ok};
</script></body></html>'''
open(OUT, 'w').write(page); print(f'clips {total / 1e6:.2f} MB, page {os.path.getsize(OUT) / 1e6:.2f} MB')
