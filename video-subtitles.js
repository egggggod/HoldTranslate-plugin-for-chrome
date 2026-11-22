(() => {
  const modules = globalThis.__HOLD_TRANSLATE_MODULES__ ||= {};

  modules.createVideoSubtitles = function ({ config, subtitles }) {
    const capsuleSelector = '.holdtranslate-video-subtitle-capsule';
    const captionSelector = 'div[aria-label="Captions"], [data-testid="caption"]';
    const playerSelector = '[data-testid="videoPlayer"], [data-testid="videoComponent"]';
    const videos = new Map();
    const xObservers = new Map();
    const positionedParents = new Map();
    let controller = null;
    let bodyObserver = null;
    let scanQueued = false;

    function isActive() {
      return controller && !controller.signal.aborted && config.videoSubtitlesEnabled;
    }

    function settingsKey() {
      return JSON.stringify([config.sourceLang, config.targetLang, config.translateService]);
    }

    function isOwned(node) {
      return Boolean(node && (node.nodeType === 1 ? node : node.parentElement)?.closest(capsuleSelector));
    }

    function isOwnMutation(record) {
      if (isOwned(record.target)) return true;
      const changedNodes = [...record.addedNodes, ...record.removedNodes];
      return record.type === 'childList' && changedNodes.length > 0 && changedNodes.every(isOwned);
    }

    const normalize = text => (text || '').replace(/\s+/g, ' ').trim();

    function setStyle(element, name, value) {
      if (element.style.getPropertyValue(name) !== value ||
          element.style.getPropertyPriority(name) !== 'important') {
        element.style.setProperty(name, value, 'important');
      }
    }

    function restoreNativeCaption(state) {
      if (state.hiddenNativeCaption) {
        delete state.hiddenNativeCaption.dataset.holdtranslateNativeHidden;
        state.hiddenNativeCaption = null;
      }
      if (state.hiddenNativeCueVideo) {
        delete state.hiddenNativeCueVideo.dataset.holdtranslateHideNativeCue;
        state.hiddenNativeCueVideo = null;
      }
    }

    function hideNativeCaption(state) {
      if (state.source instanceof Element) {
        if (state.hiddenNativeCaption && state.hiddenNativeCaption !== state.source) {
          delete state.hiddenNativeCaption.dataset.holdtranslateNativeHidden;
        }
        if (state.hiddenNativeCueVideo) {
          delete state.hiddenNativeCueVideo.dataset.holdtranslateHideNativeCue;
          state.hiddenNativeCueVideo = null;
        }
        state.source.dataset.holdtranslateNativeHidden = 'true';
        state.hiddenNativeCaption = state.source;
      } else {
        if (state.hiddenNativeCaption) {
          delete state.hiddenNativeCaption.dataset.holdtranslateNativeHidden;
          state.hiddenNativeCaption = null;
        }
        state.video.dataset.holdtranslateHideNativeCue = 'true';
        state.hiddenNativeCueVideo = state.video;
      }
    }

    function formatTranslation(text, originalEl, sourceText) {
      const clean = normalize(text);
      if (!clean || clean.length <= 18) return clean;
      let multiline = Boolean(sourceText && sourceText.includes('\n'));
      if (!multiline && originalEl && originalEl.isConnected) {
        const style = getComputedStyle(originalEl);
        const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.35 || 22;
        if (originalEl.clientHeight > lineHeight * 1.45) multiline = true;
      }
      if (!multiline && clean.length < 28) return clean;
      if (clean.length > 45) {
        const third1 = clean.length / 3;
        const third2 = (clean.length * 2) / 3;
        let split1 = Math.round(third1);
        let split2 = Math.round(third2);
        let d1 = Infinity;
        let d2 = Infinity;
        for (const match of clean.matchAll(/[，、；： ,;]/g)) {
          if (match.index >= clean.length * 0.18 && match.index <= clean.length * 0.48) {
            if (Math.abs(match.index - third1) < d1) {
              split1 = match.index + 1;
              d1 = Math.abs(match.index - third1);
            }
          } else if (match.index >= clean.length * 0.52 && match.index <= clean.length * 0.82) {
            if (Math.abs(match.index - third2) < d2) {
              split2 = match.index + 1;
              d2 = Math.abs(match.index - third2);
            }
          }
        }
        if (split2 > split1) {
          return clean.slice(0, split1).trim() + '\n' +
                 clean.slice(split1, split2).trim() + '\n' +
                 clean.slice(split2).trim();
        }
      }
      const midpoint = clean.length / 2;
      let split = Math.round(midpoint);
      let distance = Infinity;
      for (const match of clean.matchAll(/[，、；： ,;]/g)) {
        if (match.index < clean.length * 0.28 || match.index > clean.length * 0.72) continue;
        if (Math.abs(match.index - midpoint) < distance) {
          split = match.index + 1;
          distance = Math.abs(match.index - midpoint);
        }
      }
      return clean.slice(0, split).trim() + '\n' + clean.slice(split).trim();
    }

    function applyTypography(state) {
      if (!state.capsule || !state.capsuleParent?.isConnected) return;
      const rect = state.capsuleParent.getBoundingClientRect();
      if (!rect?.width) return;
      const fontSize = Math.round(Math.max(13, Math.min(32, rect.width * 0.022)));
      const value = fontSize + 'px';
      if (state.capsule.style.getPropertyValue('--holdtranslate-sub-font-size') !== value) {
        state.capsule.style.setProperty('--holdtranslate-sub-font-size', value);
      }
    }

    function applyCapsulePosition(state) {
      const capsule = state.capsule;
      const player = state.capsuleParent;
      if (!capsule || !player?.isConnected) return;
      const pos = config.videoSubtitlePos;
      if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
        const playerRect = player.getBoundingClientRect();
        if (!playerRect?.width || !playerRect.height) return;
        const capsuleRect = capsule.getBoundingClientRect();
        const horizontalMargin = Math.min(playerRect.width / 2, capsuleRect.width / 2 + 8);
        const topMargin = Math.min(playerRect.height / 2, capsuleRect.height / 2 + 8);
        const bottomMargin = Math.min(playerRect.height / 2, capsuleRect.height / 2 + 8);
        const centerX = Math.max(horizontalMargin, Math.min(playerRect.width - horizontalMargin, playerRect.width * pos.x / 100));
        const centerY = Math.max(topMargin, Math.min(playerRect.height - bottomMargin, playerRect.height * pos.y / 100));
        const parent = capsule.offsetParent || player;
        const parentRect = parent.getBoundingClientRect();
        const scaleX = parent.offsetWidth ? parentRect.width / parent.offsetWidth : 1;
        const scaleY = parent.offsetHeight ? parentRect.height / parent.offsetHeight : 1;
        if (!scaleX || !scaleY) return;
        const left = (playerRect.left + centerX - parentRect.left) / scaleX - parent.clientLeft + parent.scrollLeft;
        const top = (playerRect.top + centerY - parentRect.top) / scaleY - parent.clientTop + parent.scrollTop;
        capsule.dataset.customPos = 'true';
        setStyle(capsule, 'left', left + 'px');
        setStyle(capsule, 'top', top + 'px');
        setStyle(capsule, 'bottom', 'auto');
        setStyle(capsule, 'transform', 'translate(-50%, -50%)');
      } else if (capsule.dataset.customPos === 'true') {
        delete capsule.dataset.customPos;
        capsule.style.removeProperty('left');
        capsule.style.removeProperty('top');
        capsule.style.removeProperty('bottom');
        capsule.style.removeProperty('transform');
      }
    }

    function setupCapsuleDrag(state) {
      const capsule = state.capsule;
      if (!capsule || state.dragDispose) return;
      const dragController = new AbortController();
      const options = { signal: dragController.signal, capture: true };
      capsule.dataset.holdtranslateDraggable = 'true';
      let drag = null;
      let suppressedClick = null;

      const savePosition = () => {
        try {
          chrome.storage.sync.set({ videoSubtitlePos: config.videoSubtitlePos }, () => { void chrome.runtime.lastError; });
        } catch (error) {}
      };
      const finishDrag = (event, save) => {
        if (!drag || (event && event.pointerId !== drag.pointerId)) return;
        const previous = drag;
        drag = null;
        previous.controller.abort();
        if (!previous.started) return;
        try { capsule.releasePointerCapture(previous.pointerId); } catch (error) {}
        if (save) {
          suppressedClick = { pointerId: previous.pointerId, player: previous.player, until: Date.now() + 500 };
          savePosition();
        } else {
          config.videoSubtitlePos = previous.position;
          applyCapsulePosition(state);
        }
      };
      window.addEventListener('pointerdown', () => { suppressedClick = null; }, options);
      const suppressDragClick = event => {
        if (!suppressedClick || Date.now() > suppressedClick.until || event.detail === 0) return;
        if (event.pointerId !== undefined && event.pointerId !== suppressedClick.pointerId) return;
        if (!suppressedClick.player.contains(event.target)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      window.addEventListener('click', suppressDragClick, options);
      window.addEventListener('dblclick', suppressDragClick, options);
      const isSubtitleTarget = target =>
        target instanceof Element && target.closest('.holdtranslate-sub-original, .holdtranslate-sub-translated');
      capsule.addEventListener('mousedown', event => {
        if (event.button !== 0 || !isSubtitleTarget(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
      }, options);
      capsule.addEventListener('dragstart', event => {
        if (!isSubtitleTarget(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
      }, options);
      capsule.addEventListener('pointerdown', event => {
        if (event.button !== 0 || drag) return;
        if (!isSubtitleTarget(event.target) || !capsule.isConnected) return;
        const player = state.capsuleParent;
        const playerRect = player?.getBoundingClientRect();
        if (!playerRect?.width || !playerRect.height) return;
        event.stopPropagation();
        const capsuleRect = capsule.getBoundingClientRect();
        drag = {
          controller: new AbortController(), pointerId: event.pointerId, player,
          position: config.videoSubtitlePos, started: false, startX: event.clientX, startY: event.clientY,
          offsetX: event.clientX - capsuleRect.left - capsuleRect.width / 2,
          offsetY: event.clientY - capsuleRect.top - capsuleRect.height / 2
        };
        const dragOptions = { signal: drag.controller.signal, capture: true };
        window.addEventListener('pointermove', move => {
          if (!drag || move.pointerId !== drag.pointerId) return;
          if (!capsule.isConnected) {
            finishDrag(null, false);
            return;
          }
          if (!drag.started) {
            if (Math.hypot(move.clientX - drag.startX, move.clientY - drag.startY) <= 6) return;
            drag.started = true;
            try { capsule.setPointerCapture(move.pointerId); } catch (error) {}
          }
          move.preventDefault();
          move.stopPropagation();
          const bounds = drag.player.getBoundingClientRect();
          if (!bounds.width || !bounds.height) return;
          config.videoSubtitlePos = {
            x: Math.max(0, Math.min(100, (move.clientX - drag.offsetX - bounds.left) / bounds.width * 100)),
            y: Math.max(0, Math.min(100, (move.clientY - drag.offsetY - bounds.top) / bounds.height * 100))
          };
          applyCapsulePosition(state);
        }, dragOptions);
        window.addEventListener('pointerup', up => {
          if (up.pointerId !== drag?.pointerId) return;
          if (drag.started) {
            up.preventDefault();
            up.stopPropagation();
          }
          finishDrag(up, true);
        }, dragOptions);
        window.addEventListener('pointercancel', cancel => finishDrag(cancel, false), dragOptions);
        window.addEventListener('blur', () => finishDrag(null, false), dragOptions);
      }, options);
      capsule.addEventListener('lostpointercapture', event => finishDrag(event, false), options);
      state.dragDispose = () => {
        finishDrag(null, false);
        dragController.abort();
        delete capsule.dataset.holdtranslateDraggable;
        state.dragDispose = null;
      };
    }

    function releaseParent(state) {
      const parent = state.capsuleParent;
      const position = positionedParents.get(parent);
      if (!position) return;
      position.states.delete(state);
      if (position.states.size) return;
      if (parent.style.getPropertyValue('position') === 'relative' &&
          parent.style.getPropertyPriority('position') === position.appliedPriority) {
        if (position.value) parent.style.setProperty('position', position.value, position.priority);
        else parent.style.removeProperty('position');
      }
      positionedParents.delete(parent);
    }

    function removeCapsule(state) {
      state.dragDispose?.();
      state.resizeObserver?.disconnect();
      state.resizeObserver = null;
      restoreNativeCaption(state);
      releaseParent(state);
      state.capsule?.remove();
      state.capsule = null;
      state.capsuleParent = null;
      state.original = null;
      state.translated = null;
    }

    function clearSnapshot(state) {
      state.revision += 1;
      state.text = '';
      state.translation = '';
      state.source = null;
      state.parent = null;
      state.settings = '';
      state.media = '';
      removeCapsule(state);
    }

    function createCapsule(state) {
      const parent = state.parent;
      let position = positionedParents.get(parent);
      if (!position && getComputedStyle(parent).position === 'static') {
        position = {
          value: parent.style.getPropertyValue('position'),
          priority: parent.style.getPropertyPriority('position'),
          appliedPriority: parent.style.getPropertyPriority('position'),
          states: new Set()
        };
        positionedParents.set(parent, position);
        parent.style.setProperty('position', 'relative', position.appliedPriority);
      }
      if (position) position.states.add(state);
      state.capsuleParent = parent;
      state.capsule = document.createElement('div');
      state.capsule.className = 'holdtranslate-video-subtitle-capsule';
      state.original = document.createElement('div');
      state.original.className = 'holdtranslate-sub-original';
      state.translated = document.createElement('div');
      state.translated.className = 'holdtranslate-sub-translated';
      state.translated.dataset.empty = 'true';
      state.capsule.append(state.original, state.translated);
      parent.appendChild(state.capsule);
      setupCapsuleDrag(state);
      if (typeof ResizeObserver !== 'undefined') {
        state.resizeObserver = new ResizeObserver(() => {
          applyTypography(state);
          applyCapsulePosition(state);
        });
        state.resizeObserver.observe(parent);
      }
    }

    function render(state) {
      if (!isActive() || !state.video.isConnected || !state.parent?.isConnected ||
          !state.text || (config.subtitleMode === 'monolingual' && !state.translation)) {
        removeCapsule(state);
        return;
      }
      if (state.capsule && state.capsule.parentElement !== state.parent) removeCapsule(state);
      if (!state.capsule) createCapsule(state);
      hideNativeCaption(state);
      if (state.original.textContent !== state.text) state.original.textContent = state.text;
      const formatted = state.translation ? formatTranslation(state.translation, state.original, state.text) : '';
      if (state.translated.textContent !== formatted) {
        state.translated.textContent = formatted;
      }
      state.translated.dataset.empty = formatted ? 'false' : 'true';
      state.capsule.dataset.originalText = state.text;
      setStyle(state.capsule, 'display', 'flex');
      setStyle(state.original, 'display', config.subtitleMode === 'monolingual' ? 'none' : 'inline-block');
      setStyle(state.translated, 'display', formatted ? '-webkit-box' : 'none');
      setStyle(state.translated, 'color', config.textColor || '');
      applyTypography(state);
      applyCapsulePosition(state);
    }

    function findXPlayer(video) {
      return video.closest(playerSelector) ||
        (/(^|\.)(x|twitter)\.com$/.test(location.hostname) ? video.closest('.css-175oi2r') : null);
    }

    function isCaptionVisible(caption, parent) {
      for (let element = caption; element; element = element.parentElement) {
        if (element.hidden || element.getAttribute('aria-hidden') === 'true') return false;
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
          return false;
        }
        if (element === parent) break;
      }
      return true;
    }

    function readSnapshot(state) {
      const video = state.video;
      const parent = state.xPlayer || video.parentElement;
      const media = video.currentSrc || video.getAttribute('src') || '';
      if (!video.isConnected || !parent?.isConnected || video.seeking || video.ended) {
        return { text: '', source: null, parent, media };
      }
      const caption = state.xPlayer?.querySelector(captionSelector);
      if (caption && !isOwned(caption)) {
        const text = isCaptionVisible(caption, parent) ? caption.textContent.trim() : '';
        return { text, source: caption, parent, media };
      }
      const cueTexts = [];
      let source = null;
      for (const track of Array.from(video.textTracks || [])) {
        if (track.mode !== 'showing' ||
            (track.kind && track.kind !== 'captions' && track.kind !== 'subtitles')) continue;
        if (!source) source = track;
        for (const cue of Array.from(track.activeCues || [])) {
          if (typeof cue.text === 'string') cueTexts.push(cue.text);
        }
      }
      const text = cueTexts.join(' ').replace(/<[^>]+>/g, '').trim();
      return { text, source, parent, media };
    }

    function update(state) {
      if (!isActive()) return;
      const snapshot = readSnapshot(state);
      if (!snapshot.text) {
        clearSnapshot(state);
        return;
      }
      const currentSettings = settingsKey();
      if (state.text === snapshot.text && state.source === snapshot.source &&
          state.parent === snapshot.parent && state.media === snapshot.media &&
          state.settings === currentSettings) {
        render(state);
        return;
      }
      clearSnapshot(state);
      Object.assign(state, snapshot, { settings: currentSettings });
      const revision = state.revision;
      const requestController = controller;
      const isCurrent = () => {
        if (!isActive() || requestController.signal.aborted ||
            revision !== state.revision ||
            videos.get(state.video) !== state || currentSettings !== settingsKey()) return false;
        const visible = readSnapshot(state);
        return visible.text === snapshot.text && visible.source === snapshot.source &&
          visible.parent === snapshot.parent && visible.media === snapshot.media;
      };
      const onResult = translatedText => {
        if (!isCurrent()) return;
        state.translation = typeof translatedText === 'string' ? translatedText.trim() : '';
        render(state);
      };
      const cached = subtitles.getCached(snapshot.text);
      if (typeof cached === 'string') {
        state.translation = cached.trim();
        render(state);
        return;
      }
      render(state);
      try {
        subtitles.translate(snapshot.text, onResult, () => {
          if (isCurrent()) render(state);
        });
      } catch {
        if (isCurrent()) render(state);
      }
    }

    function detachXPlayer(state) {
      const entry = xObservers.get(state.xPlayer);
      if (entry) {
        entry.states.delete(state);
        if (!entry.states.size) {
          entry.observer.disconnect();
          xObservers.delete(state.xPlayer);
        }
      }
      state.xPlayer = null;
    }

    function attachXPlayer(state) {
      const player = findXPlayer(state.video);
      if (player === state.xPlayer) return;
      detachXPlayer(state);
      clearSnapshot(state);
      state.xPlayer = player;
      if (!player) return;
      let entry = xObservers.get(player);
      if (!entry) {
        entry = { states: new Set(), observer: null };
        entry.observer = new MutationObserver(records => {
          if (!isActive() || records.every(isOwnMutation)) return;
          if (!player.isConnected) {
            queueScan();
            return;
          }
          for (const currentState of entry.states) update(currentState);
        });
        entry.observer.observe(player, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ['aria-label', 'data-testid', 'aria-hidden', 'hidden', 'style', 'class']
        });
        xObservers.set(player, entry);
      }
      entry.states.add(state);
    }

    function syncTracks(state) {
      const currentTracks = new Set(Array.from(state.video.textTracks || []));
      for (const [track, trackController] of state.tracks) {
        if (currentTracks.has(track)) continue;
        trackController.abort();
        state.tracks.delete(track);
      }
      for (const track of currentTracks) {
        if (state.tracks.has(track)) continue;
        const trackController = new AbortController();
        track.addEventListener('cuechange', () => update(state), { signal: trackController.signal });
        state.tracks.set(track, trackController);
      }
    }

    function attachVideo(video) {
      const state = {
        video,
        controller: new AbortController(),
        tracks: new Map(),
        xPlayer: null,
        capsule: null,
        revision: 0
      };
      videos.set(video, state);
      clearSnapshot(state);
      const options = { signal: state.controller.signal };
      const sync = () => {
        if (!isActive()) return;
        syncTracks(state);
        update(state);
      };
      for (const eventName of ['loadedmetadata', 'loadeddata', 'seeked', 'timeupdate', 'play']) {
        video.addEventListener(eventName, sync, options);
      }
      for (const eventName of ['emptied', 'loadstart', 'seeking', 'ended']) {
        video.addEventListener(eventName, () => clearSnapshot(state), options);
      }
      if (video.textTracks) {
        for (const eventName of ['addtrack', 'removetrack', 'change']) {
          video.textTracks.addEventListener(eventName, sync, options);
        }
      }
      return state;
    }

    function detachVideo(state) {
      state.controller.abort();
      for (const trackController of state.tracks.values()) trackController.abort();
      state.tracks.clear();
      detachXPlayer(state);
      clearSnapshot(state);
      videos.delete(state.video);
    }

    function scan() {
      if (!isActive()) return;
      const currentVideos = new Set(document.querySelectorAll('video'));
      for (const [video, state] of videos) {
        if (!currentVideos.has(video)) detachVideo(state);
      }
      for (const video of currentVideos) {
        const state = videos.get(video) || attachVideo(video);
        attachXPlayer(state);
        syncTracks(state);
        update(state);
      }
    }

    function queueScan() {
      if (!isActive() || scanQueued) return;
      scanQueued = true;
      const scheduledController = controller;
      queueMicrotask(() => {
        if (scheduledController !== controller || scheduledController.signal.aborted) return;
        scanQueued = false;
        scan();
      });
    }

    function containsSource(node) {
      return node.nodeType === 1 && !isOwned(node) &&
        (node.matches('video, track, source') || Boolean(node.querySelector('video, track, source')));
    }

    function observeBody() {
      if (!isActive()) return;
      bodyObserver?.disconnect();
      const target = document.body || document.documentElement;
      if (!target) return;
      bodyObserver = new MutationObserver(records => {
        if (!isActive()) return;
        const needsScan = records.some(record => {
          if (isOwnMutation(record)) return false;
          if (record.type === 'attributes') {
            return containsSource(record.target) || Boolean(record.target.closest('video'));
          }
          return [...record.addedNodes, ...record.removedNodes].some(containsSource);
        });
        if (needsScan) queueScan();
      });
      bodyObserver.observe(target, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['src', 'kind', 'srclang', 'label', 'default', 'data-testid']
      });
    }

    function start() {
      if (!config.videoSubtitlesEnabled) {
        stop();
        return;
      }
      if (controller) {
        refresh();
        return;
      }
      controller = new AbortController();
      observeBody();
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
          observeBody();
          scan();
        }, { once: true, signal: controller.signal });
      }
      scan();
    }

    function stop() {
      controller?.abort();
      controller = null;
      scanQueued = false;
      bodyObserver?.disconnect();
      bodyObserver = null;
      for (const state of videos.values()) detachVideo(state);
      for (const entry of xObservers.values()) entry.observer.disconnect();
      xObservers.clear();
    }

    function refresh() {
      if (!config.videoSubtitlesEnabled) {
        stop();
        return;
      }
      if (!controller) {
        start();
        return;
      }
      scan();
    }

    return { start, stop, refresh };
  };
})();
