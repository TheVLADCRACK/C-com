/** Son de caisse enregistreuse (« cha-ching »), synthétisé : aucun fichier à charger. */
export function cashSound(ctx: BaseAudioContext, at: number) {
  const out = ctx.createGain();
  out.gain.value = 0.6;
  out.connect(ctx.destination);
  const fade = (start: number, peak: number, len: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, start + len);
    g.connect(out);
    return g;
  };
  // « cha » : deux déclics mécaniques du tiroir.
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.08), ctx.sampleRate), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  for (const [delay, hz, peak] of [[0, 2600, 0.5], [0.075, 4200, 0.65]] as const) {
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter();
    src.buffer = noise; band.type = "bandpass"; band.frequency.value = hz; band.Q.value = 0.8;
    src.connect(band).connect(fade(at + delay, peak, 0.07));
    src.start(at + delay);
  }
  // « ching » : clochette frappée deux fois, partiels légèrement désaccordés.
  for (const [delay, level] of [[0.15, 0.7], [0.24, 1]] as const)
    for (const [hz, peak, len] of [[2093, 0.2, 1.1], [2794, 0.16, 0.9], [4215, 0.1, 0.6], [5610, 0.06, 0.4], [7050, 0.03, 0.25]] as const) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      osc.connect(fade(at + delay, peak * level, len));
      osc.start(at + delay);
      osc.stop(at + delay + len);
    }
}
