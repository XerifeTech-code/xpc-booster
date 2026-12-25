const c = document.getElementById('c'), f = document.getElementById('f'), d = document.getElementById('d');
window.fps.ao((x) => {
  c.classList.toggle('some', !x);
  if (!x) return;
  f.textContent = x.fps;
  f.className = x.fps >= 55 ? '' : x.fps >= 30 ? 'medio' : 'ruim';
  d.textContent = x.linha;
});
