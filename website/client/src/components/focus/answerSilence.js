const sampleInterval = 50;
const minimumSpeech = 150;
const endSilence = 1300;

export default function watchAnswerSilence (context, stream, onSilence) {
  if (context?.state !== 'running') return null;

  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  const samples = new Float32Array(analyser.fftSize);
  source.connect(analyser);

  let noiseFloor = 0.003;
  let speechTime = 0;
  let lastLoudSample = -Infinity;
  let lastVoice = null;
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const energy = samples.reduce((sum, value) => sum + value * value, 0);
    const volume = Math.sqrt(energy / samples.length);
    const now = performance.now();
    const threshold = Math.max(0.009, noiseFloor * 3);
    if (volume >= threshold) {
      if (now - lastLoudSample > 250) speechTime = 0;
      speechTime += sampleInterval;
      lastLoudSample = now;
      if (speechTime >= minimumSpeech) lastVoice = now;
    } else {
      noiseFloor = Math.min(0.02, noiseFloor * 0.9 + volume * 0.1);
    }

    if (lastVoice !== null && now - lastVoice >= endSilence) onSilence();
  }, sampleInterval);

  return {
    heardSpeech: () => lastVoice !== null,
    stop () {
      clearInterval(timer);
      source.disconnect();
    },
  };
}
