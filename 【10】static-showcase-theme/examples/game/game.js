(() => {
  "use strict";
  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const panel = document.querySelector(".prompt");
  const button = document.getElementById("play");
  const message = document.getElementById("message");
  const width = 720, paddleWidth = 108, radius = 5;
  const colors = ["#ffb6a1", "#e9a6a6", "#b2b4de", "#a5d1c5"];
  const keys = new Set();
  let height = 335, paddle = width / 2, ball, bricks, score, lives, state;
  let previous = 0, frameId = 0;

  function setState(next, label, note = "") {
    state = next;
    panel.hidden = next === "playing";
    if (label) button.firstChild.nodeValue = label;
    message.textContent = note;
    document.getElementById("score").textContent = String(score).padStart(4, "0");
    document.getElementById("lives").textContent = String(lives).padStart(2, "0");
  }
  function centerBall() {
    ball = { x: paddle, y: height - 37, vx: 125, vy: -234 };
  }
  function reset() {
    paddle = width / 2;
    score = 0;
    lives = 3;
    bricks = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 10; col++) {
        if ((row === 0 && (col === 0 || col === 9)) || (row === 3 && (col === 4 || col === 5))) continue;
        bricks.push({ x: 42 + col * 64, y: 30 + row * 21, w: 58, h: 15, color: colors[row], alive: true });
      }
    }
    centerBall();
    setState("ready", "开始游戏");
    render();
  }
  function resize() {
    const { width: cssWidth, height: cssHeight } = canvas.getBoundingClientRect();
    if (!cssWidth || !cssHeight) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssWidth * ratio);
    canvas.height = Math.round(cssHeight * ratio);
    const oldHeight = height;
    height = width * cssHeight / cssWidth;
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    if (state === "playing" || state === "paused") ball.y *= height / oldHeight;
    else centerBall();
    render();
  }
  function pixelBrick(b) {
    ctx.fillStyle = "#15192d";
    ctx.fillRect(b.x + 2, b.y + 4, b.w, b.h);
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 2);
    ctx.fillStyle = "rgba(31,33,57,.2)";
    ctx.fillRect(b.x + b.w - 4, b.y + 5, 2, 8);
  }
  function render() {
    ctx.fillStyle = "#252941";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#424961";
    for (let y = 12; y < height; y += 24) {
      for (let x = 12; x < width; x += 24) ctx.fillRect(x, y, 1.5, 1.5);
    }
    bricks.forEach(b => { if (b.alive) pixelBrick(b); });
    ctx.fillStyle = "#728baa";
    ctx.fillRect(paddle - paddleWidth / 2 + 3, height - 23, paddleWidth - 6, 7);
    ctx.fillStyle = "#c2ebd7";
    ctx.fillRect(paddle - paddleWidth / 2, height - 26, paddleWidth, 6);
    ctx.fillStyle = "#fdefc8";
    ctx.fillRect(Math.round(ball.x - radius), Math.round(ball.y - radius), radius * 2, radius * 2);
  }
  function movePaddle(x) {
    paddle = Math.max(paddleWidth / 2, Math.min(width - paddleWidth / 2, x));
    if (state === "ready" || state === "serve") { centerBall(); render(); }
  }
  function step(dt) {
    const direction = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
    if (direction) movePaddle(paddle + direction * 455 * dt);
    const oldY = ball.y;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x < radius || ball.x > width - radius) {
      ball.x = Math.max(radius, Math.min(width - radius, ball.x));
      ball.vx *= -1;
    }
    if (ball.y < radius) { ball.y = radius; ball.vy = Math.abs(ball.vy); }
    for (const b of bricks) {
      if (!b.alive || ball.x + radius <= b.x || ball.x - radius >= b.x + b.w ||
        ball.y + radius <= b.y || ball.y - radius >= b.y + b.h) continue;
      b.alive = false;
      if (oldY + radius <= b.y || oldY - radius >= b.y + b.h) ball.vy *= -1;
      else ball.vx *= -1;
      score += 10;
      document.getElementById("score").textContent = String(score).padStart(4, "0");
      if (!bricks.some(brick => brick.alive)) setState("won", "再玩一次", "清台成功！");
      break;
    }
    const paddleTop = height - 26;
    if (ball.vy > 0 && oldY + radius <= paddleTop && ball.y + radius >= paddleTop &&
      Math.abs(ball.x - paddle) <= paddleWidth / 2 + radius) {
      const hit = Math.max(-1, Math.min(1, (ball.x - paddle) / (paddleWidth / 2)));
      const angle = hit * 1.09;
      const speed = Math.min(430, Math.hypot(ball.vx, ball.vy) + 8);
      ball.y = paddleTop - radius;
      ball.vx = speed * Math.sin(angle);
      ball.vy = -speed * Math.cos(angle);
    }
    if (ball.y - radius > height) {
      lives--;
      centerBall();
      if (lives) setState("serve", "继续发球", "还剩 " + lives + " 球");
      else setState("lost", "再玩一次", "本局得分 " + score);
    }
  }
  function tick(now) {
    frameId = 0;
    let delta = previous ? Math.min((now - previous) / 1000, .05) : 0;
    previous = now;
    while (delta > 0 && state === "playing") {
      const slice = Math.min(delta, 1 / 180);
      step(slice);
      delta -= slice;
    }
    render();
    if (state === "playing") frameId = requestAnimationFrame(tick);
  }
  function play() {
    if (state === "playing") return;
    if (state === "won" || state === "lost") reset();
    setState("playing");
    canvas.focus({ preventScroll: true });
    previous = 0;
    if (!frameId) frameId = requestAnimationFrame(tick);
  }
  function pause() {
    keys.clear();
    if (state === "playing") setState("paused", "继续游戏", "游戏已暂停");
  }
  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    movePaddle((event.clientX - bounds.left) * width / bounds.width);
  }
  canvas.addEventListener("pointerdown", e => {
    if (!e.isPrimary) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    point(e);
  });
  canvas.addEventListener("pointermove", e => {
    if (e.isPrimary && (e.pointerType === "mouse" || canvas.hasPointerCapture(e.pointerId))) point(e);
  });
  window.addEventListener("keydown", e => {
    if (e.target instanceof HTMLButtonElement && e.code === "Space") return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      keys.add(e.key);
    } else if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) state === "playing" ? pause() : play();
    }
  });
  window.addEventListener("keyup", e => keys.delete(e.key));
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  button.addEventListener("click", play);
  document.getElementById("restart").addEventListener("click", () => { reset(); play(); });
  reset();
  new ResizeObserver(resize).observe(canvas);
})();
