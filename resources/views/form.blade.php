@extends('layouts.admin')

@section('content')


<div class="fb-root" id="formBuilderApp">

    {{-- ════════════ HEADER BAR ════════════ --}}
    <div class="fb-header">
        <div class="fb-header__left">
            <div class="fb-title-wrap">
                <input
                    type="text"
                    id="formTitle"
                    class="fb-title-input"
                    placeholder="Form title"
                    maxlength="200"
                    autocomplete="off"
                >
                <span class="fb-char-counter"><span id="titleCount">0</span>/200</span>
            </div>
            <div class="fb-submission-url">
                <span class="fb-url-label">Submission URL:</span>
                <span class="fb-url-value" id="submissionUrl">{{ url('/') }}/form/submit</span>
            </div>
        </div>
        <div class="fb-header__right">
            <button class="fb-btn fb-btn--ghost" id="previewBtn" title="Preview Form">
                <i class="fa fa-eye"></i> Preview
            </button>
            <button class="fb-btn fb-btn--ghost" id="undoBtn" title="Undo (Ctrl+Z)" disabled>
                <i class="fa fa-undo"></i>
            </button>
            <button class="fb-btn fb-btn--ghost" id="redoBtn" title="Redo (Ctrl+Y)" disabled>
                <i class="fa fa-redo"></i>
            </button>
        </div>
    </div>

    {{-- ════════════ TAB BAR ════════════ --}}
    <div class="fb-tabs">
        <button class="fb-tab fb-tab--active" data-tab="editor">
            <i class="fa fa-pencil-alt"></i> Form Editor
        </button>
        <button class="fb-tab" data-tab="settings">
            <i class="fa fa-cog"></i> Settings
        </button>
    </div>

    {{-- ════════════ MAIN EDITOR PANEL ════════════ --}}
    <div class="fb-body" id="tabEditor">
        {{-- Left: Drop Canvas --}}
        <div class="fb-canvas-col">
            <div class="fb-canvas" id="dropCanvas" data-drag-active="false">
                <div class="fb-canvas__empty" id="canvasEmpty">
                    <div class="fb-canvas__empty-icon">
                        <i class="fa fa-th-large"></i>
                    </div>
                    <p class="fb-canvas__empty-title">Your form is empty</p>
                    <p class="fb-canvas__empty-hint">Drag fields from the right panel →</p>
                </div>
                <div id="fieldList" class="fb-field-list"></div>
            </div>
        </div>

        {{-- Right: Field Palette / Field Options --}}
        <div class="fb-palette-col">
            {{-- Right-panel sub-tabs --}}
            <div class="fb-panel-tabs">
                <button class="fb-panel-tab fb-panel-tab--active" id="tabAddFields">
                    <i class="fa fa-plus-circle"></i> Add Fields
                </button>
                <button class="fb-panel-tab" id="tabFieldOptions">
                    <i class="fa fa-sliders-h"></i> Field Options
                </button>
            </div>

            {{-- ADD FIELDS panel --}}
            <div class="fb-panel-body" id="panelAddFields">
                <div class="fb-field-grid" id="fieldPalette">
                    @php
                    $fieldTypes = [
                        ['type'=>'text',        'icon'=>'fa-font',          'label'=>'Text Input'],
                        ['type'=>'textarea',    'icon'=>'fa-align-left',    'label'=>'Text Area'],
                        ['type'=>'number',      'icon'=>'fa-hashtag',       'label'=>'Number Input'],
                        ['type'=>'email',       'icon'=>'fa-envelope',      'label'=>'Email Input'],
                        ['type'=>'phone',       'icon'=>'fa-phone',         'label'=>'Phone Input'],
                        ['type'=>'dropdown',    'icon'=>'fa-caret-square-down','label'=>'Dropdown'],
                        ['type'=>'radio',       'icon'=>'fa-dot-circle',    'label'=>'Radio Buttons'],
                        ['type'=>'checkbox',    'icon'=>'fa-check-square',  'label'=>'Checkboxes'],
                        ['type'=>'date',        'icon'=>'fa-calendar-alt',  'label'=>'Date Picker'],
                        ['type'=>'file',        'icon'=>'fa-upload',        'label'=>'File Upload'],
                        ['type'=>'title',       'icon'=>'fa-heading',       'label'=>'Title'],
                        ['type'=>'description', 'icon'=>'fa-align-center',  'label'=>'Description'],
                        ['type'=>'newline',     'icon'=>'fa-grip-lines',    'label'=>'New Line'],
                        ['type'=>'pagebreak',   'icon'=>'fa-file-alt',      'label'=>'Page Break'],
                        ['type'=>'hidden',      'icon'=>'fa-eye-slash',     'label'=>'Hidden Field'],
                        ['type'=>'state',       'icon'=>'fa-map-marker-alt','label'=>'State'],
                        ['type'=>'city',        'icon'=>'fa-city',          'label'=>'City'],
                        ['type'=>'state_city',  'icon'=>'fa-map',           'label'=>'State & City'],
                    ];
                    @endphp

                    @foreach($fieldTypes as $field)
                    <div class="fb-palette-tile"
                         draggable="true"
                         data-field-type="{{ $field['type'] }}"
                         title="Drag to add {{ $field['label'] }}">
                        <i class="fa {{ $field['icon'] }} fb-palette-tile__icon"></i>
                        <span class="fb-palette-tile__label">{{ $field['label'] }}</span>
                    </div>
                    @endforeach
                </div>
            </div>

            {{-- FIELD OPTIONS panel --}}
            <div class="fb-panel-body fb-panel-body--hidden" id="panelFieldOptions">
                <div class="fb-options-empty" id="optionsEmpty">
                    <i class="fa fa-mouse-pointer"></i>
                    <p>Click the <i class="fa fa-edit"></i> edit icon on a field to configure it</p>
                </div>
                <div id="optionsForm" class="fb-options-form" style="display:none;"></div>
            </div>
        </div>
    </div>

    {{-- ════════════ SETTINGS TAB (non-functional placeholder) ════════════ --}}
    <div class="fb-body fb-body--hidden" id="tabSettings">
        <div class="fb-settings-placeholder">
            <i class="fa fa-cog fa-3x"></i>
            <h3>Settings</h3>
            <p>Form settings will appear here.</p>
        </div>
    </div>

    {{-- ════════════ FOOTER ════════════ --}}
    <div class="fb-footer">
        <button class="fb-btn fb-btn--outline" id="cancelBtn">
            <i class="fa fa-times"></i> Cancel
        </button>
        <div class="fb-footer__right">
            <span class="fb-field-count" id="fieldCountBadge">0 fields</span>
            <button class="fb-btn fb-btn--primary" id="nextBtn">
                Next <i class="fa fa-arrow-right"></i>
            </button>
        </div>
    </div>

    {{-- ════════════ PREVIEW MODAL ════════════ --}}
    <div class="fb-modal-overlay" id="previewModal" style="display:none;">
        <div class="fb-modal">
            <div class="fb-modal__header">
                <h2 class="fb-modal__title" id="previewTitle">Form Preview</h2>
                <button class="fb-modal__close" id="closePreview"><i class="fa fa-times"></i></button>
            </div>
            <div class="fb-modal__body" id="previewBody"></div>
            <div class="fb-modal__footer">
                <button class="fb-btn fb-btn--outline" id="closePreview2">Close Preview</button>
            </div>
        </div>
    </div>

    {{-- ════════════ JSON MODAL ════════════ --}}
    <div class="fb-modal-overlay" id="jsonModal" style="display:none;">
        <div class="fb-modal fb-modal--wide">
            <div class="fb-modal__header">
                <h2 class="fb-modal__title">Form JSON Schema</h2>
                <button class="fb-modal__close" id="closeJson"><i class="fa fa-times"></i></button>
            </div>
            <div class="fb-modal__body">
                <p class="fb-json-hint">This is the serialized form schema. Copy and use it for form processing.</p>
                <pre class="fb-json-output" id="jsonOutput"></pre>
            </div>
            <div class="fb-modal__footer">
                <button class="fb-btn fb-btn--outline" id="copyJsonBtn">
                    <i class="fa fa-copy"></i> Copy JSON
                </button>
                <button class="fb-btn fb-btn--outline" id="closeJson2">Close</button>
            </div>
        </div>
    </div>

    {{-- ════════════ DELETE CONFIRM TOAST ════════════ --}}
    <div class="fb-toast" id="deleteToast" style="display:none;">
        <div class="fb-toast__inner">
            <i class="fa fa-exclamation-triangle fb-toast__icon"></i>
            <span class="fb-toast__msg">Delete this field?</span>
            <button class="fb-btn fb-btn--danger fb-btn--sm" id="confirmDeleteBtn">Delete</button>
            <button class="fb-btn fb-btn--ghost fb-btn--sm" id="cancelDeleteBtn">Cancel</button>
        </div>
    </div>

</div>{{-- /fb-root --}}


@endsection
