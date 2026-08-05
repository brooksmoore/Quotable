const topicInput   = document.getElementById('topic');
const generateBtn  = document.getElementById('generate-btn');
const resultArea   = document.getElementById('result-area');
const cardBar      = document.getElementById('card-bar');
const cardTopic    = document.getElementById('card-topic');
const cardNote     = document.getElementById('card-note');
const charCount    = document.getElementById('char-count');
const rerollBtn    = document.getElementById('reroll-btn');
const downloadBtn  = document.getElementById('download-btn');
const shareBtn     = document.getElementById('share-btn');
const shareLabel   = document.getElementById('share-label');
const errorArea    = document.getElementById('error-area');
const poopBtn      = document.getElementById('feedback-poop');
const fireBtn      = document.getElementById('feedback-fire');
const undoBtn      = document.getElementById('feedback-undo');
const thanksEl     = document.getElementById('feedback-thanks');

const MAX_CHARS = 80;

let currentBar      = '';
let currentTopic    = '';
let currentVariant  = 0;
let currentVariants = 1;

// ── Feedback ───────────────────────────────────────────────────────────────

let feedbackTimer  = null;
let pendingRating  = null;

function resetFeedback() {
  clearTimeout(feedbackTimer);
  feedbackTimer = null;
  pendingRating = null;
  poopBtn.classList.remove('selected', 'dim');
  fireBtn.classList.remove('selected', 'dim');
  poopBtn.disabled = false;
  fireBtn.disabled = false;
  undoBtn.classList.remove('visible');
  thanksEl.textContent = '';
}

function selectRating(rating) {
  clearTimeout(feedbackTimer);
  pendingRating = rating;
  poopBtn.classList.toggle('selected', rating === 'poop');
  poopBtn.classList.toggle('dim',      rating === 'fire');
  fireBtn.classList.toggle('selected', rating === 'fire');
  fireBtn.classList.toggle('dim',      rating === 'poop');
  undoBtn.classList.add('visible');
  feedbackTimer = setTimeout(submitFeedback, 3000);
}

async function submitFeedback() {
  const rating = pendingRating;
  if (!rating || !currentBar || !currentTopic) return;

  poopBtn.disabled = true;
  fireBtn.disabled = true;
  undoBtn.classList.remove('visible');

  try {
    await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: currentTopic, bar: currentBar, rating }),
    });
  } catch { /* feedback is best-effort */ }

  thanksEl.textContent = rating === 'fire' ? 'noted 🤝' : 'got it';
}

poopBtn.addEventListener('click', () => selectRating('poop'));
fireBtn.addEventListener('click', () => selectRating('fire'));
undoBtn.addEventListener('click', resetFeedback);

// ── Character counter ──────────────────────────────────────────────────────

topicInput.addEventListener('input', () => {
  const len = topicInput.value.length;
  if (len >= 60) {
    charCount.textContent = `${len}/${MAX_CHARS}`;
    charCount.classList.toggle('warn', len >= 70);
  } else {
    charCount.textContent = '';
    charCount.classList.remove('warn');
  }
});

// ── Submit on Enter ────────────────────────────────────────────────────────

topicInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') requestBar(topicInput.value.trim(), 0);
});

generateBtn.addEventListener('click', () => requestBar(topicInput.value.trim(), 0));

// ── Example topic chips ────────────────────────────────────────────────────

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    topicInput.value = chip.dataset.topic;
    topicInput.dispatchEvent(new Event('input'));
    requestBar(chip.dataset.topic, 0);
  });
});

// ── Run it back (reroll) ────────────────────────────────────────────────────

rerollBtn.addEventListener('click', () => {
  if (!currentTopic) return;
  requestBar(currentTopic, currentVariant + 1);
});

// ── Request a bar (shared by generate, chips, and reroll) ──────────────────
// The server is the single source of truth for what to show and whether a reroll is
// still possible — this function only reads variantIndex/variants/fallback/noMoreVariants
// off the response, it never assumes a fixed variant count.

async function requestBar(topic, variant) {
  if (!topic) { showError('Enter a topic first.'); return; }

  const isReroll = variant > 0;
  clearError();

  if (isReroll) {
    rerollBtn.disabled = true;
    rerollBtn.classList.add('copied');
  } else {
    setLoading(true);
  }

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, variant }),
    });

    const data = await res.json();

    if (!res.ok) {
      showError(data.error ?? 'Something went wrong. Try again.');
      return;
    }

    currentTopic    = topic;
    currentVariant  = data.variantIndex ?? 0;
    currentVariants = data.variants ?? 1;

    if (data.noMoreVariants) {
      // Nothing new to show — the server intentionally didn't regenerate. Just make sure
      // the button reflects reality; don't touch the card.
      updateRerollVisibility(false);
      return;
    }

    currentBar = data.bar;
    renderBar(data.bar, topic, data.fallback);
    updateRerollVisibility(!data.fallback);

  } catch {
    showError('Connection error. Try again.');
  } finally {
    if (isReroll) {
      rerollBtn.disabled = false;
      rerollBtn.classList.remove('copied');
    } else {
      setLoading(false);
    }
  }
}

function updateRerollVisibility(allowReroll) {
  const moreAvailable = allowReroll && currentVariant + 1 < currentVariants;
  rerollBtn.style.display = moreAvailable ? '' : 'none';
}

// ── Render bar ─────────────────────────────────────────────────────────────

function parseLines(bar) {
  // Backend normalizes " / " → newlines, but cached/legacy bars may still mix both.
  return bar
    .split(/\n|(?:\s+\/\s+)/)
    .map(l => l.replace(/^\s*\/\s*|\s*\/\s*$/g, '').trim())
    .filter(Boolean);
}

function renderBar(bar, topic, fallback) {
  resetFeedback();

  const lines = parseLines(bar);
  const totalChars = lines.reduce((s, l) => s + l.length, 0);

  cardBar.classList.remove('card-bar--medium', 'card-bar--long');
  if (totalChars > 150) cardBar.classList.add('card-bar--long');
  else if (totalChars > 90) cardBar.classList.add('card-bar--medium');

  cardBar.innerHTML = lines
    .map(l => `<span class="line">${escHtml(l)}</span>`)
    .join('');

  cardTopic.textContent = topic.toLowerCase();

  cardNote.textContent = fallback ? 'Running on a classic — fresh lines are back shortly.' : '';
  cardNote.classList.toggle('visible', !!fallback);

  resultArea.classList.remove('visible');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => resultArea.classList.add('visible'));
  });
}

// ── Download card ──────────────────────────────────────────────────────────

downloadBtn.addEventListener('click', async () => {
  if (!currentBar) return;

  await document.fonts.ready;

  const SIZE  = 1080;
  const PAD   = 90;
  const GOLD  = '#c49a3c';
  const BG    = '#0c0b09';
  const SURF  = '#161412';
  const TEXT  = '#ede8dc';
  const TEXT2 = 'rgba(237,232,220,0.50)';
  const TEXT3 = 'rgba(237,232,220,0.28)';

  const canvas = document.createElement('canvas');
  canvas.width  = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Card surface
  const cardX = PAD;
  const cardY = PAD;
  const cardW = SIZE - PAD * 2;
  const cardH = SIZE - PAD * 2;
  ctx.fillStyle = SURF;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // Gold top border
  ctx.fillStyle = 'rgba(196,154,60,0.6)';
  ctx.fillRect(cardX, cardY, cardW, 3);

  // Wordmark
  ctx.fillStyle = GOLD;
  ctx.font = '26px "DM Serif Display", serif';
  ctx.textAlign = 'left';
  ctx.fillText('Quotable', cardX + 52, cardY + 66);

  // Opening quote
  ctx.fillStyle = 'rgba(196,154,60,0.35)';
  ctx.font = 'italic 150px "DM Serif Display", serif';
  ctx.fillText('“', cardX + 44, cardY + 230);

  // Bar text — word-wrapped, italic serif
  const lines       = parseLines(currentBar);
  const totalChars  = lines.reduce((s, l) => s + l.length, 0);
  const barFontSize = totalChars > 150 ? 44 : totalChars > 100 ? 52 : 60;
  const barLineH    = barFontSize * 1.52;
  const barMaxWidth = cardW - PAD * 1.2;

  ctx.fillStyle = TEXT;
  ctx.font      = `italic ${barFontSize}px "DM Serif Display", serif`;
  ctx.textAlign = 'left';

  let y = cardY + 300;
  for (const line of lines) {
    const wrapped = wrapText(ctx, line, barMaxWidth);
    for (const wl of wrapped) {
      ctx.fillText(wl, cardX + PAD * 0.6, y);
      y += barLineH;
    }
    y += barFontSize * 0.2;
  }

  // Divider
  const dividerY = SIZE - PAD - 130;
  ctx.fillStyle = 'rgba(237,232,220,0.10)';
  ctx.fillRect(cardX + PAD * 0.6, dividerY, cardW - PAD * 1.2, 1);

  // Topic attribution
  ctx.fillStyle = TEXT2;
  ctx.font      = '500 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(currentTopic.toLowerCase(), cardX + PAD * 0.6, dividerY + 46);

  // Watermark
  ctx.fillStyle = TEXT3;
  ctx.font      = 'italic 22px "DM Serif Display", serif';
  ctx.textAlign = 'right';
  ctx.fillText('quotable.ai', cardX + cardW - PAD * 0.6, dividerY + 46);

  // Export
  canvas.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a   = document.createElement('a');
    a.href     = url;
    a.download = `${currentTopic.slice(0, 30).replace(/[^a-z0-9]/gi, '-')}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
});

function wrapText(ctx, text, maxWidth) {
  const words  = text.split(' ');
  const lines  = [];
  let current  = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// ── Share ──────────────────────────────────────────────────────────────────

shareBtn.addEventListener('click', async () => {
  if (!currentBar) return;

  const lines = parseLines(currentBar);
  const text  = lines.join('\n') + '\n\n— quotable.ai';

  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch { /* user cancelled — fall through to copy */ }
  }

  await navigator.clipboard.writeText(text);
  shareLabel.textContent = 'Copied!';
  shareBtn.classList.add('copied');
  setTimeout(() => {
    shareLabel.textContent = 'Share';
    shareBtn.classList.remove('copied');
  }, 2000);
});

// ── Helpers ────────────────────────────────────────────────────────────────

function setLoading(on) {
  generateBtn.classList.toggle('loading', on);
  generateBtn.disabled = on;
  topicInput.disabled  = on;
}

function showError(msg) {
  errorArea.textContent = msg;
}

function clearError() {
  errorArea.textContent = '';
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
