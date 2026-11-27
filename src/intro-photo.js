function initWordmarkPhoto() {
  const wordmark = document.querySelector(".intro-wordmark");
  const ink = wordmark.querySelector(".intro-wordmark-ink");
  const context = ink.getContext("2d");
  if (!context) return;

  paintWordmarkPhoto = () => {
    const markBox = wordmark.getBoundingClientRect();
    const sceneBox = stage.getBoundingClientRect();
    const scaleX = canvas.width / sceneBox.width;
    const scaleY = canvas.height / sceneBox.height;
    const w = Math.max(1, Math.round(markBox.width * scaleX));
    const h = Math.max(1, Math.round(markBox.height * scaleY));
    if (ink.width !== w) ink.width = w;
    if (ink.height !== h) ink.height = h;
    context.clearRect(0, 0, w, h);
    context.drawImage(canvas,
      (markBox.left - sceneBox.left) * scaleX, (markBox.top - sceneBox.top) * scaleY,
      markBox.width * scaleX, markBox.height * scaleY, 0, 0, w, h);
  };
}

initWordmarkPhoto();
