import './monetization-share.css';

const ICON_PATH = '/assets/icons/archive-draft.svg';

const glyph = (name) => `<i class="monetization-share__glyph" style="--share-glyph: url('/assets/icons/archive-${name}.svg')" aria-hidden="true"></i>`;

const shareMarkup = `
  <div class="monetization-share">
    <div class="monetization-share__stage">
      <section class="monetization-share__slide monetization-share__cover" data-share-slide aria-labelledby="share-cover-title">
        <header>
          <p class="monetization-share__byline">柔光灯的作业</p>
          <h2 id="share-cover-title" tabindex="-1">变现分享</h2>
          <p class="monetization-share__lead">我把开源项目发到不同平台，也通过打赏和网盘合作获得了收益。</p>
        </header>
        <nav class="monetization-share__contents" aria-label="分享目录">
          <h3>目录</h3>
          <button type="button" data-share-jump="1">${glyph('draft')}<span>平台选择</span><span aria-hidden="true">›</span></button>
          <button type="button" data-share-jump="2">${glyph('review')}<span>变现方式</span><span aria-hidden="true">›</span></button>
        </nav>
      </section>

      <section class="monetization-share__slide" data-share-slide aria-labelledby="share-platform-title" hidden>
        <h2 id="share-platform-title" tabindex="-1">按项目选平台</h2>
        <div class="monetization-share__pair">
          <article class="monetization-share__panel monetization-share__platform--xiaohongshu">
            <header>${glyph('draft')}<h3>小红书</h3></header>
            <p class="monetization-share__trait">短平快的单个项目</p>
            <p>功能明确、交互简单，别人看一眼就知道怎么用。</p>
          </article>
          <article class="monetization-share__panel monetization-share__platform--bilibili">
            <header>${glyph('cabinet')}<h3>B 站</h3></header>
            <p class="monetization-share__trait">适合长期运营的垂直项目</p>
            <p>聚焦细分领域，有专业深度，也能持续更新。</p>
          </article>
        </div>
      </section>

      <section class="monetization-share__slide" data-share-slide aria-labelledby="share-income-title" hidden>
        <header>
          <h2 id="share-income-title" tabindex="-1">我的变现方式</h2>
          <p class="monetization-share__lead">以我的体验，B 站用户更愿意付费，商业模式也更成熟。</p>
        </header>
        <dl class="monetization-share__pair monetization-share__income">
          <div class="monetization-share__panel">
            <dt>${glyph('review')}打赏</dt>
            <dd>
              <strong>100+</strong>
              <p>分享开源项目时收到的打赏。</p>
            </dd>
          </div>
          <div class="monetization-share__panel">
            <dt>${glyph('inbox')}网盘合作</dt>
            <dd>
              <strong>100+</strong>
              <p>我把开源项目放在 Git 和百度网盘上，后来有推广方联系我。有人通过我的链接保存文件、开通会员或注册新用户，我就按合作规则获得收益。</p>
            </dd>
          </div>
        </dl>
      </section>

    </div>

    <nav class="monetization-share__pager" aria-label="翻页">
      <button type="button" data-share-previous disabled><span aria-hidden="true">‹</span> 上一页</button>
      <output data-share-page aria-live="polite" aria-atomic="true"></output>
      <button type="button" data-share-next>下一页 <span aria-hidden="true">›</span></button>
    </nav>
  </div>`;

export function openMonetizationShare(createWindow) {
  const state = createWindow({
    key: 'monetization-share',
    title: '变现分享',
    code: 'PALIS',
    className: 'monetization-share-window',
    icon: ICON_PATH,
    body: shareMarkup,
  });

  if (state.dispose) return state;

  const controller = new AbortController();
  const options = { signal: controller.signal };
  const frame = state.windowElement;
  const stage = frame.querySelector('.monetization-share__stage');
  const slides = [...stage.querySelectorAll('[data-share-slide]')];
  const previous = frame.querySelector('[data-share-previous]');
  const next = frame.querySelector('[data-share-next]');
  const page = frame.querySelector('[data-share-page]');
  let index = 0;

  const showSlide = (target) => {
    if (target === index || target < 0 || target >= slides.length) return;
    const active = frame.ownerDocument.activeElement;
    const wasInSlide = slides[index].contains(active);
    slides[index].hidden = true;
    index = target;
    slides[index].hidden = false;
    stage.scrollTop = 0;
    previous.disabled = index === 0;
    next.disabled = index === slides.length - 1;
    page.textContent = `${index + 1} / ${slides.length}`;
    if (wasInSlide || (active === previous && previous.disabled) || (active === next && next.disabled)) {
      slides[index].querySelector('h2').focus({ preventScroll: true });
    }
  };

  page.textContent = `1 / ${slides.length}`;
  previous.addEventListener('click', () => showSlide(index - 1), options);
  next.addEventListener('click', () => showSlide(index + 1), options);
  frame.querySelectorAll('[data-share-jump]').forEach((button) => {
    button.addEventListener('click', () => showSlide(Number(button.dataset.shareJump)), options);
  });
  frame.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    showSlide(index + direction);
  }, options);

  state.dispose = () => controller.abort();
  return state;
}
