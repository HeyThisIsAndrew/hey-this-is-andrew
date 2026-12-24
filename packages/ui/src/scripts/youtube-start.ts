/**
 * Start a jsapi YouTube embed with ONE press: wait for the player to be ready,
 * then ask it to play, and keep asking until it does.
 *
 * Adapted from BeUnconventionalHQ's src/lib/youtube-start.ts (including
 * alreadyLoaded, unmute, and originOf / YOUTUBE_ORIGINS origin pinning).
 * Never puts autoplay=1 in a URL: playback is requested via postMessage after
 * a reader's press.
 */

const PLAYER_ORIGIN = 'https://www.youtube-nocookie.com';
const PLAYING = 1;

export interface PlayWhenReadyOptions {
  /** Called exactly once when the player reports ready or when revealing times out. */
  onReady?: () => void;
  /** Stop retrying after this long, whatever state the player is in. */
  giveUpMs?: number;
  /** Call onReady by this point even if the player has not answered. */
  revealAfterMs?: number;
  /** How often to re-offer the handshake before the player has answered. */
  handshakeEveryMs?: number;
  /** How often to re-send playVideo until the player reports playing. */
  retryEveryMs?: number;
  /** True when the iframe has already loaded before playWhenReady is called. */
  alreadyLoaded?: boolean;
  /** Ask the player to unmute and set full volume before playVideo. */
  unmute?: boolean;
}

const YOUTUBE_ORIGINS = new Set(['https://www.youtube-nocookie.com', 'https://www.youtube.com']);

function originOf(frame: HTMLIFrameElement): string {
  try {
    const origin = new URL(frame.src).origin;
    if (YOUTUBE_ORIGINS.has(origin)) return origin;
  } catch {
    /* about:blank or relative src: fall through */
  }
  return PLAYER_ORIGIN;
}

/**
 * Call right after assigning the frame's src. Returns a cancel function for
 * teardown when the frame is removed or replaced.
 */
export function playWhenReady(frame: HTMLIFrameElement, options: PlayWhenReadyOptions = {}): () => void {
  const {
    onReady,
    giveUpMs = 8000,
    revealAfterMs = 3000,
    handshakeEveryMs = 250,
    retryEveryMs = 700,
    alreadyLoaded = false,
    unmute = false,
  } = options;
  const playerOrigin = originOf(frame);

  let finished = false;
  let ready = false;
  let handshakeTimer: ReturnType<typeof setInterval> | undefined;
  let retryTimer: ReturnType<typeof setInterval> | undefined;

  const send = (payload: Record<string, unknown>) => {
    frame.contentWindow?.postMessage(JSON.stringify(payload), playerOrigin);
  };
  const offerHandshake = () => send({ event: 'listening', id: 1, channel: 'widget' });
  const command = (func: string, args: unknown[] = []) =>
    send({ event: 'command', func, args, id: 1, channel: 'widget' });

  const dropAmbientCaptions = () => {
    if (frame.dataset?.embedAmbient === '1') command('unloadModule', ['captions']);
  };
  const askToPlay = () => {
    dropAmbientCaptions();
    if (unmute) {
      command('unMute');
      command('setVolume', [100]);
    }
    command('playVideo');
  };

  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    onReady?.();
  };

  function finish(show = true) {
    if (finished) return;
    finished = true;
    if (show) reveal();
    clearInterval(handshakeTimer);
    clearInterval(retryTimer);
    clearTimeout(giveUpTimer);
    clearTimeout(revealTimer);
    window.removeEventListener('message', onMessage);
    frame.removeEventListener('load', onLoad);
  }

  function onMessage(event: MessageEvent) {
    if (event.origin !== playerOrigin || event.source !== frame.contentWindow) return;

    let payload: any;
    try {
      payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
    } catch {
      return;
    }
    if (!payload || typeof payload !== 'object') return;

    if (!ready && (payload.event === 'onReady' || payload.event === 'initialDelivery')) {
      ready = true;
      clearInterval(handshakeTimer);
      reveal();
      askToPlay();
      retryTimer = setInterval(askToPlay, retryEveryMs);
    }

    const state =
      payload.event === 'onStateChange' ? payload.info : payload.info?.playerState;
    if (state === PLAYING) dropAmbientCaptions();
    if (state === PLAYING || payload.event === 'onError') finish();
  }

  function onLoad() {
    if (finished || frame.src === 'about:blank') return;
    offerHandshake();
    clearInterval(handshakeTimer);
    handshakeTimer = setInterval(offerHandshake, handshakeEveryMs);
  }

  window.addEventListener('message', onMessage);
  frame.addEventListener('load', onLoad);
  const giveUpTimer = setTimeout(() => finish(), giveUpMs);
  const revealTimer = setTimeout(reveal, revealAfterMs);
  if (alreadyLoaded) onLoad();

  return () => finish(false);
}
