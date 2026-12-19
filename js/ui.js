(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  let getState = null;
  let replaceState = null;
  let activeModal = null; // { kind, data }
  let buildTab = 'workshop';
  let shopTab = 'seeds';
  let trainTab = 'regular';
  let villagerHideTimer = null;
  let activeSourceHint = null; // { itemId }
  let activeCraftingGoal = null; // { itemId, sourceLabel, neededQty }
  let lastStorageWarnAt = 0;
  let isPointerDownInModal = false;
  let lastModalSignature = '';
  let isObjectiveExpanded = global.innerWidth >= 768;

  const els = {};

  function init(stateGetter, stateReplacer) {
    getState = stateGetter;
    replaceState = stateReplacer;

    // Cache DOM refs
    els.level = document.getElementById('hud-level');
    els.avatarSlot = document.getElementById('hud-avatar-slot');
    els.title = document.getElementById('hud-title');
    els.xpFill = document.getElementById('hud-xp-fill');
    els.xpText = document.getElementById('hud-xp-text');
    els.milestoneDot = document.getElementById('hud-milestone-dot');
    els.coins = document.getElementById('hud-coins');
    els.pop = document.getElementById('hud-pop');
    els.happiness = document.getElementById('hud-happiness');
    els.tickets = document.getElementById('hud-tickets');
    els.weatherChip = document.getElementById('hud-weather');
    els.weatherIcon = document.getElementById('hud-weather-icon');
    els.weatherText = document.getElementById('hud-weather-text');
    els.audioBtn = document.getElementById('btn-audio');
    els.audioIcon = document.getElementById('audio-icon-slot');
    els.cropBarWrap = document.getElementById('crop-bar-wrap');
    els.cropToggleBtn = document.getElementById('btn-crop-toggle');
    els.cropBar = document.getElementById('crop-bar');
    els.modeBanner = document.getElementById('mode-banner');
    els.modeBannerText = document.getElementById('mode-banner-text');
    els.modeBannerActions = document.getElementById('mode-banner-actions');
    els.toastStack = document.getElementById('toast-stack');
    els.villagerCard = document.getElementById('villager-card');
    els.villagerName = document.getElementById('villager-card-name');
    els.villagerReward = document.getElementById('villager-card-reward');
    els.villagerQuote = document.getElementById('villager-card-quote');
    els.modalOverlay = document.getElementById('modal-overlay');
    els.modalCard = document.getElementById('modal-card');
    els.modalIcon = document.getElementById('modal-icon');
    els.modalTitle = document.getElementById('modal-title');
    els.modalSubtitle = document.getElementById('modal-subtitle');
    els.modalHeaderExtra = document.getElementById('modal-header-extra');
    els.modalBody = document.getElementById('modal-body');
    els.badgeTruck = document.getElementById('badge-truck');
    els.badgeTrain = document.getElementById('badge-train');
    els.badgeStorage = document.getElementById('badge-storage');
    els.badgeMilestone = document.getElementById('badge-milestone');
    els.btnTruck = document.getElementById('btn-open-truck');
    els.btnTrain = document.getElementById('btn-open-train');
    els.editBtn = document.getElementById('btn-toggle-edit');
    els.objectiveTracker = document.getElementById('objective-tracker');
    els.objectiveText = document.getElementById('objective-text');
    els.objectiveBarFill = document.getElementById('objective-bar-fill');
    els.hudBottomLeft = document.getElementById('hud-bottom-left');
    els.objToggleBtn = document.getElementById('btn-objective-toggle');
    els.objGoBtn = document.getElementById('btn-objective-go');
    els.objDot = document.getElementById('objective-dot');
    els.vipRibbon = document.getElementById('vip-ribbon');
    els.vipRibbonTimer = document.getElementById('vip-ribbon-timer');
    els.vipIconSlot = document.getElementById('vip-ribbon-icon-slot');
    els.rainBadge = document.getElementById('hud-rain-badge');
    els.mCoins = document.getElementById('hud-m-coins');
    els.mTickets = document.getElementById('hud-m-tickets');
    els.mPop = document.getElementById('hud-m-pop');
    els.mPopBtn = document.getElementById('stat-chip-m-pop');

    // Inject pure thin-line SVG icons into static placeholders
    document.querySelectorAll('[data-icon]').forEach(function (node) {
      node.innerHTML = EGV.ICONS.get(node.getAttribute('data-icon'));
    });

    // Inject rich 3D-styled HUD icons (auto-upgrades to 3D PNG once placed in ./assets/ui/)
    refreshHud3dIcons();

    bindControls();
    renderCropBar();
    updateHud();
  }

  function bindControls() {
    document.getElementById('btn-level-pill').addEventListener('click', function () {
      openModal('milestone');
    });
    const openMilestoneBtn = document.getElementById('btn-open-milestone');
    if (openMilestoneBtn) {
      openMilestoneBtn.addEventListener('click', function () {
        openModal('milestone');
      });
    }
    document.getElementById('btn-open-build').addEventListener('click', function () {
      openModal('build');
    });
    const openShopBtn = document.getElementById('btn-open-shop');
    if (openShopBtn) {
      openShopBtn.addEventListener('click', function () {
        openModal('shop');
      });
    }
    if (els.cropToggleBtn && els.cropBarWrap) {
      els.cropToggleBtn.addEventListener('click', function () {
        els.cropBarWrap.classList.toggle('collapsed');
      });
    }
    document.getElementById('btn-open-truck').addEventListener('click', function () {
      openModal('truck');
    });
    document.getElementById('btn-open-train').addEventListener('click', function () {
      openModal('train');
    });
    document.getElementById('btn-open-storage').addEventListener('click', function () {
      openModal('storage');
    });
    document.getElementById('btn-save-menu').addEventListener('click', function (e) {
      e.stopPropagation();
      openModal('settings');
    });
    if (els.objToggleBtn) {
      els.objToggleBtn.addEventListener('click', function () {
        isObjectiveExpanded = !isObjectiveExpanded;
        updateObjectiveTracker();
      });
    }
    if (els.objGoBtn) {
      els.objGoBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        handleObjectiveClick();
        if (global.innerWidth < 768) {
          isObjectiveExpanded = false;
          updateObjectiveTracker();
        }
      });
    }
    if (els.rainBadge) {
      els.rainBadge.addEventListener('click', function () {
        showToast('山谷細雨滋潤中 · 所有農作物生長加速 +20%！');
      });
    }
    if (els.mPopBtn) {
      els.mPopBtn.addEventListener('click', function () {
        const st = getState();
        const pStats = EGV.STATE.getPopulationStats(st);
        showToast('山谷居民 ' + pStats.pop + ' / ' + pStats.maxPop + ' 人 · 幸福度 ' + pStats.happiness + '（提升訂單金幣獎勵）');
      });
    }
    const canvasEl = document.getElementById('game-canvas');
    if (canvasEl) {
      canvasEl.addEventListener('pointerdown', function () {
        if (global.innerWidth < 768 && isObjectiveExpanded) {
          isObjectiveExpanded = false;
          updateObjectiveTracker();
        }
      });
    }
    els.vipRibbon.addEventListener('click', function () {
      EGV.RENDERER.panToGrid(3.5, 7.6);
      openModal('vip');
    });
    els.editBtn.addEventListener('click', function () {
      if (EGV.INPUT.interaction.mode === 'edit') {
        EGV.INPUT.setMode('normal');
      } else {
        closeModal();
        EGV.INPUT.setMode('edit');
      }
    });
    els.audioBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      const on = EGV.AUDIO.toggle();
      const iconId = on ? 'icon-sound-on' : 'icon-sound-off';
      els.audioIcon.setAttribute('data-hud-icon', iconId);
      els.audioIcon.removeAttribute('data-hud-applied');
      els.audioIcon.innerHTML = EGV.ICONS.getHud(iconId);
      els.audioBtn.classList.toggle('active', on);
      showToast(on ? '已開啟英倫八音盒背景音樂與音效' : '已靜音');
    });

    document.getElementById('btn-zoom-in').addEventListener('click', function () {
      EGV.INPUT.zoomBy(1.16);
    });
    document.getElementById('btn-zoom-out').addEventListener('click', function () {
      EGV.INPUT.zoomBy(0.86);
    });
    document.getElementById('btn-zoom-reset').addEventListener('click', function () {
      EGV.RENDERER.centerCamera();
    });

    document.getElementById('btn-modal-close').addEventListener('click', closeModal);
    els.modalOverlay.addEventListener('click', function (e) {
      if (e.target === els.modalOverlay) closeModal();
    });
    global.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (activeModal) closeModal();
        else if (EGV.INPUT.interaction.mode !== 'normal') EGV.INPUT.setMode('normal');
      }
    });

    // Track pointer state inside modal so background timer refreshes NEVER destroy a button mid-click (#6)!
    (els.modalCard || els.modalBody).addEventListener('pointerdown', function () { isPointerDownInModal = true; });
    global.addEventListener('pointerup', function () { isPointerDownInModal = false; });
    global.addEventListener('pointercancel', function () { isPointerDownInModal = false; });

    // #4: Smooth desktop mouse-wheel horizontal scroll inside bottom-sheet card drawers
    els.modalBody.addEventListener('wheel', function (e) {
      if (!els.modalOverlay.classList.contains('bottom-sheet')) return;
      const scroller = els.modalBody.querySelector('.card-grid-2');
      if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        scroller.scrollLeft += e.deltaY * 1.1;
        e.preventDefault();
      }
    }, { passive: false });

    // Event delegation inside modal body & header (for merged Build/Shop top tabs & Workshop header queue)
    els.modalBody.addEventListener('click', handleModalAction);
    els.modalTitle.addEventListener('click', handleModalAction);
    if (els.modalHeaderExtra) {
      els.modalHeaderExtra.addEventListener('click', handleModalAction);
    }
  }

  function showToast(msg, tone) {
    const div = document.createElement('div');
    div.className = 'toast-item' + (tone ? ' ' + tone : '');
    div.textContent = msg;
    els.toastStack.appendChild(div);
    setTimeout(function () {
      div.style.opacity = '0';
      div.style.transform = 'translateY(-6px)';
      div.style.transition = 'all 0.25s ease';
      setTimeout(function () {
        if (div.parentNode) div.parentNode.removeChild(div);
      }, 260);
    }, 2800);
  }

  function showVillagerQuote(name, quote, rewardText) {
    els.villagerName.textContent = name + ' 的山谷心聲';
    els.villagerReward.textContent = rewardText;
    els.villagerQuote.textContent = '「' + quote + '」';
    els.villagerCard.classList.remove('hidden');
    if (villagerHideTimer) clearTimeout(villagerHideTimer);
    villagerHideTimer = setTimeout(function () {
      els.villagerCard.classList.add('hidden');
    }, 5200);
  }

  function updateModeBanner(interaction) {
    els.editBtn.classList.toggle('active', interaction.mode === 'edit');
    if (interaction.mode === 'normal') {
      els.modeBanner.classList.add('hidden');
      updateObjectiveTracker();
      return;
    }

    els.modeBanner.classList.remove('hidden');
    updateObjectiveTracker();
    if (interaction.mode === 'place') {
      const def = EGV.DATA.BUILDINGS[interaction.placingType];
      const cost = EGV.STATE.getBuildingCost(getState(), interaction.placingType);
      const valid =
        interaction.pendingConfirm &&
        interaction.previewTile &&
        EGV.STATE.canPlaceBuilding(getState(), interaction.placingType, interaction.previewTile.gx, interaction.previewTile.gy);

      els.modeBannerText.textContent = interaction.pendingConfirm
        ? '已預覽「' + (def ? def.name : '') + '」落點（' + (valid ? '可放置' : '此處阻擋，請點其他草地') + '）'
        : '建造模式：點擊草地預覽放置「' + (def ? def.name : '') + '」（' + cost + ' 金幣）';

      els.modeBannerActions.innerHTML =
        (interaction.pendingConfirm
          ? '<button class="btn btn-sm btn-primary" id="btn-confirm-place"' + (!valid ? ' disabled' : '') + '>確認放置</button>'
          : '') +
        '<button class="btn btn-sm" id="btn-cancel-mode">完成／取消</button>';

      if (interaction.pendingConfirm) {
        document.getElementById('btn-confirm-place').addEventListener('click', function () {
          EGV.INPUT.confirmPending();
        });
      }
      document.getElementById('btn-cancel-mode').addEventListener('click', function () {
        EGV.INPUT.setMode('normal');
      });
    } else if (interaction.mode === 'edit') {
      if (interaction.multiSelect) {
        const count = interaction.selectedUids.length;
        const state = getState();
        const selectedObjs = state.buildings.filter(function (b) {
          return interaction.selectedUids.indexOf(b.uid) !== -1;
        });
        const batchValid =
          interaction.batchMoving &&
          interaction.pendingConfirm &&
          interaction.previewTile &&
          EGV.STATE.canPlaceBatch(state, selectedObjs, interaction.previewTile.gx, interaction.previewTile.gy);

        if (interaction.batchMoving && count > 0) {
          els.modeBannerText.textContent = interaction.pendingConfirm
            ? '已預覽整批 ' + count + ' 項落點（' + (batchValid ? '可整批搬移' : '部分格位阻擋') + '）'
            : '批次搬移（' + count + ' 項）：點擊目標左上角草地即可整批搬移！';
        } else {
          els.modeBannerText.textContent = count > 0
            ? '多選模式：已選取 ' + count + ' 項物件（繼續點選增減，或按「移動／刪除已選」）'
            : '多選模式：連續點擊多個農田／建築／石板加入選取，或一鍵全選農田';
        }

        els.modeBannerActions.innerHTML =
          (interaction.batchMoving && interaction.pendingConfirm
            ? '<button class="btn btn-sm btn-primary" id="btn-confirm-batch"' + (!batchValid ? ' disabled' : '') + '>確認整批搬移</button>'
            : '') +
          (!interaction.batchMoving && count > 0
            ? '<button class="btn btn-sm btn-primary" id="btn-start-batch">移動已選 (' + count + ')</button>' +
              '<button class="btn btn-sm btn-danger" id="btn-del-batch">刪除已選 (' + count + ')</button>'
            : '') +
          '<button class="btn btn-sm" id="btn-select-all-farms">全選農田</button>' +
          (count > 0 ? '<button class="btn btn-sm" id="btn-clear-sel">清空選取</button>' : '') +
          '<button class="btn btn-sm" id="btn-exit-multi">返回單選</button>' +
          '<button class="btn btn-sm btn-primary" id="btn-finish-edit">完成佈置</button>';

        if (interaction.batchMoving && interaction.pendingConfirm) {
          document.getElementById('btn-confirm-batch').addEventListener('click', function () {
            EGV.INPUT.confirmPending();
          });
        }
        const startBatchBtn = document.getElementById('btn-start-batch');
        if (startBatchBtn) {
          startBatchBtn.addEventListener('click', function () { EGV.INPUT.startBatchMove(); });
        }
        const delBatchBtn = document.getElementById('btn-del-batch');
        if (delBatchBtn) {
          delBatchBtn.addEventListener('click', function () {
            const removed = EGV.SIM.removeBuildingsBatch(getState(), interaction.selectedUids);
            if (removed > 0) {
              EGV.INPUT.clearSelection();
            }
          });
        }
        document.getElementById('btn-select-all-farms').addEventListener('click', function () {
          EGV.INPUT.selectAllOfType('farmland');
        });
        const clearBtn = document.getElementById('btn-clear-sel');
        if (clearBtn) {
          clearBtn.addEventListener('click', function () { EGV.INPUT.clearSelection(); });
        }
        document.getElementById('btn-exit-multi').addEventListener('click', function () {
          EGV.INPUT.toggleMultiSelect();
        });
        document.getElementById('btn-finish-edit').addEventListener('click', function () {
          EGV.INPUT.setMode('normal');
        });
      } else if (interaction.movingBuilding) {
        const mb = interaction.movingBuilding;
        const def = EGV.DATA.BUILDINGS[mb.typeId];
        const refund = def ? Math.max(5, Math.round(def.cost * 0.5)) : 10;
        const valid =
          interaction.pendingConfirm &&
          interaction.previewTile &&
          EGV.STATE.canPlaceBuilding(getState(), mb.typeId, interaction.previewTile.gx, interaction.previewTile.gy, mb.uid);

        els.modeBannerText.textContent = interaction.pendingConfirm
          ? '已預覽「' + (def ? def.name : '') + '」新位置（' + (valid ? '可搬移' : '此處阻擋') + '）'
          : '自由佈置：已選取「' + (def ? def.name : '') + '」，點擊空地搬移、90° 轉向或拆除';

        els.modeBannerActions.innerHTML =
          (interaction.pendingConfirm
            ? '<button class="btn btn-sm btn-primary" id="btn-confirm-move"' + (!valid ? ' disabled' : '') + '>確認搬移</button>'
            : '') +
          '<button class="btn btn-sm btn-gold" id="btn-rotate-moving">' + EGV.ICONS.get('rotate') + '90° 轉向</button>' +
          '<button class="btn btn-sm" id="btn-select-same">全選同類</button>' +
          '<button class="btn btn-sm btn-danger" id="btn-del-moving">拆除 (+' + refund + ' 幣)</button>' +
          '<button class="btn btn-sm" id="btn-deselect-moving">取消</button>' +
          '<button class="btn btn-sm btn-primary" id="btn-finish-edit">完成</button>';

        if (interaction.pendingConfirm) {
          document.getElementById('btn-confirm-move').addEventListener('click', function () {
            EGV.INPUT.confirmPending();
          });
        }
        document.getElementById('btn-rotate-moving').addEventListener('click', function () {
          EGV.SIM.rotateBuilding(getState(), mb.uid);
        });
        document.getElementById('btn-select-same').addEventListener('click', function () {
          EGV.INPUT.selectAllOfType(mb.typeId);
        });
        document.getElementById('btn-del-moving').addEventListener('click', function () {
          EGV.SIM.removeBuilding(getState(), mb.uid);
          interaction.movingBuilding = null;
          interaction.pendingConfirm = false;
          interaction.previewTile = null;
          updateModeBanner(interaction);
        });
        document.getElementById('btn-deselect-moving').addEventListener('click', function () {
          interaction.movingBuilding = null;
          interaction.pendingConfirm = false;
          interaction.previewTile = null;
          updateModeBanner(interaction);
        });
        document.getElementById('btn-finish-edit').addEventListener('click', function () {
          EGV.INPUT.setMode('normal');
        });
      } else {
        els.modeBannerText.textContent = '自由佈置模式：點擊建築進行搬移／90° 轉向，或切換多選整批移動農田';
        els.modeBannerActions.innerHTML =
          '<button class="btn btn-sm ' + (interaction.xray ? 'btn-gold' : '') + '" id="btn-toggle-xray">' + (interaction.xray ? '關閉透視' : '透明透視') + '</button>' +
          '<button class="btn btn-sm" id="btn-toggle-multi">' + EGV.ICONS.get('multiselect') + '多選移動</button>' +
          '<button class="btn btn-sm" id="btn-quick-farms">全選農田</button>' +
          '<button class="btn btn-sm btn-primary" id="btn-finish-edit">完成佈置</button>';
        document.getElementById('btn-toggle-xray').addEventListener('click', function () {
          EGV.INPUT.toggleXray();
        });
        document.getElementById('btn-toggle-multi').addEventListener('click', function () {
          EGV.INPUT.toggleMultiSelect();
        });
        document.getElementById('btn-quick-farms').addEventListener('click', function () {
          EGV.INPUT.selectAllOfType('farmland');
        });
        document.getElementById('btn-finish-edit').addEventListener('click', function () {
          EGV.INPUT.setMode('normal');
        });
      }
    }
  }

  function isCropBarOpen() {
    return Boolean(els.cropBarWrap && !els.cropBarWrap.classList.contains('contextual-hidden'));
  }

  function setCropBarOpen(show) {
    if (!els.cropBarWrap) return;
    els.cropBarWrap.classList.remove('collapsed');
    els.cropBarWrap.classList.toggle('contextual-hidden', !show);
    const st = getState();
    if (!show) {
      if (st && st.selectedCrop !== null) {
        st.selectedCrop = null;
        renderCropBar();
      }
    } else {
      renderCropBar();
      if (global.innerWidth < 768 && isObjectiveExpanded) {
        isObjectiveExpanded = false;
        updateObjectiveTracker();
      }
    }
  }

  function renderCropBar() {
    const state = getState();
    const D = EGV.DATA;
    let html = '';
    D.CROP_ORDER.forEach(function (cid) {
      const c = D.CROPS[cid];
      const lvLocked = c.unlockLevel > state.level;
      const owned = EGV.STATE.isCropUnlocked(state, cid);
      const locked = lvLocked || !owned;
      const active = owned && state.selectedCrop === cid;
      const stock = state.silo[cid] || 0;
      const cropUrl = EGV.ASSETS && EGV.ASSETS.getPreviewUrl ? EGV.ASSETS.getPreviewUrl('crop', cid) : null;
      const thumbHtml = cropUrl
        ? '<img class="crop-icon-3d" src="' + cropUrl + '" alt="' + c.shortName + '" />'
        : EGV.ICONS.get(cid);
      const badgeText = lvLocked ? 'Lv.' + c.unlockLevel : (!owned ? '🔒' : String(stock));
      html +=
        '<button class="crop-pill crop-icon-only' +
        (active ? ' active' : '') +
        (locked ? ' locked' : '') +
        '" data-crop="' + cid + '" title="' + c.name + (owned ? '（' + c.growTime + 's · 庫存 ' + stock + ' · 免費播種）' : '（請於種子商店購買解鎖）') + '">' +
        thumbHtml +
        '<span class="crop-stock-badge' + (locked ? ' is-locked' : '') + '">' + badgeText + '</span>' +
        '</button>';
    });
    els.cropBar.innerHTML = html;

    els.cropBar.querySelectorAll('.crop-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const cid = btn.getAttribute('data-crop');
        const st = getState();
        const def = EGV.DATA.CROPS[cid];
        if (def.unlockLevel > st.level) {
          showToast(def.name + '種子將於 Lv.' + def.unlockLevel + ' 開放購買。', 'warn');
          return;
        }
        if (!EGV.STATE.isCropUnlocked(st, cid)) {
          shopTab = 'seeds';
          openModal('shop');
          showToast('請於「種子商店」購買「' + def.name + '」種子後即可永久免費播種！');
          return;
        }
        st.selectedCrop = cid;
        renderCropBar();
        showToast('播種畫筆已切換為「' + def.name + '」，按住拖曳農田即可連續播種');
      });
    });
  }

  const PLAYER_AVATARS = [
    { id: 'butler-alfred', label: '茶園老管家', fallback: 'butler-alfred' },
    { id: 'avatar-lord', label: '英倫莊園主', fallback: 'villager-gentleman' },
    { id: 'avatar-lady', label: '山谷女主人', fallback: 'vip-sommelier' },
    { id: 'avatar-baker', label: '首席烘焙師', fallback: 'villager-baker' },
  ];

  function resolveAvatarSrc(avatarId) {
    const entry = PLAYER_AVATARS.find(function (a) { return a.id === avatarId; }) || PLAYER_AVATARS[0];
    if (EGV.ASSETS && EGV.ASSETS.getCharacterImage) {
      const direct = EGV.ASSETS.getCharacterImage(entry.id);
      if (direct) return direct.src;
      const fb = EGV.ASSETS.getCharacterImage(entry.fallback);
      if (fb) return fb.src;
    }
    return null;
  }

  function refreshHud3dIcons() {
    document.querySelectorAll('[data-hud-icon]').forEach(function (node) {
      const iconId = node.getAttribute('data-hud-icon');
      const has3d = Boolean(EGV.ASSETS && EGV.ASSETS.getUiIconImage && EGV.ASSETS.getUiIconImage(iconId));
      const modeKey = iconId + ':' + (has3d ? '3d' : 'svg');
      if (node.getAttribute('data-hud-applied') !== modeKey) {
        node.innerHTML = EGV.ICONS.getHud(iconId);
        node.setAttribute('data-hud-applied', modeKey);
      }
    });
    if (els.vipIconSlot && EGV.ASSETS && EGV.ASSETS.getBuildingImage) {
      const bImg = EGV.ASSETS.getBuildingImage('vip-balloon');
      if (bImg && els.vipIconSlot.getAttribute('data-vip-img') !== '1') {
        els.vipIconSlot.innerHTML = '<img src="' + bImg.src + '" alt="皇家熱氣球" />';
        els.vipIconSlot.setAttribute('data-vip-img', '1');
      }
    }
  }

  function refreshDock3dIcons() {
    if (!EGV.ASSETS || !EGV.ASSETS.getUiIconImage) return;
    document.querySelectorAll('[data-ui-icon]').forEach(function (btn) {
      const iconId = btn.getAttribute('data-ui-icon');
      const img = EGV.ASSETS.getUiIconImage(iconId);
      if (img && !btn.getAttribute('data-ui-applied')) {
        const slot = btn.querySelector('.dock-icon');
        if (slot) {
          slot.innerHTML = '<img class="dock-icon-3d" src="' + img.src + '" alt="" />';
          btn.setAttribute('data-ui-applied', '1');
        }
      }
    });
  }

  function updateHud() {
    const state = getState();
    const D = EGV.DATA;
    const stats = EGV.STATE.getPopulationStats(state);
    const curLv = D.LEVELS[state.level - 1] || D.LEVELS[0];
    const nextLv = D.LEVELS[state.level] || null;

    els.level.textContent = 'Lv.' + state.level;
    // Ribbon fixed to English brand title; Chinese rank title remains inside the Profile/Milestone modal
    if (els.title) {
      els.title.textContent = 'Earl Grey Valley';
    }

    if (els.avatarSlot) {
      const avSrc = resolveAvatarSrc(state.avatarId || 'butler-alfred');
      const curKey = avSrc || 'svg';
      if (els.avatarSlot.getAttribute('data-av') !== curKey) {
        els.avatarSlot.setAttribute('data-av', curKey);
        els.avatarSlot.innerHTML = avSrc
          ? '<img src="' + avSrc + '" alt="莊園主頭像" />'
          : EGV.ICONS.get('pop');
      }
    }
    refreshDock3dIcons();
    refreshHud3dIcons();

    let xpPct = 100;
    if (nextLv) {
      const prevXp = curLv.req.xp;
      xpPct = Math.min(100, Math.max(0, ((state.xp - prevXp) / Math.max(1, nextLv.req.xp - prevXp)) * 100));
    }
    els.xpFill.style.width = xpPct.toFixed(1) + '%';
    if (els.xpText) {
      els.xpText.textContent = nextLv ? (state.xp + ' / ' + nextLv.req.xp + ' XP') : 'MAX';
    }

    const coinsStr = state.coins.toLocaleString();
    els.coins.textContent = coinsStr;
    els.pop.textContent = stats.pop + ' / ' + stats.maxPop;
    els.happiness.textContent = stats.happiness;
    els.tickets.textContent = state.speedupTickets;

    if (els.mCoins) els.mCoins.textContent = coinsStr;
    if (els.mTickets) els.mTickets.textContent = state.speedupTickets;
    if (els.mPop) els.mPop.textContent = stats.pop;

    const weather = EGV.STATE.getCurrentWeather(state);
    els.weatherIcon.innerHTML = weather.id === 'rainy' ? EGV.ICONS.getHud('icon-rain') : EGV.ICONS.get(weather.id);
    els.weatherText.textContent = weather.id === 'rainy' ? '細雨 +20%' : weather.name;
    els.weatherChip.classList.toggle('rainy-boost', weather.id === 'rainy');
    if (els.rainBadge) {
      const showRain = weather.id === 'rainy' && !EGV.SPLASH.isActive();
      els.rainBadge.classList.toggle('hidden', !showRain);
    }

    // Dock badges & gentle breathing alerts
    let readyTrucks = 0;
    state.truckOrders.forEach(function (o) {
      if (o.cooldown <= 0 && EGV.STATE.hasIngredients(state, o.items)) readyTrucks++;
    });
    els.badgeTruck.textContent = readyTrucks;
    els.badgeTruck.classList.toggle('hidden', readyTrucks === 0);
    els.btnTruck.classList.toggle('pulse-ready', readyTrucks > 0);

    const trainArrived = state.train.status === 'arrived';
    const hasUnloadedCrate = trainArrived && state.train.crates.some(function (c) { return !c.loaded; });
    els.badgeTrain.textContent = trainArrived ? '站' : Math.ceil(state.train.timer) + 's';
    els.badgeTrain.classList.remove('hidden');
    els.badgeTrain.classList.toggle('aqua', trainArrived);
    els.btnTrain.classList.toggle('pulse-ready', hasUnloadedCrate);

    // Storage low-capacity warning (<= 10 free slots)
    const siloFree = EGV.STATE.getSiloCapacity(state) - EGV.STATE.getSiloUsed(state);
    const barnFree = EGV.STATE.getBarnCapacity(state) - EGV.STATE.getBarnUsed(state);
    const lowStorage = siloFree <= 10 || barnFree <= 10;
    els.badgeStorage.classList.toggle('hidden', !lowStorage);
    if (lowStorage && !EGV.SPLASH.isActive() && Date.now() - lastStorageWarnAt > 45000) {
      lastStorageWarnAt = Date.now();
      const which = siloFree <= 10 ? '農作物糧倉（Silo）' : '商品貨倉（Barn）';
      showToast(which + '剩餘容量不足 10 格，可前往倉庫以建材擴充或出貨騰出空間。', 'warn');
    }

    const showCarnivalHint = state.level >= 5 && !state.carnivalCompleted;
    els.milestoneDot.classList.toggle('hidden', !showCarnivalHint);
    if (els.badgeMilestone) {
      els.badgeMilestone.classList.toggle('hidden', !showCarnivalHint);
    }

    renderCropBar();
    updateObjectiveTracker();
    updateVipRibbon(state);
  }

  function updateVipRibbon(state) {
    if (!els.vipRibbon) return;
    const show =
      state.vip &&
      state.vip.active &&
      !EGV.SPLASH.isActive() &&
      !(EGV.FTUE && EGV.FTUE.isActive());
    els.vipRibbon.classList.toggle('hidden', !show);
    if (show) {
      els.vipRibbonTimer.textContent = Math.max(0, Math.ceil(state.vip.timeLeft)) + 's';
    }
  }

  function getCurrentObjective(state) {
    const stats = EGV.STATE.getPopulationStats(state);
    if (state.level < EGV.DATA.LEVELS.length) {
      const nextLv = EGV.DATA.LEVELS[state.level];
      const r = nextLv.req;
      if (r.orders && state.ordersCompleted < r.orders) {
        return {
          text: '完成 ' + r.orders + ' 張貨車訂單 [' + state.ordersCompleted + '/' + r.orders + ']',
          pct: Math.min(100, (state.ordersCompleted / Math.max(1, r.orders)) * 100),
          action: 'truck',
        };
      }
      if (r.pop && stats.maxPop < r.pop) {
        return {
          text: '人口上限達 ' + r.pop + ' [' + stats.maxPop + '/' + r.pop + ']',
          pct: Math.min(100, (stats.maxPop / Math.max(1, r.pop)) * 100),
          action: 'build-housing',
        };
      }
      if (r.happiness && stats.happiness < r.happiness) {
        return {
          text: '山谷幸福度達 ' + r.happiness + ' [' + stats.happiness + '/' + r.happiness + ']',
          pct: Math.min(100, (stats.happiness / Math.max(1, r.happiness)) * 100),
          action: 'build-community',
        };
      }
      if (r.expansions && state.unlockedZones.length < r.expansions) {
        return {
          text: '驅散迷霧擴地 ' + r.expansions + ' 塊 [' + state.unlockedZones.length + '/' + r.expansions + ']',
          pct: Math.min(100, (state.unlockedZones.length / Math.max(1, r.expansions)) * 100),
          action: 'focus-zone',
        };
      }
      if (state.xp < r.xp) {
        return {
          text: '累積經驗晉升 Lv.' + nextLv.level + ' [' + state.xp + '/' + r.xp + ']',
          pct: Math.min(100, (state.xp / Math.max(1, r.xp)) * 100),
          action: 'truck',
        };
      }
    }
    if (state.level >= 5 && !state.carnivalCompleted) {
      const loaded = state.carnivalCrates.filter(function (c) { return c.loaded; }).length;
      return {
        text: '裝載年度嘉年華專列 [' + loaded + '/3]',
        pct: Math.min(100, (loaded / 3) * 100),
        action: 'carnival',
      };
    }
    return {
      text: '無盡模式 · 自由美化伯爵茶山谷',
      pct: 100,
      action: 'build-decor',
    };
  }

  function updateObjectiveTracker() {
    if (!els.objectiveTracker || !els.hudBottomLeft) return;
    const hideTracker =
      EGV.SPLASH.isActive() ||
      (EGV.FTUE && EGV.FTUE.isActive()) ||
      !els.modeBanner.classList.contains('hidden');
    if (hideTracker) {
      els.hudBottomLeft.classList.add('hidden');
      els.objectiveTracker.classList.add('hidden');
      return;
    }
    els.hudBottomLeft.classList.remove('hidden');
    const obj = getCurrentObjective(getState());
    els.objectiveText.textContent = obj.text;
    if (els.objectiveBarFill) {
      els.objectiveBarFill.style.width = (obj.pct !== undefined ? obj.pct : 0).toFixed(1) + '%';
    }
    if (els.objDot) {
      els.objDot.classList.toggle('hidden', isObjectiveExpanded);
    }
    els.objectiveTracker.setAttribute('data-obj-action', obj.action);
    els.objectiveTracker.classList.remove('hidden');
    els.objectiveTracker.classList.toggle('collapsed', !isObjectiveExpanded);
  }

  function handleObjectiveClick() {
    const act = els.objectiveTracker.getAttribute('data-obj-action');
    const state = getState();
    if (act === 'truck') {
      openModal('truck');
    } else if (act === 'build-housing') {
      buildTab = 'housing';
      openModal('build');
    } else if (act === 'build-community') {
      buildTab = 'community';
      openModal('build');
    } else if (act === 'build-decor') {
      buildTab = 'decor';
      openModal('build');
    } else if (act === 'carnival') {
      trainTab = 'carnival';
      openModal('train');
    } else if (act === 'focus-zone') {
      const locked = EGV.DATA.EXPANSION_ZONES.find(function (z) {
        return state.unlockedZones.indexOf(z.id) === -1;
      });
      if (locked) {
        EGV.RENDERER.panToGrid((locked.minX + locked.maxX + 1) * 0.5, (locked.minY + locked.maxY + 1) * 0.5);
        openModal('zone', locked);
      }
    }
  }

  // #17: Large 44x44px 3D Item Tiles for Truck & VIP Orders (instant visual readability!)
  function renderOrderItemsGrid(state, itemsMap) {
    let html = '<div class="order-tile-grid">';
    Object.keys(itemsMap).forEach(function (iid) {
      const reqQty = itemsMap[iid];
      const have = EGV.STATE.getItemCount(state, iid);
      const meta = EGV.DATA.getItemMeta(iid);
      const name = meta ? meta.name : iid;
      const missing = have < reqQty;
      const kind = EGV.DATA.CROPS[iid] ? 'crop' : (EGV.DATA.PRODUCTS[iid] ? 'product' : 'material');
      const url = EGV.ASSETS && EGV.ASSETS.getPreviewUrl ? EGV.ASSETS.getPreviewUrl(kind, iid) : null;
      const imgHtml = url
        ? '<img class="order-tile-img" src="' + url + '" alt="' + name + '" />'
        : EGV.ICONS.get(iid);
      const tag = missing ? 'button' : 'div';
      const attrs = missing
        ? ' type="button" data-act="item-source" data-item="' + iid + '" title="缺少 ' + (reqQty - have) + ' 個「' + name + '」，點擊查看來源並跳轉"'
        : ' title="' + name + '（庫存足夠）"';
      html +=
        '<' + tag + ' class="order-item-tile' + (missing ? ' missing' : ' ready') + '"' + attrs + '>' +
        imgHtml +
        '<span class="order-tile-name">' + name.slice(0, 5) + '</span>' +
        '<span class="order-tile-qty">' + have + '/' + reqQty + '</span>' +
        '</' + tag + '>';
    });
    html += '</div>';
    return html;
  }

  function renderCompactIngredientPill(state, itemId, reqQty) {
    const have = EGV.STATE.getItemCount(state, itemId);
    const meta = EGV.DATA.getItemMeta(itemId);
    const name = meta ? meta.name : itemId;
    const kind = EGV.DATA.CROPS[itemId] ? 'crop' : (EGV.DATA.PRODUCTS[itemId] ? 'product' : 'material');
    const url = EGV.ASSETS && EGV.ASSETS.getPreviewUrl ? EGV.ASSETS.getPreviewUrl(kind, itemId) : null;
    const iconHtml = url
      ? '<img class="ing-mini-img" src="' + url + '" alt="' + name + '" />'
      : EGV.ICONS.get(itemId);
    if (have < reqQty) {
      return (
        '<button type="button" class="ing-pill ing-pill-compact missing ing-pill-btn" data-act="item-source" data-item="' +
        itemId +
        '" title="' + name + ' ' + have + '/' + reqQty + '（點擊查看來源）">' +
        iconHtml +
        '<span class="ing-qty">' + have + '/' + reqQty + '</span>' +
        '</button>'
      );
    }
    return (
      '<span class="ing-pill ing-pill-compact ok" title="' + name + ' ' + have + '/' + reqQty + '">' +
      iconHtml +
      '<span class="ing-qty">' + have + '/' + reqQty + '</span>' +
      '</span>'
    );
  }

  function renderWorkshopSlotThumb(productId, altText) {
    const url = EGV.ASSETS && EGV.ASSETS.getPreviewUrl ? EGV.ASSETS.getPreviewUrl('product', productId) : null;
    if (url) {
      return '<img class="queue-slot-img" src="' + url + '" alt="' + (altText || productId) + '" />';
    }
    return EGV.ICONS.get(productId);
  }

  function renderDemandIcons(sources) {
    const iconMap = {
      '貨車': 'truck',
      '火車': 'train',
      'VIP': 'balloon',
      '嘉年華': 'sparkle',
    };
    const seen = {};
    let out = '';
    (sources || []).forEach(function (src) {
      const key = iconMap[src] || 'truck';
      if (seen[key]) return;
      seen[key] = true;
      out += EGV.ICONS.get(key, 'demand-ico');
    });
    return out || EGV.ICONS.get('truck', 'demand-ico');
  }

  function renderIngredientPill(state, itemId, reqQty) {
    const have = EGV.STATE.getItemCount(state, itemId);
    const meta = EGV.DATA.getItemMeta(itemId);
    const name = meta ? meta.name : itemId;
    if (have < reqQty) {
      const miss = reqQty - have;
      return (
        '<button type="button" class="ing-pill missing ing-pill-btn" data-act="item-source" data-item="' +
        itemId +
        '" title="點擊查看原料來源並跳轉">' +
        EGV.ICONS.get(itemId) +
        name +
        ' ' +
        have +
        '/' +
        reqQty +
        ' (缺' +
        miss +
        ')</button>'
      );
    }
    return (
      '<span class="ing-pill">' +
      EGV.ICONS.get(itemId) +
      name +
      ' ' +
      have +
      '/' +
      reqQty +
      '</span>'
    );
  }

  function renderSourceHintBox(state) {
    if (!activeSourceHint) return '';
    const itemId = activeSourceHint.itemId;
    const D = EGV.DATA;
    const meta = D.getItemMeta(itemId);
    if (!meta) return '';

    let text = '';
    let btnLabel = '';
    if (D.CROPS[itemId]) {
      const crop = D.CROPS[itemId];
      const owned = EGV.STATE.isCropUnlocked(state, itemId);
      if (!owned) {
        text =
          '「' +
          crop.name +
          '」需先於【種子商店】購買種子（' +
          crop.seedCost +
          ' 金幣' +
          (crop.unlockLevel > state.level ? '，Lv.' + crop.unlockLevel + ' 開放' : '') +
          '）。';
        btnLabel = crop.unlockLevel > state.level ? '' : '前往種子商店購買';
      } else {
        text =
          '「' +
          crop.name +
          '」需於農田免費種植（熟成 ' +
          crop.growTime +
          ' 秒）。';
        btnLabel = '切換播種畫筆並前往農田';
      }
    } else if (D.PRODUCTS[itemId]) {
      const prod = D.PRODUCTS[itemId];
      const wDef = D.BUILDINGS[prod.workshop];
      const built = state.buildings.some(function (b) { return b.typeId === prod.workshop; });
      text = '「' + prod.name + '」需於【' + (wDef ? wDef.name : prod.workshop) + '】加工製作。';
      btnLabel = built ? '前往' + (wDef ? wDef.name : '工坊') : '前往建造' + (wDef ? wDef.name : '工坊');
    } else if (D.MATERIALS[itemId]) {
      text = '「' + meta.name + '」由【復古蒸汽火車】裝箱發車後自倫敦運回。';
      btnLabel = '前往蒸汽火車站';
    }

    const isFloating = activeModal && (activeModal.kind === 'workshop' || activeModal.kind === 'build' || activeModal.kind === 'shop');
    return (
      '<div class="source-hint-card' + (isFloating ? ' source-hint-popover' : '') + '">' +
      '<div class="source-hint-text">' +
      EGV.ICONS.get(itemId) +
      '<span>' + text + '</span>' +
      '</div>' +
      '<div class="source-hint-actions">' +
      (btnLabel
        ? '<button type="button" class="btn btn-sm btn-primary" data-act="jump-source" data-item="' + itemId + '">' + btnLabel + '</button>'
        : '') +
      '<button type="button" class="btn btn-sm" data-act="close-source-hint" aria-label="關閉提示">' + (isFloating ? '×' : '知道了') + '</button>' +
      '</div>' +
      '</div>'
    );
  }

  function renderCardThumb(kind, id, fallbackIconKey, altText) {
    const url = EGV.ASSETS && EGV.ASSETS.getPreviewUrl ? EGV.ASSETS.getPreviewUrl(kind, id) : null;
    if (url) {
      return '<div class="card-thumb"><img src="' + url + '" alt="' + (altText || id) + '" loading="lazy" /></div>';
    }
    const iconHtml = EGV.ICONS.get(fallbackIconKey || id);
    return (
      '<div class="card-thumb card-thumb-fallback" title="預留貼圖位">' +
      iconHtml +
      '</div>'
    );
  }

  function getActiveDemands(state) {
    const map = {};
    function addNeed(itemId, qty, src) {
      if (!itemId || qty <= 0) return;
      if (!map[itemId]) map[itemId] = { total: 0, sources: [] };
      map[itemId].total += qty;
      if (map[itemId].sources.indexOf(src) === -1) map[itemId].sources.push(src);
    }
    (state.truckOrders || []).forEach(function (ord) {
      Object.keys(ord.items || {}).forEach(function (iid) {
        addNeed(iid, ord.items[iid], '貨車');
      });
    });
    if (state.train && state.train.crates) {
      state.train.crates.forEach(function (c) {
        if (!c.loaded) addNeed(c.itemId, c.qty, '火車');
      });
    }
    if (state.level >= 5 && !state.carnivalCompleted && state.carnivalCrates) {
      state.carnivalCrates.forEach(function (c) {
        if (!c.loaded) addNeed(c.itemId, c.qty, '嘉年華');
      });
    }
    if (state.vip && state.vip.active && state.vip.items) {
      Object.keys(state.vip.items).forEach(function (iid) {
        addNeed(iid, state.vip.items[iid], 'VIP');
      });
    }
    return map;
  }

  function jumpToItemSource(itemId) {
    const state = getState();
    const D = EGV.DATA;
    const prevModalKind = activeModal ? activeModal.kind : null;
    const sourceLabelMap = { truck: '貨車訂單', train: '蒸汽火車', vip: '皇家 VIP 委託', workshop: '工坊配方' };
    const srcLabel = sourceLabelMap[prevModalKind] || '山谷訂單';
    const demands = getActiveDemands(state);
    const neededQty = demands[itemId] ? demands[itemId].total : 1;

    activeSourceHint = null;

    if (D.CROPS[itemId]) {
      const crop = D.CROPS[itemId];
      if (crop.unlockLevel > state.level) {
        showToast(crop.name + '將於 Lv.' + crop.unlockLevel + ' 開放購買。', 'warn');
        return;
      }
      if (!EGV.STATE.isCropUnlocked(state, itemId)) {
        shopTab = 'seeds';
        openModal('shop');
        showToast('請先於【山谷商店】購入「' + crop.name + '」種子！', 'accent');
        return;
      }
      state.selectedCrop = itemId;
      closeModal();
      setCropBarOpen(true);
      const farm =
        state.buildings.find(function (b) { return b.typeId === 'farmland' && !b.cropId; }) ||
        state.buildings.find(function (b) { return b.typeId === 'farmland'; });
      if (farm) {
        EGV.RENDERER.panToGrid(farm.gx + 0.5, farm.gy + 0.5);
      }
      renderCropBar();
      showToast('已切換為「' + crop.name + '」播種畫筆並移至農田，拖曳或點擊空地即可播種！', 'accent');
      return;
    }

    if (D.PRODUCTS[itemId]) {
      const prod = D.PRODUCTS[itemId];
      // Pin cross-page crafting reminder so player never forgets what they came to craft!
      activeCraftingGoal = {
        itemId: itemId,
        sourceLabel: srcLabel,
        neededQty: neededQty,
      };
      const workshopInst = state.buildings.find(function (b) { return b.typeId === prod.workshop; });
      if (workshopInst) {
        EGV.RENDERER.panToGrid(workshopInst.gx + 1, workshopInst.gy + 1);
        openModal('workshop', workshopInst.uid);
        showToast('已開啟【' + D.BUILDINGS[prod.workshop].name + '】並置頂標示「' + prod.name + '」！', 'accent');
      } else {
        buildTab = 'workshop';
        openModal('build');
        showToast('尚未建造【' + D.BUILDINGS[prod.workshop].name + '】，可於建造選單興建。');
      }
      return;
    }

    if (D.MATERIALS[itemId]) {
      trainTab = 'regular';
      openModal('train');
    }
  }

  function setModalHeaderIcon(uiIconId, svgFallback) {
    const uiImg = uiIconId && EGV.ASSETS && EGV.ASSETS.getUiIconImage ? EGV.ASSETS.getUiIconImage(uiIconId) : null;
    if (uiImg) {
      els.modalIcon.innerHTML = '<img class="modal-icon-3d" src="' + uiImg.src + '" alt="" />';
    } else {
      els.modalIcon.innerHTML = EGV.ICONS.get(svgFallback || 'build');
    }
  }

  function openModal(kind, data) {
    activeModal = { kind: kind, data: data || null };
    activeSourceHint = null;
    // #11: High-frequency build/shop/workshop drawers slide from the very bottom so the valley stays visible!
    const isBottomSheet = kind === 'build' || kind === 'shop' || kind === 'workshop';
    els.modalOverlay.classList.toggle('bottom-sheet', isBottomSheet);
    const cardEl = document.getElementById('modal-card');
    if (cardEl) {
      cardEl.classList.toggle('modal-workshop', kind === 'workshop');
      cardEl.classList.toggle('modal-catalog', kind === 'build' || kind === 'shop');
      if (EGV.ASSETS && EGV.ASSETS.getUiIconImage) {
        cardEl.classList.toggle('has-9slice', Boolean(EGV.ASSETS.getUiIconImage('panel-frame')));
      }
    }
    els.modalOverlay.classList.remove('hidden');
    setCropBarOpen(false);
    renderActiveModal();
    if (EGV.FTUE) EGV.FTUE.updateSpotlightPosition();
  }

  function closeModal() {
    activeModal = null;
    activeSourceHint = null;
    els.modalOverlay.classList.add('hidden');
    els.modalOverlay.classList.remove('bottom-sheet');
    const cardEl = els.modalCard || document.getElementById('modal-card');
    if (cardEl) {
      cardEl.classList.remove('modal-workshop');
      cardEl.classList.remove('modal-catalog');
    }
    if (els.modalHeaderExtra) els.modalHeaderExtra.innerHTML = '';
    if (EGV.FTUE) EGV.FTUE.updateSpotlightPosition();
  }

  function computeModalSignature(state, kind, data) {
    if (kind === 'truck') {
      return state.truckOrders.map(function (o) {
        return o.id + ':' + (o.cooldown > 0 ? 'cd' : (EGV.STATE.hasIngredients(state, o.items) ? '1' : '0'));
      }).join('|') + '#' + state.coins;
    }
    if (kind === 'train') {
      return state.train.status + ':' + (state.train.crates || []).map(function (c) { return c.loaded ? '1' : '0'; }).join('') + ':' + trainTab;
    }
    // Reset header extra before rendering active modal
    if (els.modalHeaderExtra && kind !== 'workshop') {
      els.modalHeaderExtra.innerHTML = '';
    }

    if (kind === 'workshop') {
      const b = state.buildings.find(function (x) { return x.uid === data; });
      if (!b) return 'gone';
      return b.uid + ':' + b.maxSlots + ':' + b.queue.length + ':' + b.readyItems.length + ':' + (b.queue[0] ? b.queue[0].productId : '') + ':' + state.speedupTickets;
    }
    if (kind === 'vip') {
      const v = state.vip;
      return v && v.active ? ('1:' + (EGV.STATE.hasIngredients(state, v.items) ? '1' : '0')) : '0';
    }
    return 'static';
  }

  function patchLiveModalTimers(state, kind, data) {
    if (kind === 'truck') {
      const nodes = els.modalBody.querySelectorAll('[data-live-order-cd]');
      for (let i = 0; i < nodes.length; i++) {
        const oid = nodes[i].getAttribute('data-live-order-cd');
        const ord = state.truckOrders.find(function (o) { return o.id === oid; });
        if (ord && ord.cooldown > 0) {
          nodes[i].textContent = '新居民訂單送達中 · ' + Math.ceil(ord.cooldown) + ' 秒';
        }
      }
    } else if (kind === 'workshop') {
      const b = state.buildings.find(function (x) { return x.uid === data; });
      if (b && b.queue.length > 0) {
        const job = b.queue[0];
        const pct = Math.min(100, (job.elapsed / job.duration) * 100);
        const rem = Math.max(0, Math.ceil(job.duration - job.elapsed));
        const root = els.modalCard || els.modalBody;
        const fill = root.querySelector('[data-live-ws-fill]');
        const txt = root.querySelector('[data-live-ws-rem]');
        if (fill) fill.style.width = pct.toFixed(0) + '%';
        if (txt) txt.textContent = rem + 's';
      }
    } else if (kind === 'vip' && state.vip && state.vip.active) {
      els.modalSubtitle.textContent = '氣球起航倒數 ' + Math.max(0, Math.ceil(state.vip.timeLeft)) + ' 秒 · 完成可獲雙倍賞金與皇家限定花房！';
    }
  }

  function attachDrawerScrollArrows() {
    if (!els.modalOverlay.classList.contains('bottom-sheet')) return;
    const scroller = els.modalBody.querySelector('.card-grid-2');
    if (!scroller || scroller.parentElement.classList.contains('drawer-scroll-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'drawer-scroll-wrap';
    scroller.parentNode.insertBefore(wrap, scroller);
    wrap.appendChild(scroller);

    const btnL = document.createElement('button');
    btnL.type = 'button';
    btnL.className = 'drawer-arrow-btn left';
    btnL.setAttribute('aria-label', '向左捲動');
    btnL.innerHTML = '&#9664;';
    btnL.addEventListener('click', function () {
      scroller.scrollBy({ left: -260, behavior: 'smooth' });
    });

    const btnR = document.createElement('button');
    btnR.type = 'button';
    btnR.className = 'drawer-arrow-btn right';
    btnR.setAttribute('aria-label', '向右捲動');
    btnR.innerHTML = '&#9654;';
    btnR.addEventListener('click', function () {
      scroller.scrollBy({ left: 260, behavior: 'smooth' });
    });

    wrap.appendChild(btnL);
    wrap.appendChild(btnR);
  }

  function refreshActiveModal() {
    if (!activeModal || isPointerDownInModal) return;
    const kind = activeModal.kind;
    // Static drawers (build/shop/milestone/zone/storage/settings) NEVER get wiped by the 0.45s timer (#4 & #6)!
    if (kind === 'save' || kind === 'settings' || kind === 'build' || kind === 'shop' || kind === 'milestone' || kind === 'zone' || kind === 'storage') {
      return;
    }
    const state = getState();
    const sig = computeModalSignature(state, kind, activeModal.data);
    if (sig === lastModalSignature) {
      // Only patch countdown numbers & progress bars in-place — NEVER touch clickable buttons!
      patchLiveModalTimers(state, kind, activeModal.data);
      return;
    }
    renderActiveModal();
  }

  function renderActiveModal() {
    if (!activeModal) return;
    const state = getState();
    const kind = activeModal.kind;

    // Preserve horizontal & vertical scroll positions across intentional re-renders (#4)
    const prevScroller = els.modalBody.querySelector('.card-grid-2');
    const savedScrollLeft = prevScroller ? prevScroller.scrollLeft : 0;
    const savedScrollTop = els.modalBody.scrollTop;

    // Reset header extra before rendering active modal
    if (els.modalHeaderExtra && kind !== 'workshop') {
      els.modalHeaderExtra.innerHTML = '';
    }

    if (kind === 'workshop') {
      renderWorkshopModal(state, activeModal.data);
    } else if (kind === 'truck') {
      renderTruckModal(state);
    } else if (kind === 'train') {
      renderTrainModal(state);
    } else if (kind === 'storage') {
      renderStorageModal(state);
    } else if (kind === 'build') {
      renderBuildModal(state);
    } else if (kind === 'shop') {
      renderShopModal(state);
    } else if (kind === 'zone') {
      renderZoneModal(state, activeModal.data);
    } else if (kind === 'milestone') {
      renderMilestoneModal(state);
    } else if (kind === 'save' || kind === 'settings') {
      renderSettingsModal(state);
    } else if (kind === 'vip') {
      renderVipModal(state);
    } else if (kind === 'carnival-win') {
      renderCarnivalWinModal(state);
    }

    lastModalSignature = computeModalSignature(state, kind, activeModal.data);
    attachDrawerScrollArrows();
    const newScroller = els.modalBody.querySelector('.card-grid-2');
    if (newScroller && savedScrollLeft > 0) newScroller.scrollLeft = savedScrollLeft;
    if (savedScrollTop > 0) els.modalBody.scrollTop = savedScrollTop;
  }

  function renderVipModal(state) {
    if (!state.vip || !state.vip.active) {
      closeModal();
      return;
    }
    const v = state.vip;
    const ready = EGV.STATE.hasIngredients(state, v.items);
    const rem = Math.max(0, Math.ceil(v.timeLeft));

    els.modalIcon.innerHTML = EGV.ICONS.get('balloon');
    els.modalTitle.textContent = '皇家熱氣球 · VIP 限時茶藝委託';
    els.modalSubtitle.textContent = '氣球起航倒數 ' + rem + ' 秒 · 完成可獲雙倍賞金與皇家限定花房！';

    let reqHtml = '<div class="ingredient-list">';
    Object.keys(v.items).forEach(function (iid) {
      reqHtml += renderIngredientPill(state, iid, v.items[iid]);
    });
    reqHtml += '</div>';

    const portraitImg = EGV.ASSETS && EGV.ASSETS.getCharacterImage ? EGV.ASSETS.getCharacterImage('vip-sommelier') : null;
    const avatarHtml = portraitImg
      ? '<img src="' + portraitImg.src + '" alt="皇家品茶師" />'
      : EGV.ICONS.get('balloon');

    els.modalBody.innerHTML =
      renderSourceHintBox(state) +
      '<div class="sub-card" style="flex-direction:row;align-items:flex-start;gap:12px;">' +
      '<div class="portrait-medallion" style="width:58px;height:58px;">' + avatarHtml + '</div>' +
      '<div style="flex:1;min-width:0;">' +
      '<div style="font-size:14px;font-weight:800;color:var(--gold-dark);margin-bottom:4px;">' + v.guestName + '</div>' +
      '<p style="font-size:12.5px;line-height:1.5;color:var(--ink);">「' + v.greeting + '」</p>' +
      '</div></div>' +
      '<div class="sub-card' + (ready ? ' ready' : '') + '">' +
      '<div class="sub-card-head"><div class="sub-card-title"><span>限時精品茶點清單</span></div>' +
      '<span class="tag tag-gold">雙倍賞金 ' + v.rewardCoins + ' 幣 + ' + v.rewardTickets + ' 加速券</span></div>' +
      reqHtml +
      (!v.conservatoryUnlocked
        ? '<div style="font-size:12px;color:var(--aqua-deep);font-weight:700;">首次完成加碼解鎖限定建築：【維多利亞玻璃花房】（+28 幸福度）！</div>'
        : '') +
      '<div style="display:flex;justify-content:flex-end;margin-top:4px;">' +
      '<button class="btn ' + (ready ? 'btn-gold' : '') + '" data-act="fulfill-vip"' + (!ready ? ' disabled' : '') + '>' +
      EGV.ICONS.get('check') + '交付皇家 VIP 委託</button>' +
      '</div></div>';
  }

  function renderWorkshopModal(state, uid) {
    const b = state.buildings.find(function (x) { return x.uid === uid; });
    if (!b) {
      closeModal();
      return;
    }
    const def = EGV.DATA.BUILDINGS[b.typeId];
    setModalHeaderIcon('bubble-craft', 'build');
    els.modalTitle.innerHTML =
      '<span class="ws-title-name">' + def.name + '</span>' +
      '<span class="ws-slot-badge">' + b.maxSlots + '/5</span>';
    els.modalSubtitle.textContent = '';

    // Build compact inline 5-slot queue strip + speedup button right inside the unified header bar!
    const readyList = b.readyItems || [];
    const busyCount = b.queue.length;
    const freeForReady = Math.max(0, b.maxSlots - busyCount);
    const readySlotModels = [];
    if (readyList.length > 0) {
      if (freeForReady === 0) {
        readySlotModels.push({ productId: readyList[0], count: readyList.length });
      } else if (readyList.length <= freeForReady) {
        readyList.forEach(function (pid) {
          readySlotModels.push({ productId: pid, count: 1 });
        });
      } else {
        for (let r = 0; r < freeForReady - 1; r++) {
          readySlotModels.push({ productId: readyList[r], count: 1 });
        }
        readySlotModels.push({
          productId: readyList[freeForReady - 1],
          count: readyList.length - (freeForReady - 1),
        });
      }
    }

    let headerQueueHtml = '<div class="ws-header-queue"><div class="queue-strip ws-header-slots">';

    // 1) Ready-to-collect glowing slots (tap any glowing slot to collect into barn)
    readySlotModels.forEach(function (rs) {
      const rProd = EGV.DATA.PRODUCTS[rs.productId];
      const rName = rProd ? rProd.name : rs.productId;
      headerQueueHtml +=
        '<button type="button" class="queue-slot is-ready" data-act="collect-workshop" data-uid="' + b.uid + '" title="點擊收取「' + rName + '」">' +
        renderWorkshopSlotThumb(rs.productId, rName) +
        (rs.count > 1 ? '<span class="queue-ready-count">×' + rs.count + '</span>' : '') +
        '<span class="queue-ready-hint">收成</span>' +
        '</button>';
    });

    // 2) Active crafting & queued slots
    for (let q = 0; q < busyCount; q++) {
      const job = b.queue[q];
      const prod = EGV.DATA.PRODUCTS[job.productId];
      const pct = Math.min(100, (job.elapsed / job.duration) * 100);
      const rem = Math.max(0, Math.ceil(job.duration - job.elapsed));
      headerQueueHtml +=
        '<div class="queue-slot busy" title="' + (prod ? prod.name : job.productId) + '">' +
        renderWorkshopSlotThumb(job.productId, prod ? prod.name : job.productId) +
        '<div class="mini-progress"><div class="mini-progress-fill"' + (q === 0 ? ' data-live-ws-fill="1"' : '') + ' style="width:' + pct.toFixed(0) + '%"></div></div>' +
        '<span class="queue-time-txt"' + (q === 0 ? ' data-live-ws-rem="1"' : '') + '>' + (q === 0 ? rem + 's' : '等候') + '</span>' +
        '</div>';
    }

    // 3) Remaining empty unlocked slots (dashed frame + '+' only)
    const usedUnlocked = Math.min(b.maxSlots, busyCount + (freeForReady > 0 ? readySlotModels.length : 0));
    for (let eIdx = usedUnlocked; eIdx < b.maxSlots; eIdx++) {
      headerQueueHtml += '<div class="queue-slot is-empty" aria-label="空置槽"><span class="queue-plus">+</span></div>';
    }

    // 4) Locked expandable slots up to 5
    for (let lIdx = b.maxSlots; lIdx < 5; lIdx++) {
      const expandCost = def.slotExpandCosts[lIdx - 3] || 260;
      const canExpand = lIdx === b.maxSlots;
      headerQueueHtml +=
        '<button type="button" class="queue-slot locked" ' +
        (canExpand ? 'data-act="expand-slot" data-uid="' + b.uid + '"' : 'disabled') +
        ' title="擴充排隊槽（' + expandCost + ' 金幣）">' +
        EGV.ICONS.get('plus') +
        '<span class="queue-expand-cost">' + expandCost + '</span>' +
        '</button>';
    }
    headerQueueHtml += '</div>';

    if (b.queue.length > 0) {
      headerQueueHtml +=
        '<button type="button" class="btn btn-sm ws-speedup-btn" data-act="speedup-workshop" data-uid="' + b.uid + '" title="使用加速券立即完成">' +
        EGV.ICONS.getHud('icon-ticket') + '<span>加速</span></button>';
    }
    headerQueueHtml += '</div>';

    if (els.modalHeaderExtra) {
      els.modalHeaderExtra.innerHTML = headerQueueHtml;
    }

    let html = renderSourceHintBox(state);
    const demands = getActiveDemands(state);

    // Cross-page Active Crafting Goal Pin Banner (compact floating bar if active)
    if (activeCraftingGoal && def.recipes.indexOf(activeCraftingGoal.itemId) !== -1) {
      const gProd = EGV.DATA.PRODUCTS[activeCraftingGoal.itemId];
      const gStock = state.barn[activeCraftingGoal.itemId] || 0;
      const gQueued = b.queue.filter(function (q) { return q.productId === activeCraftingGoal.itemId; }).length;
      const gReady = b.readyItems.filter(function (pid) { return pid === activeCraftingGoal.itemId; }).length;
      const gTotalHave = gStock + gQueued + gReady;
      const gNeed = Math.max(1, activeCraftingGoal.neededQty || 1);
      html +=
        '<div class="goal-pin-bar">' +
        '<div class="goal-pin-info">' +
        EGV.ICONS.get(activeCraftingGoal.itemId) +
        '<span>【' + activeCraftingGoal.sourceLabel + '】需 <strong>' + (gProd ? gProd.name : activeCraftingGoal.itemId) + '</strong> ×' + gNeed +
        '（存 ' + gStock + (gQueued + gReady > 0 ? ' · 做 ' + (gQueued + gReady) : '') + '）' +
        (gTotalHave >= gNeed ? ' ✓' : '') + '</span>' +
        '</div>' +
        '<button type="button" class="btn btn-sm" data-act="dismiss-goal">×</button>' +
        '</div>';
    }

    // Recipes as Township-style vertical Game Tiles (equal height, zero clipping!)
    const sortedRecipes = def.recipes.slice().sort(function (a, c) {
      if (activeCraftingGoal && a === activeCraftingGoal.itemId) return -1;
      if (activeCraftingGoal && c === activeCraftingGoal.itemId) return 1;
      return 0;
    });
    html += '<div class="card-grid-2 game-shelf-grid ws-recipe-grid">';
    sortedRecipes.forEach(function (pid) {
      const p = EGV.DATA.PRODUCTS[pid];
      const locked = p.unlockLevel > state.level;
      const enough = EGV.STATE.hasIngredients(state, p.ingredients);
      const stock = state.barn[pid] || 0;
      const isGoal = activeCraftingGoal && activeCraftingGoal.itemId === pid;
      const demand = demands[pid];
      const queuedCount = b.queue.filter(function (q) { return q.productId === pid; }).length;
      const readyCount = b.readyItems.filter(function (r) { return r === pid; }).length;

      let demandBadge = '';
      if (demand) {
        const met = stock + queuedCount + readyCount >= demand.total;
        demandBadge =
          '<span class="demand-pill game-tile-corner-l' + (met ? ' met' : '') + '" title="訂單需求 ×' + demand.total + '">' +
          renderDemandIcons(demand.sources) +
          '<span>×' + demand.total + (met ? ' ✓' : '') + '</span>' +
          '</span>';
      }

      let ingHtml = '<div class="ingredient-list ws-ing-list">';
      Object.keys(p.ingredients).forEach(function (iid) {
        ingHtml += renderCompactIngredientPill(state, iid, p.ingredients[iid]);
      });
      ingHtml += '</div>';

      const thumbUrl = EGV.ASSETS && EGV.ASSETS.getPreviewUrl ? EGV.ASSETS.getPreviewUrl('product', pid) : null;
      const artHtml = thumbUrl
        ? '<img class="game-tile-img" src="' + thumbUrl + '" alt="' + p.name + '" loading="lazy" />'
        : EGV.ICONS.get(pid);

      html +=
        '<div class="sub-card game-tile-card ws-recipe-card' + (isGoal ? ' goal-highlight' : '') + '">' +
        '<div class="game-tile-art">' +
        demandBadge +
        '<span class="tag tag-aqua game-tile-corner-r">存 ' + stock + '</span>' +
        artHtml +
        '</div>' +
        '<div class="game-tile-name" title="' + p.name + '">' + p.name + '</div>' +
        ingHtml +
        '<div class="ws-tile-meta">' + p.craftTime + 's · +' + p.xp + ' XP</div>' +
        '<div class="game-tile-cta-wrap">' +
        (locked
          ? '<span class="game-tile-status">Lv.' + p.unlockLevel + '</span>'
          : '<button type="button" class="btn btn-sm game-tile-cta ' + (enough ? 'btn-primary' : '') + '" data-act="enqueue" data-uid="' + b.uid + '" data-pid="' + pid + '"' + (!enough || b.queue.length >= b.maxSlots ? ' disabled' : '') + '>排隊</button>') +
        '</div>' +
        '</div>';
    });
    html += '</div>';

    els.modalBody.innerHTML = html;
  }

  function renderTruckModal(state) {
    const stats = EGV.STATE.getPopulationStats(state);
    const bonusPct = Math.floor(stats.happiness / 10) * 3;
    setModalHeaderIcon('icon-truck', 'truck');
    els.modalTitle.textContent = '山谷快遞貨車（6 張即時居民訂單）';
    els.modalSubtitle.textContent =
      '湊齊商品一鍵出貨賺金幣與經驗；當前幸福度額外提供 +' + bonusPct + '% 金幣加成。';

    let html = renderSourceHintBox(state) + '<div class="card-grid-2">';
    state.truckOrders.forEach(function (o) {
      if (o.cooldown > 0) {
        html +=
          '<div class="sub-card" style="align-items:center;justify-content:center;min-height:132px;color:var(--ink-soft);">' +
          EGV.ICONS.get('clock') +
          '<div style="font-size:13px;font-weight:600;" data-live-order-cd="' + o.id + '">新居民訂單送達中 · ' + Math.ceil(o.cooldown) + ' 秒</div>' +
          '</div>';
        return;
      }

      const ready = EGV.STATE.hasIngredients(state, o.items);
      const reqHtml = renderOrderItemsGrid(state, o.items);

      html +=
        '<div class="sub-card' + (ready ? ' ready' : '') + '">' +
        '<div class="sub-card-head">' +
        '<div class="sub-card-title"><span>' + o.customer + '</span></div>' +
        '<span class="tag tag-gold">' + o.coins + ' 幣 · +' + o.xp + ' XP</span>' +
        '</div>' +
        reqHtml +
        '<div class="sub-card-head" style="margin-top:auto;">' +
        '<button class="btn btn-sm" data-act="trash-order" data-id="' + o.id + '">' + EGV.ICONS.get('trash') + '刷新</button>' +
        '<button class="btn btn-sm ' + (ready ? 'btn-primary' : '') + '" data-act="deliver-order" data-id="' + o.id + '"' + (!ready ? ' disabled' : '') + '>' + EGV.ICONS.get('check') + '一鍵出貨</button>' +
        '</div>' +
        '</div>';
    });
    html += '</div>';

    els.modalBody.innerHTML = html;
  }

  function renderTrainModal(state) {
    setModalHeaderIcon('icon-train', 'train');
    els.modalTitle.textContent = '復古蒸汽火車站';
    els.modalSubtitle.textContent = '裝滿 3 節貨箱發車後，火車會從倫敦運回紅磚、原木板、玻璃窗與擴地契約。';

    let html = renderSourceHintBox(state) + '<div class="tab-row">';
    html +=
      '<button class="tab-pill' + (trainTab === 'regular' ? ' active' : '') + '" data-act="train-tab" data-tab="regular">常規建材專列</button>' +
      '<button class="tab-pill' + (trainTab === 'carnival' ? ' active' : '') + '" data-act="train-tab" data-tab="carnival">年度伯爵茶嘉年華專列' + (state.level < 5 ? '（Lv.5）' : '') + '</button>';
    html += '</div>';

    if (trainTab === 'regular') {
      if (state.train.status === 'away') {
        html +=
          '<div class="sub-card" style="align-items:center;padding:24px;text-align:center;">' +
          EGV.ICONS.get('train') +
          '<div style="font-size:15px;font-weight:700;">蒸汽火車正在駛往倫敦採購建材...</div>' +
          '<div style="font-size:13px;color:var(--aqua-deep);font-weight:600;">預計 ' + Math.ceil(state.train.timer) + ' 秒後鳴笛返站</div>' +
          '</div>';
      } else {
        html += '<div class="card-grid-3">';
        state.train.crates.forEach(function (c, idx) {
          const meta = EGV.DATA.getItemMeta(c.itemId);
          const have = EGV.STATE.getItemCount(state, c.itemId);
          const canLoad = !c.loaded && have >= c.qty;
          html +=
            '<div class="sub-card' + (c.loaded ? ' ready' : '') + '">' +
            '<div class="sub-card-head"><span class="tag">車廂 #' + (idx + 1) + '</span>' +
            (c.loaded ? '<span class="tag tag-sage">已裝箱</span>' : '<span class="tag">待裝貨</span>') +
            '</div>' +
            '<div class="sub-card-title">' + EGV.ICONS.get(c.itemId) + '<span>' + (meta ? meta.name : c.itemId) + ' ×' + c.qty + '</span></div>' +
            '<div class="ingredient-list">' + renderIngredientPill(state, c.itemId, c.qty) + '</div>' +
            (c.loaded
              ? '<button class="btn btn-sm" disabled>' + EGV.ICONS.get('check') + '裝箱完成</button>'
              : '<button class="btn btn-sm ' + (canLoad ? 'btn-primary' : '') + '" data-act="load-train" data-idx="' + idx + '"' + (!canLoad ? ' disabled' : '') + '>裝載貨箱</button>') +
            '</div>';
        });
        html += '</div>';
      }

      // Show current rare material stock
      html += '<div class="sub-card"><div class="sub-card-title">目前稀有建材庫存（不佔貨倉格數）</div><div class="item-chip-grid">';
      EGV.DATA.MATERIAL_ORDER.forEach(function (mid) {
        const m = EGV.DATA.MATERIALS[mid];
        html +=
          '<div class="item-chip"><div class="item-chip-left">' +
          EGV.ICONS.get(mid) + '<span>' + m.name + '</span></div><span class="item-chip-count">' +
          (state.materials[mid] || 0) + '</span></div>';
      });
      html += '</div></div>';
    } else {
      // Carnival Special Train
      if (state.level < 5) {
        html +=
          '<div class="sub-card" style="padding:20px;text-align:center;">' +
          '<div style="font-size:15px;font-weight:700;margin-bottom:6px;">年度伯爵茶嘉年華專列</div>' +
          '<p style="font-size:13px;color:var(--ink-soft);">將山谷建設至 Lv.5「皇家認證·最美伯爵茶山谷」，即可開啟皇家嘉年華大考，觸發盛大煙花慶典並進入無盡模式！</p>' +
          '</div>';
      } else {
        html +=
          '<div class="sub-card ready"><div class="sub-card-head"><div class="sub-card-title">' +
          EGV.ICONS.get('sparkle') +
          '<span>皇家嘉年華專列大考' + (state.carnivalCompleted ? '（已榮耀完成）' : '') + '</span></div>' +
          (state.carnivalCompleted ? '<button class="btn btn-sm btn-gold" data-act="replay-fireworks">再放一次煙花</button>' : '') +
          '</div><p style="font-size:12.5px;color:var(--ink-soft);">裝滿以下 3 節頂級英倫茶點禮車，即可獲頒皇家認證與 +2,000 金幣慶典大獎！</p></div>';

        html += '<div class="card-grid-3">';
        state.carnivalCrates.forEach(function (c, idx) {
          const meta = EGV.DATA.getItemMeta(c.itemId);
          const have = EGV.STATE.getItemCount(state, c.itemId);
          const canLoad = !c.loaded && have >= c.qty;
          html +=
            '<div class="sub-card' + (c.loaded ? ' ready' : '') + '">' +
            '<div class="sub-card-title">' + EGV.ICONS.get(c.itemId) + '<span>' + c.label + '</span></div>' +
            '<div class="ingredient-list">' + renderIngredientPill(state, c.itemId, c.qty) + '</div>' +
            (c.loaded
              ? '<button class="btn btn-sm" disabled>' + EGV.ICONS.get('check') + '已裝車</button>'
              : '<button class="btn btn-sm ' + (canLoad ? 'btn-gold' : '') + '" data-act="load-carnival" data-idx="' + idx + '"' + (!canLoad ? ' disabled' : '') + '>裝入皇家專列</button>') +
            '</div>';
        });
        html += '</div>';
      }
    }

    els.modalBody.innerHTML = html;
  }

  function renderStorageModal(state) {
    const siloUsed = EGV.STATE.getSiloUsed(state);
    const siloCap = EGV.STATE.getSiloCapacity(state);
    const barnUsed = EGV.STATE.getBarnUsed(state);
    const barnCap = EGV.STATE.getBarnCapacity(state);
    const siloCost = EGV.DATA.getStorageUpgradeCost('silo', state.siloLevel);
    const barnCost = EGV.DATA.getStorageUpgradeCost('barn', state.barnLevel);

    setModalHeaderIcon('icon-storage', 'barn');
    els.modalTitle.textContent = '雙倉庫管理與擴充';
    els.modalSubtitle.textContent = '使用蒸汽火車運回的建材升級容量（每次 +25 格）；稀有建材獨立存放不佔貨倉。';

    function renderStorageTile(kind, id, name, qty) {
      const url = EGV.ASSETS && EGV.ASSETS.getPreviewUrl ? EGV.ASSETS.getPreviewUrl(kind, id) : null;
      const imgHtml = url
        ? '<img class="storage-tile-img" src="' + url + '" alt="' + name + '" />'
        : EGV.ICONS.get(id);
      return (
        '<div class="storage-icon-tile' + (qty === 0 ? ' empty' : '') + '" title="' + name + '（庫存 ' + qty + '）">' +
        imgHtml +
        '<span class="storage-tile-qty">' + qty + '</span>' +
        '</div>'
      );
    }

    function formatUpgradeReqs(cost) {
      let s = '<div class="ingredient-list">';
      s += '<span class="ing-pill' + (state.coins < cost.coins ? ' missing' : '') + '">' + EGV.ICONS.get('coin') + cost.coins + '</span>';
      Object.keys(cost.materials).forEach(function (m) {
        const req = cost.materials[m];
        const have = state.materials[m] || 0;
        s += '<span class="ing-pill' + (have < req ? ' missing' : '') + '" title="' + EGV.DATA.MATERIALS[m].name + '">' + EGV.ICONS.get(m) + have + '/' + req + '</span>';
      });
      s += '</div>';
      return s;
    }

    const canUpSilo = state.coins >= siloCost.coins && EGV.STATE.hasIngredients(state, siloCost.materials);
    const canUpBarn = state.coins >= barnCost.coins && EGV.STATE.hasIngredients(state, barnCost.materials);

    let html = '';
    if (siloCap - siloUsed <= 10 || barnCap - barnUsed <= 10) {
      html +=
        '<div class="source-hint-card" style="border-color:rgba(200,125,101,0.5);background:rgba(200,125,101,0.12);">' +
        '<div class="source-hint-text">容量提醒：' +
        (siloCap - siloUsed <= 10 ? '糧倉剩 ' + (siloCap - siloUsed) + ' 格 ' : '') +
        (barnCap - barnUsed <= 10 ? '貨倉剩 ' + (barnCap - barnUsed) + ' 格' : '') +
        '</div></div>';
    }

    // Silo Card (#7: Clean 3D Icon + Number Tiles!)
    html +=
      '<div class="sub-card">' +
      '<div class="sub-card-head">' +
      '<div class="sub-card-title">' + EGV.ICONS.get('silo') + '<span>農作物糧倉</span></div>' +
      '<span class="tag tag-aqua">' + siloUsed + ' / ' + siloCap + '</span>' +
      '</div>' +
      '<div class="meter-row"><div class="meter-bar"><div class="meter-fill' + (siloUsed / siloCap > 0.85 ? ' warn' : '') + '" style="width:' + Math.min(100, (siloUsed / siloCap) * 100).toFixed(1) + '%"></div></div>' +
      '<button class="btn btn-sm ' + (canUpSilo ? 'btn-primary' : '') + '" data-act="upgrade-storage" data-kind="silo"' + (!canUpSilo ? ' disabled' : '') + '>+25 格</button></div>' +
      formatUpgradeReqs(siloCost) +
      '<div class="storage-tile-grid">';
    EGV.DATA.CROP_ORDER.forEach(function (cid) {
      const c = EGV.DATA.CROPS[cid];
      html += renderStorageTile('crop', cid, c.name, state.silo[cid] || 0);
    });
    html += '</div></div>';

    // Barn Card (#7: Clean 3D Icon + Number Tiles!)
    html +=
      '<div class="sub-card">' +
      '<div class="sub-card-head">' +
      '<div class="sub-card-title">' + EGV.ICONS.get('barn') + '<span>商品貨倉</span></div>' +
      '<span class="tag tag-aqua">' + barnUsed + ' / ' + barnCap + '</span>' +
      '</div>' +
      '<div class="meter-row"><div class="meter-bar"><div class="meter-fill' + (barnUsed / barnCap > 0.85 ? ' warn' : '') + '" style="width:' + Math.min(100, (barnUsed / barnCap) * 100).toFixed(1) + '%"></div></div>' +
      '<button class="btn btn-sm ' + (canUpBarn ? 'btn-primary' : '') + '" data-act="upgrade-storage" data-kind="barn"' + (!canUpBarn ? ' disabled' : '') + '>+25 格</button></div>' +
      formatUpgradeReqs(barnCost) +
      '<div class="storage-tile-grid">';
    Object.keys(EGV.DATA.PRODUCTS).forEach(function (pid) {
      const p = EGV.DATA.PRODUCTS[pid];
      html += renderStorageTile('product', pid, p.name, state.barn[pid] || 0);
    });
    html += '</div></div>';

    // Materials Card (#7: Clean 3D Icon + Number Tiles!)
    html += '<div class="sub-card"><div class="sub-card-title">' + EGV.ICONS.get('wrench') + '<span>稀有建材與道具</span></div><div class="storage-tile-grid">';
    EGV.DATA.MATERIAL_ORDER.forEach(function (mid) {
      const m = EGV.DATA.MATERIALS[mid];
      html += renderStorageTile('material', mid, m.name, state.materials[mid] || 0);
    });
    html += renderStorageTile('material', 'ticket', '沙漏加速券', state.speedupTickets);
    html += '</div></div>';

    els.modalBody.innerHTML = html;
  }

  function renderCatalogHeader(mode) {
    setModalHeaderIcon(mode === 'shop' ? 'icon-shop' : 'icon-build', mode === 'shop' ? 'shop' : 'build');
    els.modalTitle.innerHTML =
      '<div class="catalog-top-tabs" role="tablist" aria-label="建造與商店分頁">' +
      '<button type="button" role="tab" class="tab-pill catalog-main-tab' + (mode === 'build' ? ' active' : '') + '" data-act="catalog-mode" data-mode="build" aria-selected="' + (mode === 'build') + '">建造</button>' +
      '<button type="button" role="tab" class="tab-pill catalog-main-tab' + (mode === 'shop' ? ' active' : '') + '" data-act="catalog-mode" data-mode="shop" aria-selected="' + (mode === 'shop') + '">商店</button>' +
      '</div>';
    els.modalSubtitle.textContent = '';
  }

  function renderShopModal(state) {
    renderCatalogHeader('shop');

    const tabs = [
      { id: 'seeds', label: '種子商店' },
      { id: 'supplies', label: '特惠補給' },
    ];

    let html = renderSourceHintBox(state) + '<div class="tab-row catalog-subtabs">';
    tabs.forEach(function (t) {
      html +=
        '<button type="button" class="tab-pill' + (shopTab === t.id ? ' active' : '') + '" data-act="shop-tab" data-tab="' + t.id + '">' + t.label + '</button>';
    });
    html += '</div>';

    if (shopTab === 'supplies') {
      html +=
        '<div class="catalog-empty-shelf">' +
        '<div class="sub-card game-tile-card catalog-coming-card">' +
        '<div class="game-tile-art">' + EGV.ICONS.get('sparkle') + '</div>' +
        '<div class="game-tile-name">山谷特惠補給</div>' +
        '<div class="ws-tile-meta">季節裝飾・加速禮包・建材市集</div>' +
        '<div class="game-tile-cta-wrap"><span class="game-tile-status is-gold">即將推出</span></div>' +
        '</div>' +
        '</div>';
      els.modalBody.innerHTML = html;
      return;
    }

    html += '<div class="card-grid-2 game-shelf-grid catalog-grid">';
    EGV.DATA.CROP_ORDER.forEach(function (cid) {
      const c = EGV.DATA.CROPS[cid];
      const owned = EGV.STATE.isCropUnlocked(state, cid);
      const lvLocked = c.unlockLevel > state.level;
      const afford = state.coins >= (c.seedCost || 0);
      const thumbUrl = EGV.ASSETS && EGV.ASSETS.getPreviewUrl ? EGV.ASSETS.getPreviewUrl('crop', cid) : null;
      const artHtml = thumbUrl
        ? '<img class="game-tile-img" src="' + thumbUrl + '" alt="' + c.name + '" loading="lazy" />'
        : EGV.ICONS.get(cid);

      html +=
        '<div class="sub-card game-tile-card catalog-card' + (owned ? ' ready' : '') + '" title="' + (c.desc || c.name) + '">' +
        '<div class="game-tile-art">' +
        '<span class="tag tag-sage game-tile-corner-l">+' + c.xp + ' XP</span>' +
        '<span class="tag tag-aqua game-tile-corner-r">' + c.growTime + 's</span>' +
        artHtml +
        '</div>' +
        '<div class="game-tile-name">' + c.name + '</div>' +
        '<div class="game-tile-cta-wrap">' +
        (owned
          ? '<span class="game-tile-status is-ok">已解鎖</span>'
          : (lvLocked
            ? '<span class="game-tile-status">Lv.' + c.unlockLevel + '</span>'
            : '<button type="button" class="btn btn-sm game-tile-cta ' + (afford ? 'btn-gold' : '') + '" data-act="buy-seed" data-cid="' + cid + '"' + (!afford ? ' disabled' : '') + '>' + EGV.ICONS.getHud('icon-coin') + '<span>' + c.seedCost + '</span></button>')) +
        '</div>' +
        '</div>';
    });
    html += '</div>';
    els.modalBody.innerHTML = html;
  }

  function renderBuildModal(state) {
    renderCatalogHeader('build');

    const tabs = [
      { id: 'workshop', label: '茶點工坊' },
      { id: 'farm', label: '肥沃農田' },
      { id: 'housing', label: '住宅人口' },
      { id: 'community', label: '社區地標' },
      { id: 'decor', label: '道路景觀' },
    ];
    if (buildTab === 'seeds') buildTab = 'workshop';

    let html = renderSourceHintBox(state) + '<div class="tab-row catalog-subtabs">';
    tabs.forEach(function (t) {
      html +=
        '<button type="button" class="tab-pill' + (buildTab === t.id ? ' active' : '') + '" data-act="build-tab" data-tab="' + t.id + '">' + t.label + '</button>';
    });
    html += '</div><div class="card-grid-2 game-shelf-grid catalog-grid">';

    const stats = EGV.STATE.getPopulationStats(state);
    Object.keys(EGV.DATA.BUILDINGS).forEach(function (bid) {
      const def = EGV.DATA.BUILDINGS[bid];
      if (def.category !== buildTab) return;
      const count = EGV.STATE.getBuildingCount(state, bid);
      const maxAllowed = bid === 'farmland' ? stats.maxFarms : def.maxCount;
      const cost = EGV.STATE.getBuildingCost(state, bid);
      const vipLocked = def.vipExclusive && !(state.vip && state.vip.conservatoryUnlocked);
      const locked = def.unlockLevel > state.level || vipLocked;
      const maxed = count >= maxAllowed;
      const afford = state.coins >= cost;

      let specTag = def.size + '×' + def.size;
      if (def.popBonus) specTag = '+' + def.popBonus + ' 人';
      else if (def.happinessBonus) specTag = '+' + def.happinessBonus + ' 幸';

      const fallbackIcon = bid === 'farmland' ? 'assam-tea' : (bid === 'cobblestone-path' ? 'compass' : 'build');
      const thumbUrl = EGV.ASSETS && EGV.ASSETS.getPreviewUrl ? EGV.ASSETS.getPreviewUrl('building', bid) : null;
      const artHtml = thumbUrl
        ? '<img class="game-tile-img" src="' + thumbUrl + '" alt="' + def.name + '" loading="lazy" />'
        : EGV.ICONS.get(fallbackIcon);

      html +=
        '<div class="sub-card game-tile-card catalog-card" title="' + (def.desc || def.name) + '">' +
        '<div class="game-tile-art">' +
        '<span class="tag tag-sage game-tile-corner-l">' + specTag + '</span>' +
        '<span class="tag game-tile-corner-r">' + count + '/' + maxAllowed + '</span>' +
        artHtml +
        '</div>' +
        '<div class="game-tile-name">' + def.name + '</div>' +
        '<div class="game-tile-cta-wrap">' +
        (locked
          ? '<span class="game-tile-status is-gold">' + (vipLocked ? 'VIP 限定' : 'Lv.' + def.unlockLevel) + '</span>'
          : (maxed
            ? '<span class="game-tile-status">已達上限</span>'
            : '<button type="button" class="btn btn-sm game-tile-cta ' + (afford ? 'btn-primary' : '') + '" data-act="start-place" data-bid="' + bid + '"' + (!afford ? ' disabled' : '') + '>' + EGV.ICONS.getHud('icon-coin') + '<span>' + cost + '</span></button>')) +
        '</div>' +
        '</div>';
    });
    html += '</div>';

    els.modalBody.innerHTML = html;
  }

  function renderZoneModal(state, zone) {
    const stats = EGV.STATE.getPopulationStats(state);
    const deeds = state.materials['land-deed'] || 0;
    const canUnlock =
      state.coins >= zone.coins && deeds >= zone.deeds && stats.maxPop >= zone.minPop;

    els.modalIcon.innerHTML = EGV.ICONS.get('sparkle');
    els.modalTitle.textContent = '驅散薄霧 · ' + zone.name;
    els.modalSubtitle.textContent = '解鎖這片河谷迷霧地皮後，可自由擴建農田、工坊與湖畔別墅。';

    els.modalBody.innerHTML =
      '<div class="sub-card">' +
      '<div class="ingredient-list">' +
      '<span class="ing-pill' + (state.coins < zone.coins ? ' missing' : '') + '">' + EGV.ICONS.get('coin') + '金幣 ' + state.coins + ' / ' + zone.coins + '</span>' +
      '<span class="ing-pill' + (deeds < zone.deeds ? ' missing' : '') + '">' + EGV.ICONS.get('land-deed') + '擴地契約 ' + deeds + ' / ' + zone.deeds + '</span>' +
      '<span class="ing-pill' + (stats.maxPop < zone.minPop ? ' missing' : '') + '">' + EGV.ICONS.get('pop') + '人口上限 ' + stats.maxPop + ' / ' + zone.minPop + '</span>' +
      '</div>' +
      '<p style="font-size:12.5px;color:var(--ink-soft);">小貼士：派發蒸汽火車即可穩定帶回「擴地契約」，興建紅磚小屋可提升人口上限。</p>' +
      '<div><button class="btn ' + (canUnlock ? 'btn-primary' : '') + '" data-act="unlock-zone" data-zid="' + zone.id + '"' + (!canUnlock ? ' disabled' : '') + '>驅散河谷迷霧（+45 XP）</button></div>' +
      '</div>';
  }

  function renderMilestoneModal(state) {
    const stats = EGV.STATE.getPopulationStats(state);
    els.modalIcon.innerHTML = EGV.ICONS.get('milestone');
    els.modalTitle.textContent = '5 級柔性山谷成長里程碑';
    els.modalSubtitle.textContent = '無時間壓力，依照自己的節奏建設並解鎖全新茶點工坊與年度嘉年華。';

    let html = '<div class="sub-card"><div class="sub-card-head"><div class="sub-card-title">' + EGV.ICONS.get('pop') + '<span>莊園主檔案 · 更換頭像</span></div><span class="tag tag-gold">點擊即時切換</span></div><div class="avatar-picker-row">';
    PLAYER_AVATARS.forEach(function (av) {
      const selected = (state.avatarId || 'butler-alfred') === av.id;
      const avSrc = resolveAvatarSrc(av.id);
      html +=
        '<button type="button" class="avatar-pick-btn' + (selected ? ' active' : '') + '" data-act="pick-avatar" data-avatar="' + av.id + '">' +
        '<span class="avatar-pick-circle">' + (avSrc ? '<img src="' + avSrc + '" alt="' + av.label + '" />' : EGV.ICONS.get('pop')) + '</span>' +
        '<span class="avatar-pick-label">' + av.label + '</span>' +
        '</button>';
    });
    html += '</div></div>';
    EGV.DATA.LEVELS.forEach(function (lv) {
      const done = state.level >= lv.level;
      const isNext = state.level + 1 === lv.level;
      const r = lv.req;

      let reqHtml = '';
      if (lv.level > 1) {
        reqHtml = '<div class="req-chips">';
        reqHtml += '<span class="req-chip' + (state.xp >= r.xp ? ' met' : '') + '">經驗 ' + state.xp + '/' + r.xp + '</span>';
        if (r.orders) reqHtml += '<span class="req-chip' + (state.ordersCompleted >= r.orders ? ' met' : '') + '">完成訂單 ' + state.ordersCompleted + '/' + r.orders + '</span>';
        if (r.pop) reqHtml += '<span class="req-chip' + (stats.maxPop >= r.pop ? ' met' : '') + '">人口上限 ' + stats.maxPop + '/' + r.pop + '</span>';
        if (r.happiness) reqHtml += '<span class="req-chip' + (stats.happiness >= r.happiness ? ' met' : '') + '">幸福度 ' + stats.happiness + '/' + r.happiness + '</span>';
        if (r.expansions) reqHtml += '<span class="req-chip' + (state.unlockedZones.length >= r.expansions ? ' met' : '') + '">迷霧擴地 ' + state.unlockedZones.length + '/' + r.expansions + '</span>';
        reqHtml += '</div>';
      }

      html +=
        '<div class="milestone-row' + (done ? ' done' : (isNext ? ' current' : '')) + '">' +
        '<div>' +
        '<div style="font-size:14px;font-weight:700;">Lv.' + lv.level + ' · ' + lv.title + '</div>' +
        '<div style="font-size:12px;color:var(--ink-soft);margin-top:2px;">' + lv.subtitle + '</div>' +
        '<div style="font-size:11.5px;color:var(--aqua-deep);margin-top:4px;">解鎖：' + lv.unlocksText + '</div>' +
        reqHtml +
        '</div>' +
        '<span class="tag ' + (done ? 'tag-sage' : (isNext ? 'tag-aqua' : '')) + '">' + (done ? '已達成' : (isNext ? '目標中' : '未達')) + '</span>' +
        '</div>';
    });

    if (state.level >= 5) {
      html +=
        '<div class="sub-card ready"><div class="sub-card-head">' +
        '<div class="sub-card-title">' + EGV.ICONS.get('sparkle') + '<span>年度伯爵茶嘉年華皇家專列</span></div>' +
        '<button class="btn btn-gold btn-sm" data-act="goto-carnival">前往嘉年華專列</button>' +
        '</div></div>';
    }

    els.modalBody.innerHTML = html;
  }

  function renderSettingsModal(state) {
    const onSplash = EGV.SPLASH.isActive();
    const audioOn = EGV.AUDIO.isEnabled();
    els.modalIcon.innerHTML = EGV.ICONS.get('settings');
    els.modalTitle.textContent = '遊戲設定與存檔備份';
    els.modalSubtitle.textContent = 'LocalStorage 獨立鍵名：' + EGV.STORAGE.SAVE_KEY + '（每 10 秒自動存檔）';

    const jsonStr = EGV.STORAGE.serialize(state);
    els.modalBody.innerHTML =
      '<div class="sub-card">' +
      '<div class="sub-card-title">音效與新手引導</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '<button class="btn ' + (audioOn ? 'btn-primary' : '') + '" data-act="toggle-audio-setting">' +
      EGV.ICONS.get(audioOn ? 'soundOn' : 'soundOff') +
      (audioOn ? '背景音樂／音效：已開啟' : '背景音樂／音效：已靜音') +
      '</button>' +
      (!onSplash
        ? '<button class="btn" data-act="replay-ftue">' + EGV.ICONS.get('sparkle') + '重播新手教學</button>' +
          '<button class="btn" data-act="return-splash">返回標題封面</button>'
        : '') +
      '</div>' +
      '</div>' +
      '<div class="sub-card">' +
      '<div class="sub-card-title">存檔管理與跨裝置備份</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      (!onSplash ? '<button class="btn btn-primary" data-act="save-now">立即存檔</button>' : '') +
      '<button class="btn" data-act="download-json">下載 .json 備份檔</button>' +
      '<button class="btn" data-act="copy-json">複製 JSON 存檔碼</button>' +
      '<button class="btn btn-danger" data-act="reset-valley">重置新山谷</button>' +
      '</div>' +
      '</div>' +
      '<div class="sub-card">' +
      '<div class="sub-card-title">JSON 存檔碼（可貼上備份碼後點擊還原）</div>' +
      '<textarea class="json-box" id="save-json-textarea">' + jsonStr.replace(/</g, '&lt;') + '</textarea>' +
      '<div><button class="btn btn-primary btn-sm" data-act="import-json">匯入並還原此 JSON 存檔</button></div>' +
      '</div>';
  }

  function renderCarnivalWinModal(state) {
    els.modalIcon.innerHTML = EGV.ICONS.get('sparkle');
    els.modalTitle.textContent = '皇家認證 · 最美伯爵茶山谷！';
    els.modalSubtitle.textContent = '年度伯爵茶嘉年華專列圓滿發車，全山谷施放慶典煙花！';

    els.modalBody.innerHTML =
      '<div class="sub-card ready" style="text-align:center;padding:22px;gap:12px;">' +
      '<div style="font-size:18px;font-weight:700;color:var(--gold-dark);">恭喜獲得英倫皇家茶谷勳章</div>' +
      '<p style="font-size:13px;line-height:1.6;color:var(--ink);">從第一片河畔阿薩姆茶葉到三層架皇家下午茶，您已親手打造出香氣四溢的伯爵茶山谷！已獲頒 +2,000 金幣與 +10 沙漏加速券，現在可隨時留在無盡自由建設模式中繼續美化山谷。</p>' +
      '<div style="display:flex;justify-content:center;gap:10px;margin-top:6px;">' +
      '<button class="btn btn-gold" data-act="replay-fireworks">再施放一次慶典煙花</button>' +
      '<button class="btn btn-primary" data-act="close-modal">進入無盡自由建設模式</button>' +
      '</div>' +
      '</div>';
  }

  function handleModalAction(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.getAttribute('data-act');
    const state = getState();

    if (act === 'enqueue') {
      EGV.SIM.enqueueProduct(state, btn.getAttribute('data-uid'), btn.getAttribute('data-pid'));
      renderActiveModal();
    } else if (act === 'expand-slot') {
      EGV.SIM.expandWorkshopSlot(state, btn.getAttribute('data-uid'));
      renderActiveModal();
    } else if (act === 'collect-workshop') {
      EGV.SIM.collectWorkshopReady(state, btn.getAttribute('data-uid'));
      renderActiveModal();
    } else if (act === 'speedup-workshop') {
      EGV.SIM.speedupWorkshop(state, btn.getAttribute('data-uid'));
      renderActiveModal();
    } else if (act === 'deliver-order') {
      EGV.SIM.deliverTruckOrder(state, btn.getAttribute('data-id'));
      renderActiveModal();
    } else if (act === 'trash-order') {
      EGV.SIM.trashTruckOrder(state, btn.getAttribute('data-id'));
      renderActiveModal();
    } else if (act === 'train-tab') {
      trainTab = btn.getAttribute('data-tab');
      renderActiveModal();
    } else if (act === 'load-train') {
      EGV.SIM.loadTrainCrate(state, parseInt(btn.getAttribute('data-idx'), 10));
      renderActiveModal();
    } else if (act === 'load-carnival') {
      EGV.SIM.loadCarnivalCrate(state, parseInt(btn.getAttribute('data-idx'), 10));
      renderActiveModal();
    } else if (act === 'goto-carnival') {
      trainTab = 'carnival';
      openModal('train');
    } else if (act === 'upgrade-storage') {
      EGV.SIM.upgradeStorage(state, btn.getAttribute('data-kind'));
      renderActiveModal();
    } else if (act === 'catalog-mode') {
      const nextMode = btn.getAttribute('data-mode') === 'shop' ? 'shop' : 'build';
      if (activeModal && activeModal.kind !== nextMode) {
        activeModal.kind = nextMode;
        activeSourceHint = null;
        renderActiveModal();
      }
    } else if (act === 'build-tab') {
      buildTab = btn.getAttribute('data-tab');
      renderActiveModal();
    } else if (act === 'shop-tab') {
      shopTab = btn.getAttribute('data-tab');
      renderActiveModal();
    } else if (act === 'dismiss-goal') {
      activeCraftingGoal = null;
      renderActiveModal();
    } else if (act === 'buy-seed') {
      EGV.SIM.buyCropSeed(state, btn.getAttribute('data-cid'));
      renderActiveModal();
    } else if (act === 'start-place') {
      const bid = btn.getAttribute('data-bid');
      closeModal();
      EGV.INPUT.setMode('place', bid);
    } else if (act === 'unlock-zone') {
      if (EGV.SIM.unlockZone(state, btn.getAttribute('data-zid'))) {
        closeModal();
      } else {
        renderActiveModal();
      }
    } else if (act === 'item-source') {
      activeSourceHint = { itemId: btn.getAttribute('data-item') };
      renderActiveModal();
    } else if (act === 'close-source-hint') {
      activeSourceHint = null;
      renderActiveModal();
    } else if (act === 'jump-source') {
      jumpToItemSource(btn.getAttribute('data-item'));
    } else if (act === 'toggle-audio-setting') {
      const on = EGV.AUDIO.toggle();
      const iconId = on ? 'icon-sound-on' : 'icon-sound-off';
      els.audioIcon.setAttribute('data-hud-icon', iconId);
      els.audioIcon.removeAttribute('data-hud-applied');
      els.audioIcon.innerHTML = EGV.ICONS.getHud(iconId);
      els.audioBtn.classList.toggle('active', on);
      renderSettingsModal(state);
    } else if (act === 'replay-ftue') {
      closeModal();
      if (EGV.FTUE) EGV.FTUE.start(true);
    } else if (act === 'return-splash') {
      EGV.STORAGE.save(state);
      closeModal();
      if (EGV.FTUE) EGV.FTUE.hide();
      EGV.SPLASH.show();
    } else if (act === 'save-now') {
      EGV.STORAGE.save(state);
      showToast('已手動儲存山谷進度！', 'accent');
    } else if (act === 'download-json') {
      EGV.STORAGE.downloadBackup(state);
      showToast('已下載 JSON 存檔備份檔案。', 'accent');
    } else if (act === 'copy-json') {
      const box = document.getElementById('save-json-textarea');
      if (box) {
        box.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(box.value).catch(function () {});
        } else {
          document.execCommand('copy');
        }
        showToast('已複製 JSON 存檔碼至剪貼簿！', 'accent');
      }
    } else if (act === 'import-json') {
      const box = document.getElementById('save-json-textarea');
      if (!box) return;
      try {
        const loaded = EGV.STORAGE.hydrate(box.value.trim());
        replaceState(loaded);
        EGV.STORAGE.save(loaded);
        EGV.SPLASH.refreshSavePreview();
        closeModal();
        showToast('已成功匯入並還原山谷存檔！', 'accent');
      } catch (err) {
        showToast(err.message || 'JSON 格式無效，匯入失敗。', 'warn');
      }
    } else if (act === 'reset-valley') {
      if (global.confirm('確定要清空目前進度並重新建立一座全新的伯爵茶山谷嗎？')) {
        EGV.STORAGE.clear();
        const fresh = EGV.STATE.createInitialState();
        replaceState(fresh);
        EGV.STORAGE.save(fresh);
        EGV.SPLASH.refreshSavePreview();
        closeModal();
        showToast('已重置為全新山谷！', 'accent');
      }
    } else if (act === 'fulfill-vip') {
      if (EGV.VIP && EGV.VIP.fulfill(state)) {
        closeModal();
      } else {
        renderActiveModal();
      }
    } else if (act === 'pick-avatar') {
      state.avatarId = btn.getAttribute('data-avatar') || 'butler-alfred';
      if (EGV.STORAGE && EGV.STORAGE.save) EGV.STORAGE.save(state);
      EGV.AUDIO.playPop();
      updateHud();
      renderMilestoneModal(state);
      showToast('已更換莊園主頭像並自動存檔！', 'accent');
    } else if (act === 'replay-fireworks') {
      EGV.SIM.spawnFireworks(state, 7);
    } else if (act === 'close-modal') {
      closeModal();
    }
  }

  EGV.UI = {
    init: init,
    updateHud: updateHud,
    updateModeBanner: updateModeBanner,
    showToast: showToast,
    showVillagerQuote: showVillagerQuote,
    openModal: openModal,
    closeModal: closeModal,
    refreshActiveModal: refreshActiveModal,
    setCropBarOpen: setCropBarOpen,
    isCropBarOpen: isCropBarOpen,
  };
})(window);
