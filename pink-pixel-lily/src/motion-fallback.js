// Play the actual bloom sequence when the GPU renderer is unavailable.
export function playFallback(stage) {
  if (stage.querySelector('video')) return;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('aria-hidden', 'true');
  video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none';
  video.hidden = true;
  stage.style.position = 'relative';
  stage.append(video);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function settle() {
    video.hidden = true;
    video.pause();
  }
  function start() {
    if (motion.matches) return settle();
    video.src = new URL('./bloom.webm', document.baseURI).href;
    video.play().catch(settle);
  }
  video.addEventListener('playing', () => { video.hidden = motion.matches; });
  video.addEventListener('ended', settle);
  video.addEventListener('error', settle);
  motion.addEventListener('change', start);
  start();
}
