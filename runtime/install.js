/* 共用：注册 Service Worker + 「添加到主屏幕」弹窗引导
   只在页面之上叠加弹窗，不改动程序页面本身的任何样式或布局。 */
(function () {
  'use strict';

  // 1. 注册离线缓存，并保证「发新版后手机上不会一直看到旧页面」
  //    做法：sw.js 带上本次构建号，每次发版都是一个全新的 SW 脚本；
  //    新 SW 装好后会立刻接管（skipWaiting + claim），页面检测到接管就自动刷一次。
  if ('serviceWorker' in navigator) {
    var SELF_SCRIPT = document.currentScript;
    var VER = '';
    try {
      var src = SELF_SCRIPT ? SELF_SCRIPT.src : '';
      var mv = /[?&]v=([^&]+)/.exec(src);
      if (mv) VER = mv[1];
    } catch (e) {}

    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloaded) return;      // 只在第一次换班时刷一次，避免死循环
      reloaded = true;
      location.reload();
    });

    window.addEventListener('load', function () {
      navigator.serviceWorker
        .register('sw.js' + (VER ? '?v=' + VER : ''), { scope: './', updateViaCache: 'none' })
        .then(function (reg) {
          try { reg.update(); } catch (e) {}
          // 从桌面图标切回来时顺手查一次更新
          document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') { try { reg.update(); } catch (e) {} }
          });
        })
        .catch(function () {});
    });
  }

  // 1.5 安装到桌面后是独立窗口，顶部没有浏览器工具栏。
  //     这里只对「独立窗口」模式加顶部留白：状态栏安全区 + 10px 呼吸空间。
  //     （原来是 +6.7vw ≈ 26px，顶部空得太多，用户反馈后收到 10px）
  //     写在共用脚本里，后续每个程序只要引入它，自动生效，不用逐个改页面。
  (function () {
    var st = document.createElement('style');
    st.textContent =
      '@media (display-mode:standalone),(display-mode:fullscreen),(display-mode:minimal-ui){' +
        'body{padding-top:calc(env(safe-area-inset-top,0px) + 10px) !important}' +
        // 整屏布局（.view）要跟着让出这段高度，否则底部按钮会被挤到屏幕外。
        '.view{height:calc(100dvh - env(safe-area-inset-top,0px) - 10px) !important}' +
      '}';
    (document.head || document.documentElement).appendChild(st);
  })();

  // 2. 已经在桌面图标里打开就不再提示
  var standalone = window.matchMedia('(display-mode: standalone)').matches ||
                   window.matchMedia('(display-mode: fullscreen)').matches ||
                   window.navigator.standalone === true;
  if (standalone) return;

  // 2.1 已经提示过一次就不再提：用户点过弹窗里的按钮、或点过关闭，就在本机记下来。
  //     —— 这样即使桌面快捷方式里带了参数，点图标进来也不会再弹。
  var slug = (location.pathname.replace(/\/+$/, '').split('/').pop()) || 'app';
  var KEY = 'addtip:' + slug;
  var done = false;
  try { done = localStorage.getItem(KEY) === '1'; } catch (e) {}
  // 想再看一次提示：地址后加 ?qr=1&reset=1
  if (/[?&]reset=1(&|$)/.test(location.search)) {
    try { localStorage.removeItem(KEY); } catch (e) {}
    done = false;
  }
  if (done) return;

  // 2.2 只有「扫码进来」才弹：二维码地址带 ?qr=1。
  if (!/[?&]qr=1(&|$)/.test(location.search)) return;
  // 立刻抹掉参数，这样用户此刻「添加到主屏幕」存下的是干净地址
  try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}

  function markDone() { try { localStorage.setItem(KEY, '1'); } catch (e) {} }

  var ua = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/.test(ua) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var deferred = null;
  var card = null;      // 弹窗打开后指向按钮，便于拿到 deferred 时刷新它
  var stepsEl = null;
  var tipEl = null;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    refreshButton();
  });

  var FONT = '-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';

  function stepsHTML() {
    if (isIOS) {
      return '点 Safari 底部的 <b>分享</b> 按钮，<br>选 <b>添加到主屏幕</b>，再点右上角「添加」。';
    }
    if (isAndroid) {
      return '如果下面的按钮没反应，<br>点浏览器右上角 <b>⋮</b> → <b>添加到主屏幕</b>。';
    }
    return '点地址栏右侧的 <b>安装</b> 图标，<br>或在菜单里选「安装到桌面」。';
  }

  function refreshButton() {
    if (!card) return;
    var btn = card.querySelector('#ih-go');
    if (!btn) return;
    if (deferred) {
      btn.style.background = '#A64737';
      btn.style.color = '#FFF9ED';
      btn.textContent = '添加到主屏幕';
    } else {
      btn.style.background = '#EFE2D2';
      btn.style.color = '#6B5546';
      btn.textContent = '看到添加方法';
    }
  }

  function build() {
    var name = document.title || '这个应用';

    var wrap = document.createElement('div');
    wrap.setAttribute('role', 'dialog');
    wrap.style.cssText =
      'position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 12px);' +
      'max-width:420px;margin:0 auto;background:#FFFDF8;color:#3A2A25;border-radius:20px;' +
      'box-shadow:0 18px 50px rgba(60,40,25,.22);padding:16px 16px 14px;z-index:9999;' +
      'font:15px/1.55 ' + FONT + ';' +
      'transform:translateY(140%);transition:transform .38s cubic-bezier(.22,1,.36,1);';

    // iOS 没有一键安装接口，按钮点了也没用，干脆不显示，只留操作说明
    var goBtnHTML = isIOS ? '' :
      '<button id="ih-go" style="margin-top:12px;width:100%;border:0;border-radius:14px;' +
        'background:#EFE2D2;color:#6B5546;font-size:16px;font-weight:600;padding:12px 0;' +
        'font-family:inherit;cursor:pointer">添加到主屏幕</button>';

    wrap.innerHTML =
      '<div style="display:flex;gap:12px;align-items:flex-start">' +
        '<div style="flex:1;min-width:0">' +
          '<div style="font-weight:600;font-size:16px;margin-bottom:4px">把「' + name + '」放到桌面</div>' +
          '<div id="ih-steps" style="color:#7A6455">' + stepsHTML() + '</div>' +
        '</div>' +
        '<button id="ih-x" aria-label="关闭" style="border:0;background:#F2E7D8;color:#7A6455;' +
          'width:28px;height:28px;border-radius:50%;font-size:15px;line-height:1;flex:none">✕</button>' +
      '</div>' +
      goBtnHTML +
      '<div id="ih-tip" style="margin-top:10px;font-size:13px;color:#A08B78">装好以后断网也能打开</div>';

    document.body.appendChild(wrap);
    card = wrap;
    stepsEl = wrap.querySelector('#ih-steps');
    tipEl = wrap.querySelector('#ih-tip');

    requestAnimationFrame(function () { wrap.style.transform = 'translateY(0)'; });
    refreshButton();

    function close() {
      if (!wrap.isConnected) return;
      markDone();   // 用户已经处理过：本机记住，之后点图标不再弹
      wrap.style.transform = 'translateY(140%)';
      card = null;
      setTimeout(function () { wrap.remove(); }, 400);
    }

    wrap.querySelector('#ih-x').addEventListener('click', close);

    // 点弹窗以外的地方（比如想直接点输入框打字）就收起，别挡住下面的内容
    setTimeout(function () {
      document.addEventListener('pointerdown', function onDown(e) {
        if (wrap.contains(e.target)) return;
        document.removeEventListener('pointerdown', onDown, true);
        close();
      }, true);
    }, 400);

    var goBtn = wrap.querySelector('#ih-go');
    if (goBtn) goBtn.addEventListener('click', function () {
      markDone();
      if (deferred) {
        deferred.prompt();
        deferred.userChoice.then(function () { deferred = null; close(); });
        return;
      }
      // 浏览器没有提供一键安装接口：把指引强调出来，别让按钮看起来像点了没用
      if (stepsEl) {
        stepsEl.style.color = '#3A2A25';
        stepsEl.style.fontWeight = '600';
      }
      if (tipEl) {
        tipEl.textContent = '这个浏览器不支持一键添加，请按上面的说明操作';
        tipEl.style.color = '#A64737';
        tipEl.style.fontWeight = '600';
      }
    });
  }

  // 3. 稍等一下再出现，不打断首次渲染
  setTimeout(build, 1400);
})();
