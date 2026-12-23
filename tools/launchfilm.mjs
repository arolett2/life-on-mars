// The launch as film, in the real game: node tools/launchfilm.mjs <checkout> <out folder> <seat | camera 1..7> <start second> <seconds> [tag]. FPS=30 for half the frames, LOM_DIST for a real build. Writes what tools/motion.mjs writes.
const [, , root, out, who, t0, sec, tag = ''] = process.argv; const { open } = await import(root + '/tools/browser.mjs'), { motion } = await import(process.env.MOTION || root + '/tools/motion.mjs');
const B = await open({ w: 1280, h: 720, query: 'scene=ship&phase=launch&quality=high' });
try { const calm = 'g.engine.shakeAmt=0;g.engine.shake=()=>{};', lean = who === 'seat' ? "g.hold('KeyA');" : '';
  const prep = `g.ctx.keepFade=true;await g.steps(9);g.inst.ops.setMode('auto',true);for(let i=0;i<160&&!g.inst.state.count;i++)await g.steps(.25);const S=g.inst.state;g.inst.cut.show('seat');for(let i=0;i<4000&&S.t<${t0}-1;i++)await g.steps(.0333);${calm}g.inst.cut.show(${who === 'seat' ? "'seat'" : who});for(let i=0;i<200&&S.t<${t0};i++){${lean}await g.steps(.01667,.01667)}`;
  await motion(B.p, out, `${tag}${who}_${t0}`, { prep, sec: +sec, each: lean, fps: +(process.env.FPS || 60) }); console.log('camera', await B.p.evaluate('JSON.stringify({t:window.__g.inst.state.t,on:window.__g.inst.cut.on})'), 'errors', B.errors.length, B.errors[0] || '');
} finally { await B.close(); } process.exit(0);
