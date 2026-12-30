import WebSocket from 'ws';
import { authHeaders, configured, realtimeUrl, TRANSCRIBE_MODEL } from './azure.mjs';

const EV = 'conversation.item.input_audio_transcription.';

/** Folds the model's delta/intermediate/completed events into plain partial/final messages. */
export class Transcript {
  settled = '';

  handle(ev) {
    switch (ev.type) {
      case EV + 'delta':
        this.settled += ev.delta;
        return { type: 'partial', text: this.settled };
      case EV + 'intermediate':
        // The provisional suffix replaces the previous one, it does not append to it.
        return { type: 'partial', text: this.settled + ev.intermediate };
      case EV + 'completed':
        this.settled = '';
        return { type: 'final', text: ev.transcript };
      case EV + 'failed':
      case 'error':
        return { type: 'error', message: ev.error?.message || 'Transcription failed' };
      default:
        return null;
    }
  }
}

/** Browser sends raw PCM16 frames plus {type:"commit"}; credentials never leave the server. */
export async function bridge(client, lang) {
  const send = (m) => client.readyState === WebSocket.OPEN && client.send(JSON.stringify(m));
  const fail = (message) => {
    send({ type: 'error', message });
    client.close();
  };
  if (!configured()) return fail('Azure is not configured');

  let upstream;
  let ready = false;
  const queue = [];
  const push = (m) => (ready ? upstream.send(m) : queue.length < 500 && queue.push(m));

  client.on('message', (data, binary) => {
    if (binary) {
      if (data.length && data.length % 2 === 0) push(JSON.stringify({ type: 'input_audio_buffer.append', audio: data.toString('base64') }));
    } else if (data.toString() === '{"type":"commit"}') {
      push('{"type":"input_audio_buffer.commit"}');
    }
  });
  client.on('close', () => upstream?.close());
  client.on('error', (e) => console.error('client socket:', e.message));

  let headers;
  try {
    headers = await authHeaders();
  } catch (e) {
    console.error('auth:', e.message);
    return fail('Azure sign-in failed. Run "az login" and retry.');
  }
  if (client.readyState !== WebSocket.OPEN) return;

  const transcript = new Transcript();
  upstream = new WebSocket(realtimeUrl(), { headers, handshakeTimeout: 15_000 });
  upstream.on('message', (raw) => {
    const ev = JSON.parse(raw);
    if (ev.type === 'session.created') {
      upstream.send(JSON.stringify({
        type: 'session.update',
        session: {
          type: 'transcription',
          audio: {
            input: {
              format: { type: 'audio/pcm', rate: 16000 },
              transcription: { model: TRANSCRIBE_MODEL, language: /^[a-z]{2,3}$/.test(lang || '') ? lang : null },
              turn_detection: null,
              noise_reduction: null,
            },
          },
        },
      }));
    } else if (ev.type === 'session.updated') {
      ready = true;
      queue.splice(0).forEach((m) => upstream.send(m));
      send({ type: 'ready' });
    } else {
      const msg = transcript.handle(ev);
      if (msg?.type === 'error') console.error('transcription:', msg.message);
      if (msg) send(msg);
    }
  });
  upstream.on('error', (e) => {
    console.error('upstream:', e.message);
    fail('Cannot reach the speech model');
  });
  upstream.on('close', () => client.close());
}
