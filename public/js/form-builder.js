/**
 * Form Builder — form-builder.js
 */
(function () {
  'use strict';

  /* ═══════════════════════════════════════════════════════════
     STATE
  ═══════════════════════════════════════════════════════════ */
  let fields        = [];
  let selectedId    = null;
  let history       = [];
  let historyIndex  = -1;
  let pendingDelete = null;

  // Drag state — stored on a plain object so it survives across
  // event boundaries without relying on dataTransfer (which is
  // cleared by the time dragend fires in Firefox).
  const drag = {
    active:      false,
    fromPalette: false,
    fieldType:   null,   // palette drag: which type
    srcIndex:    null,   // canvas drag: source index
  };

  let _idSeq = Date.now();
  function uid() { return 'f_' + (++_idSeq); }

  /* ═══════════════════════════════════════════════════════════
     FIELD DEFINITIONS
  ═══════════════════════════════════════════════════════════ */
  const FIELD_DEFS = {
    text:        { label: 'Text Input',    group: 'input'    },
    textarea:    { label: 'Text Area',     group: 'input'    },
    number:      { label: 'Number Input',  group: 'input'    },
    email:       { label: 'Email Input',   group: 'input'    },
    phone:       { label: 'Phone Input',   group: 'input'    },
    dropdown:    { label: 'Dropdown',      group: 'choice'   },
    radio:       { label: 'Radio Buttons', group: 'choice'   },
    checkbox:    { label: 'Checkboxes',    group: 'choice'   },
    date:        { label: 'Date Picker',   group: 'input'    },
    file:        { label: 'File Upload',   group: 'input'    },
    title:       { label: 'Title',         group: 'layout'   },
    description: { label: 'Description',  group: 'layout'   },
    newline:     { label: 'New Line',      group: 'layout'   },
    pagebreak:   { label: 'Page Break',    group: 'layout'   },
    hidden:      { label: 'Hidden Field',  group: 'input'    },
    state:       { label: 'State',         group: 'location' },
    city:        { label: 'City',          group: 'location' },
    state_city:  { label: 'State & City',  group: 'location' },
  };

  function defaultField(type) {
    const base = {
      id:         uid(),
      type,
      label:      FIELD_DEFS[type] ? FIELD_DEFS[type].label : 'Field',
      placeholder:'',
      required:   false,
      cssClass:   '',
      defaultVal: '',
    };
    if (['text','textarea'].includes(type))           { base.minChars = ''; base.maxChars = ''; }
    if (['dropdown','radio','checkbox'].includes(type)){ base.options = ['Option 1','Option 2']; }
    if (type === 'title')       { base.label   = 'Section Title'; }
    if (type === 'description') { base.label   = ''; base.content = 'Enter your description here.'; }
    return base;
  }

  /* ═══════════════════════════════════════════════════════════
     HISTORY
  ═══════════════════════════════════════════════════════════ */
  function snapshot() {
    history = history.slice(0, historyIndex + 1);
    history.push({ fields: JSON.parse(JSON.stringify(fields)), selectedId });
    historyIndex = history.length - 1;
    updateUndoRedo();
  }

  function undo() {
    if (historyIndex <= 0) return;
    historyIndex--;
    restoreState(history[historyIndex]);
  }

  function redo() {
    if (historyIndex >= history.length - 1) return;
    historyIndex++;
    restoreState(history[historyIndex]);
  }

  function restoreState(state) {
    fields     = JSON.parse(JSON.stringify(state.fields));
    selectedId = state.selectedId;
    updateUndoRedo();
    renderCanvas();
    if (selectedId) openOptionsForId(selectedId);
  }

  function updateUndoRedo() {
    document.getElementById('undoBtn').disabled = historyIndex <= 0;
    document.getElementById('redoBtn').disabled = historyIndex >= history.length - 1;
  }

  /* ═══════════════════════════════════════════════════════════
     LOCAL STORAGE
  ═══════════════════════════════════════════════════════════ */
  const LS_KEY = 'fb_state_v1';

  function saveToLS() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        fields,
        formTitle: document.getElementById('formTitle').value
      }));
    } catch(e) {}
  }

  function loadFromLS() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data.fields)) fields = data.fields;
      if (data.formTitle) {
        const ti = document.getElementById('formTitle');
        ti.value = data.formTitle;
        document.getElementById('titleCount').textContent = data.formTitle.length;
      }
    } catch(e) {}
  }

  /* ═══════════════════════════════════════════════════════════
     RENDER
  ═══════════════════════════════════════════════════════════ */

  /**
   * renderCanvas — rebuilds ONLY the left-side field cards.
   * Never touches the options panel, so focused inputs keep focus.
   */
  function renderCanvas() {
    const list  = document.getElementById('fieldList');
    const empty = document.getElementById('canvasEmpty');

    list.innerHTML = '';

    if (fields.length === 0) {
      empty.style.display = '';
    } else {
      empty.style.display = 'none';
      fields.forEach((field, index) => {
        list.appendChild(buildFieldCard(field, index));
      });
    }

    updateFieldCount();
    saveToLS();
  }

  /**
   * render — full render: canvas + options panel.
   * Only called on structural changes (add, delete, duplicate, undo/redo, load).
   * Never called while the user is typing in the options panel.
   */
  function render() {
    renderCanvas();

    // Rebuild options panel only on structural changes, not on every keypress.
    // openOptionsForId is called explicitly after structural operations.
  }

  /* ─── Field card DOM builder ────────────────────────────── */
  function buildFieldCard(field, index) {
    const isSelected = field.id === selectedId;
    const def        = FIELD_DEFS[field.type] || { label: 'Field' };

    const card = document.createElement('div');
    card.className = 'fb-field-card' + (isSelected ? ' fb-field-card--selected' : '');
    card.dataset.fieldId = field.id;
    card.dataset.index   = index;
    card.draggable       = true;

    card.innerHTML = `
      <div class="fb-field-card__actions">
        <button class="fb-action-btn fb-action-btn--drag" data-action="drag" title="Drag to reorder">
          <i class="fa fa-grip-vertical"></i>
        </button>
        <button class="fb-action-btn" data-action="edit" title="Edit field">
          <i class="fa fa-edit"></i>
        </button>
        <button class="fb-action-btn" data-action="duplicate" title="Duplicate field">
          <i class="fa fa-copy"></i>
        </button>
        <button class="fb-action-btn fb-action-btn--delete" data-action="delete" title="Delete field">
          <i class="fa fa-trash"></i>
        </button>
      </div>
      <div class="fb-field-card__header">
        <span class="fb-field-card__type-badge">${def.label}</span>
        ${field.label
          ? `<span class="fb-field-card__label-preview">${escHtml(field.label)}${field.required ? '<span class="fb-required-star">*</span>' : ''}</span>`
          : ''}
      </div>
      <div class="fb-field-preview">${buildFieldPreview(field)}</div>
    `;

    /* ── Card drag events (reorder) ─────────────────────── */
    card.addEventListener('dragstart', function(e) {
      drag.active      = true;
      drag.fromPalette = false;
      drag.srcIndex    = index;
      e.dataTransfer.effectAllowed = 'move';
      // Store type in dataTransfer as a fallback (not used for logic)
      e.dataTransfer.setData('text/plain', field.id);
      card.classList.add('fb-field-card--dragging');
    });

    card.addEventListener('dragend', function() {
      drag.active   = false;
      drag.srcIndex = null;
      card.classList.remove('fb-field-card--dragging');
      clearDragOverStyles();
      document.getElementById('dropCanvas').setAttribute('data-drag-active', 'false');
    });

    card.addEventListener('dragover', function(e) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = drag.fromPalette ? 'copy' : 'move';
      clearDragOverStyles();
      card.classList.add('fb-field-card--drag-over');
    });

    card.addEventListener('dragleave', function(e) {
      // Only remove if leaving this card (not entering a child)
      if (!card.contains(e.relatedTarget)) {
        card.classList.remove('fb-field-card--drag-over');
      }
    });

    card.addEventListener('drop', function(e) {
      e.preventDefault();
      e.stopPropagation();
      clearDragOverStyles();
      document.getElementById('dropCanvas').setAttribute('data-drag-active', 'false');

      if (drag.fromPalette && drag.fieldType) {
        // Drop from palette onto a specific card → insert before this card
        snapshot();
        const newField = defaultField(drag.fieldType);
        fields.splice(index, 0, newField);
        selectedId = newField.id;
        renderCanvas();
        openOptionsForId(selectedId);
        switchPanelTab('options');
      } else if (!drag.fromPalette && drag.srcIndex !== null && drag.srcIndex !== index) {
        // Canvas reorder
        snapshot();
        const [moved] = fields.splice(drag.srcIndex, 1);
        const targetIdx = drag.srcIndex < index ? index - 1 : index;
        fields.splice(targetIdx, 0, moved);
        renderCanvas();
      }

      drag.active      = false;
      drag.fromPalette = false;
      drag.fieldType   = null;
      drag.srcIndex    = null;
    });

    /* ── Button clicks (delegated to card) ──────────────── */
    card.addEventListener('click', function(e) {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      e.stopPropagation();
      const action = btn.dataset.action;

      if (action === 'edit') {
        selectedId = field.id;
        renderCanvas();
        openOptionsForId(field.id);
        switchPanelTab('options');

      } else if (action === 'duplicate') {
        const original = fields.find(f => f.id === field.id);
        if (!original) return;
        const copy  = JSON.parse(JSON.stringify(original));
        copy.id     = uid();
        copy.label  = (copy.label || '') + ' (copy)';
        snapshot();
        fields.splice(index + 1, 0, copy);
        renderCanvas();

      } else if (action === 'delete') {
        showDeleteToast(field.id);
      }
      // 'drag' button: just a visual handle — actual drag handled above
    });

    return card;
  }

  function clearDragOverStyles() {
    document.querySelectorAll('.fb-field-card--drag-over')
      .forEach(el => el.classList.remove('fb-field-card--drag-over'));
  }

  /* ─── Field preview HTML ────────────────────────────────── */
  function buildFieldPreview(field) {
    const ph = field.placeholder ? escHtml(field.placeholder) : 'Enter value…';
    switch (field.type) {
      case 'text':
        return `<input class="fb-preview-input" type="text" placeholder="${ph}" tabindex="-1" readonly>`;
      case 'number':
        return `<input class="fb-preview-input" type="number" placeholder="0" tabindex="-1" readonly>`;
      case 'email':
        return `<input class="fb-preview-input" type="email" placeholder="email@example.com" tabindex="-1" readonly>`;
      case 'phone':
        return `<input class="fb-preview-input" type="tel" placeholder="+1 (555) 000-0000" tabindex="-1" readonly>`;
      case 'date':
        return `<input class="fb-preview-input" type="date" tabindex="-1" readonly>`;
      case 'textarea':
        return `<textarea class="fb-preview-textarea" rows="3" placeholder="${ph}" tabindex="-1" readonly></textarea>`;
      case 'file':
        return `<div class="fb-preview-badge"><i class="fa fa-upload"></i> Choose file…</div>`;
      case 'dropdown': {
        const opts = (field.options || []).map(o => `<option>${escHtml(o)}</option>`).join('');
        return `<select class="fb-preview-select" tabindex="-1"><option value="">Select an option</option>${opts}</select>`;
      }
      case 'radio':
        return `<ul class="fb-preview-radio-list">${(field.options||[]).slice(0,3).map(o=>`<li>${escHtml(o)}</li>`).join('')}</ul>`;
      case 'checkbox':
        return `<ul class="fb-preview-check-list">${(field.options||[]).slice(0,3).map(o=>`<li>${escHtml(o)}</li>`).join('')}</ul>`;
      case 'title':
        return `<p class="fb-preview-title">${escHtml(field.label || 'Section Title')}</p>`;
      case 'description':
        return `<p class="fb-preview-desc">${escHtml(field.content || 'Enter description here.')}</p>`;
      case 'newline':
        return `<hr class="fb-preview-divider">`;
      case 'pagebreak':
        return `<div class="fb-preview-badge"><i class="fa fa-file-alt"></i> Page Break</div>`;
      case 'hidden':
        return `<div class="fb-preview-badge"><i class="fa fa-eye-slash"></i> Hidden — value: "${escHtml(field.defaultVal||'')}"</div>`;
      case 'state':
        return `<select class="fb-preview-select" tabindex="-1"><option>Select State</option></select>`;
      case 'city':
        return `<select class="fb-preview-select" tabindex="-1"><option>Select City</option></select>`;
      case 'state_city':
        return `<div class="fb-preview-location">
          <select class="fb-preview-select" tabindex="-1"><option>Select State</option></select>
          <select class="fb-preview-select" tabindex="-1"><option>Select City</option></select>
        </div>`;
      default:
        return `<input class="fb-preview-input" type="text" placeholder="${ph}" tabindex="-1" readonly>`;
    }
  }

  /* ═══════════════════════════════════════════════════════════
     CANVAS DROP ZONE
     Handles drops onto the empty canvas area (no cards yet,
     or dropping between cards rather than on a card).
  ═══════════════════════════════════════════════════════════ */
  function initCanvasDropZone() {
    const canvas = document.getElementById('dropCanvas');

    canvas.addEventListener('dragover', function(e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = drag.fromPalette ? 'copy' : 'move';
      canvas.setAttribute('data-drag-active', 'true');
    });

    canvas.addEventListener('dragleave', function(e) {
      if (!canvas.contains(e.relatedTarget)) {
        canvas.setAttribute('data-drag-active', 'false');
      }
    });

    // This fires only when the user drops on the canvas background
    // (not on a child card, because card.drop calls stopPropagation).
    canvas.addEventListener('drop', function(e) {
      e.preventDefault();
      canvas.setAttribute('data-drag-active', 'false');
      clearDragOverStyles();

      if (drag.fromPalette && drag.fieldType) {
        snapshot();
        const newField = defaultField(drag.fieldType);
        fields.push(newField);
        selectedId = newField.id;
        renderCanvas();
        openOptionsForId(selectedId);
        switchPanelTab('options');
      }
      // Canvas-to-canvas reorder where user drops on empty space:
      // do nothing — reorder is already handled by the card drop handler.

      drag.active      = false;
      drag.fromPalette = false;
      drag.fieldType   = null;
    });
  }

  /* ═══════════════════════════════════════════════════════════
     PALETTE TILES
     Key fix: set drag.fromPalette on dragstart, do NOT clear it
     on dragend (dragend fires after drop in most browsers but
     the ordering is not guaranteed). We clear it inside the
     drop handlers instead.
  ═══════════════════════════════════════════════════════════ */
  function initPalette() {
    document.querySelectorAll('.fb-palette-tile').forEach(function(tile) {
      const type = tile.dataset.fieldType;

      tile.addEventListener('dragstart', function(e) {
        drag.active      = true;
        drag.fromPalette = true;
        drag.fieldType   = type;
        drag.srcIndex    = null;
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', type);
      });

      // dragend on palette: only reset if drop didn't already reset
      tile.addEventListener('dragend', function() {
        // Give the drop handler a tick to run first
        setTimeout(function() {
          drag.active      = false;
          drag.fromPalette = false;
          drag.fieldType   = null;
        }, 0);
      });

      // Click to add (convenience)
      tile.addEventListener('click', function() {
        snapshot();
        const newField = defaultField(type);
        fields.push(newField);
        selectedId = newField.id;
        renderCanvas();
        openOptionsForId(selectedId);
        switchPanelTab('options');
      });
    });
  }

  /* ═══════════════════════════════════════════════════════════
     FIELD OPTIONS PANEL
  ═══════════════════════════════════════════════════════════ */
  function openOptionsForId(id) {
    const field = fields.find(f => f.id === id);
    if (!field) { closeOptions(); return; }

    document.getElementById('optionsEmpty').style.display = 'none';
    const form = document.getElementById('optionsForm');
    form.style.display = '';
    form.innerHTML = '';

    // Label
    if (field.type !== 'description') {
      form.innerHTML += optGroup('Label', optInput('label', 'Field label', field.label));
    }

    // Content (description block)
    if (field.type === 'description') {
      form.innerHTML += optGroup('Content',
        `<textarea class="fb-opt-textarea" data-key="content" rows="4">${escHtml(field.content||'')}</textarea>`);
    }

    // Placeholder
    if (['text','number','email','phone','textarea'].includes(field.type)) {
      form.innerHTML += optGroup('Placeholder', optInput('placeholder', 'Placeholder text', field.placeholder));
    }

    // Min / Max chars
    if (['text','textarea'].includes(field.type)) {
      form.innerHTML += `<div class="fb-opt-row">
        ${optGroup('Min Characters', optInput('minChars', '0',   field.minChars, 'number'))}
        ${optGroup('Max Characters', optInput('maxChars', '200', field.maxChars, 'number'))}
      </div>`;
    }

    // Options list
    if (['dropdown','radio','checkbox'].includes(field.type)) {
      form.innerHTML += buildOptionsEditorHTML(field);
    }

    // Default value
    if (['text','number','email','hidden'].includes(field.type)) {
      form.innerHTML += optGroup('Default Value', optInput('defaultVal', 'Default value', field.defaultVal));
    }

    form.innerHTML += '<hr class="fb-opt-divider">';

    // Required toggle
    if (!['title','description','newline','pagebreak'].includes(field.type)) {
      form.innerHTML += `
        <div class="fb-opt-toggle-row">
          <span class="fb-opt-toggle-label">Required field</span>
          <label class="fb-toggle">
            <input type="checkbox" data-key="required" ${field.required ? 'checked' : ''}>
            <span class="fb-toggle-slider"></span>
          </label>
        </div>`;
    }

    // CSS class
    form.innerHTML += optGroup('CSS Class', optInput('cssClass', 'e.g. my-field', field.cssClass));

    form.innerHTML += '<hr class="fb-opt-divider">';

    // Remove element
    form.innerHTML += `<button class="fb-opt-danger-btn" id="removeFieldBtn">
      <i class="fa fa-trash"></i> Remove Field
    </button>`;

    // Bind events directly (no jQuery)
    bindOptionsEvents(form, field);
  }

  function closeOptions() {
    document.getElementById('optionsEmpty').style.display = '';
    const form = document.getElementById('optionsForm');
    form.style.display = 'none';
    form.innerHTML = '';
  }

  function optGroup(label, content) {
    return `<div class="fb-opt-group"><label class="fb-opt-label">${escHtml(label)}</label>${content}</div>`;
  }

  function optInput(key, placeholder, value, type='text') {
    return `<input class="fb-opt-input" type="${type}" data-key="${key}"
              placeholder="${escHtml(placeholder)}" value="${escHtml(String(value||''))}">`;
  }

  function buildOptionsEditorHTML(field) {
    const rows = (field.options||[]).map((o, i) => `
      <div class="fb-opt-choice-row">
        <input class="fb-opt-choice-input" type="text" value="${escHtml(o)}" data-choice-idx="${i}" placeholder="Option ${i+1}">
        <button class="fb-opt-choice-del" data-del-choice="${i}" title="Remove"><i class="fa fa-times"></i></button>
      </div>`).join('');

    return optGroup('Options', `
      <div class="fb-opt-choices" id="optChoiceList">${rows}</div>
      <button class="fb-opt-add-choice" id="addChoiceBtn"><i class="fa fa-plus"></i> Add option</button>
    `);
  }

  function bindOptionsEvents(form, field) {
    // Text/number inputs — live update field data
    form.querySelectorAll('.fb-opt-input, .fb-opt-textarea').forEach(function(el) {
      el.addEventListener('input', function() {
        const key = el.dataset.key;
        const f   = getField(field.id);
        if (!f) return;
        f[key] = el.value;
        scheduleRender();
      });
    });

    // Required toggle
    const toggle = form.querySelector('input[data-key="required"]');
    if (toggle) {
      toggle.addEventListener('change', function() {
        const f = getField(field.id);
        if (!f) return;
        f.required = toggle.checked;
        scheduleRender();
      });
    }

    // Option choice inputs
    form.addEventListener('input', function(e) {
      if (!e.target.classList.contains('fb-opt-choice-input')) return;
      const idx = parseInt(e.target.dataset.choiceIdx);
      const f   = getField(field.id);
      if (!f) return;
      f.options[idx] = e.target.value;
      scheduleRender();
    });

    // Delete choice button
    form.addEventListener('click', function(e) {
      const delBtn = e.target.closest('[data-del-choice]');
      if (delBtn) {
        e.preventDefault();
        const idx = parseInt(delBtn.dataset.delChoice);
        const f   = getField(field.id);
        if (!f || f.options.length <= 1) return;
        snapshot();
        f.options.splice(idx, 1);
        openOptionsForId(field.id);
        renderCanvas();
        return;
      }

      // Add choice
      if (e.target.closest('#addChoiceBtn')) {
        e.preventDefault();
        const f = getField(field.id);
        if (!f) return;
        snapshot();
        f.options.push('Option ' + (f.options.length + 1));
        openOptionsForId(field.id);
        renderCanvas();
        return;
      }

      // Remove field
      if (e.target.closest('#removeFieldBtn')) {
        e.preventDefault();
        showDeleteToast(field.id);
      }
    });
  }

  let _renderTimer = null;
  /**
   * scheduleRender — debounced canvas-only update triggered while typing.
   * Updates the live field-card preview on the left WITHOUT touching the
   * options panel on the right, so the focused input keeps its cursor.
   */
  function scheduleRender() {
    clearTimeout(_renderTimer);
    _renderTimer = setTimeout(function() { renderCanvas(); }, 150);
  }

  function getField(id) { return fields.find(f => f.id === id) || null; }

  /* ═══════════════════════════════════════════════════════════
     DELETE TOAST
  ═══════════════════════════════════════════════════════════ */
  function showDeleteToast(id) {
    pendingDelete = id;
    document.getElementById('deleteToast').style.display = '';
  }

  function hideDeleteToast() {
    pendingDelete = null;
    document.getElementById('deleteToast').style.display = 'none';
  }

  document.getElementById('confirmDeleteBtn').addEventListener('click', function() {
    if (!pendingDelete) return;
    snapshot();
    fields = fields.filter(f => f.id !== pendingDelete);
    if (selectedId === pendingDelete) { selectedId = null; closeOptions(); }
    hideDeleteToast();
    renderCanvas();
  });

  document.getElementById('cancelDeleteBtn').addEventListener('click', hideDeleteToast);

  /* ═══════════════════════════════════════════════════════════
     PANEL TABS
  ═══════════════════════════════════════════════════════════ */
  function switchPanelTab(tab) {
    const isAdd = tab === 'add';
    document.getElementById('tabAddFields').classList.toggle('fb-panel-tab--active', isAdd);
    document.getElementById('tabFieldOptions').classList.toggle('fb-panel-tab--active', !isAdd);
    document.getElementById('panelAddFields').classList.toggle('fb-panel-body--hidden', !isAdd);
    document.getElementById('panelFieldOptions').classList.toggle('fb-panel-body--hidden', isAdd);
  }

  document.getElementById('tabAddFields').addEventListener('click',    function() { switchPanelTab('add'); });
  document.getElementById('tabFieldOptions').addEventListener('click', function() { switchPanelTab('options'); });

  /* ═══════════════════════════════════════════════════════════
     MAIN TABS
  ═══════════════════════════════════════════════════════════ */
  document.querySelectorAll('.fb-tab').forEach(function(tab) {
    tab.addEventListener('click', function() {
      document.querySelectorAll('.fb-tab').forEach(t => t.classList.remove('fb-tab--active'));
      tab.classList.add('fb-tab--active');
      const which = tab.dataset.tab;
      document.getElementById('tabEditor').classList.toggle('fb-body--hidden',   which !== 'editor');
      document.getElementById('tabSettings').classList.toggle('fb-body--hidden', which !== 'settings');
    });
  });

  /* ═══════════════════════════════════════════════════════════
     FORM TITLE
  ═══════════════════════════════════════════════════════════ */
  document.getElementById('formTitle').addEventListener('input', function() {
    document.getElementById('titleCount').textContent = this.value.length;
    saveToLS();
  });

  /* ═══════════════════════════════════════════════════════════
     FIELD COUNT
  ═══════════════════════════════════════════════════════════ */
  function updateFieldCount() {
    const n = fields.length;
    document.getElementById('fieldCountBadge').textContent = n + (n === 1 ? ' field' : ' fields');
  }

  /* ═══════════════════════════════════════════════════════════
     UNDO / REDO
  ═══════════════════════════════════════════════════════════ */
  document.getElementById('undoBtn').addEventListener('click', undo);
  document.getElementById('redoBtn').addEventListener('click', redo);

  document.addEventListener('keydown', function(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    if (ctrl && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
  });

  /* ═══════════════════════════════════════════════════════════
     PREVIEW MODAL
  ═══════════════════════════════════════════════════════════ */
  document.getElementById('previewBtn').addEventListener('click', openPreview);
  document.getElementById('closePreview').addEventListener('click',  function() { document.getElementById('previewModal').style.display = 'none'; });
  document.getElementById('closePreview2').addEventListener('click', function() { document.getElementById('previewModal').style.display = 'none'; });
  document.getElementById('previewModal').addEventListener('click',  function(e) { if (e.target === this) this.style.display = 'none'; });

  function openPreview() {
    const title = document.getElementById('formTitle').value || 'Untitled Form';
    document.getElementById('previewTitle').textContent = title + ' — Preview';

    let html = `<div class="fb-preview-form"><p class="fb-preview-form__title">${escHtml(title)}</p>`;

    fields.forEach(function(field) {
      if (['newline','pagebreak'].includes(field.type)) {
        html += '<hr style="margin:10px 0;border-color:#e2e8f0">';
        return;
      }
      if (field.type === 'title') {
        html += `<h3 style="font-size:18px;font-weight:700;margin-bottom:4px">${escHtml(field.label)}</h3>`;
        return;
      }
      if (field.type === 'description') {
        html += `<p style="color:#64748b;font-size:14px;line-height:1.7">${escHtml(field.content||'')}</p>`;
        return;
      }
      if (field.type === 'hidden') return;

      const req = field.required ? ' <span style="color:#ef4444">*</span>' : '';
      html += `<div class="fb-preview-field">`;
      if (field.label) html += `<label>${escHtml(field.label)}${req}</label>`;

      switch (field.type) {
        case 'text':
          html += `<input type="text" placeholder="${escHtml(field.placeholder||'')}" value="${escHtml(field.defaultVal||'')}">`;
          break;
        case 'number':
          html += `<input type="number" placeholder="0">`;
          break;
        case 'email':
          html += `<input type="email" placeholder="email@example.com">`;
          break;
        case 'phone':
          html += `<input type="tel" placeholder="+1 (555) 000-0000">`;
          break;
        case 'date':
          html += `<input type="date">`;
          break;
        case 'textarea':
          html += `<textarea rows="4" placeholder="${escHtml(field.placeholder||'')}"></textarea>`;
          break;
        case 'file':
          html += `<input type="file">`;
          break;
        case 'dropdown': {
          const opts = (field.options||[]).map(o=>`<option value="${escHtml(o)}">${escHtml(o)}</option>`).join('');
          html += `<select><option value="">Select…</option>${opts}</select>`;
          break;
        }
        case 'radio': {
          html += '<div>' + (field.options||[]).map(o=>
            `<label style="display:flex;align-items:center;gap:8px;font-weight:400;cursor:pointer;margin-bottom:6px">
              <input type="radio" name="prev_${field.id}"> ${escHtml(o)}
            </label>`).join('') + '</div>';
          break;
        }
        case 'checkbox': {
          html += '<div>' + (field.options||[]).map(o=>
            `<label style="display:flex;align-items:center;gap:8px;font-weight:400;cursor:pointer;margin-bottom:6px">
              <input type="checkbox"> ${escHtml(o)}
            </label>`).join('') + '</div>';
          break;
        }
        case 'state':
          html += `<select><option value="">Select State</option>${usStates()}</select>`;
          break;
        case 'city':
          html += `<select><option value="">Select City</option></select>`;
          break;
        case 'state_city':
          html += `<div style="display:flex;gap:8px">
            <select style="flex:1"><option value="">Select State</option>${usStates()}</select>
            <select style="flex:1"><option value="">Select City</option></select>
          </div>`;
          break;
        default:
          html += `<input type="text" placeholder="${escHtml(field.placeholder||'')}">`;
      }

      html += `</div>`;
    });

    html += `<div style="display:flex;justify-content:flex-end;margin-top:16px">
      <button style="padding:10px 24px;background:#4F46E5;color:white;border:none;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer">
        Submit Form
      </button>
    </div></div>`;

    document.getElementById('previewBody').innerHTML = html;
    document.getElementById('previewModal').style.display = 'flex';
  }

  function usStates() {
    return ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware',
      'Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky',
      'Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi',
      'Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico',
      'New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania',
      'Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont',
      'Virginia','Washington','West Virginia','Wisconsin','Wyoming']
      .map(s=>`<option value="${s}">${s}</option>`).join('');
  }

  /* ═══════════════════════════════════════════════════════════
     JSON / NEXT BUTTON
  ═══════════════════════════════════════════════════════════ */
  document.getElementById('nextBtn').addEventListener('click', function() {
    const schema = buildSchema();
    console.log('[Form Builder] JSON Schema:', schema);
    document.getElementById('jsonOutput').textContent = JSON.stringify(schema, null, 2);
    document.getElementById('jsonModal').style.display = 'flex';
  });

  document.getElementById('closeJson').addEventListener('click',  function() { document.getElementById('jsonModal').style.display = 'none'; });
  document.getElementById('closeJson2').addEventListener('click', function() { document.getElementById('jsonModal').style.display = 'none'; });
  document.getElementById('jsonModal').addEventListener('click',  function(e) { if (e.target === this) this.style.display = 'none'; });

  document.getElementById('copyJsonBtn').addEventListener('click', function() {
    const text = document.getElementById('jsonOutput').textContent;
    const btn  = this;
    navigator.clipboard.writeText(text).then(function() {
      btn.innerHTML = '<i class="fa fa-check"></i> Copied!';
      setTimeout(function() { btn.innerHTML = '<i class="fa fa-copy"></i> Copy JSON'; }, 2000);
    });
  });

  function buildSchema() {
    return {
      title:         document.getElementById('formTitle').value || 'Untitled Form',
      submissionUrl: document.getElementById('submissionUrl').textContent,
      createdAt:     new Date().toISOString(),
      fields: fields.map(function(f) {
        const out = { id: f.id, type: f.type, label: f.label || '' };
        if (f.placeholder !== undefined)            out.placeholder  = f.placeholder;
        if (f.required    !== undefined)            out.required     = f.required;
        if (f.cssClass)                             out.cssClass     = f.cssClass;
        if (f.defaultVal  !== undefined && f.defaultVal !== '') out.defaultValue = f.defaultVal;
        if (f.minChars    !== undefined && f.minChars   !== '') out.minChars     = parseInt(f.minChars);
        if (f.maxChars    !== undefined && f.maxChars   !== '') out.maxChars     = parseInt(f.maxChars);
        if (f.options)                              out.options      = f.options;
        if (f.content)                              out.content      = f.content;
        return out;
      })
    };
  }

  /* ═══════════════════════════════════════════════════════════
     CANCEL
  ═══════════════════════════════════════════════════════════ */
  document.getElementById('cancelBtn').addEventListener('click', function() {
    if (fields.length === 0) { window.history.back(); return; }
    if (confirm('Discard all fields and start over?')) {
      snapshot();
      fields     = [];
      selectedId = null;
      closeOptions();
      renderCanvas();
    }
  });

  /* ═══════════════════════════════════════════════════════════
     UTILITY
  ═══════════════════════════════════════════════════════════ */
  function escHtml(str) {
    return String(str)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  /* ═══════════════════════════════════════════════════════════
     INIT
  ═══════════════════════════════════════════════════════════ */
  function init() {
    loadFromLS();
    initPalette();
    initCanvasDropZone();
    snapshot();
    renderCanvas();
    updateUndoRedo();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
