const pieces = [...document.querySelectorAll('.piece')];
const notes = [
  '我把落日拆成一轮奶油色的圆与一组倾斜的水纹。水纹切进圆面，夕阳像被水流慢慢拖长。',
  '圆环从画面左侧向外扩散。我让朱红小圆停在最安静的角落，和密集的线条遥遥对望。',
  '三片叶子共用同一段圆弧。翻转其中一片后，纸色的留白也长出了一片叶子。',
];
const dialog = document.querySelector('dialog');
let current = 0;

function showPiece(index) {
  current = (index + pieces.length) % pieces.length;
  const piece = pieces[current];
  document.querySelector('#detail-image').replaceChildren(piece.querySelector('.poster').cloneNode(true));
  document.querySelector('#detail-title').textContent = piece.querySelector('strong').textContent;
  document.querySelector('#detail-description').textContent = notes[current];
  if (!dialog.open) dialog.showModal();
}

pieces.forEach((piece, index) => piece.addEventListener('click', () => showPiece(index)));
document.querySelector('#previous').addEventListener('click', () => showPiece(current - 1));
document.querySelector('#next').addEventListener('click', () => showPiece(current + 1));
document.querySelector('#close').addEventListener('click', () => dialog.close());
