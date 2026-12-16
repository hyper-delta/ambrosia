(() => {
  const chapters = Array.from(document.querySelectorAll('.service-journey [data-world-chapter][id]'));
  if (!chapters.length || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  const defaultTitles = { av: 'Audio Visual', it: 'Information Technology', broadcast: 'Broadcast', telecom: 'Telecom' };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dialog = document.createElement('dialog');
  dialog.className = 'scene-index';
  dialog.setAttribute('aria-labelledby', 'scene-index-title');
  dialog.innerHTML = `
    <div class="scene-index__head">
      <div>
        <h2 class="scene-index__heading" id="scene-index-title">Explore the systems</h2>
        <p class="scene-index__caption">Illustrative environments</p>
      </div>
      <button class="scene-index__close" type="button" aria-label="Close scene index" autofocus>&times;</button>
    </div>
    <ol class="scene-index__rail" aria-label="Capability scenes"></ol>
    <div class="scene-index__foot">
      <p class="scene-index__instruction"><span class="scene-index__desktop">Drag or use arrow keys</span><span class="scene-index__touch">Swipe or use the arrows</span></p>
      <div class="scene-index__buttons">
        <p class="scene-index__position"></p>
        <button type="button" data-scene-previous aria-label="Previous scene">&larr;</button>
        <button type="button" data-scene-next aria-label="Next scene">&rarr;</button>
      </div>
    </div>`;

  const rail = dialog.querySelector('.scene-index__rail');
  const position = dialog.querySelector('.scene-index__position');
  const close = dialog.querySelector('.scene-index__close');
  const previous = dialog.querySelector('[data-scene-previous]');
  const next = dialog.querySelector('[data-scene-next]');
  const cards = chapters.map(chapter => {
    const title = chapter.dataset.sceneTitle || defaultTitles[chapter.id] || chapter.querySelector('h2, h3')?.textContent || chapter.id;
    const item = document.createElement('li');
    const link = document.createElement('a');
    const imageFrame = document.createElement('span');
    const image = document.createElement('img');
    const label = document.createElement('span');
    const name = document.createElement('span');
    const arrow = document.createElement('span');

    item.className = 'scene-index__item';
    link.className = 'scene-index__card';
    link.href = '#' + encodeURIComponent(chapter.id);
    imageFrame.className = 'scene-index__image';
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.draggable = false;
    image.dataset.source = chapter.dataset.sceneImage || 'assets/world-' + encodeURIComponent(chapter.id) + '.jpg';
    label.className = 'scene-index__label';
    name.className = 'scene-index__name';
    name.textContent = title;
    arrow.className = 'scene-index__arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '\u2197';

    label.append(name, arrow);
    imageFrame.append(image);
    link.append(imageFrame, label);
    item.append(link);
    rail.append(item);
    return { item, link, image, chapter };
  });

  let currentIndex = -1;
  let pendingIndex = null;
  let opener;
  let destination;
  let drag;
  let ignoreClickUntil = 0;
  let frame = 0;
  let settleTimer;

  function updateCurrent(index) {
    if (currentIndex === index) return;
    currentIndex = index;
    cards.forEach(({ link }, cardIndex) => {
      if (cardIndex === index) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    position.textContent = `${index + 1} / ${cards.length}`;
  }

  function scrollPosition(item) {
    const leadingInset = parseFloat(getComputedStyle(rail).paddingInlineStart);
    return Math.max(0, Math.min(item.offsetLeft - leadingInset, rail.scrollWidth - rail.clientWidth));
  }

  function nearestCard() {
    const left = rail.scrollLeft;
    let closest = 0;
    let distance = Infinity;
    cards.forEach(({ item }, index) => {
      const difference = Math.abs(scrollPosition(item) - left);
      if (difference < distance) {
        distance = difference;
        closest = index;
      }
    });
    return closest;
  }

  function showCard(index, { focus = false, instant = false } = {}) {
    const wrappedIndex = (index + cards.length) % cards.length;
    const { item, link } = cards[wrappedIndex];
    pendingIndex = wrappedIndex;
    updateCurrent(wrappedIndex);
    if (focus) link.focus({ preventScroll: true });
    rail.scrollTo({ left: scrollPosition(item), behavior: instant || motion.matches ? 'auto' : 'smooth' });
  }

  function openIndex(control) {
    opener = control;
    destination = null;
    cards.forEach(({ image }) => { if (!image.hasAttribute('src')) image.src = image.dataset.source; });
    dialog.showModal();
    const from = cards.findIndex(({ link }) => link.hash === location.hash);
    showCard(Math.max(0, from), { instant: true });
    pendingIndex = null;
  }

  function isPlainClick(event) {
    return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }

  document.body.append(dialog);
  document.addEventListener('click', event => {
    const control = event.target.closest('[data-open-scenes]');
    if (!control || event.defaultPrevented || !isPlainClick(event) || dialog.open) return;
    event.preventDefault();
    openIndex(control);
  });

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    const target = destination;
    destination = null;
    pendingIndex = null;
    drag = null;
    rail.classList.remove('is-dragging');
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(settleTimer);
    if (target) {
      if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
      requestAnimationFrame(() => target.focus({ preventScroll: true }));
    } else {
      opener?.focus({ preventScroll: true });
    }
    opener = null;
  });

  previous.addEventListener('click', () => showCard(currentIndex - 1));
  next.addEventListener('click', () => showCard(currentIndex + 1));
  dialog.addEventListener('keydown', event => {
    const startsOnCard = event.target.closest('.scene-index__card');
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const current = startsOnCard ? cards.findIndex(({ link }) => link === startsOnCard) : currentIndex;
    let target;
    if (event.key === 'ArrowLeft') target = current - 1;
    else if (event.key === 'ArrowRight') target = current + 1;
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = cards.length - 1;
    else return;
    event.preventDefault();
    showCard(target, { focus: Boolean(startsOnCard) });
  });

  rail.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      if (pendingIndex === null) updateCurrent(nearestCard());
    });
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      pendingIndex = null;
      if (dialog.open) updateCurrent(nearestCard());
    }, 160);
  }, { passive: true });

  rail.addEventListener('dragstart', event => event.preventDefault());
  rail.addEventListener('pointerdown', event => {
    pendingIndex = null;
    if (event.pointerType !== 'mouse' || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rail.scrollLeft, moved: false };
  });
  rail.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const distance = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(distance) <= Math.max(6, Math.abs(event.clientY - drag.y))) return;
      drag.moved = true;
      rail.setPointerCapture(event.pointerId);
      rail.classList.add('is-dragging');
    }
    rail.scrollLeft = drag.left - distance;
  });

  function finishDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.moved) {
      const index = nearestCard();
      ignoreClickUntil = performance.now() + 180;
      rail.classList.remove('is-dragging');
      showCard(index);
    }
    drag = null;
  }

  rail.addEventListener('pointerup', finishDrag);
  rail.addEventListener('pointercancel', finishDrag);
  rail.addEventListener('lostpointercapture', finishDrag);
  rail.addEventListener('pointerleave', event => { if (!drag?.moved) finishDrag(event); });

  rail.addEventListener('click', event => {
    if (event.detail && performance.now() < ignoreClickUntil) {
      event.preventDefault();
      return;
    }
    const link = event.target.closest('.scene-index__card');
    if (!link || !isPlainClick(event)) return;
    destination = cards.find(card => card.link === link)?.chapter;
    dialog.close();
  });
})();
