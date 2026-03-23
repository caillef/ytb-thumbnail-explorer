export function initSwipe(container, { onSwipeRight, onSwipeLeft, onSwipeDown }) {
  let activeCard = null;
  let startX = 0;
  let startY = 0;
  let currentX = 0;
  let currentY = 0;
  let dragging = false;

  function getTopCard() {
    return container.querySelector('.card:not(.exit-right):not(.exit-left):not(.exit-down)');
  }

  function clearSwipingClasses(card) {
    card.classList.remove('swiping-right', 'swiping-left', 'swiping-down');
  }

  function onPointerDown(e) {
    const card = e.target.closest('.card');
    if (!card || card.classList.contains('exit-right') || card.classList.contains('exit-left') || card.classList.contains('exit-down')) return;

    // Only handle top card
    const topCard = getTopCard();
    if (card !== topCard) return;

    activeCard = card;
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    currentX = 0;
    currentY = 0;

    activeCard.setPointerCapture(e.pointerId);
    activeCard.style.transition = 'none';
  }

  function onPointerMove(e) {
    if (!dragging || !activeCard) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    currentX = dx;
    currentY = dy;

    const rotation = dx * 0.05;
    activeCard.style.transform = `translate(${dx}px, ${dy * 0.3}px) rotate(${rotation}deg)`;

    clearSwipingClasses(activeCard);

    if (dy > 80 && Math.abs(dy) > Math.abs(dx)) {
      activeCard.classList.add('swiping-down');
    } else if (dx > 80) {
      activeCard.classList.add('swiping-right');
    } else if (dx < -80) {
      activeCard.classList.add('swiping-left');
    }
  }

  function onPointerUp(e) {
    if (!dragging || !activeCard) return;

    const card = activeCard;
    dragging = false;
    activeCard = null;

    try {
      card.releasePointerCapture(e.pointerId);
    } catch (_) { /* already released */ }

    card.style.transition = '';

    const dx = currentX;
    const dy = currentY;

    if (dy > 120 && Math.abs(dy) > Math.abs(dx)) {
      // Swipe down - explore channel
      card.classList.add('exit-down');
      clearSwipingClasses(card);
      setTimeout(() => onSwipeDown(card), 300);
    } else if (dx > 120) {
      // Swipe right - favorite
      card.classList.add('exit-right');
      clearSwipingClasses(card);
      setTimeout(() => onSwipeRight(card), 300);
    } else if (dx < -120) {
      // Swipe left - skip
      card.classList.add('exit-left');
      clearSwipingClasses(card);
      setTimeout(() => onSwipeLeft(card), 300);
    } else {
      // Spring back
      card.style.transform = '';
      clearSwipingClasses(card);
    }
  }

  function onPointerCancel(e) {
    if (!dragging || !activeCard) return;

    const card = activeCard;
    dragging = false;
    activeCard = null;

    try {
      card.releasePointerCapture(e.pointerId);
    } catch (_) { /* already released */ }

    card.style.transform = '';
    card.style.transition = '';
    clearSwipingClasses(card);
  }

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerCancel);

  // Return cleanup function
  return function cleanup() {
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerup', onPointerUp);
    container.removeEventListener('pointercancel', onPointerCancel);
  };
}
