(function () {
  const q = new URLSearchParams(location.search);
  const t = Number(q.get('t') || 0);
  const onlyFlagged = q.get('flagged') === '1';
  const flagged = new Set((q.get('ids') || '').split(',').filter(Boolean).map(Number));
  const topic = window.CARDS.topics[t];
  const cards = window.CARDS.cards.filter((c) => c.t === t && (!onlyFlagged || flagged.has(c.i)));
  document.getElementById('hdr').textContent = '主题 ' + t + ' · ' + (topic && (topic.n || topic.name || '')) + ' · ' + cards.length + ' 张';
  const g = document.getElementById('grid');
  g.innerHTML = cards.map((c) => {
    const senses = (window.CARD_SENSES_BY_ID && window.CARD_SENSES_BY_ID[String(c.i)]) || window.CARD_SENSES[c.w] || [];
    const svg = window.CARD_ART.card(c, topic, { hex: (senses[0] && senses[0][1]) || null, sense: 0 });
    return '<div class="cell" data-i="' + c.i + '">' + svg + '<div class="cap">' + c.i + ' ' + c.w + ' ' +
      (senses[0] ? senses[0][0] : '') + '</div></div>';
  }).join('');
})();
