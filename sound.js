// 夜間聲景。草叢、水流與蛙鳴都由本機合成，沒有使用現場錄音。
(() => {
  'use strict';

  const rate = 24000;
  const tau = Math.PI * 2;
  const between = (low, high) => low + Math.random() * (high - low);
  const noise = () => 2 * Math.random() - 1;
  let current = null;

  // The two banks of the stream have independent, unequal loop lengths.
  function stream(data) {
    const overlap = rate / 3;
    const samples = new Float32Array(data.length + overlap);
    let low = 0, mid = 0, high = 0, gust = 0;
    for (let i = 0; i < samples.length; i++) {
      const air = noise();
      low += .044 * (air - low);
      mid += .16 * (air - mid);
      high += .67 * (air - high);
      gust += .00008 * (noise() - gust);
      const leaves = (high - mid) * (.004 + Math.min(.020, Math.abs(gust) * 1.8));
      const flow = .92 + .13 * Math.sin(i / rate * 1.8);
      samples[i] = (.085 * low + .042 * (mid - low)) * flow + leaves;
    }
    // Small, irregular ripples with a rising resonance.
    for (let start = 0; start < samples.length - 900; start += Math.floor(between(160, 1300))) {
      const pitch = between(430, 1750);
      const level = between(.004, .021);
      const length = Math.floor(between(260, 900));
      for (let i = 0; i < length; i++) {
        const x = i / length;
        const phase = tau * pitch * (i / rate) * (1 + .09 * x);
        samples[start + i] += level * Math.sin(phase) * Math.sin(Math.PI * x) * (1 - x);
      }
    }
    data.set(samples.subarray(0, data.length));
    for (let i = 0; i < overlap; i++) {
      const angle = Math.PI * .5 * i / overlap;
      data[i] = data[i] * Math.sin(angle) + samples[data.length + i] * Math.cos(angle);
    }
  }

  function cricket(data, pitch, pulses) {
    for (let n = 0; n < pulses; n++) {
      const start = Math.floor(n * .047 * rate);
      const length = Math.floor(between(.024, .034) * rate);
      const level = between(.014, .024);
      let phase = 0;
      for (let i = 0; i < length; i++) {
        const x = i / length;
        phase += tau * pitch * (1.018 - .033 * x + .012 * noise()) / rate;
        data[start + i] = level * Math.sin(Math.PI * x) *
          (Math.sin(phase) + .09 * Math.sin(2 * phase) + .05 * noise());
      }
    }
  }

  function frog(data) {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const x = i / data.length;
      const pulse = Math.sin(tau * t * (32 - 7 * x));
      phase += tau * (172 - 69 * x + 13 * pulse) / rate;
      const voice = .36 * Math.sin(phase) + .84 * Math.sin(3 * phase) +
        .58 * Math.sin(4 * phase) + .55 * Math.sin(6 * phase) + .12 * noise();
      data[i] = .03 * voice * (.6 + .4 * pulse) ** 2 * Math.sin(Math.PI * x ** .62) ** 1.35;
    }
  }

  function populate(session) {
    const { context, master, timers } = session;
    function sample(seconds, fill) {
      const buffer = context.createBuffer(1, Math.ceil(seconds * rate), rate);
      fill(buffer.getChannelData(0));
      return buffer;
    }

    function play(buffer, pan, speed = 1, loop = false, delay = 0) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = loop;
      source.playbackRate.value = speed;
      if (context.createStereoPanner) {
        const position = context.createStereoPanner();
        position.pan.value = pan;
        source.connect(position);
        position.connect(master);
      } else {
        source.connect(master);
      }
      source.start(context.currentTime + delay);
    }

    function repeat(delay, call) {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (current === session) repeat(call(), call);
      }, delay * 1000);
      timers.add(timer);
    }

    play(sample(8.7, stream), -.68, 1, true);
    play(sample(11.3, stream), .68, 1, true);
    for (const [pan, pitch, pulses] of [[-.55, 4080, 4], [.67, 3440, 6], [.08, 4850, 3]]) {
      const chirp = sample(.047 * pulses, data => cricket(data, pitch, pulses));
      repeat(between(.2, 2), () => {
        const pace = between(.95, 1.045);
        const count = Math.floor(between(2, 5));
        for (let n = 0; n < count; n++) {
          play(chirp, pan, pace + .005 * noise(), false, n * (.25 + .047 * pulses));
        }
        return between(3.2, 8.7);
      });
    }
    const call = sample(.31, frog);
    repeat(between(5, 11), () => {
      const side = between(-.5, .5);
      play(call, side, between(.84, 1.12));
      if (Math.random() < .55) play(call, side, between(.81, .97), false, between(.42, .65));
      return between(11, 25);
    });
  }

  function announce(on) {
    window.dispatchEvent(new CustomEvent('farm-audio', { detail: on }));
  }

  function stop() {
    if (!current) return;
    const { context, master, timers, active } = current;
    current = null;
    timers.forEach(clearTimeout);
    context.onstatechange = null;
    const close = () => {
      if (context.state !== 'closed') context.close().catch(() => {});
    };
    if (active && !document.hidden && context.state === 'running') {
      const now = context.currentTime;
      const volume = master.gain.value;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(volume, now);
      master.gain.linearRampToValueAtTime(0, now + .16);
      setTimeout(close, 200);
    } else {
      close();
    }
    if (active) announce(false);
  }

  async function toggle() {
    if (current) {
      stop();
      return false;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || document.hidden || [...document.querySelectorAll('video')].some(v => !v.paused && !v.ended)) {
      return false;
    }
    let session;
    try {
      const context = new Audio();
      session = current = { context, timers: new Set(), active: false };
      await context.resume();
      if (current !== session) return false;
      const master = session.master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);
      populate(session);
      master.gain.setValueAtTime(0, context.currentTime);
      master.gain.linearRampToValueAtTime(.85, context.currentTime + .75);
      session.active = true;
      context.onstatechange = () => {
        if (current === session && context.state !== 'running') stop();
      };
      announce(true);
      return true;
    } catch {
      if (current === session) stop();
      return false;
    }
  }

  window.farmSound = { toggle, stop, get on() { return !!current?.active; } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  document.addEventListener('play', event => { if (event.target.tagName === 'VIDEO') stop(); }, true);
  window.addEventListener('pagehide', stop);
})();
