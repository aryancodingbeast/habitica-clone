import bodyParser from 'body-parser';
import { RateLimiterMemory } from 'rate-limiter-flexible';
import {
  maxVoiceGoalLength, maxVoiceMinutes, minVoiceMinutes, voiceAudioTypes, voicePrompts,
} from '../../../common/script/starterVoice';
import { authWithHeaders } from '../../middlewares/auth';
import { BadRequest, TooManyRequests } from '../../libs/errors';
import {
  draftVoiceTasks, speakPrompt, transcribeAnswer, voiceCapabilities,
} from '../../libs/onboardingVoice';

const voiceLimit = new RateLimiterMemory({ points: 18, duration: 60 });

function limitVoiceRequests (req, res, next) {
  voiceLimit.consume(res.locals.user._id).then(() => next(), () => {
    next(new TooManyRequests('Try voice setup again in a minute.'));
  });
}

function providerUnavailable (res) {
  res.status(503).json({ message: 'The onboarding provider is currently unavailable.' });
}

export default {
  capabilities: {
    method: 'GET',
    url: '/focus/voice',
    middlewares: [authWithHeaders()],
    async handler (req, res) {
      res.respond(200, voiceCapabilities());
    },
  },
  prompt: {
    method: 'POST',
    url: '/focus/voice/prompt',
    middlewares: [authWithHeaders(), limitVoiceRequests],
    async handler (req, res) {
      const { step } = req.body;
      if (!Number.isInteger(step) || step < 0 || step >= voicePrompts.length) {
        throw new BadRequest('Choose a voice prompt.');
      }
      try {
        const audio = await speakPrompt(step);
        res.type('audio/mpeg').send(audio);
      } catch {
        providerUnavailable(res);
      }
    },
  },
  transcript: {
    method: 'POST',
    url: '/focus/voice/transcribe',
    middlewares: [
      authWithHeaders(), limitVoiceRequests, bodyParser.raw({ type: voiceAudioTypes, limit: '1mb', inflate: false }),
    ],
    async handler (req, res) {
      const type = req.is(voiceAudioTypes);
      if (!type || !Buffer.isBuffer(req.body) || !req.body.length) {
        throw new BadRequest('Record an answer before sending it.');
      }
      try {
        res.respond(200, { text: await transcribeAnswer(req.body, type) });
      } catch {
        providerUnavailable(res);
      }
    },
  },
  tasks: {
    method: 'POST',
    url: '/focus/voice/tasks',
    middlewares: [authWithHeaders(), limitVoiceRequests],
    async handler (req, res) {
      const { goal, minutes } = req.body;
      if (typeof goal !== 'string' || !goal.trim() || goal.trim().length > maxVoiceGoalLength
        || !Number.isInteger(minutes) || minutes < minVoiceMinutes || minutes > maxVoiceMinutes) {
        throw new BadRequest('Enter a short goal and a time between 5 and 60 minutes.');
      }
      try {
        res.respond(200, { tasks: await draftVoiceTasks(goal.trim(), minutes) });
      } catch {
        providerUnavailable(res);
      }
    },
  },
};
