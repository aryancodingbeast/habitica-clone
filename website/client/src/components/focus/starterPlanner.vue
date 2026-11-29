<template>
  <section class="starter-planner">
    <header class="planner-heading">
      <h2>Build your starter plan</h2>
      <p>Tell Justin what you want to work on and how much time you have today.</p>
    </header>

    <div
      class="planner-modes"
      role="group"
      aria-label="Onboarding mode"
    >
      <button
        type="button"
        class="planner-mode"
        :class="{'is-selected': mode === 'voice'}"
        :aria-pressed="mode === 'voice'"
        @click="chooseMode('voice')"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
        >
          <path d="M9 7a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V7Zm-3 5a6 6 0 0 0 12 0m-6 6v3m-3 0h6" />
        </svg>
        <span>Set up by voice</span>
      </button>
      <button
        type="button"
        class="planner-mode"
        :class="{'is-selected': mode === 'manual'}"
        :aria-pressed="mode === 'manual'"
        @click="chooseMode('manual')"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
        >
          <path d="M5 19h4l10-10-4-4L5 15v4ZM13 7l4 4" />
        </svg>
        <span>Set up manually</span>
      </button>
    </div>

    <form
      v-if="mode === 'manual'"
      class="planner-panel manual-panel"
      @submit.prevent="generate"
    >
      <div>
        <label :for="`${inputPrefix}-goal`">What do you want to work on?</label>
        <input
          :id="`${inputPrefix}-goal`"
          v-model.trim="goal"
          class="form-control"
          :maxlength="maxGoalLength"
          placeholder="Study for my algorithms exam"
          required
        >
      </div>
      <div class="manual-time">
        <label :for="`${inputPrefix}-time`">Minutes today</label>
        <input
          :id="`${inputPrefix}-time`"
          v-model.number="minutes"
          class="form-control"
          type="number"
          :min="minMinutes"
          :max="maxMinutes"
          step="1"
          required
        >
      </div>
      <button
        type="submit"
        class="btn btn-primary manual-submit"
        :disabled="!goal"
      >
        Suggest tasks
      </button>
    </form>

    <div
      v-else
      class="planner-panel voice-panel"
    >
      <div class="voice-identity">
        <div class="guide-portrait" aria-hidden="true"></div>
        <div>
          <h3>Justin, your guide</h3>
          <p
            class="voice-status"
            role="status"
          >
            {{ voiceStatusLabel }}
          </p>
        </div>
        <div
          class="voice-meter"
          :class="{'is-active': speaking || listening}"
          aria-hidden="true"
        >
          <i></i><i></i><i></i><i></i><i></i>
        </div>
      </div>

      <p class="voice-prompt">
        {{ voiceQuestion }}
      </p>

      <div class="voice-actions">
        <button
          v-if="!voiceStarted"
          type="button"
          class="btn btn-primary"
          @click="startVoice"
        >
          Start voice setup
        </button>
        <template v-else>
          <button
            v-if="voiceStep < 2 && voiceError && !listening && !voiceWork && !speaking && canListen"
            type="button"
            class="btn btn-primary"
            @click="listen(voiceSession)"
          >
            Try again
          </button>
          <button
            v-if="recording"
            type="button"
            class="btn btn-secondary"
            @click="finishRecording"
          >
            Send answer
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            @click="stopVoice"
          >
            {{ voiceStep === 2 ? 'Close voice setup' : 'End voice setup' }}
          </button>
        </template>
      </div>
      <p v-if="!voiceStarted && !drafts.length" class="voice-privacy">
        The mic opens after each question and sends your answer after you pause. ElevenLabs transcribes the recording.
      </p>
      <p
        v-if="voiceError"
        class="voice-error"
        role="status"
      >
        {{ voiceError }}
      </p>
    </div>

    <fieldset
      v-if="drafts.length"
      class="task-review"
    >
      <legend>Review and choose your tasks</legend>
      <div
        v-for="(task, index) in drafts"
        :key="index"
        class="draft-task"
        :class="{'is-selected': task.selected}"
      >
        <input
          v-model="task.selected"
          type="checkbox"
          :aria-label="`Add task ${index + 1}`"
          @change="emitTasks"
        >
        <textarea
          v-model.trim="task.title"
          class="form-control"
          maxlength="100"
          rows="2"
          :aria-label="`Task ${index + 1}`"
          @input="emitTasks"
        ></textarea>
      </div>
      <p class="small mb-0">Your first selected task unlocks your First Loot reward.</p>
    </fieldset>
  </section>
</template>

<script>
import axios from 'axios';
import {
  maxVoiceGoalLength, maxVoiceMinutes, minVoiceMinutes, voiceAudioTypes, voicePrompts,
} from '@/../../common/script/starterVoice';
import { reviewedTitles, spokenMinutes, suggestStarterTasks } from './starterPlan';
import watchAnswerSilence from './answerSilence';

const voiceUrl = '/api/v4/focus/voice';
const workLabels = {
  preparing: 'Preparing voice…',
  microphone: 'Waiting for microphone access…',
  transcribing: 'Transcribing your answer…',
  drafting: 'Preparing task suggestions…',
};

async function voiceRequest (session, path, options = {}) {
  const response = await axios({
    url: voiceUrl + path,
    signal: session.signal,
    validateStatus: status => status !== 401,
    ...options,
  });
  if (response?.status !== 200) throw new Error('Voice request failed.');
  return response.data;
}

export default {
  props: {
    inputPrefix: {
      type: String,
      default: 'starter',
    },
  },
  data () {
    return {
      mode: 'voice',
      goal: '',
      minutes: 15,
      drafts: [],
      voiceStarted: false,
      listening: false,
      recording: false,
      speaking: false,
      voiceError: '',
      voiceStep: 0,
      voiceWork: '',
      useSpeechApi: false,
      useBrowserInput: false,
      maxGoalLength: maxVoiceGoalLength,
      minMinutes: minVoiceMinutes,
      maxMinutes: maxVoiceMinutes,
    };
  },
  computed: {
    voiceQuestion () {
      if (!this.voiceStarted && this.drafts.length) return voicePrompts[2];
      return voicePrompts[this.voiceStep];
    },
    voiceStatusLabel () {
      if (this.voiceWork) return workLabels[this.voiceWork];
      if (this.listening) return 'Listening… speak when ready';
      if (this.speaking) return 'Speaking';
      if (this.drafts.length && (!this.voiceStarted || this.voiceStep === 2)) return 'Tasks ready to review';
      return 'Ready when you are';
    },
    canListen () {
      const supportsRecording = window.MediaRecorder && navigator.mediaDevices?.getUserMedia;
      const supportsRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      return Boolean((this.useSpeechApi && !this.useBrowserInput && supportsRecording)
        || supportsRecognition);
    },
  },
  beforeDestroy () {
    this.stopVoice();
  },
  methods: {
    chooseMode (mode) {
      if (mode === this.mode) return;
      this.stopVoice();
      this.mode = mode;
    },
    async startVoice () {
      const session = new AbortController();
      this.voiceSession = session;
      this.voiceStarted = true;
      this.voiceError = '';
      this.voiceStep = 0;
      this.voiceWork = 'preparing';
      this.useBrowserInput = false;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        try {
          this.voiceAudioContext = new AudioContext();
          this.voiceAudioContext.resume().catch(() => {});
        } catch {
          // Explicit send is available if automatic silence detection is unsupported.
        }
      }
      try {
        const result = await voiceRequest(session, '');
        if (session.signal.aborted) return;
        this.useSpeechApi = result.data.speech;
      } catch {
        if (session.signal.aborted) return;
        this.useSpeechApi = false;
      }
      if (!this.canListen) {
        this.voiceError = 'Voice input is unavailable here. You can set up manually.';
      }
      await this.speak(session);
    },
    clearAudio () {
      clearTimeout(this.promptTimer);
      if (this.promptAudio) {
        const { audio, url } = this.promptAudio;
        this.promptAudio = null;
        audio.pause();
        URL.revokeObjectURL(url);
      }
      if (this.browserPrompt) {
        this.browserPrompt = null;
        window.speechSynthesis.cancel();
      }
      this.speaking = false;
    },
    finishPrompt (session) {
      if (session.signal.aborted) return;
      this.clearAudio();
      this.voiceWork = '';
      if (this.voiceStep < 2 && this.canListen) this.listen(session);
    },
    speakInBrowser (question, session) {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        this.finishPrompt(session);
        return;
      }
      const utterance = new window.SpeechSynthesisUtterance(question);
      this.browserPrompt = utterance;
      this.speaking = true;
      const finish = () => {
        if (this.browserPrompt !== utterance) return;
        this.finishPrompt(session);
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      this.promptTimer = setTimeout(finish, 12000);
      window.speechSynthesis.speak(utterance);
    },
    async speak (session) {
      this.clearAudio();
      const question = this.voiceQuestion;
      if (this.useSpeechApi) {
        this.voiceWork = 'preparing';
        let audio;
        try {
          const blob = await voiceRequest(session, '/prompt', {
            method: 'post',
            data: { step: this.voiceStep },
            responseType: 'blob',
          });
          if (session.signal.aborted) return;
          const url = URL.createObjectURL(blob);
          audio = new Audio(url);
          this.promptAudio = { audio, url };
          const finish = () => {
            if (this.promptAudio?.audio === audio) this.finishPrompt(session);
          };
          audio.onended = finish;
          audio.onerror = finish;
          this.speaking = true;
          this.voiceWork = '';
          this.promptTimer = setTimeout(finish, 12000);
          await audio.play();
          return;
        } catch {
          if (session.signal.aborted || (audio && this.promptAudio?.audio !== audio)) return;
          this.clearAudio();
        }
      }
      this.voiceWork = '';
      this.speakInBrowser(question, session);
    },
    stopVoice () {
      this.voiceSession?.abort();
      this.voiceSession = null;
      this.voiceStarted = false;
      this.clearAudio();
      this.releaseMicrophone();
      this.closeVoiceAudioContext();
      if (this.recognition) {
        const recognition = this.recognition;
        this.recognition = null;
        recognition.abort();
      }
      this.voiceStep = 0;
      this.voiceWork = '';
      this.voiceError = '';
      this.listening = false;
      this.recording = false;
    },
    closeVoiceAudioContext () {
      const context = this.voiceAudioContext;
      this.voiceAudioContext = null;
      if (context && context.state !== 'closed') context.close().catch(() => {});
    },
    releaseMicrophone () {
      clearTimeout(this.recordingTimer);
      this.answerSilence?.stop();
      this.answerSilence = null;
      const recorder = this.recorder;
      this.recorder = null;
      if (recorder) {
        if (recorder.state !== 'inactive') recorder.stop();
        recorder.stream.getTracks().forEach(track => track.stop());
      }
    },
    async listen (session) {
      if (session.signal.aborted || this.listening || this.voiceWork === 'microphone') return;
      this.voiceError = '';
      if (!this.useSpeechApi || this.useBrowserInput || !window.MediaRecorder
        || !navigator.mediaDevices?.getUserMedia) {
        this.listenInBrowser(session);
        return;
      }

      this.voiceWork = 'microphone';
      let stream;
      try {
        const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
        const mimeType = types.find(type => window.MediaRecorder.isTypeSupported(type));
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (session.signal.aborted) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        const recorder = new window.MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
        const chunks = [];
        this.recorder = recorder;
        recorder.ondataavailable = event => {
          if (event.data.size) chunks.push(event.data);
        };
        recorder.onstop = () => {
          if (session.signal.aborted || this.recorder !== recorder) return;
          const type = (recorder.mimeType || chunks[0]?.type || '').split(';')[0];
          this.releaseMicrophone();
          this.recording = false;
          this.listening = false;
          this.transcribe(session, new Blob(chunks, { type }));
        };
        recorder.onerror = () => {
          if (this.recorder !== recorder) return;
          this.releaseMicrophone();
          this.recording = false;
          this.listening = false;
          this.voiceWork = '';
          this.voiceError = 'Recording was interrupted. Try again or set up manually.';
        };
        recorder.start();
        this.listening = true;
        this.recording = true;
        this.answerSilence = watchAnswerSilence(this.voiceAudioContext, stream, this.finishRecording);
        this.recordingTimer = setTimeout(() => {
          if (!this.answerSilence || this.answerSilence.heardSpeech()) {
            this.finishRecording();
            return;
          }
          this.releaseMicrophone();
          this.recording = false;
          this.listening = false;
          this.voiceError = 'No speech was detected. Try again when you’re ready.';
        }, 20000);
      } catch {
        stream?.getTracks().forEach(track => track.stop());
        if (session.signal.aborted) return;
        this.releaseMicrophone();
        this.listening = false;
        this.recording = false;
        this.voiceError = 'The microphone could not start. Check access or set up manually.';
      }
      this.voiceWork = '';
    },
    finishRecording () {
      clearTimeout(this.recordingTimer);
      this.answerSilence?.stop();
      this.answerSilence = null;
      this.recording = false;
      if (this.recorder?.state === 'recording') this.recorder.stop();
    },
    async transcribe (session, audio) {
      this.voiceWork = 'transcribing';
      let answer;
      try {
        if (!audio.size) return this.acceptAnswer(session, '');
        if (!voiceAudioTypes.includes(audio.type)) throw new Error('Unsupported recording format.');
        const response = await voiceRequest(session, '/transcribe', {
          method: 'post',
          data: audio,
          headers: { 'Content-Type': audio.type },
        });
        answer = response.data.text;
      } catch {
        if (session.signal.aborted) return;
        this.useBrowserInput = true;
        this.voiceError = this.canListen
          ? 'Transcription is unavailable. Try your browser’s voice input or set up manually.'
          : 'Transcription is unavailable. You can continue with manual setup.';
        return;
      } finally {
        if (!session.signal.aborted) this.voiceWork = '';
      }
      if (!session.signal.aborted) await this.acceptAnswer(session, answer);
    },
    listenInBrowser (session) {
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Recognition) return;
      const recognition = new Recognition();
      let answer;
      this.recognition = recognition;
      recognition.lang = document.documentElement.lang || 'en-US';
      recognition.onresult = event => {
        if (this.recognition !== recognition) return;
        answer = event.results[0][0].transcript;
      };
      recognition.onerror = () => {
        if (this.recognition !== recognition) return;
        this.voiceError = 'Voice input was interrupted. Try again or set up manually.';
      };
      recognition.onend = () => {
        if (this.recognition !== recognition) return;
        this.recognition = null;
        this.listening = false;
        if (!this.voiceError) this.acceptAnswer(session, answer);
      };
      try {
        recognition.start();
        this.listening = true;
      } catch {
        this.recognition = null;
        this.voiceError = 'The microphone could not start. You can set up manually.';
      }
    },
    async acceptAnswer (session, transcript) {
      const answer = typeof transcript === 'string' ? transcript.trim() : '';
      if (!/[\p{L}\p{N}]/u.test(answer)) {
        this.voiceError = 'No speech was detected. Try answering again.';
        return;
      }
      if (this.voiceStep === 0) {
        this.goal = answer.slice(0, maxVoiceGoalLength);
        this.voiceStep = 1;
        await this.speak(session);
        return;
      }

      const minutes = spokenMinutes(answer);
      if (minutes === null) {
        this.voiceError = 'Say a number between 5 and 60 minutes.';
        return;
      }
      this.minutes = minutes;
      this.voiceWork = 'drafting';
      let titles;
      try {
        const response = await voiceRequest(session, '/tasks', {
          method: 'post',
          data: { goal: this.goal, minutes },
        });
        titles = reviewedTitles(response.data.tasks);
        if (titles.length !== 3) throw new Error('Invalid starter tasks.');
      } catch {
        if (session.signal.aborted) return;
        titles = suggestStarterTasks(this.goal, minutes);
        this.voiceError = 'Basic suggestions are ready to edit. Personalized suggestions are unavailable right now.';
      }
      if (session.signal.aborted) return;
      this.setDrafts(titles);
      this.voiceStep = 2;
      this.closeVoiceAudioContext();
      await this.speak(session);
    },
    generate () {
      this.setDrafts(suggestStarterTasks(this.goal, this.minutes));
    },
    setDrafts (titles) {
      this.drafts = titles.map((title, index) => ({ title, selected: index === 0 }));
      this.emitTasks();
    },
    emitTasks () {
      this.$emit('input', reviewedTitles(
        this.drafts.filter(task => task.selected).map(task => task.title),
      ));
    },
  },
};
</script>

<style scoped lang="scss">
@import '@/assets/scss/colors.scss';

.starter-planner {
  width: 100%;
  color: $gray-50;
}

.planner-heading {
  margin-bottom: 1.15rem;

  h2 {
    margin: 0 0 .3rem;
    color: $purple-200;
    font-size: 1.4rem;
    font-weight: 700;
    letter-spacing: -.025em;
  }

  p {
    margin: 0;
    line-height: 1.4;
  }
}

.planner-modes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .5rem;
  margin-bottom: .65rem;
}

.planner-mode {
  display: flex;
  gap: .6rem;
  align-items: center;
  justify-content: center;
  min-height: 2.8rem;
  padding: .45rem .55rem;
  border: 1px solid $gray-400;
  border-radius: 6px;
  background: $white;
  color: $purple-200;
  font-weight: 700;
  line-height: 1.2;
  cursor: pointer;

  svg {
    width: 1.2rem;
    height: 1.2rem;
    flex: 0 0 auto;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  &:hover,
  &.is-selected {
    border-color: $purple-400;
    background: rgba($purple-600, .26);
  }

  &:focus-visible {
    outline: 2px solid $purple-300;
    outline-offset: 2px;
  }
}

.planner-panel {
  padding: .95rem;
  border: 1px solid $gray-500;
  border-radius: 8px;
  background: $white;
}

.voice-panel {
  border-color: $purple-600;
  background: linear-gradient(145deg, rgba($purple-600, .3), $white 72%);
}

.voice-identity {
  display: grid;
  grid-template-columns: 2.9rem 1fr auto;
  gap: .7rem;
  align-items: center;

  h3 {
    margin: 0 0 .15rem;
    color: $purple-200;
    font-size: 1rem;
    font-weight: 700;
  }
}

.guide-portrait {
  width: 2.9rem;
  height: 2.9rem;
  border: 1px solid $purple-500;
  border-radius: 8px;
  background: $purple-600 url('@/assets/images/justin_textbox.png') center bottom / 36px auto no-repeat;
  image-rendering: pixelated;
}

.voice-status {
  margin: 0;
  color: $purple-200;
  font-size: .8rem;
}

.voice-meter {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 1.45rem;

  i {
    width: 3px;
    height: .85rem;
    border-radius: 3px;
    background: $purple-400;

    &:first-child,
    &:last-child { height: .38rem; }
    &:nth-child(3) { height: 1.25rem; }
  }

  &.is-active i {
    background: $purple-200;
    animation: voice-pulse .68s ease-in-out infinite alternate;

    &:nth-child(even) { animation-delay: -.3s; }
  }
}

@keyframes voice-pulse {
  from { transform: scaleY(.5); }
  to { transform: scaleY(1.13); }
}

@media (prefers-reduced-motion: reduce) {
  .voice-meter.is-active i { animation: none; }
}

.voice-prompt,
.voice-error {
  margin: .7rem 0;
  line-height: 1.4;
}

.voice-privacy {
  margin: .65rem 0 0;
  color: $gray-50;
  font-size: .8rem;
  line-height: 1.4;
}

.voice-error {
  color: $maroon-50;
  margin-bottom: 0;
}

.voice-actions {
  display: flex;
  flex-wrap: wrap;
  gap: .45rem;
}

.manual-panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(7rem, .42fr);
  gap: .65rem;
  align-items: end;

  label {
    margin-bottom: .3rem;
    color: $purple-200;
    font-weight: 700;
    line-height: 1.25;
  }
}

.manual-submit {
  grid-column: 1 / -1;
  justify-self: start;
}

.task-review {
  min-width: 0;
  margin-top: .95rem;

  legend {
    margin-bottom: .45rem;
    color: $purple-200;
    font-size: 1rem;
    font-weight: 700;
  }
}

.draft-task {
  display: flex;
  gap: .55rem;
  align-items: center;
  padding: .3rem .45rem;
  margin-bottom: .35rem;
  border: 1px solid $gray-500;
  border-radius: 6px;

  &.is-selected {
    border-color: $purple-500;
    background: rgba($purple-600, .26);
  }

  input[type="checkbox"] {
    width: 1rem;
    height: 1rem;
    flex-shrink: 0;
    accent-color: $purple-300;
  }

  .form-control {
    min-width: 0;
    min-height: 3rem;
    resize: vertical;
    line-height: 1.35;
  }
}

@media (max-width: 390px) {
  .manual-panel { grid-template-columns: 1fr; }
}
</style>
