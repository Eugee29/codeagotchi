(function () {
  const vscode = acquireVsCodeApi();

  const FACES = {
    content: '(◕‿◕)',
    hyped: '(⌐■_■)',
    sleepy: '(－_－)',
    hungry: '(・﹏・)',
    worried: '(°□°;)',
    loved: '(◕‿◕)♡',
    sick: '(×_×)',
    egg: '',
  };

  const PARTICLES = {
    content: '',
    hyped: '★ ★',
    sleepy: 'z  z  z',
    hungry: '~ food ~',
    worried: '! ?',
    loved: '♡ ♡',
    sick: '× ×',
    egg: '. o O',
  };

  function bodyFor(stage, face) {
    switch (stage) {
      case 0:
        return [
          '   .-""-.   ',
          '  /      \\  ',
          ' |  ~~~~  | ',
          '  \\      /  ',
          "   '-..-'   ",
        ].join('\n');
      case 1:
        return [
          '   ' + face,
          '    /||\\    ',
          '     ||     ',
          '    _/\\_    ',
        ].join('\n');
      case 2:
        return [
          '   ' + face,
          '   /|  |\\   ',
          '    |  |    ',
          '    d  b    ',
        ].join('\n');
      case 3:
        return [
          '  \\ ' + face + ' /  ',
          '   \\/||\\/   ',
          '     ||||    ',
          '    _/  \\_   ',
        ].join('\n');
      default:
        return [
          '     _∩_     ',
          '   ' + face,
          '  <||||  |>  ',
          '     ||||    ',
          '    _/  \\_   ',
        ].join('\n');
    }
  }

  function bar(value) {
    const v = Math.max(0, Math.min(100, value));
    const filled = Math.round(v / 10);
    return '█'.repeat(filled) + '░'.repeat(10 - filled);
  }

  function render(s) {
    const face = FACES[s.mood] || FACES.content;
    document.getElementById('pet').textContent = bodyFor(s.stage, face);
    document.getElementById('particles').textContent = PARTICLES[s.mood] || '';
    document.getElementById('name').textContent =
      s.name + '  ·  ' + s.stageName + '  ·  Lv ' + s.level;
    document.getElementById('hunger').textContent = 'Hunger ' + bar(s.hunger);
    document.getElementById('energy').textContent = 'Energy ' + bar(s.energy);
    document.getElementById('xp').textContent = '    XP ' + bar(s.xpInLevel);
    document.getElementById('status').textContent = s.statusLine || '';
    document.body.dataset.mood = s.mood;
  }

  window.addEventListener('message', (e) => {
    const msg = e.data;
    if (msg && msg.type === 'state') render(msg.payload);
  });

  document.getElementById('petBtn').addEventListener('click', () =>
    vscode.postMessage({ type: 'action', action: 'pet' }));
  document.getElementById('feedBtn').addEventListener('click', () =>
    vscode.postMessage({ type: 'action', action: 'feedSnack' }));

  vscode.postMessage({ type: 'ready' });
}());
