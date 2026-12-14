(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const listen = (el, event, handler, options) => el.addEventListener(event, handler, options);
  const intercept = e => !e.defaultPrevented && !e.button && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const isEnglish = () => /^\/en(\/|$)/.test(location.pathname);
  const lang = () => isEnglish() ? 'en' : 'ja';
  const local = (ja, en) => isEnglish() ? en : ja;
  const artist = 'https://yusukegono.com';
  const route = (slug = '', locale = lang()) =>
    (locale === 'en' ? '/en/' : '/') + (slug ? 'works/' + slug + '/' : '');
  const email = $('.mail').href;
  const catalog = $('#catalog');
  const works = all('.work', catalog);
  const find = slug => works.find(item => item.dataset.work === slug);
  const titleOf = item => $('h3 [lang="' + lang() + '"]', item).textContent;
  let returnLocale;
  const currentWork = () => find(location.pathname.match(/\/works\/([\w-]+)(?:\/index\.html|\/)?$/)?.[1]);
  const step = (items, current, delta) => items[(items.indexOf(current) + delta + items.length) % items.length];
  const dialog = $('#viewer');
  const film = $('#film');
  const sceneFor = item => $('[data-scene][data-work="' + item.dataset.work + '"]');

  // The mobile menu is still ordinary in-page navigation.
  const header = $('header');
  const menu = $('#menu');
  const nav = $('#navigation');
  const sections = all('a[href^="#"]', nav).map(link => ({link, section: $(link.hash)}));
  function setMenu(open) {
    header.classList.toggle('expanded', open);
    menu.setAttribute('aria-expanded', String(open));
    if (open) $('a', nav).focus({preventScroll: true});
  }
  listen(menu, 'click', () => setMenu(!header.classList.contains('expanded')));
  listen(header, 'click', e => { if (e.target.closest('a')) setMenu(false); });
  listen(header, 'focusout', e => {
    if (e.relatedTarget && !header.contains(e.relatedTarget)) setMenu(false);
  });
  listen(document, 'keydown', e => {
    if (e.key === 'Escape' && header.classList.contains('expanded')) {
      setMenu(false);
      menu.focus();
    }
  });
  function updateHeader() {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    const active = atEnd ? sections.at(-1) : sections.filter(({section}) =>
      section.getBoundingClientRect().top < Math.max(header.offsetHeight + 10, innerHeight * .33)
    ).at(-1);
    header.classList.toggle('scrolled', scrollY > 5);
    header.classList.toggle('beyond', $('#name').getBoundingClientRect().bottom < header.offsetHeight);
    sections.forEach(pair => {
      if (pair === active) pair.link.setAttribute('aria-current', 'location');
      else pair.link.removeAttribute('aria-current');
    });
  }
  listen(window, 'scroll', updateHeader, {passive: true});
  listen(window, 'resize', () => {
    if (innerWidth > 820) setMenu(false);
    updateHeader();
  });

  // Keyboard and touch share the same ordering as the displayed images.
  function swipe(el, change) {
    let start;
    listen(el, 'touchstart', event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, {passive: true});
    listen(el, 'touchend', event => {
      if (!start || event.touches.length) return;
      const dx = event.changedTouches[0].clientX - start.clientX;
      const dy = event.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4)) change(dx < 0 ? 1 : -1);
    }, {passive: true});
  }

  const feature = $('#featured');
  const thumbnails = all('[data-feature]');
  const heroImg = $('img', feature);
  function featureWork(slug, animate = false) {
    const item = find(slug);
    const image = $('img', item);
    feature.dataset.work = slug;
    feature.href = route(slug);
    heroImg.srcset = image.srcset;
    heroImg.src = image.src;
    heroImg.alt = image.alt;
    const label = $('.caption > span', feature);
    label.replaceChildren(...all('h3 span', item).map(span => span.cloneNode(true)));
    thumbnails.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.feature === slug)));
    if (animate && !reduced.matches) heroImg.animate([{opacity: .62}, {opacity: 1}], {duration: 320});
  }
  function advanceCover(delta, focus) {
    const next = step(thumbnails, thumbnails.find(btn => btn.dataset.feature === feature.dataset.work), delta);
    featureWork(next.dataset.feature, true);
    if (focus) next.focus({preventScroll: true});
  }
  thumbnails.forEach(btn => listen(btn, 'click', () => featureWork(btn.dataset.feature, true)));
  swipe(feature, delta => advanceCover(delta));
  listen($('.hero'), 'keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      advanceCover(e.key === 'ArrowLeft' ? -1 : 1, e.target.matches('[data-feature]'));
    }
  });
  const modes = all('[data-view]');
  modes.forEach(btn => listen(btn, 'click', () => {
    catalog.classList.toggle('list', btn.dataset.view === 'list');
    modes.forEach(mode => mode.setAttribute('aria-pressed', String(mode === btn)));
  }));

  // Language changes keep the current section and, if open, the same work.
  const description = $('meta[name=description]');
  description.dataset.ja ??= description.content;
  const translated = all('[data-en]').filter(el => el.hasAttribute('aria-label') || el.matches('img, .subjects a'));
  for (const el of translated) {
    el.dataset.ja ??= el.matches('a') ? new URL(el.href).searchParams.get('subject')
      : el.matches('img') ? el.alt : el.getAttribute('aria-label');
  }
  function translate() {
    document.documentElement.lang = lang();
    for (const el of translated) {
      const value = el.dataset[lang()];
      if (el.matches('a')) el.href = email + '?subject=' + encodeURIComponent(value);
      else if (el.matches('img')) el.alt = value;
      else el.setAttribute('aria-label', value);
    }
    for (const item of works) item.href = route(item.dataset.work);
    featureWork(feature.dataset.work);
  }
  function updateMetadata(item) {
    const slug = item?.dataset.work || '';
    const page = artist + route(slug);
    const name = item ? titleOf(item) : '';
    const year = item ? $('time',item).textContent : '';
    const title = item
      ? local(name + '｜後野祐介（Yusuke Gono）', name + ' | Yusuke Gono (後野祐介)')
      : local('後野祐介（Yusuke Gono）｜デジタルアーティスト','Yusuke Gono (後野祐介) | Digital Artist');
    const summary = item
      ? local('後野祐介のデジタルペインティング《' + name + '》（' + year + '年）。' + (item.dataset.captionJa || ''),
        '“' + name + '” (' + year + '), a digital painting by Yusuke Gono. ' + (item.dataset.captionEn || ''))
      : description.dataset[lang()];
    const image = item ? $('img', item) : null;
    document.title = title;
    description.content = summary;
    $('link[rel="canonical"]').href = page;
    for (const link of all('link[hreflang]')) link.href = artist + route(slug, link.hreflang);
    for (const link of all('[data-lang]')) {
      link.href = route(slug, link.dataset.lang);
      if (link.dataset.lang === lang()) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const meta = {
      'og:url': page, 'og:type': item ? 'article' : 'website',
      'og:locale': local('ja_JP', 'en_US'), 'og:locale:alternate': local('en_US', 'ja_JP'),
      'og:image:width': '1200', 'og:image:height': image?.getAttribute('height') || '630'
    };
    for (const ns of ['og', 'twitter']) {
      meta[ns + ':title'] = title;
      meta[ns + ':description'] = summary;
      meta[ns + ':image'] = artist + (slug ? '/img/art/' + slug + '-1200.jpg' : '/img/og.jpg');
      meta[ns + ':image:alt'] = image?.alt || $('img', find('meeting')).alt;
    }
    for (const tag of all('meta[property],meta[name^="twitter"]')) {
      const prop = tag.getAttribute('property') || tag.name;
      if (meta[prop]) tag.content = meta[prop];
    }
  }
  for (const link of all('[data-lang]')) listen(link, 'click', e => {
    if (!intercept(e)) return;
    e.preventDefault();
    if (lang() === link.dataset.lang) return;
    const section = sections.filter(({section}) => section.getBoundingClientRect().top <= header.offsetHeight + 10).at(-1)?.section;
    const offset = section?.getBoundingClientRect().top;
    if (dialog.open && history.state?.fromGallery) returnLocale = link.dataset.lang;
    history.replaceState(history.state, '', link.pathname + location.search + location.hash);
    translate();
    renderRoute();
    if (section && !dialog.open) scrollBy({top: section.getBoundingClientRect().top - offset, behavior: 'instant'});
  });

  // A dialog is one history entry. Moving to another painting replaces it,
  // so Back always returns to the gallery or the original referring page.
  const canvas = $('.canvas', dialog);
  const picture = $('img', canvas);
  const zoom = $('#zoom');
  const scene = $('#scene');
  const title = $('#title');
  const inquiry = $('#inquire');
  function magnify(on, point) {
    const box = picture.getBoundingClientRect();
    const x = point ? (point.clientX - box.left) / box.width : .5;
    const y = point ? (point.clientY - box.top) / box.height : .5;
    canvas.classList.toggle('zoom', on);
    zoom.setAttribute('aria-pressed', String(on));
    zoom.setAttribute('aria-label', on ? local('全体を表示','Fit to screen') : local('拡大','Zoom in'));
    $('#zoom span[lang=ja]').textContent = on ? '全体表示' : '拡大';
    $('#zoom span[lang=en]').textContent = on ? 'Fit' : 'Zoom';
    picture.style.width = on ? Math.round(Math.max(box.width * 2, canvas.clientWidth * 1.5)) + 'px' : '';
    canvas.scrollLeft = on ? picture.offsetWidth * x - canvas.clientWidth / 2 : 0;
    canvas.scrollTop = on ? picture.offsetHeight * y - canvas.clientHeight / 2 : 0;
  }
  function showWork(item) {
    const slug = item.dataset.work;
    const sceneLink = sceneFor(item);
    const atHome = sceneLink && history.state?.atHome;
    const image = atHome ? $('img',sceneLink) : $('img',item);
    const name = titleOf(item);
    const year = $('time',item).textContent;
    magnify(false);
    picture.src = atHome ? sceneLink.href : '/img/art/' + slug + '-2400.jpg';
    picture.alt = atHome ? image.alt : local(item.dataset.captionJa, item.dataset.captionEn) || image.alt;
    title.textContent = name;
    $('.legend time').textContent = year;
    $('#position').textContent = (works.indexOf(item) + 1) + ' / ' + works.length;
    scene.hidden = !sceneLink;
    scene.textContent = atHome ? local('作品を見る','See painting') : local('暮らしの中で見る','See at home');
    inquiry.href = email + '?subject=' + encodeURIComponent(local('作品《' + name + '》について','Inquiry about “' + name + '”'))
      + '&body=' + encodeURIComponent(name + ' (' + year + ')\n' + artist + route(slug) + '\n\n');
    if (!dialog.open) {
      pauseMedia();
      dialog.showModal();
      $('#standalone')?.remove();
    }
  }
  function renderRoute() {
    const item = currentWork();
    updateMetadata(item);
    if (item && typeof dialog.showModal === 'function') showWork(item);
    else if (dialog.open) dialog.close();
    updateHeader();
  }
  function move(delta) {
    const item = step(works, currentWork(), delta);
    history.replaceState({...history.state, atHome:false}, '', route(item.dataset.work));
    renderRoute();
  }
  function close() {
    if (history.state?.fromGallery) {
      history.back();
    } else {
      history.replaceState(null, '', route() + '#works');
      renderRoute();
      $('#works').scrollIntoView({behavior: 'instant'});
    }
  }
  listen(window, 'popstate', () => {
    if (returnLocale && !currentWork()) {
      history.replaceState(history.state, '', route('', returnLocale) + location.search + location.hash);
      returnLocale = null;
    }
    if (lang() !== document.documentElement.lang) translate();
    renderRoute();
  });
  for (const link of all('a[data-work]')) listen(link, 'click', e => {
    if (!intercept(e) || typeof dialog.showModal !== 'function') return;
    e.preventDefault();
    history.pushState({fromGallery:true, atHome:!!link.dataset.scene}, '', route(link.dataset.work));
    renderRoute();
  });
  listen(scene, 'click', () => {
    history.replaceState({...history.state, atHome:!history.state?.atHome}, '', location.href);
    showWork(currentWork());
  });
  listen($('#close'), 'click', close);
  listen(dialog, 'cancel', e => {
    e.preventDefault();
    if (canvas.classList.contains('zoom')) magnify(false);
    else close();
  });
  listen($('#prev'), 'click', () => move(-1));
  listen($('#next'), 'click', () => move(1));
  listen(dialog, 'keydown', e => {
    if (canvas.classList.contains('zoom') || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowRight') move(1);
    if (e.key === 'ArrowLeft') move(-1);
  });
  swipe(canvas, delta => { if (!canvas.classList.contains('zoom')) move(delta); });
  listen(zoom, 'click', () => magnify(!canvas.classList.contains('zoom')));
  listen(canvas, 'click', e => {
    if (e.target === picture) magnify(!canvas.classList.contains('zoom'), e);
    else close();
  });
  listen(canvas, 'keydown', e => {
    if (e.key === 'Enter') magnify(!canvas.classList.contains('zoom'));
  });

  async function share(button, native) {
    const url = $('link[rel=canonical]').href;
    if (native && navigator.share) {
      try { await navigator.share({title:document.title, url}); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      const label = $('[lang="' + lang() + '"]',button);
      const original = label.textContent;
      button.disabled = true;
      label.textContent = local('コピーしました','Copied');
      button.classList.add('feedback');
      setTimeout(() => {
        button.disabled = false;
        label.textContent = original;
        button.classList.remove('feedback');
      }, 1800);
    } catch {
      prompt(local('リンクをコピーしてください','Copy this link'), url);
    }
  }
  listen($('#copy'), 'click', e => share(e.currentTarget, false));
  listen($('#share'), 'click', e => share(e.currentTarget, true));

  // Never let a pending hover preview start underneath the film.
  const frame = $('.frame');
  const preview = $('#preview');
  const play = $('#play');
  let timer;
  function stopPreview() {
    clearTimeout(timer);
    preview.pause();
    frame.classList.remove('preview');
  }
  function pauseMedia() {
    stopPreview();
    film.pause();
  }
  listen(frame, 'pointerenter', () => {
    if (reduced.matches || !matchMedia('(hover:hover) and (pointer:fine)').matches || frame.classList.contains('playing')) return;
    timer = setTimeout(() => {
      if (!preview.src) preview.src = '/media/preview-960.mp4?v=4';
      preview.play().then(() => {
        if (!preview.paused && !frame.classList.contains('playing')) frame.classList.add('preview');
      }).catch(() => {});
    }, 380);
  });
  listen(frame, 'pointerleave', stopPreview);
  listen(play, 'click', () => {
    stopPreview();
    frame.classList.add('playing');
    film.controls = true;
    film.focus({preventScroll:true});
    film.play().catch(() => { if (film.error) frame.classList.remove('playing'); });
  });
  listen(film, 'play', () => { stopPreview(); frame.classList.add('playing'); });
  listen(film, 'ended', () => {
    frame.classList.remove('playing');
    if (film === document.activeElement) play.focus({preventScroll:true});
  });
  listen(document, 'visibilitychange', () => { if (document.hidden) pauseMedia(); });
  listen(window, 'pagehide', pauseMedia);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting && !document.fullscreenElement && !document.pictureInPictureElement) pauseMedia();
    }).observe(frame);
  }
  translate();
  renderRoute();
})();
