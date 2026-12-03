// 转发服务地址（Cloudflare Worker）。留空 = 还没接上 AI。
// 部署好 Worker 后把地址填进来，重新 build 即可。
window.TODO_CONFIG = { proxy: "" };

// 临时通道：扫码链接里带 ?k=sk-xxx 时，把钥匙只存进这台手机本地，
// 然后立刻从地址栏抹掉，页面上任何地方都不会出现它。
(function () {
  var m = /[?&]k=([^&]+)/.exec(location.search);
  if (m) {
    var k = decodeURIComponent(m[1]);
    // 存两份：localStorage 给同一浏览器用；cookie 是因为 iOS 把「添加到主屏幕」
    // 当成独立应用，存储跟 Safari 隔离，但安装那一刻会复制一次 cookie。
    try { localStorage.setItem('todo-key', k); } catch (e) {}
    try {
      document.cookie = 'todokey=' + encodeURIComponent(k) +
        '; path=/; max-age=31536000; SameSite=Lax; Secure';
    } catch (e) {}
    var rest = location.search.replace(/[?&]k=[^&]*/, '');
    if (rest === '?') rest = '';
    try { history.replaceState(null, '', location.pathname + rest + location.hash); } catch (e) {}
  }

  function readKey() {
    try { var v = localStorage.getItem('todo-key'); if (v) return v; } catch (e) {}
    var cm = /(?:^|;\s*)todokey=([^;]+)/.exec(document.cookie || '');
    return cm ? decodeURIComponent(cm[1]) : '';
  }

  window.TODO_KEY = readKey();
})();
