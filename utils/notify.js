const api = require('../api/packing');

let audioCtx = null;
let unlocked = false;

function ensureAudio() {
  if (!audioCtx) {
    audioCtx = wx.createInnerAudioContext();
    audioCtx.src = '/assets/new_order.wav';
    audioCtx.obeyMuteSwitch = false;
  }
  return audioCtx;
}

/** Call once after user gesture (tab tap) to unlock iOS audio */
function unlockAudio() {
  unlocked = true;
  const ctx = ensureAudio();
  try {
    ctx.volume = 0;
    ctx.play();
    setTimeout(() => {
      ctx.stop();
      ctx.volume = 1;
    }, 80);
  } catch (e) {
    // ignore
  }
}

function playNewOrderSound(muted) {
  if (muted) {
    wx.vibrateShort({ type: 'heavy' });
    return;
  }
  const ctx = ensureAudio();
  try {
    ctx.stop();
    ctx.seek(0);
    ctx.play();
  } catch (e) {
    wx.vibrateShort({ type: 'heavy' });
  }
  ctx.onError(() => {
    wx.vibrateShort({ type: 'heavy' });
  });
}

module.exports = {
  unlockAudio,
  playNewOrderSound,
  isUnlocked: () => unlocked
};
