// Gắn Đảo Mây vào website bất kỳ:
// <script src="https://dia-chi-game/embed.js" data-height="100vh"></script>
// Khung game hiện ngay tại chỗ đặt thẻ script. Máy chủ game phải khai báo tên miền website trong EMBED_ORIGINS.
(() => {
  const s = document.currentScript, f = document.createElement('iframe');
  f.src = new URL('/', s.src).href; f.title = 'Đảo Mây'; f.allow = 'fullscreen; autoplay'; f.loading = 'lazy';
  f.style.cssText = `display:block;width:100%;height:${s.dataset.height || '100vh'};border:0;background:#9adbff`;
  s.after(f);
})();
