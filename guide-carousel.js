const carousel = document.querySelector('.guide-carousel');
const slides = [...carousel.querySelectorAll('.guide-card')];
const dots = [...carousel.querySelectorAll('[data-guide-index]')];
const stage = carousel.querySelector('.guide-stage');
let active = 0;
let gesture;

function selectGuideStep(index) {
  active = (index + slides.length) % slides.length;
  slides.forEach((slide, i) => {
    const position = (i - active + slides.length) % slides.length;
    slide.dataset.position = ['current', 'next', 'previous'][position];
    slide.toggleAttribute('aria-hidden', position !== 0);
    if (position !== 0) slide.setAttribute('aria-hidden', 'true');
  });
  dots.forEach((dot, i) => {
    if (i === active) dot.setAttribute('aria-current', 'step');
    else dot.removeAttribute('aria-current');
  });
  carousel.querySelector('.guide-status').textContent = `第 ${active + 1} 步，共 ${slides.length} 步：${slides[active].querySelector('h3').textContent}`;
}

carousel.querySelector('.guide-prev').onclick = () => selectGuideStep(active - 1);
carousel.querySelector('.guide-next').onclick = () => selectGuideStep(active + 1);
dots.forEach((dot, i) => { dot.onclick = () => selectGuideStep(i); });
carousel.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  selectGuideStep(active + (event.key === 'ArrowRight' ? 1 : -1));
});
stage.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' || event.target.closest('button')) return;
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
stage.addEventListener('pointercancel', () => { gesture = undefined; });
stage.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  gesture = undefined;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    selectGuideStep(active + (dx < 0 ? 1 : -1));
  }
});
