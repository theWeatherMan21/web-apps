/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Product, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
/**
 * Controller wraps up interaction with desktop app
 *
 * Created on 2/16/2018.
 */

define([
    'core'
], function () {
    'use strict';

    var webapp = window.DE || window.PE || window.SSE || window.PDFE || window.VE;
    var features = Object.assign({
                        version: '{{PRODUCT_VERSION}}',
                        eventloading: true,
                        titlebuttons: true,
                        uithemes: true,
                        btnhome: true,
                        quickprint: true,
                        framesize: {
                            width: window.innerWidth,
                            height: window.innerHeight
                        },
                    }, webapp.features);

    var native = window.desktop || window.AscDesktopEditor;
    !!native && native.execCommand('webapps:features', JSON.stringify(features));

    var Desktop = function () {
        var config = {version:'{{PRODUCT_VERSION}}'};
        var titlebuttons;
        var btnsave_icons = {
            'btn-save': 'save',
            'btn-save-coauth': 'coauth',
            'btn-synch': 'synch' };
        let recents = [];

        var nativevars,
            helpUrl,
            autoSaveTimerId = null,
            autoSaveState = {
                mode: 'realtime',
                minutes: 0,
                debounceTimer: null,
                maxWaitTimer: null,
                cooldownTimer: null,
                idleHandle: null,
                safetyTimer: null,
                isSaving: false,
                pendingAfterSave: false,
                isComposing: false,
                lastSaveAt: 0,
                hooksAttached: false,
                cellExitBound: false,
                trackedZoomPct: 100,
                trackedZoomType: 0
            };

        var WO_PALETTES = {
            hermes:     { light: ['#ffffff', '#eef0f8', '#f6f7fc', '#121322', '#565878', 'rgba(18,20,38,0.11)', '#0000f2', '#f2f2f2', '#e4e7fb', 'rgba(18,20,38,0.07)'],
                          dark:  ['#0d0d1c', '#0a0a17', '#141428', '#f2f2f2', '#9b9cb8', 'rgba(255,255,255,0.11)', '#8585ff', '#0b0b24', '#1d1d42', 'rgba(255,255,255,0.09)'] },
            pine:       { light: ['#ffffff', '#ececef', '#f8f8fa', '#1d1d1f', '#6e6e73', '#d8d8dc', '#007aff', '#ffffff', '#e5f1ff', 'rgba(0,0,0,0.07)'],
                          dark:  ['#1e1e1e', '#252527', '#242426', '#f5f5f7', '#98989d', 'rgba(255,255,255,0.11)', '#0a84ff', '#ffffff', '#13335a', 'rgba(255,255,255,0.11)'] },
            github:     { light: ['#ffffff', '#f6f8fa', '#ffffff', '#1f2328', '#57606a', '#d0d7de', '#0969da', '#ffffff', '#ddedff', '#e4edf7'],
                          dark:  ['#0d1117', '#010409', '#161b22', '#e6edf3', '#9da7b3', '#30363d', '#58a6ff', '#0d1117', '#172b46', '#18263a'] },
            vscode:     { light: ['#ffffff', '#f8f8f8', '#ffffff', '#1f1f1f', '#616161', '#e5e5e5', '#005fb8', '#ffffff', '#e5ebf1', '#e8e8e8'],
                          dark:  ['#1f1f1f', '#181818', '#252526', '#cccccc', '#adadad', '#383838', '#4ea6f0', '#080d12', '#04395e', '#313137'] },
            dracula:    { light: ['#fffbeb', '#f2e9d2', '#fff6df', '#1f1f1f', '#625c44', '#ded5be', '#644ac9', '#ffffff', '#eae2fa', '#ece3d0'],
                          dark:  ['#282a36', '#21222c', '#2c2e3b', '#f8f8f2', '#c1c4da', '#494b5e', '#bd93f9', '#282a36', '#44475a', '#3c3950'] },
            catppuccin: { light: ['#eff1f5', '#e6e9ef', '#f7f8fb', '#4c4f69', '#5c5f77', '#ccd0da', '#8839ef', '#ffffff', '#e8def7', '#dce0e8'],
                          dark:  ['#1e1e2e', '#181825', '#242437', '#cdd6f4', '#bac2de', '#45475a', '#cba6f7', '#1e1e2e', '#36334d', '#313244'] },
            solarized:  { light: ['#fdf6e3', '#eee8d5', '#fdf6e3', '#073642', '#455e65', '#d8d0bb', '#006c75', '#ffffff', '#e9ede0', '#e7e5d5'],
                          dark:  ['#002b36', '#00242e', '#073642', '#fdf6e3', '#9cb1b1', '#2b4b56', '#63c7c8', '#002b36', '#164651', '#123e48'] },
            nord:       { light: ['#eceff4', '#e5e9f0', '#f8f9fb', '#2e3440', '#4c566a', '#c4ccd8', '#426580', '#ffffff', '#d9e5f0', '#d8dee9'],
                          dark:  ['#2e3440', '#252a33', '#3b4252', '#eceff4', '#c5cedc', '#4c566a', '#88c0d0', '#2e3440', '#414f65', '#3b495d'] },
            tokyo:      { light: ['#e1e2e7', '#d5d6db', '#e7e8ed', '#343b58', '#4d5579', '#b9bdcf', '#2959aa', '#ffffff', '#d4dff7', '#cbd2e5'],
                          dark:  ['#1a1b26', '#16161e', '#202231', '#c0caf5', '#a9b1d6', '#383d57', '#7aa2f7', '#1a1b26', '#283456', '#252e48'] },
            blue:       { light: ['#fcfdff', '#edf3fa', '#ffffff', '#17263a', '#4c6076', '#d6e2ef', '#285b90', '#ffffff', '#e6effb', '#dfeaf8'],
                          dark:  ['#101725', '#151f30', '#1b273a', '#eaf2ff', '#afbed4', '#334563', '#a7caff', '#162744', '#223a59', '#233b5c'] },
            sand:       { light: ['#fffdf8', '#f6eee0', '#fffaf0', '#30251e', '#695647', '#e6d8c6', '#814b31', '#ffffff', '#f5e8d7', '#f0e0cd'],
                          dark:  ['#1b1613', '#231c17', '#2b221c', '#f4ece2', '#c9b8a9', '#4a3a30', '#f0bb94', '#322117', '#423022', '#493327'] }
        };
        var WO_ACCENTS = {
            nous:   ['#0000f2', '#f2f2f2', '#0000f2', '#8585ff'],
            violet: ['#6d28d9', '#f2f2f2', '#6d28d9', '#b79cff'],
            pink:   ['#b0124f', '#f2f2f2', '#b0124f', '#ff80b0'],
            red:    ['#c40d0d', '#f2f2f2', '#b00c0c', '#ff8080'],
            orange: ['#a33f00', '#f2f2f2', '#a33f00', '#ff9a52'],
            yellow: ['#f2f200', '#0b0b24', '#666000', '#f2f200'],
            green:  ['#00f279', '#0b0b24', '#086b36', '#3fd68a'],
            cyan:   ['#00f2f2', '#0b0b24', '#00696b', '#00f2f2']
        };

        function _ensureWoEditorStyleTag() {
            var styleEl = document.getElementById('dc-wo-editor-skin');
            if (styleEl) return styleEl;
            styleEl = document.createElement('style');
            styleEl.id = 'dc-wo-editor-skin';
            styleEl.textContent = [
                '@keyframes dcWoMenuIn { from { opacity: 0; transform: scale(0.965) translateY(-3px); } to { opacity: 1; transform: scale(1) translateY(0); } }',
                '@keyframes dcWoDialogIn { from { opacity: 0; transform: scale(0.95) translateY(6px); } to { opacity: 1; transform: scale(1) translateY(0); } }',
                '@keyframes dcWoPanelIn { from { opacity: 0; transform: translateX(10px); } to { opacity: 1; transform: translateX(0); } }',
                ':root[data-wo-palette] {',
                '  --wo-ease: cubic-bezier(0.22, 1, 0.36, 1);',
                '  --background-normal: var(--wo-sidebar) !important;',
                '  --background-toolbar: var(--wo-panel) !important;',
                '  --background-toolbar-tab: var(--wo-sidebar) !important;',
                '  --background-toolbar-additional: var(--wo-sidebar) !important;',
                '  --background-pane: var(--wo-panel) !important;',
                '  --background-pane-additional: var(--wo-sidebar) !important;',
                '  --background-accent-button: var(--wo-primary) !important;',
                '  --background-primary-dialog-button: var(--wo-primary) !important;',
                '  --highlight-button-hover: var(--wo-nav) !important;',
                '  --highlight-button-pressed: var(--wo-selected) !important;',
                '  --border-toolbar: var(--wo-border) !important;',
                '  --border-divider: var(--wo-border) !important;',
                '  --border-control-focus: var(--wo-primary) !important;',
                '  --text-normal: var(--wo-text) !important;',
                '  --text-secondary: var(--wo-muted) !important;',
                '  --text-link: var(--wo-accent-ink) !important;',
                '  --highlight-toolbar-tab-underline-document: var(--wo-primary) !important;',
                '  --highlight-toolbar-tab-underline-spreadsheet: var(--wo-primary) !important;',
                '  --highlight-toolbar-tab-underline-presentation: var(--wo-primary) !important;',
                '  --highlight-toolbar-tab-underline-pdf: var(--wo-primary) !important;',
                '  --highlight-toolbar-tab-underline-visio: var(--wo-primary) !important;',
                '  --toolbar-header-document: var(--wo-primary) !important;',
                '  --toolbar-header-spreadsheet: var(--wo-primary) !important;',
                '  --toolbar-header-presentation: var(--wo-primary) !important;',
                '  --toolbar-header-pdf: var(--wo-primary) !important;',
                '  --toolbar-header-visio: var(--wo-primary) !important;',
                '}',
                ':root[data-wo-palette] body, :root[data-wo-palette] .ribbons, :root[data-wo-palette] .modal-dlg, :root[data-wo-palette] .dropdown-menu {',
                '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif !important;',
                '  -webkit-font-smoothing: antialiased;',
                '}',
                ':root[data-wo-palette] .ribbons, :root[data-wo-palette] #toolbar {',
                '  background: var(--wo-sidebar) !important;',
                '}',
                ':root[data-wo-palette] .toolbar__panel, :root[data-wo-palette] .box-panels {',
                '  background: var(--wo-panel) !important;',
                '  border-radius: 10px !important;',
                '  box-shadow: var(--wo-shadow-toolbar) !important;',
                '}',
                ':root[data-wo-palette] #statusbar {',
                '  background: var(--wo-sidebar) !important;',
                '  border-top: 1px solid var(--wo-border) !important;',
                '}',
                ':root[data-wo-palette] #right-menu, :root[data-wo-palette] .right-menu-panel {',
                '  background: var(--wo-sidebar) !important;',
                '  border-left: 1px solid var(--wo-border) !important;',
                '}',
                ':root[data-wo-palette][data-wo-glass] .dropdown-menu, :root[data-wo-palette][data-wo-glass] .modal-dlg, :root[data-wo-palette][data-wo-glass] .popover, :root[data-wo-palette][data-wo-glass] .tooltip {',
                '  background: color-mix(in srgb, var(--wo-panel) 88%, transparent) !important;',
                '  backdrop-filter: blur(22px) saturate(160%) !important;',
                '  -webkit-backdrop-filter: blur(22px) saturate(160%) !important;',
                '  border: 1px solid var(--wo-border) !important;',
                '  border-radius: 10px !important;',
                '  box-shadow: var(--wo-shadow-panel) !important;',
                '}',
                ':root[data-wo-palette][data-wo-glass][data-wo-glass-scope="window"] .toolbar__panel, :root[data-wo-palette][data-wo-glass][data-wo-glass-scope="window"] .box-panels {',
                '  background: color-mix(in srgb, var(--wo-panel) var(--wo-glass-keep, 74%), transparent) !important;',
                '  backdrop-filter: blur(18px) saturate(150%) !important;',
                '  -webkit-backdrop-filter: blur(18px) saturate(150%) !important;',
                '}',
                ':root[data-wo-palette="hermes"] .box-formula:focus-within, :root[data-wo-palette="hermes"] .modal-dlg {',
                '  position: relative;',
                '}',
                ':root[data-wo-palette="hermes"] .box-formula:focus-within::after {',
                '  content: ""; position: absolute; left: 8px; right: 8px; bottom: 0; height: 1.5px; border-radius: 999px; pointer-events: none;',
                '  background: linear-gradient(90deg, var(--wo-primary), #8585ff, #c026d3, #f27900, #ddd61c);',
                '}',
                ':root[data-wo-palette] .btn, :root[data-wo-palette] .btn-toolbar, :root[data-wo-palette] .ribbons .tab a {',
                '  border-radius: 6px !important;',
                '}',
                ':root[data-wo-palette][data-wo-animations="true"] .btn, :root[data-wo-palette][data-wo-animations="true"] .btn-toolbar, :root[data-wo-palette][data-wo-animations="true"] .ribbons .tab a, :root[data-wo-palette][data-wo-animations="true"] .dropdown-menu li > a {',
                '  transition: background-color 140ms var(--wo-ease), color 140ms var(--wo-ease), border-color 140ms var(--wo-ease), box-shadow 140ms var(--wo-ease), transform 120ms var(--wo-ease) !important;',
                '}',
                ':root[data-wo-palette][data-wo-animations="true"] .btn:not(.disabled):active, :root[data-wo-palette][data-wo-animations="true"] .btn-toolbar:not(.disabled):active {',
                '  transform: scale(0.96);',
                '}',
                ':root[data-wo-palette][data-wo-animations="true"] .dropdown-menu.open, :root[data-wo-palette][data-wo-animations="true"] .open > .dropdown-menu {',
                '  animation: dcWoMenuIn 150ms var(--wo-ease) both;',
                '}',
                ':root[data-wo-palette][data-wo-animations="true"] .modal-dlg {',
                '  animation: dcWoDialogIn 190ms var(--wo-ease) both;',
                '}',
                ':root[data-wo-palette][data-wo-animations="true"] .plugin-panel.active {',
                '  animation: dcWoPanelIn 200ms var(--wo-ease) both;',
                '}',
                '@media (prefers-reduced-motion: reduce) { :root[data-wo-palette] * { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; } }',
                '/* Top-right WO-style Keyboard Shortcuts trigger & solid high-contrast modal */',
                '#dc-btn-shortcuts.dc-wo-sc-btn {',
                '  display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px;',
                '  margin-right: 6px; border-radius: 7px; border: 1px solid var(--wo-border, #d8dce6);',
                '  background: var(--wo-panel, #f6f7fc);',
                '  color: var(--wo-text, #121322); font-size: 11.5px; font-weight: 500; cursor: pointer;',
                '  vertical-align: middle; line-height: 1; user-select: none;',
                '  transition: background-color 140ms var(--wo-ease), border-color 140ms var(--wo-ease), transform 140ms var(--wo-ease);',
                '}',
                '#dc-btn-shortcuts.dc-wo-sc-btn:hover {',
                '  background: var(--wo-selected, #e4e7fb); border-color: color-mix(in srgb, var(--wo-primary, #0000f2) 42%, var(--wo-border, #d8dce6));',
                '  color: var(--wo-primary, #0000f2);',
                '}',
                '#dc-btn-shortcuts.dc-wo-sc-btn:active { transform: scale(0.96); }',
                '#dc-btn-shortcuts .dc-wo-sc-kbd {',
                '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;',
                '  font-size: 10.5px; font-weight: 600; opacity: 0.72; letter-spacing: 0.02em;',
                '}',
                ':root[data-wo-palette] #shortcuts-gialog, :root[data-wo-palette] #shortcuts-gialog.modal-dlg {',
                '  background: var(--wo-canvas, #ffffff) !important;',
                '  backdrop-filter: none !important; -webkit-backdrop-filter: none !important;',
                '}',
                '#dc-wo-shortcuts-backdrop {',
                '  position: fixed; inset: 0; z-index: 100020; display: flex; align-items: center; justify-content: center;',
                '  background: rgba(10, 12, 24, 0.52);',
                '  padding: 20px; box-sizing: border-box;',
                '}',
                '#dc-wo-shortcuts-card {',
                '  width: min(740px, 94vw); max-height: min(82vh, 720px); display: flex; flex-direction: column;',
                '  border-radius: 14px; border: 1px solid var(--wo-border, #d8dce6);',
                '  background: var(--wo-canvas, #ffffff);',
                '  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.28); color: var(--wo-text, #121322); overflow: hidden;',
                '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;',
                '  animation: dcWoDialogIn 170ms var(--wo-ease) both;',
                '}',
                '.dc-sc-head {',
                '  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;',
                '  padding: 16px 20px 12px; border-bottom: 1px solid var(--wo-border, #d8dce6);',
                '  background: var(--wo-panel, #f6f7fc);',
                '}',
                '.dc-sc-title-row { display: flex; align-items: center; gap: 8px; }',
                '.dc-sc-title { margin: 0; font-size: 16px; font-weight: 700; color: var(--wo-text, #121322); }',
                '.dc-sc-badge {',
                '  font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px;',
                '  background: var(--wo-selected, #e4e7fb); color: var(--wo-primary, #0000f2);',
                '}',
                '.dc-sc-sub { margin: 4px 0 0; font-size: 12px; color: var(--wo-muted, #565878); }',
                '.dc-sc-close {',
                '  border: none; background: transparent; color: var(--wo-muted, #565878); width: 28px; height: 28px;',
                '  border-radius: 7px; font-size: 18px; line-height: 1; cursor: pointer;',
                '  display: inline-flex; align-items: center; justify-content: center;',
                '}',
                '.dc-sc-close:hover { background: var(--wo-nav); color: var(--wo-text, #121322); }',
                '.dc-sc-search-wrap { padding: 10px 20px 8px; border-bottom: 1px solid var(--wo-border, #d8dce6); background: var(--wo-canvas, #ffffff); }',
                '.dc-sc-search {',
                '  width: 100%; height: 32px; padding: 0 12px; border-radius: 8px; box-sizing: border-box;',
                '  border: 1px solid var(--wo-border, #d8dce6); background: var(--wo-panel, #f6f7fc); color: var(--wo-text, #121322);',
                '  font-size: 12.5px; outline: none;',
                '}',
                '.dc-sc-search:focus { border-color: var(--wo-primary, #0000f2); box-shadow: 0 0 0 3px color-mix(in srgb, var(--wo-primary, #0000f2) 16%, transparent); }',
                '.dc-sc-body { padding: 14px 20px 18px; overflow-y: auto; flex: 1 1 auto; background: var(--wo-canvas, #ffffff); }',
                '.dc-sc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 26px; }',
                '@media (max-width: 640px) { .dc-sc-grid { grid-template-columns: minmax(0, 1fr); } }',
                '.dc-sc-group h3 {',
                '  margin: 0 0 8px; font-size: 11.5px; font-weight: 700; color: var(--wo-muted, #565878);',
                '  letter-spacing: 0.03em;',
                '}',
                '.dc-sc-list { margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }',
                '.dc-sc-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 12.5px; line-height: 1.4; }',
                '.dc-sc-row dt { color: var(--wo-text, #121322); }',
                '.dc-sc-row dd { margin: 0; flex-shrink: 0; }',
                '.dc-sc-row kbd {',
                '  display: inline-block; padding: 1.5px 6.5px; font-size: 11.5px; font-weight: 500;',
                '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", monospace;',
                '  color: var(--wo-text, #121322); background: var(--wo-panel, #f6f7fc);',
                '  border: 1px solid var(--wo-border, #d8dce6); border-radius: 5px; white-space: nowrap;',
                '  box-shadow: inset 0 -1px 0 var(--wo-border, #d8dce6);',
                '}',
                '.dc-sc-foot {',
                '  display: flex; align-items: center; justify-content: space-between; gap: 12px;',
                '  padding: 10px 20px; border-top: 1px solid var(--wo-border, #d8dce6);',
                '  background: var(--wo-panel, #f6f7fc); font-size: 11.5px; color: var(--wo-muted, #565878);',
                '}',
                '.dc-sc-custom-btn {',
                '  border: 1px solid var(--wo-border, #d8dce6); background: var(--wo-canvas, #ffffff); color: var(--wo-text, #121322);',
                '  border-radius: 7px; padding: 4px 10px; font-size: 12px; font-weight: 500; cursor: pointer;',
                '}',
                '.dc-sc-custom-btn:hover { border-color: var(--wo-primary, #0000f2); color: var(--wo-primary, #0000f2); background: var(--wo-selected, #e4e7fb); }',
                '.dc-sc-empty { text-align: center; padding: 28px 0; color: var(--wo-muted, #565878); font-size: 13px; }',
                '#dc-gesture-hud {',
                '  position: fixed; left: 50%; bottom: 42px; transform: translateX(-50%) translateY(6px);',
                '  z-index: 100010; pointer-events: none; opacity: 0;',
                '  padding: 6px 14px; border-radius: 999px; border: 1px solid var(--wo-border, #d8dce6);',
                '  background: var(--wo-canvas, #ffffff); color: var(--wo-text, #121322);',
                '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;',
                '  font-size: 12px; font-weight: 600; letter-spacing: 0.01em;',
                '  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);',
                '  transition: opacity 150ms ease, transform 150ms ease;',
                '}',
                '#dc-gesture-hud.show { opacity: 1; transform: translateX(-50%) translateY(0); }',
                '#editor_sdk.dc-pinch-zooming { overflow: hidden !important; }',
                '#editor_sdk.dc-pinch-zooming canvas {',
                '  transform: scale(var(--dc-pinch-scale, 1)) translateZ(0);',
                '  transform-origin: var(--dc-pinch-origin, 0 0);',
                '  will-change: transform;',
                '}'
            ].join('\n');
            (document.head || document.documentElement).appendChild(styleEl);
            return styleEl;
        }

        function _getWoShortcutGroups() {
            var commonWindow = {
                title: '文件与标签页',
                items: [
                    ['保存 / 另存为', '⌘S / ⌘⇧S'],
                    ['打开文件 / 打印', '⌘O / ⌘P'],
                    ['撤销 / 重做', '⌘Z / ⌘⇧Z'],
                    ['上一标签 / 下一标签', '⌘⇧[ / ⌘⇧]'],
                    ['循环切换标签页', '⌃Tab / ⌃⇧Tab'],
                    ['恢复最近关闭标签', '⌘⇧T'],
                    ['在访达中显示当前文件', '⌃⌘R'],
                    ['偏好设置 / 快捷键速查', '⌘, / ⌘/']
                ]
            };
            if (window.SSE) {
                return [
                    {
                        title: '表格核心与编辑（MS Excel 对齐）',
                        items: [
                            ['编辑当前单元格', '⌃U / F2'],
                            ['单元格内换行', '⌥↵ / ⌃⌥↵'],
                            ['向下填充 / 向右填充', '⌘D / ⌘R'],
                            ['仅粘贴数值', '⌘⇧V'],
                            ['插入当前日期 / 时间', '⌘; / ⌘⇧;'],
                            ['插入 / 删除行列弹窗', '⌘⇧+ / ⌘⇧-'],
                            ['查找 / 查找和替换', '⌘F / ⌘⇧H'],
                            ['新建批注 / 批注面板', '⌥⌘A / ⌃⌥H']
                        ]
                    },
                    {
                        title: '公式与数据',
                        items: [
                            ['自动求和 (AutoSum)', '⌥='],
                            ['切换绝对引用 ($A$1)', '⌘T / F4'],
                            ['开关自动筛选', '⌘⇧L'],
                            ['显示 / 隐藏公式', '⌘`'],
                            ['套用表格样式', '⌘L'],
                            ['插入函数 / 全部重算', '⇧F3 / F9']
                        ]
                    },
                    {
                        title: '格式与排版',
                        items: [
                            ['设置单元格格式', '⌘1'],
                            ['加粗 / 斜体 / 下划线', '⌘B / ⌘I / ⌘U'],
                            ['删除线', '⌘5'],
                            ['常规 / 数字 / 货币', '⌘⇧~ / ⌘⇧1 / ⌘⇧4'],
                            ['百分比 / 日期 / 时间', '⌘⇧5 / ⌘⇧3 / ⌘⇧2'],
                            ['插入超链接', '⌘K']
                        ]
                    },
                    {
                        title: '导航、选择与触控板手势',
                        items: [
                            ['跳至数据区边界', '⌘ + 方向键'],
                            ['扩展选区至边界', '⌘⇧ + 方向键'],
                            ['选中整列 / 整行', '⌃Space / ⇧Space'],
                            ['切换工作表', '三指左右轻扫 / ⌘PgUp'],
                            ['平滑缩放', '双指捏合'],
                            ['智能缩放（100% ↔ 135%）', '双指轻点两下']
                        ]
                    },
                    commonWindow
                ];
            }
            if (window.DE) {
                return [
                    {
                        title: '文字格式（MS Word 对齐）',
                        items: [
                            ['加粗 / 斜体 / 下划线', '⌘B / ⌘I / ⌘U'],
                            ['删除线', '⌘⇧X'],
                            ['增大 / 减小字号', '⌘] / ⌘['],
                            ['上标 / 下标', '⌘⇧+ / ⌘.'],
                            ['清除字符格式', '⌃Space'],
                            ['复制 / 粘贴格式', '⌥⌘C / ⌥⌘V'],
                            ['无格式粘贴', '⌘⇧V'],
                            ['插入超链接', '⌘K']
                        ]
                    },
                    {
                        title: '段落、查找与触控板手势',
                        items: [
                            ['左 / 居中 / 右 / 两端对齐', '⌘L / ⌘E / ⌘R / ⌘J'],
                            ['应用标题 1 / 2 / 3', '⌥⌘1 / 2 / 3'],
                            ['查找 / 查找和替换', '⌘F / ⌘⇧H'],
                            ['新建批注 / 批注面板', '⌥⌘A / ⌃⌥H'],
                            ['平滑缩放 / 智能适宽', '双指捏合 / 双指轻点两下'],
                            ['翻上一页 / 下一页', '三指左右轻扫']
                        ]
                    },
                    commonWindow
                ];
            }
            if (window.PE) {
                return [
                    {
                        title: '幻灯片与放映（PowerPoint 对齐）',
                        items: [
                            ['新建幻灯片', '⌘⇧N / ⌃M'],
                            ['复制选中对象 / 幻灯片', '⌘D'],
                            ['开始演示放映', '⌘⇧↵'],
                            ['组合 / 取消组合', '⌘G / ⌘⇧G'],
                            ['查找 / 查找和替换', '⌘F / ⌘⇧H'],
                            ['切换上 / 下一张幻灯片', '三指左右轻扫']
                        ]
                    },
                    {
                        title: '排版与触控板手势',
                        items: [
                            ['加粗 / 斜体 / 下划线', '⌘B / ⌘I / ⌘U'],
                            ['左 / 居中 / 右 / 两端对齐', '⌘L / ⌘E / ⌘R / ⌘J'],
                            ['复制 / 粘贴格式', '⌥⌘C / ⌥⌘V'],
                            ['无格式粘贴 / 超链接', '⌘⇧V / ⌘K'],
                            ['平滑缩放', '双指捏合'],
                            ['智能适合整页 ↔ 100%', '双指轻点两下']
                        ]
                    },
                    commonWindow
                ];
            }
            return [
                {
                    title: '阅读、标注与触控板手势',
                    items: [
                        ['查找文本', '⌘F'],
                        ['平滑缩放', '双指捏合'],
                        ['智能适宽 ↔ 100%', '双指轻点两下'],
                        ['翻上一页 / 下一页', '三指左右轻扫'],
                        ['顺/逆时针旋转页面 90°', '双指旋转'],
                        ['批注面板', '⌃⌥H']
                    ]
                },
                commonWindow
            ];
        }

        function _closeWoShortcutsModal() {
            var bd = document.getElementById('dc-wo-shortcuts-backdrop');
            if (bd) {
                bd.remove();
                try {
                    var mc = webapp && webapp.getController && webapp.getController('Main');
                    mc && mc.api && mc.api.asc_enableKeyEvents && mc.api.asc_enableKeyEvents(true);
                } catch (_e) {}
            }
        }

        function _toggleWoShortcutsModal() {
            if (document.getElementById('dc-wo-shortcuts-backdrop')) {
                _closeWoShortcutsModal();
                return;
            }
            _ensureWoEditorStyleTag();
            try {
                var mc0 = webapp && webapp.getController && webapp.getController('Main');
                mc0 && mc0.api && mc0.api.asc_enableKeyEvents && mc0.api.asc_enableKeyEvents(false);
            } catch (_e) {}

            var groups = _getWoShortcutGroups();
            var editorLabel = window.SSE ? '表格 · MS Excel 对齐'
                : window.DE ? '文档 · MS Word 对齐'
                : window.PE ? '演示 · PowerPoint 对齐'
                : 'Doc Center · 零冲突';

            var backdrop = document.createElement('div');
            backdrop.id = 'dc-wo-shortcuts-backdrop';
            backdrop.innerHTML = [
                '<div id="dc-wo-shortcuts-card" role="dialog" aria-modal="true" aria-label="键盘快捷键">',
                '  <div class="dc-sc-head">',
                '    <div>',
                '      <div class="dc-sc-title-row">',
                '        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/></svg>',
                '        <h2 class="dc-sc-title">键盘快捷键</h2>',
                '        <span class="dc-sc-badge">' + editorLabel + '</span>',
                '      </div>',
                '      <p class="dc-sc-sub">与 Microsoft Office for Mac 及 macOS 原生习惯对齐，已消除全部系统与菜单键位冲突。</p>',
                '    </div>',
                '    <button type="button" class="dc-sc-close" id="dc-sc-close-btn" aria-label="关闭">×</button>',
                '  </div>',
                '  <div class="dc-sc-search-wrap">',
                '    <input type="text" class="dc-sc-search" id="dc-sc-search-input" placeholder="搜索功能或快捷键（如 填充 / 筛选 / 替换 / ⌘1）..." autocomplete="off" spellcheck="false" />',
                '  </div>',
                '  <div class="dc-sc-body" id="dc-sc-body"></div>',
                '  <div class="dc-sc-foot">',
                '    <span>按 Esc 或 ⌘/ 关闭 · 全部快捷键已即时生效</span>',
                '    <button type="button" class="dc-sc-custom-btn" id="dc-sc-custom-btn">自定义快捷键…</button>',
                '  </div>',
                '</div>'
            ].join('');

            function renderGroups(query) {
                var q = (query || '').trim().toLowerCase();
                var html = [];
                groups.forEach(function (g) {
                    var rows = g.items.filter(function (pair) {
                        if (!q) return true;
                        return pair[0].toLowerCase().indexOf(q) !== -1 || pair[1].toLowerCase().indexOf(q) !== -1 || g.title.toLowerCase().indexOf(q) !== -1;
                    });
                    if (!rows.length) return;
                    html.push('<section class="dc-sc-group"><h3>' + g.title + '</h3><dl class="dc-sc-list">');
                    rows.forEach(function (pair) {
                        html.push('<div class="dc-sc-row"><dt>' + pair[0] + '</dt><dd><kbd>' + pair[1] + '</kbd></dd></div>');
                    });
                    html.push('</dl></section>');
                });
                var bodyEl = backdrop.querySelector('#dc-sc-body');
                bodyEl.innerHTML = html.length
                    ? '<div class="dc-sc-grid">' + html.join('') + '</div>'
                    : '<div class="dc-sc-empty">未找到匹配的快捷键</div>';
            }

            renderGroups('');
            backdrop.addEventListener('click', function (ev) {
                if (ev.target === backdrop) _closeWoShortcutsModal();
            });
            backdrop.querySelector('#dc-sc-close-btn').addEventListener('click', _closeWoShortcutsModal);
            var searchInput = backdrop.querySelector('#dc-sc-search-input');
            searchInput.addEventListener('input', function (ev) { renderGroups(ev.target.value); });
            var customBtn = backdrop.querySelector('#dc-sc-custom-btn');
            if (Common && Common.Views && Common.Views.ShortcutsDialog) {
                customBtn.addEventListener('click', function () {
                    _closeWoShortcutsModal();
                    try {
                        var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                        (new Common.Views.ShortcutsDialog({ api: mainCtrl && mainCtrl.api })).show();
                    } catch (_e) {}
                });
            } else {
                customBtn.style.display = 'none';
            }
            document.body.appendChild(backdrop);
            setTimeout(function () { searchInput && searchInput.focus(); }, 20);
        }

        function _mountWoShortcutsHint() {
            if (document.getElementById('dc-btn-shortcuts')) return;
            var host = document.querySelector('#box-document-title .hedset:last-child') ||
                       document.querySelector('#box-right-btn-group .hedset:last-child');
            if (!host) return;
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'dc-btn-shortcuts';
            btn.className = 'dc-wo-sc-btn';
            btn.title = '键盘快捷键 · ⌘/';
            btn.setAttribute('aria-label', '键盘快捷键');
            btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/></svg><span class="dc-wo-sc-kbd">⌘/</span>';
            btn.addEventListener('click', function (ev) {
                ev.preventDefault();
                ev.stopPropagation();
                _toggleWoShortcutsModal();
            });
            host.insertBefore(btn, host.firstChild);
        }

        if (!window.__dcShortcutsKeyBound) {
            window.__dcShortcutsKeyBound = true;
            window.addEventListener('keydown', function (ev) {
                if (ev.key === 'Escape' && document.getElementById('dc-wo-shortcuts-backdrop')) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    _closeWoShortcutsModal();
                    return;
                }
                if (ev.metaKey && !ev.ctrlKey && !ev.altKey && !ev.shiftKey && (ev.key === '/' || ev.code === 'Slash')) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    _toggleWoShortcutsModal();
                }
            }, true);
        }

        function _applyWoEditorAppearance(overridePrefs) {
            try {
                var prefs = (overridePrefs && typeof overridePrefs === 'object') ? overridePrefs : _getDocCenterPrefs();
                var palette = String((prefs && prefs.woPalette) || 'hermes');
                if (!WO_PALETTES[palette]) palette = 'hermes';
                var accent = String((prefs && prefs.woAccent) || 'nous');
                if (!WO_ACCENTS[accent]) accent = 'nous';
                var glassScope = String((prefs && prefs.woGlassScope) || 'sidebar');
                var glassMaterial = String((prefs && prefs.woGlassMaterial) || 'liquid-glass');
                var rawInt = parseInt(prefs && prefs.woGlassIntensity !== undefined ? prefs.woGlassIntensity : '32', 10);
                var glassIntensity = isNaN(rawInt) ? 32 : Math.max(0, Math.min(80, rawInt));
                var animations = !(prefs && prefs.woAnimations === false);

                var isDark = false;
                if (document.body && document.body.classList.contains('theme-type-dark')) {
                    isDark = true;
                } else if (Common.UI && Common.UI.Themes && typeof Common.UI.Themes.currentThemeType === 'function') {
                    isDark = Common.UI.Themes.currentThemeType() === 'dark';
                }
                var mode = isDark ? 'dark' : 'light';
                var p = WO_PALETTES[palette][mode];
                var a = WO_ACCENTS[accent];
                var primary = palette === 'hermes' ? a[0] : p[6];
                var primaryOn = palette === 'hermes' ? a[1] : p[7];
                var accentInk = palette === 'hermes' ? (isDark ? a[3] : a[2]) : p[6];

                _ensureWoEditorStyleTag();
                var root = document.documentElement;
                root.setAttribute('data-wo-palette', palette);
                root.setAttribute('data-wo-appearance', mode);
                root.setAttribute('data-wo-accent', accent);
                root.setAttribute('data-wo-animations', animations ? 'true' : 'false');

                var glassActive = glassScope !== 'off' && glassIntensity > 0;
                if (glassActive) {
                    root.setAttribute('data-wo-glass', '');
                    root.setAttribute('data-wo-glass-scope', glassScope);
                    root.style.setProperty('--wo-glass-keep', Math.max(30, 100 - glassIntensity) + '%');
                } else {
                    root.removeAttribute('data-wo-glass');
                    root.removeAttribute('data-wo-glass-scope');
                    root.style.removeProperty('--wo-glass-keep');
                }

                root.style.setProperty('--wo-canvas', p[0]);
                root.style.setProperty('--wo-sidebar', p[1]);
                root.style.setProperty('--wo-panel', p[2]);
                root.style.setProperty('--wo-text', p[3]);
                root.style.setProperty('--wo-muted', p[4]);
                root.style.setProperty('--wo-border', p[5]);
                root.style.setProperty('--wo-primary', primary);
                root.style.setProperty('--wo-primary-on', primaryOn);
                root.style.setProperty('--wo-accent-ink', accentInk);
                root.style.setProperty('--wo-selected', p[8]);
                root.style.setProperty('--wo-nav', p[9]);
                root.style.setProperty('--wo-shadow-panel', isDark
                    ? '0 12px 32px rgba(0,0,0,0.52), inset 0 1px 0 rgba(255,255,255,0.08)'
                    : '0 2px 10px rgba(18,20,38,0.08), 0 18px 36px rgba(18,20,38,0.14)');
                root.style.setProperty('--wo-shadow-toolbar', isDark
                    ? '0 2px 10px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.06)'
                    : '0 1px 3px rgba(18,20,38,0.07), 0 4px 12px rgba(18,20,38,0.05)');

                var appearanceSnap = {
                    woPalette: palette,
                    woAccent: accent,
                    woAccentHex: a[0],
                    woGlassScope: glassScope,
                    woGlassMaterial: glassMaterial,
                    woGlassIntensity: String(glassIntensity),
                    woAnimations: animations,
                    appearance: mode
                };
                try { window.localStorage.setItem('dc-wo-appearance', JSON.stringify(appearanceSnap)); } catch (_e) {}

                // Broadcast live appearance to all mounted plugin iframes (Mail Radar, ShipTrack, etc.)
                var frames = document.querySelectorAll('iframe');
                for (var fi = 0; fi < frames.length; fi++) {
                    try {
                        frames[fi].contentWindow && frames[fi].contentWindow.postMessage({
                            type: 'dc:wo-appearance',
                            appearance: appearanceSnap
                        }, '*');
                    } catch (_e) {}
                }
            } catch (_e) {}
        }

        function _getDocCenterPrefs() {
            var vars = nativevars || window.RendererProcessVariable;
            return (vars && vars.docCenterPrefs && typeof vars.docCenterPrefs === 'object') ? vars.docCenterPrefs : {};
        }

        function _getDocCenterPref(key, fallback) {
            var prefs = _getDocCenterPrefs();
            return (prefs[key] !== undefined && prefs[key] !== null) ? prefs[key] : fallback;
        }

        function _syncDocCenterPrefs(force) {
            var prefs = _getDocCenterPrefs();
            if (!prefs || (!force && !prefs._updatedAt)) {
                return;
            }
            var stamp = 'v2:' + String(prefs._updatedAt || Date.now());
            if (!force) {
                try {
                    if (Common.localStorage && Common.localStorage.getItem('dc-prefs-synced-at') === stamp) {
                        return;
                    }
                } catch (_e) {}
            }

            var ls = Common.localStorage;
            if (!ls) return;
            var iset = (Common.Utils && Common.Utils.InternalSettings) ? Common.Utils.InternalSettings : null;
            var setBoolBoth = function (k, v) {
                ls.setBool(k, !!v);
                iset && iset.set(k, !!v);
            };
            var setItemBoth = function (k, v) {
                ls.setItem(k, v);
                iset && iset.set(k, v);
            };

            var boolToNum = function (v) { return v ? 1 : 0; };
            // Left sidebar visibility across all editors (default hidden = true)
            var hideLeft = !prefs.showEditorLeftBar;
            ['sse', 'de', 'pe', 'pdfe', 've'].forEach(function (p) {
                ls.setBool(p + '-hidden-leftmenu', hideLeft);
            });

            if (prefs.enterDirection) {
                ls.setItem('sse-settings-enter-direction', String(prefs.enterDirection));
                try { window.localStorage && window.localStorage.setItem('sse-settings-enter-direction', String(prefs.enterDirection)); } catch (_e) {}
            }
            if (prefs.calcMode) ls.setItem('sse-settings-calc-mode', String(prefs.calcMode));
            if (prefs.autoSaveEnabled !== undefined) {
                setItemBoth('sse-settings-autosave', boolToNum(prefs.autoSaveEnabled));
                setItemBoth('de-settings-autosave', boolToNum(prefs.autoSaveEnabled));
                if (prefs.autoSaveEnabled === false) {
                    ls.setItem('sse-settings-autosave-interval', '0');
                    ls.setItem('de-settings-autosave-interval', '0');
                }
            }
            if (prefs.autoSaveInterval !== undefined && prefs.autoSaveEnabled !== false) {
                var rawIv = String(prefs.autoSaveInterval);
                if (rawIv === 'realtime') {
                    ls.setItem('sse-settings-autosave-interval', 'realtime');
                    ls.setItem('de-settings-autosave-interval', 'realtime');
                } else {
                    var iv = parseInt(rawIv, 10);
                    if (!isNaN(iv)) {
                        ls.setItem('sse-settings-autosave-interval', String(iv));
                        ls.setItem('de-settings-autosave-interval', String(iv));
                    }
                }
            }
            if (prefs.defaultCnFont) {
                var _cnFn = String(prefs.defaultCnFont);
                ls.setItem('sse-settings-default-cn-font', _cnFn);
                ls.setItem('de-settings-default-cn-font', _cnFn);
                try { window.localStorage && window.localStorage.setItem('dc-default-cn-font', _cnFn); } catch (_e) {}
                try { window.AscCommon && window.AscCommon.setPreferredChineseDefaultFont && window.AscCommon.setPreferredChineseDefaultFont(_cnFn); } catch (_e) {}
            }
            if (prefs.defaultCnFontSize) {
                ls.setItem('sse-settings-default-cn-fontsize', String(prefs.defaultCnFontSize));
                ls.setItem('de-settings-default-cn-fontsize', String(prefs.defaultCnFontSize));
            }
            if (prefs.defaultEnFont) {
                ls.setItem('sse-settings-default-en-font', String(prefs.defaultEnFont));
                ls.setItem('de-settings-default-en-font', String(prefs.defaultEnFont));
                ls.setItem('sse-settings-default-font', String(prefs.defaultEnFont));
                ls.setItem('de-settings-default-font', String(prefs.defaultEnFont));
            } else if (prefs.defaultFont) {
                ls.setItem('sse-settings-default-font', String(prefs.defaultFont));
                ls.setItem('de-settings-default-font', String(prefs.defaultFont));
            }
            if (prefs.defaultEnFontSize) {
                ls.setItem('sse-settings-default-en-fontsize', String(prefs.defaultEnFontSize));
                ls.setItem('de-settings-default-en-fontsize', String(prefs.defaultEnFontSize));
                ls.setItem('sse-settings-default-fontsize', String(prefs.defaultEnFontSize));
                ls.setItem('de-settings-default-fontsize', String(prefs.defaultEnFontSize));
            } else if (prefs.defaultFontSize) {
                ls.setItem('sse-settings-default-fontsize', String(prefs.defaultFontSize));
                ls.setItem('de-settings-default-fontsize', String(prefs.defaultFontSize));
            }
            if (prefs.unit) {
                setItemBoth('sse-settings-unit', String(prefs.unit));
                setItemBoth('de-settings-unit', String(prefs.unit));
                setItemBoth('pe-settings-unit', String(prefs.unit));
            }
            if (prefs.defaultZoom !== undefined) {
                setItemBoth('sse-settings-zoom', String(prefs.defaultZoom));
                setItemBoth('de-settings-zoom', String(prefs.defaultZoom));
            }
            if (prefs.showGridlines !== undefined) ls.setItem('sse-settings-show-gridlines', boolToNum(prefs.showGridlines));
            if (prefs.showHeadings !== undefined) ls.setItem('sse-settings-show-headings', boolToNum(prefs.showHeadings));
            if (prefs.showFormulaBar !== undefined) {
                ls.setItem('sse-settings-show-formulabar', boolToNum(prefs.showFormulaBar));
                ls.setBool('sse-hidden-formula', !prefs.showFormulaBar);
            }
            if (prefs.showZeros !== undefined) ls.setItem('sse-settings-show-zeros', boolToNum(prefs.showZeros));
            if (prefs.showHScroll !== undefined) ls.setBool('sse-settings-show-hscroll', !!prefs.showHScroll);
            if (prefs.showVScroll !== undefined) ls.setBool('sse-settings-show-vscroll', !!prefs.showVScroll);
            if (prefs.date1904 !== undefined) ls.setBool('sse-settings-date-1904', !!prefs.date1904);
            if (prefs.iterativeCalc !== undefined) ls.setBool('sse-settings-iterative-calc', !!prefs.iterativeCalc);
            if (prefs.maxIterations !== undefined) ls.setItem('sse-settings-max-iterations', String(prefs.maxIterations));
            if (prefs.maxChange !== undefined) ls.setItem('sse-settings-max-change', String(prefs.maxChange));
            if (prefs.r1c1 !== undefined) ls.setItem('sse-settings-r1c1', boolToNum(prefs.r1c1));
            setItemBoth('sse-settings-smooth-scroll', boolToNum(prefs.smoothScroll !== undefined ? prefs.smoothScroll : true));
            if (prefs.cellAutoComplete !== undefined) ls.setItem('sse-settings-cell-autocomplete', boolToNum(prefs.cellAutoComplete));
            if (prefs.functionTooltip !== undefined) setItemBoth('sse-settings-function-tooltip', boolToNum(prefs.functionTooltip));
            if (prefs.pasteButton !== undefined) {
                ls.setItem('sse-settings-paste-button', boolToNum(prefs.pasteButton));
                ls.setItem('de-settings-paste-button', boolToNum(prefs.pasteButton));
            }
            if (prefs.sheetRtl !== undefined) ls.setBool('sse-settings-def-sheet-rtl', !!prefs.sheetRtl);
            if (prefs.useSystemSeparators !== undefined) setBoolBoth('sse-settings-use-base-separator', !!prefs.useSystemSeparators);
            if (prefs.decimalSeparator) setItemBoth('sse-settings-decimal-separator', String(prefs.decimalSeparator));
            if (prefs.thousandsSeparator) setItemBoth('sse-settings-group-separator', String(prefs.thousandsSeparator));
            if (prefs.spellCheckAsYouType !== undefined) {
                setBoolBoth('sse-settings-spellcheck-as-you-type', !!prefs.spellCheckAsYouType);
                setBoolBoth('de-settings-spellcheck-as-you-type', !!prefs.spellCheckAsYouType);
                setBoolBoth('de-settings-spellcheck', !!prefs.spellCheckAsYouType);
            }
            // Real web-apps spellcheck ignore keys
            if (prefs.ignoreUppercase !== undefined) {
                setBoolBoth('sse-spellcheck-ignore-uppercase-words', !!prefs.ignoreUppercase);
                setBoolBoth('de-spellcheck-ignore-uppercase-words', !!prefs.ignoreUppercase);
            }
            if (prefs.ignoreNumbers !== undefined) {
                setBoolBoth('sse-spellcheck-ignore-numbers-words', !!prefs.ignoreNumbers);
                setBoolBoth('de-spellcheck-ignore-numbers-words', !!prefs.ignoreNumbers);
            }
            if (prefs.smartSelection !== undefined) ls.setBool('de-settings-smart-selection', !!prefs.smartSelection);
            if (prefs.macrosMode !== undefined) {
                var macroMap = { disable: 2, warn: 0, enable: 1 };
                var mv = (typeof prefs.macrosMode === 'number') ? prefs.macrosMode :
                         (macroMap[String(prefs.macrosMode)] !== undefined ? macroMap[String(prefs.macrosMode)] : 0);
                setItemBoth('sse-macros-mode', mv);
                setItemBoth('de-macros-mode', mv);
                setItemBoth('pe-macros-mode', mv);
            }
            if (prefs.useAltKey !== undefined) {
                setItemBoth('sse-settings-show-alt-hints', boolToNum(prefs.useAltKey));
                setItemBoth('de-settings-show-alt-hints', boolToNum(prefs.useAltKey));
            }
            if (prefs.screenReader !== undefined) ls.setItem('app-settings-screen-reader', boolToNum(prefs.screenReader));
            // Real TabStyler keys
            if (prefs.tabStyle) {
                setItemBoth('settings-tab-style', String(prefs.tabStyle));
                ls.setBool('settings-tab-style-newtheme', true);
            }
            if (prefs.tabBackground) {
                setItemBoth('settings-tab-background', String(prefs.tabBackground));
            }
            // Typography & rendering
            if (prefs.chineseFontSizes !== undefined) {
                setBoolBoth('de-settings-western-font-size', !prefs.chineseFontSizes);
            }
            if (prefs.fontRenderMode !== undefined) {
                var frm = parseInt(prefs.fontRenderMode, 10);
                if (!isNaN(frm)) {
                    setItemBoth('sse-settings-fontrender', frm);
                    setItemBoth('de-settings-fontrender', frm);
                    setItemBoth('pe-settings-fontrender', frm);
                }
            }
            if (prefs.fontCacheMode !== undefined) {
                var fcm = boolToNum(prefs.fontCacheMode);
                setItemBoth('sse-settings-cachemode', fcm);
                setItemBoth('de-settings-cachemode', fcm);
                setItemBoth('pe-settings-cachemode', fcm);
            }
            // Appearance: dark content canvas, compact ribbon, Quick Access Toolbar
            if (prefs.darkContentCanvas !== undefined) {
                ls.setItem('content-theme', prefs.darkContentCanvas ? 'dark' : 'light');
            }
            if (prefs.compactToolbar !== undefined) {
                setBoolBoth('sse-compact-toolbar', !!prefs.compactToolbar);
                setBoolBoth('de-compact-toolbar', !!prefs.compactToolbar);
                setBoolBoth('pe-compact-toolbar', !!prefs.compactToolbar);
            }
            ['sse', 'de', 'pe'].forEach(function (p) {
                if (prefs.qatSave !== undefined) ls.setBool(p + '-quick-access-save', !!prefs.qatSave);
                if (prefs.qatUndo !== undefined) ls.setBool(p + '-quick-access-undo', !!prefs.qatUndo);
                if (prefs.qatRedo !== undefined) ls.setBool(p + '-quick-access-redo', !!prefs.qatRedo);
                if (prefs.qatPrint !== undefined) ls.setBool(p + '-quick-access-print', !!prefs.qatPrint);
                if (prefs.qatQuickPrint !== undefined) ls.setBool(p + '-quick-access-quick-print', !!prefs.qatQuickPrint);
            });
            // View & Display
            if (prefs.showStatusBar !== undefined) {
                setBoolBoth('sse-hidden-status', !prefs.showStatusBar);
                setBoolBoth('de-hidden-status', !prefs.showStatusBar);
                setBoolBoth('pe-hidden-status', !prefs.showStatusBar);
            }
            if (prefs.compactStatusBar !== undefined) setBoolBoth('sse-compact-statusbar', !!prefs.compactStatusBar);
            if (prefs.showRulers !== undefined) {
                setBoolBoth('de-hidden-rulers', !prefs.showRulers);
                setBoolBoth('pe-hidden-rulers', !prefs.showRulers);
            }
            if (prefs.showParaMarks !== undefined) ls.setItem('de-show-hiddenchars', !!prefs.showParaMarks);
            if (prefs.showTableGridlines !== undefined) ls.setItem('de-show-tableline', !!prefs.showTableGridlines);
            if (prefs.showSnapLines !== undefined) {
                setBoolBoth('de-settings-showsnaplines', !!prefs.showSnapLines);
                setBoolBoth('pe-settings-showsnaplines', !!prefs.showSnapLines);
            }
            if (prefs.disableSlideAnimPreview !== undefined) setBoolBoth('pe-animation-no-auto-preview', !!prefs.disableSlideAnimPreview);
            // Editing & Paste
            if (prefs.autoExpandNewRows !== undefined) setBoolBoth('sse-settings-autoformat-new-rows', !!prefs.autoExpandNewRows);
            if (prefs.copyImageWithCells !== undefined) setBoolBoth('sse-settings-image-copying', !!prefs.copyImageWithCells);
            if (prefs.wordCompatibleLayout !== undefined) setBoolBoth('de-settings-compatible', !!prefs.wordCompatibleLayout);
            if (prefs.numeralStyle !== undefined) {
                var ns = parseInt(prefs.numeralStyle, 10);
                if (!isNaN(ns)) setItemBoth('de-settings-numeral', ns);
            }
            // AutoCorrect & AutoFormat As You Type
            if (prefs.autoSmartQuotes !== undefined) {
                setBoolBoth('de-settings-autoformat-smart-quotes', !!prefs.autoSmartQuotes);
                setBoolBoth('pe-settings-autoformat-smart-quotes', !!prefs.autoSmartQuotes);
            }
            if (prefs.autoHyphens !== undefined) {
                setBoolBoth('de-settings-autoformat-hyphens', !!prefs.autoHyphens);
                setBoolBoth('pe-settings-autoformat-hyphens', !!prefs.autoHyphens);
            }
            if (prefs.autoHyperlinks !== undefined) {
                setBoolBoth('de-settings-autoformat-hyperlink', !!prefs.autoHyperlinks);
                setBoolBoth('pe-settings-autoformat-hyperlink', !!prefs.autoHyperlinks);
                setBoolBoth('sse-settings-autoformat-hyperlink', !!prefs.autoHyperlinks);
            }
            if (prefs.autoBulletedLists !== undefined) {
                setBoolBoth('de-settings-autoformat-bulleted', !!prefs.autoBulletedLists);
                setBoolBoth('pe-settings-autoformat-bulleted', !!prefs.autoBulletedLists);
            }
            if (prefs.autoNumberedLists !== undefined) {
                setBoolBoth('de-settings-autoformat-numbered', !!prefs.autoNumberedLists);
                setBoolBoth('pe-settings-autoformat-numbered', !!prefs.autoNumberedLists);
            }
            if (prefs.autoCapSentence !== undefined) {
                setBoolBoth('de-settings-autoformat-fl-sentence', !!prefs.autoCapSentence);
                setBoolBoth('pe-settings-autoformat-fl-sentence', !!prefs.autoCapSentence);
            }
            if (prefs.autoCapTableCells !== undefined) {
                setBoolBoth('de-settings-autoformat-fl-cells', !!prefs.autoCapTableCells);
                setBoolBoth('pe-settings-autoformat-fl-cells', !!prefs.autoCapTableCells);
            }
            if (prefs.autoDoubleSpacePeriod !== undefined) {
                setBoolBoth('de-settings-autoformat-double-space', !!prefs.autoDoubleSpacePeriod);
                setBoolBoth('pe-settings-autoformat-double-space', !!prefs.autoDoubleSpacePeriod);
            }
            // CSV / TXT Encoding & Delimiter
            if (prefs.csvEncoding !== undefined) {
                var enc = parseInt(prefs.csvEncoding, 10);
                if (!isNaN(enc)) {
                    ls.setItem('sse-settings-csv-encoding', String(enc));
                    ls.setItem('de-settings-open-encoding', String(enc));
                }
            }
            if (prefs.csvDelimiter !== undefined) {
                var delim = parseInt(prefs.csvDelimiter, 10);
                if (!isNaN(delim)) {
                    ls.setItem('sse-settings-csv-delimiter', JSON.stringify([delim]));
                }
            }
            // Review & Comments
            if (prefs.showLiveComments !== undefined) {
                setItemBoth('sse-settings-livecomment', boolToNum(prefs.showLiveComments));
                setItemBoth('de-settings-livecomment', boolToNum(prefs.showLiveComments));
            }
            if (prefs.showResolvedComments !== undefined) {
                setItemBoth('sse-settings-resolvedcomment', boolToNum(prefs.showResolvedComments));
                setItemBoth('de-settings-resolvedcomment', boolToNum(prefs.showResolvedComments));
            }
            ls.setItem('dc-prefs-synced-at', stamp);
            ls.save && ls.save();
            _configureAutoSaveFromPrefs(prefs);
        }

        function _applyLiveDocCenterPrefs(prefs) {
            if (!prefs || typeof prefs !== 'object') return;
            window.RendererProcessVariable = window.RendererProcessVariable || {};
            window.RendererProcessVariable.docCenterPrefs = prefs;
            nativevars = window.RendererProcessVariable;
            _syncDocCenterPrefs(true);
            _applyWoEditorAppearance(prefs);

            try {
                if (prefs.tabStyle && Common.UI && Common.UI.TabStyler && Common.UI.TabStyler.setStyle) {
                    Common.UI.TabStyler.setStyle(String(prefs.tabStyle));
                }
                if (prefs.tabBackground && Common.UI && Common.UI.TabStyler && Common.UI.TabStyler.setBackground) {
                    Common.UI.TabStyler.setBackground(String(prefs.tabBackground));
                }
            } catch (_e) {}

            try {
                _configureAutoSaveFromPrefs(prefs);
            } catch (_e) {}

            try {
                var vpCtrl = webapp && webapp.getController && webapp.getController('Viewport');
                if (vpCtrl && typeof vpCtrl.applyCommonMode === 'function') {
                    vpCtrl.applyCommonMode();
                }
                var hideLeft = !prefs.showEditorLeftBar;
                var $lm = $('#left-menu');
                if ($lm.length) {
                    $lm[hideLeft ? 'hide' : 'show']();
                }
            } catch (_e) {}

            try {
                if (prefs.darkContentCanvas !== undefined) {
                    var isDarkChrome = document.body.classList.contains('theme-type-dark');
                    var wantDarkCanvas = !!(isDarkChrome && prefs.darkContentCanvas);
                    if (Common.UI && Common.UI.Themes && typeof Common.UI.Themes.setContentTheme === 'function') {
                        Common.UI.Themes.setContentTheme(prefs.darkContentCanvas ? 'dark' : 'light');
                    } else {
                        document.body.classList.toggle('content-theme-dark', wantDarkCanvas);
                    }
                }
                if (prefs.showStatusBar !== undefined) {
                    var $sb = $('#statusbar');
                    if ($sb.length) $sb[prefs.showStatusBar ? 'show' : 'hide']();
                }
            } catch (_e) {}

            try {
                var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                var api = mainCtrl && mainCtrl.api;
                if (!api) return;

                if (prefs.defaultCnFont && window.AscCommon && window.AscCommon.setPreferredChineseDefaultFont) {
                    window.AscCommon.setPreferredChineseDefaultFont(String(prefs.defaultCnFont));
                }
                if (prefs.fontRenderMode !== undefined && api.asc_setFontRenderingMode) {
                    var liveFrm = parseInt(prefs.fontRenderMode, 10);
                    if (!isNaN(liveFrm)) api.asc_setFontRenderingMode(liveFrm);
                }

                if (window.SSE) {
                    if (prefs.showGridlines !== undefined && api.asc_setDisplayGridlines) api.asc_setDisplayGridlines(!!prefs.showGridlines);
                    if (prefs.showHeadings !== undefined && api.asc_setDisplayHeadings) api.asc_setDisplayHeadings(!!prefs.showHeadings);
                    if (prefs.showZeros !== undefined && api.asc_setShowZeros) api.asc_setShowZeros(!!prefs.showZeros);
                    if (prefs.showHScroll !== undefined && api.asc_SetShowHorizontalScroll) api.asc_SetShowHorizontalScroll(!!prefs.showHScroll);
                    if (prefs.showVScroll !== undefined && api.asc_SetShowVerticalScroll) api.asc_SetShowVerticalScroll(!!prefs.showVScroll);
                    if (prefs.smoothScroll !== undefined && api.asc_SetSmoothScrolling) api.asc_SetSmoothScrolling(!!prefs.smoothScroll);
                    if (prefs.date1904 !== undefined && api.asc_setDate1904) api.asc_setDate1904(!!prefs.date1904);
                    if (api.asc_GetCalcSettings && api.asc_UpdateCalcSettings) {
                        var cs = api.asc_GetCalcSettings();
                        if (cs) {
                            if (prefs.iterativeCalc !== undefined) cs.asc_setIterativeCalc(!!prefs.iterativeCalc);
                            if (prefs.maxIterations !== undefined) cs.asc_setMaxIterations(parseInt(prefs.maxIterations, 10) || 100);
                            if (prefs.maxChange !== undefined) cs.asc_setMaxChange(parseFloat(prefs.maxChange) || 0.001);
                            api.asc_UpdateCalcSettings(cs);
                        }
                    }
                    if (prefs.calcMode !== undefined && api.asc_setManualCalcMode) {
                        var isManual = prefs.calcMode === 'manual';
                        api.asc_setManualCalcMode(isManual);
                        Common.NotificationCenter && Common.NotificationCenter.trigger('doccenter:calcmode:changed', isManual);
                    }
                    if (prefs.showFormulaBar !== undefined) {
                        var vt = window.SSE.getController && window.SSE.getController('ViewTab');
                        vt && vt.view && vt.view.chFormula && vt.view.chFormula.setValue(!!prefs.showFormulaBar);
                    }
                    if (prefs.spellCheckAsYouType !== undefined && api.asc_setSpellCheck) {
                        api.asc_setSpellCheck(prefs.spellCheckAsYouType !== false);
                    }
                    var lmCtrl = window.SSE.getController && window.SSE.getController('LeftMenu');
                    lmCtrl && typeof lmCtrl.applySpellcheckSettings === 'function' && lmCtrl.applySpellcheckSettings();
                } else if (window.DE) {
                    if (prefs.spellCheckAsYouType !== undefined && api.asc_setSpellCheck) {
                        api.asc_setSpellCheck(prefs.spellCheckAsYouType !== false);
                        Common.NotificationCenter && Common.NotificationCenter.trigger('spelling:turn', prefs.spellCheckAsYouType !== false ? 'on' : 'off', true);
                    }
                    if (window.AscCommon && window.AscCommon.CSpellCheckSettings && api.asc_setSpellCheckSettings) {
                        var sp = new window.AscCommon.CSpellCheckSettings();
                        sp.put_IgnoreWordsInUppercase(prefs.ignoreUppercase !== false);
                        sp.put_IgnoreWordsWithNumbers(prefs.ignoreNumbers !== false);
                        api.asc_setSpellCheckSettings(sp);
                    }
                    if (prefs.showParaMarks !== undefined && api.put_ShowParaMarks) {
                        api.put_ShowParaMarks(!!prefs.showParaMarks);
                    }
                    if (prefs.showTableGridlines !== undefined && api.put_ShowTableEmptyLine) {
                        api.put_ShowTableEmptyLine(!!prefs.showTableGridlines);
                    }
                    if (prefs.numeralStyle !== undefined && api.asc_setNumeralType) {
                        var liveNs = parseInt(prefs.numeralStyle, 10);
                        if (!isNaN(liveNs)) api.asc_setNumeralType(liveNs);
                    }
                }
            } catch (_e) {}
        }

        var _gestureHudTimer = null;
        function _showGestureHud(text) {
            try {
                if (!text || !document.body) return;
                _ensureWoEditorStyleTag();
                var hud = document.getElementById('dc-gesture-hud');
                if (!hud) {
                    hud = document.createElement('div');
                    hud.id = 'dc-gesture-hud';
                    document.body.appendChild(hud);
                }
                hud.textContent = text;
                hud.classList.add('show');
                if (_gestureHudTimer) clearTimeout(_gestureHudTimer);
                _gestureHudTimer = setTimeout(function () {
                    hud && hud.classList.remove('show');
                }, 760);
            } catch (_e) {}
        }

        function _formatClockHHMM(ts) {
            var d = new Date(ts || Date.now());
            var hh = String(d.getHours()).padStart(2, '0');
            var mm = String(d.getMinutes()).padStart(2, '0');
            return hh + ':' + mm;
        }

        function _emitAutoSaveUi(statusKey, extraText) {
            try {
                var payload = {
                    mode: autoSaveState.mode,
                    minutes: autoSaveState.minutes,
                    status: statusKey || 'idle',
                    text: extraText || ''
                };
                Common.NotificationCenter && Common.NotificationCenter.trigger('doccenter:autosave:changed', payload);
                var lbl = document.getElementById('status-dc-autosave-label');
                if (lbl && extraText) {
                    lbl.textContent = extraText;
                }
            } catch (_e) {}
        }

        function _isEditorDocModified(api) {
            if (!api) return false;
            try {
                if (typeof api.asc_isDocumentModified === 'function') return !!api.asc_isDocumentModified();
                if (typeof api.isDocumentModified === 'function') return !!api.isDocumentModified();
                if (typeof api.asc_isDocumentCanSave === 'function') return !!api.asc_isDocumentCanSave();
            } catch (_e) {}
            return false;
        }

        function _canAutoSaveDoc(mainCtrl) {
            if (!mainCtrl || !mainCtrl.appOptions || !mainCtrl.appOptions.isEdit) return false;
            if (!mainCtrl.api || typeof mainCtrl.api.asc_Save !== 'function') return false;
            // Only auto-save existing saved local files (never pop a Save dialog for blank untitled files).
            var docUrl = mainCtrl.editorConfig && mainCtrl.editorConfig.document && mainCtrl.editorConfig.document.url;
            if (!docUrl || docUrl === '_offline_') return false;
            if (autoSaveState.isComposing) return false;
            if (mainCtrl.api.isCellEdited) return false;
            return _isEditorDocModified(mainCtrl.api);
        }

        function _clearRealtimeSaveTimers() {
            if (autoSaveState.debounceTimer) { clearTimeout(autoSaveState.debounceTimer); autoSaveState.debounceTimer = null; }
            if (autoSaveState.maxWaitTimer) { clearTimeout(autoSaveState.maxWaitTimer); autoSaveState.maxWaitTimer = null; }
            if (autoSaveState.cooldownTimer) { clearTimeout(autoSaveState.cooldownTimer); autoSaveState.cooldownTimer = null; }
            if (autoSaveState.idleHandle && typeof window.cancelIdleCallback === 'function') {
                window.cancelIdleCallback(autoSaveState.idleHandle);
                autoSaveState.idleHandle = null;
            }
        }

        function _bindCellEditExitOnce() {
            if (autoSaveState.cellExitBound) return;
            autoSaveState.cellExitBound = true;
            var onCommitHint = function () {
                if (autoSaveState.mode !== 'realtime') return;
                setTimeout(function () {
                    try {
                        var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                        if (mainCtrl && mainCtrl.api && !mainCtrl.api.isCellEdited && _isEditorDocModified(mainCtrl.api)) {
                            _scheduleRealtimeAutoSave(600);
                        }
                    } catch (_e) {}
                }, 120);
            };
            document.addEventListener('keyup', function (e) {
                if (e.key === 'Enter' || e.key === 'Tab' || e.key === 'Escape') onCommitHint();
            }, true);
            document.addEventListener('pointerup', onCommitHint, true);
        }

        function _executeAutoSaveNow(immediate) {
            _clearRealtimeSaveTimers();
            try {
                var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                if (!mainCtrl || !mainCtrl.api) return;
                if (mainCtrl.api.isCellEdited || autoSaveState.isComposing) {
                    _bindCellEditExitOnce();
                    return;
                }
                if (!_canAutoSaveDoc(mainCtrl)) return;

                if (autoSaveState.isSaving) {
                    autoSaveState.pendingAfterSave = true;
                    return;
                }

                // Minimum 2000ms spacing between consecutive disk writes (unless flushing on blur/hide)
                var sinceLast = Date.now() - autoSaveState.lastSaveAt;
                if (!immediate && sinceLast < 2000) {
                    autoSaveState.cooldownTimer = setTimeout(function () {
                        autoSaveState.cooldownTimer = null;
                        _executeAutoSaveNow(false);
                    }, 2000 - sinceLast);
                    return;
                }

                var doSave = function () {
                    autoSaveState.idleHandle = null;
                    try {
                        var mc = webapp && webapp.getController && webapp.getController('Main');
                        if (!_canAutoSaveDoc(mc) || autoSaveState.isSaving) return;
                        autoSaveState.isSaving = true;
                        autoSaveState.pendingAfterSave = false;
                        autoSaveState.lastSaveAt = Date.now();
                        _emitAutoSaveUi('saving', '自动保存中…');
                        mc.api.asc_Save();
                        if (autoSaveState.safetyTimer) clearTimeout(autoSaveState.safetyTimer);
                        autoSaveState.safetyTimer = setTimeout(function () {
                            autoSaveState.isSaving = false;
                            if (autoSaveState.mode === 'realtime') {
                                _emitAutoSaveUi('saved', '自动保存 · ' + _formatClockHHMM(autoSaveState.lastSaveAt));
                            }
                            if (autoSaveState.pendingAfterSave) {
                                autoSaveState.pendingAfterSave = false;
                                _scheduleRealtimeAutoSave(800);
                            }
                        }, 6000);
                    } catch (_e) {
                        autoSaveState.isSaving = false;
                    }
                };

                if (!immediate && typeof window.requestIdleCallback === 'function') {
                    autoSaveState.idleHandle = window.requestIdleCallback(doSave, { timeout: 500 });
                } else {
                    doSave();
                }
            } catch (_e) {}
        }

        function _scheduleRealtimeAutoSave(delayMs) {
            if (autoSaveState.mode !== 'realtime') return;
            var wait = typeof delayMs === 'number' ? delayMs : 1500;
            if (autoSaveState.debounceTimer) clearTimeout(autoSaveState.debounceTimer);
            autoSaveState.debounceTimer = setTimeout(function () {
                autoSaveState.debounceTimer = null;
                _executeAutoSaveNow(false);
            }, wait);
            if (!autoSaveState.maxWaitTimer) {
                autoSaveState.maxWaitTimer = setTimeout(function () {
                    autoSaveState.maxWaitTimer = null;
                    _executeAutoSaveNow(false);
                }, 8000);
            }
        }

        function _onDocChangedForAutoSave() {
            if (autoSaveState.mode !== 'realtime') return;
            if (autoSaveState.isSaving) {
                autoSaveState.pendingAfterSave = true;
                return;
            }
            _emitAutoSaveUi('pending', '自动保存 · 待保存');
            _scheduleRealtimeAutoSave(1500);
        }

        function _attachEditorLifecycleHooks() {
            if (autoSaveState.hooksAttached) return;
            try {
                var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                var api = mainCtrl && mainCtrl.api;
                if (!api || typeof api.asc_registerCallback !== 'function') return;
                autoSaveState.hooksAttached = true;

                // Track zoom percent/mode across DE, PE, PDFE, VE for continuous pinch & smart zoom
                api.asc_registerCallback('asc_onZoomChange', function (percent, type) {
                    if (typeof percent === 'number' && percent > 0) autoSaveState.trackedZoomPct = percent;
                    if (typeof type === 'number') autoSaveState.trackedZoomType = type;
                });

                // Event-driven dirty/saved tracking across all editable editors
                api.asc_registerCallback('asc_onDocumentModifiedChanged', function (isMod) {
                    var dirty = (isMod === undefined) ? _isEditorDocModified(api) : !!isMod;
                    if (dirty) {
                        _onDocChangedForAutoSave();
                    } else {
                        var wasSaving = autoSaveState.isSaving;
                        autoSaveState.isSaving = false;
                        if (autoSaveState.safetyTimer) { clearTimeout(autoSaveState.safetyTimer); autoSaveState.safetyTimer = null; }
                        if (wasSaving || autoSaveState.mode === 'realtime') {
                            autoSaveState.lastSaveAt = Date.now();
                            if (autoSaveState.mode === 'realtime') {
                                _emitAutoSaveUi('saved', '自动保存 · ' + _formatClockHHMM(autoSaveState.lastSaveAt));
                            }
                        }
                        if (autoSaveState.pendingAfterSave) {
                            autoSaveState.pendingAfterSave = false;
                            if (_isEditorDocModified(api)) _scheduleRealtimeAutoSave(800);
                        }
                    }
                });

                // Committed edit hook (fires once per undo-stack push, not per keystroke)
                var onUndoCommit = function () {
                    if (autoSaveState.mode === 'realtime' && _isEditorDocModified(api)) {
                        _onDocChangedForAutoSave();
                    }
                };
                if (window.SSE) {
                    api.asc_registerCallback('asc_onCanUndoChanged', onUndoCommit);
                } else {
                    api.asc_registerCallback('asc_onCanUndo', onUndoCommit);
                }

                // Pause autosave during CJK IME composition; flush cleanly right after
                document.addEventListener('compositionstart', function () { autoSaveState.isComposing = true; }, true);
                document.addEventListener('compositionend', function () {
                    autoSaveState.isComposing = false;
                    if (autoSaveState.mode === 'realtime' && _isEditorDocModified(api)) {
                        _scheduleRealtimeAutoSave(900);
                    }
                }, true);

                // Flush immediately when leaving window/tab so disk file is always fresh
                window.addEventListener('blur', function () {
                    if (autoSaveState.mode === 'realtime') _executeAutoSaveNow(true);
                });
                document.addEventListener('visibilitychange', function () {
                    if (document.hidden && autoSaveState.mode === 'realtime') _executeAutoSaveNow(true);
                });

                // Shift + Wheel horizontal scroll parity for Word / PowerPoint / PDF / Visio
                if (!window.SSE) {
                    document.addEventListener('wheel', function (e) {
                        if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
                        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
                        var scrollEl = document.getElementById('editor_sdk');
                        if (!scrollEl || !scrollEl.contains(e.target)) return;
                        var hbar = document.querySelector('#editor_sdk .asc-scrollbar-horizontal, .ws-scrollbar-h');
                        if (hbar && typeof hbar.scrollLeft === 'number') {
                            hbar.scrollLeft += e.deltaY;
                        }
                    }, { passive: true, capture: true });
                }
            } catch (_e) {}
        }

        function _updateAutoSaveTimer(modeOrMinutes) {
            if (autoSaveTimerId) {
                clearInterval(autoSaveTimerId);
                autoSaveTimerId = null;
            }
            _clearRealtimeSaveTimers();

            if (modeOrMinutes === 'realtime') {
                autoSaveState.mode = 'realtime';
                autoSaveState.minutes = 0;
                _attachEditorLifecycleHooks();
                _emitAutoSaveUi('ready', '自动保存 · 实时');
                return;
            }
            var mins = parseInt(modeOrMinutes, 10);
            if (isNaN(mins) || mins <= 0) {
                autoSaveState.mode = 'off';
                autoSaveState.minutes = 0;
                _emitAutoSaveUi('off', '自动保存 关');
                return;
            }
            autoSaveState.mode = 'interval';
            autoSaveState.minutes = mins;
            _emitAutoSaveUi('interval', '自动保存 ' + mins + 'm');
            autoSaveTimerId = setInterval(function () {
                _executeAutoSaveNow(true);
            }, mins * 60000);
        }

        function _configureAutoSaveFromPrefs(prefs) {
            var p = prefs || {};
            if (p.autoSaveEnabled === false) {
                _updateAutoSaveTimer(0);
                return;
            }
            var raw = p.autoSaveInterval;
            if (raw === undefined || raw === null || raw === '' || String(raw) === 'realtime') {
                _updateAutoSaveTimer('realtime');
                return;
            }
            var mins = parseInt(raw, 10);
            _updateAutoSaveTimer(!isNaN(mins) && mins > 0 ? mins : 'realtime');
        }

        var _pinchState = {
            active: false,
            startZoom: 1.0,
            targetZoom: 1.0,
            rafId: 0,
            commitTimer: null
        };

        function _getCurrentEditorZoomFloat(api) {
            if (!api) return 1.0;
            if (typeof api.asc_getZoom === 'function') {
                var z = api.asc_getZoom();
                if (typeof z === 'number' && z > 0) return z;
            }
            var curPct = autoSaveState.trackedZoomPct;
            if (!curPct || curPct <= 0) {
                var zEl = document.querySelector('.statusbar #label-zoom, #status-label-zoom');
                var m = zEl && zEl.textContent && /(\d+)\s*%/.exec(zEl.textContent);
                curPct = m ? parseInt(m[1], 10) : 100;
            }
            return Math.max(0.25, Math.min(5.0, curPct / 100));
        }

        function _commitTrackpadPinch() {
            if (_pinchState.commitTimer) { clearTimeout(_pinchState.commitTimer); _pinchState.commitTimer = null; }
            if (_pinchState.rafId) { cancelAnimationFrame(_pinchState.rafId); _pinchState.rafId = 0; }
            if (!_pinchState.active) return;
            _pinchState.active = false;

            var finalZoom = _pinchState.targetZoom;
            var startZoom = _pinchState.startZoom;
            var sdkEl = document.getElementById('editor_sdk');

            try {
                var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                var api = mainCtrl && mainCtrl.api;
                if (api && Math.abs(finalZoom - startZoom) >= 0.008) {
                    if (typeof api.asc_setZoom === 'function') {
                        var rounded = Math.round(finalZoom * 100) / 100;
                        api.asc_setZoom(rounded);
                        _showGestureHud('缩放 ' + Math.round(rounded * 100) + '%');
                    } else if (typeof api.zoom === 'function') {
                        var nextPct = Math.max(25, Math.min(500, Math.round(finalZoom * 100)));
                        autoSaveState.trackedZoomPct = nextPct;
                        autoSaveState.trackedZoomType = 0;
                        api.zoom(nextPct);
                        _showGestureHud('缩放 ' + nextPct + '%');
                    }
                }
            } catch (_e) {}

            // Clear GPU preview transform cleanly on next frame after crisp redraw
            requestAnimationFrame(function () {
                if (sdkEl) {
                    sdkEl.classList.remove('dc-pinch-zooming');
                    sdkEl.style.removeProperty('--dc-pinch-scale');
                    sdkEl.style.removeProperty('--dc-pinch-origin');
                }
            });
        }

        function _handleTrackpadPinch(rawParam) {
            try {
                var payload = typeof rawParam === 'string' ? JSON.parse(rawParam) : rawParam;
                if (!payload || typeof payload.ratio !== 'number' || isNaN(payload.ratio)) return;
                var phase = payload.phase || 'changed';
                var sdkEl = document.getElementById('editor_sdk');
                var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                var api = mainCtrl && mainCtrl.api;
                if (!api) return;

                if (phase === 'began' || !_pinchState.active) {
                    if (_pinchState.commitTimer) { clearTimeout(_pinchState.commitTimer); _pinchState.commitTimer = null; }
                    _pinchState.active = true;
                    _pinchState.startZoom = _getCurrentEditorZoomFloat(api);
                    _pinchState.targetZoom = _pinchState.startZoom;
                    _ensureWoEditorStyleTag();
                    if (sdkEl) {
                        sdkEl.style.setProperty('--dc-pinch-origin', window.SSE ? '0 0' : '50% 0');
                        sdkEl.style.setProperty('--dc-pinch-scale', '1');
                        sdkEl.classList.add('dc-pinch-zooming');
                    }
                }

                var nextZoom = Math.max(0.25, Math.min(5.0, _pinchState.startZoom * payload.ratio));
                _pinchState.targetZoom = nextZoom;

                if (phase === 'ended') {
                    _commitTrackpadPinch();
                    return;
                }

                var visualScale = nextZoom / (_pinchState.startZoom || 1.0);
                if (!_pinchState.rafId) {
                    _pinchState.rafId = requestAnimationFrame(function () {
                        _pinchState.rafId = 0;
                        if (!_pinchState.active) return;
                        var el = document.getElementById('editor_sdk');
                        if (el) {
                            el.style.setProperty('--dc-pinch-scale', (_pinchState.targetZoom / (_pinchState.startZoom || 1.0)).toFixed(4));
                        }
                        _showGestureHud('缩放 ' + Math.round(_pinchState.targetZoom * 100) + '%');
                    });
                }

                // Safety auto-commit if gesture ends without an explicit NSEventPhaseEnded
                if (_pinchState.commitTimer) clearTimeout(_pinchState.commitTimer);
                _pinchState.commitTimer = setTimeout(_commitTrackpadPinch, 150);
            } catch (_e) {}
        }

        function _handleTrackpadZoomDelta(zDelta) {
            try {
                if (isNaN(zDelta) || Math.abs(zDelta) < 0.001) return;
                var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                var api = mainCtrl && mainCtrl.api;
                if (!api) return;
                var scale = Math.exp(zDelta);
                if (typeof api.asc_getZoom === 'function' && typeof api.asc_setZoom === 'function') {
                    var curZoom = api.asc_getZoom();
                    if (typeof curZoom === 'number' && curZoom > 0) {
                        var nextZoom = Math.max(0.25, Math.min(5.0, curZoom * scale));
                        nextZoom = Math.round(nextZoom * 100) / 100;
                        if (Math.abs(nextZoom - curZoom) >= 0.01) {
                            api.asc_setZoom(nextZoom);
                            _showGestureHud('缩放 ' + Math.round(nextZoom * 100) + '%');
                        }
                    }
                } else if (typeof api.zoom === 'function') {
                    var curPct = autoSaveState.trackedZoomPct;
                    if (!curPct || curPct <= 0) {
                        var zEl = document.querySelector('.statusbar #label-zoom, #status-label-zoom');
                        var m = zEl && zEl.textContent && /(\d+)\s*%/.exec(zEl.textContent);
                        curPct = m ? parseInt(m[1], 10) : 100;
                    }
                    var nextPct = Math.max(25, Math.min(500, Math.round(curPct * scale)));
                    if (nextPct !== curPct) {
                        autoSaveState.trackedZoomPct = nextPct;
                        autoSaveState.trackedZoomType = 0;
                        api.zoom(nextPct);
                        _showGestureHud('缩放 ' + nextPct + '%');
                    }
                }
            } catch (_e) {}
        }

        function _handleTrackpadSmartZoom() {
            try {
                var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                var api = mainCtrl && mainCtrl.api;
                if (!api) return;
                if (window.SSE && typeof api.asc_getZoom === 'function' && typeof api.asc_setZoom === 'function') {
                    var cur = api.asc_getZoom() || 1.0;
                    var target = Math.abs(cur - 1.0) > 0.06 ? 1.0 : 1.35;
                    api.asc_setZoom(target);
                    _showGestureHud(target === 1.0 ? '缩放 100%' : '智能缩放 135%');
                } else if (window.PE && typeof api.zoomFitToPage === 'function' && typeof api.zoom === 'function') {
                    if (autoSaveState.trackedZoomType === 2) {
                        api.zoomCustomMode && api.zoomCustomMode();
                        api.zoom(100);
                        autoSaveState.trackedZoomPct = 100;
                        autoSaveState.trackedZoomType = 0;
                        _showGestureHud('缩放 100%');
                    } else {
                        api.zoomFitToPage();
                        autoSaveState.trackedZoomType = 2;
                        _showGestureHud('适合整页');
                    }
                } else if (typeof api.zoomFitToWidth === 'function' && typeof api.zoom === 'function') {
                    if (autoSaveState.trackedZoomType === 1) {
                        api.zoomCustomMode && api.zoomCustomMode();
                        api.zoom(100);
                        autoSaveState.trackedZoomPct = 100;
                        autoSaveState.trackedZoomType = 0;
                        _showGestureHud('缩放 100%');
                    } else {
                        api.zoomFitToWidth();
                        autoSaveState.trackedZoomType = 1;
                        _showGestureHud('适合宽度');
                    }
                }
            } catch (_e) {}
        }

        function _handleTrackpadRotate(deg) {
            try {
                var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                var api = mainCtrl && mainCtrl.api;
                if (!api) return;
                if (window.PDFE && typeof api.asc_RotatePage === 'function' && typeof api.getCurrentPage === 'function') {
                    var page = api.getCurrentPage();
                    if (typeof api.asc_CanRotatePages === 'function' && !api.asc_CanRotatePages([page])) return;
                    api.asc_RotatePage(deg > 0 ? 90 : -90, [page]);
                    _showGestureHud(deg > 0 ? '页面顺时针旋转 90°' : '页面逆时针旋转 90°');
                }
            } catch (_e) {}
        }

        function _handleTrackpadSwipe(dir) {
            try {
                var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                var api = mainCtrl && mainCtrl.api;
                if (!api) return;
                var step = (dir === 'prev') ? -1 : 1;
                if (window.SSE) {
                    var tabs = Array.prototype.slice.call(document.querySelectorAll('#sheet-tab-bar .sheet-tab, .sheet-tabs .tab-sheet, #worksheets .item'));
                    var visible = tabs.filter(function (el) { return el.offsetParent !== null; });
                    var activeIdx = visible.findIndex(function (el) { return el.classList.contains('active') || el.classList.contains('selected'); });
                    if (activeIdx >= 0) {
                        var nextIdx = activeIdx + step;
                        if (nextIdx >= 0 && nextIdx < visible.length) {
                            visible[nextIdx].click();
                            var sheetLabel = (visible[nextIdx].textContent || '').trim();
                            if (sheetLabel) _showGestureHud('工作表：' + sheetLabel);
                        }
                    }
                } else if (typeof api.goToPage === 'function' && typeof api.getCurrentPage === 'function') {
                    var curPage = api.getCurrentPage();
                    var totalPages = (typeof api.getCountPages === 'function') ? api.getCountPages() : 99999;
                    var targetPage = Math.max(0, Math.min(totalPages - 1, curPage + step));
                    if (targetPage !== curPage) {
                        api.goToPage(targetPage);
                        var noun = window.PE ? '幻灯片 ' : '第 ';
                        var suffix = window.PE ? '' : ' 页';
                        _showGestureHud(noun + (targetPage + 1) + (totalPages < 99999 ? (' / ' + totalPages) : '') + suffix);
                    }
                }
            } catch (_e) {}
        }

        _syncDocCenterPrefs();

        if ( !!native ) {
            native.features = native.features || {};
            nativevars = window.RendererProcessVariable;

            window.on_native_message = function (cmd, param) {
                if (/^style:change/.test(cmd)) {
                    var obj = JSON.parse(param);

                    if ( obj.element == 'toolbar' ) {
                        if ( obj.action == 'off' && obj.style == 'native-color' ) {
                            $('.toolbar').removeClass('editor-native-color');
                        }
                    } else
                    if ( obj.element == 'body' ) {
                        if ( obj.action == 'merge' ) {
                            var style = document.createElement('style');
                            style.innerHTML = obj.style;
                            document.body.appendChild(style);
                        }
                    }
                } else
                if (/window:features/.test(cmd)) {
                    var obj = JSON.parse(param);
                    if (_.isNumber(obj.skiptoparea)) {
                        if ( $('.asc-window.modal').length && $('.asc-window.modal').position().top < obj.skiptoparea )
                            $('.asc-window.modal').css('top', obj.skiptoparea);

                        Common.Utils.InternalSettings.set('window-inactive-area-top', obj.skiptoparea);
                    }

                    if ( obj.singlewindow !== undefined ) {
                        // $('#box-document-title .hedset')[obj.singlewindow ? 'hide' : 'show']();

                        if ( config.isFillFormApp ) {
                            $("#title-doc-name")[obj.singlewindow ? 'hide' : 'show']();
                        } else {
                            titlebuttons && titlebuttons.home && titlebuttons.home.btn.setVisible(obj.singlewindow);
                        }

                        native.features.singlewindow = obj.singlewindow;
                        Common.NotificationCenter.trigger('desktop:window', {"compositetitle": native.features.singlewindow});
                    }
                } else
                if (/editor:config/.test(cmd)) {
                    if ( param == 'request' ) {
                        var opts = {
                            user: config.user,
                            title: { buttons: [] }
                        };

                        if ( !!titlebuttons ) {
                            if ( !$.isEmptyObject(titlebuttons) ) {
                                var header = webapp.getController('Viewport').getView('Common.Views.Header');
                                if (header) {
                                    if ( native.getViewportSettings ) {
                                        const viewport = native.getViewportSettings();
                                        if ( viewport.widgetType == 'window' && titlebuttons.home )
                                            titlebuttons.home.btn.setVisible(true);
                                    }

                                    for (var i in titlebuttons) {
                                        opts.title.buttons.push(_serializeHeaderButton(i, titlebuttons[i]));
                                    }
                                }
                            }

                            native.execCommand('editor:config', JSON.stringify(opts));
                        } else
                        if ( !config.callback_editorconfig ) {
                            config.callback_editorconfig = function() {
                                setTimeout(function(){window.on_native_message(cmd, param);},0);
                            }
                        }
                    }
                } else
                if (/button:click/.test(cmd)) {
                    var obj = JSON.parse(param);
                    if ( !!obj.action && !!titlebuttons[obj.action] ) {
                        titlebuttons[obj.action].btn.click();
                    }
                } else
                if (/theme:changed/.test(cmd)) {
                    Common.UI.Themes.setTheme(param, "native");
                    setTimeout(function () { _applyWoEditorAppearance(); }, 30);
                } else
                if (/^uitheme:added/.test(cmd)) {
                    if ( !nativevars.localthemes )
                        nativevars.localthemes = [];

                    let json_objs;
                    try {
                        json_objs = JSON.parse(param);
                    } catch (e) {
                        console.warn('local theme is broken');
                    }

                    if ( json_objs ) {
                        if (json_objs instanceof Array) {
                            nativevars.localthemes = [].concat(nativevars.localthemes, json_objs);
                            Common.UI.Themes.addTheme({themes: json_objs});
                        } else {
                            nativevars.localthemes.push(json_objs);
                            Common.UI.Themes.addTheme(json_objs);
                        }
                    }
                } else
                if (/renderervars:changed/.test(cmd)) {
                    const opts = JSON.parse(param);

                    if ( opts.theme && opts.theme.system ) {
                        window.RendererProcessVariable.theme.system = opts.theme.system;

                        if ( Common.UI.Themes.currentThemeId() == 'theme-system' ) {
                            Common.UI.Themes.refreshTheme(true, 'native');
                            setTimeout(function () { _applyWoEditorAppearance(); }, 30);
                        }
                    }
                    if ( opts.docCenterPrefs && typeof opts.docCenterPrefs === 'object' ) {
                        _applyLiveDocCenterPrefs(opts.docCenterPrefs);
                    }
                } else
                if (/element:show/.test(cmd)) {
                    var _mr = /title:(?:(true|show)|(false|hide))/.exec(param);
                    if ( _mr ) {
                        if (!!_mr[1]) $('#app-title').show();
                        else if (!!_mr[2]) $('#app-title').hide();
                    }
                } else
                if (/althints:show/.test(cmd)) {
                    if ( /false|hide/.test(param) )
                        Common.NotificationCenter && Common.NotificationCenter.trigger('hints:clear');
                } else
                if (/file:print/.test(cmd)) {
                    webapp.getController('Main').onPrint();
                } else
                if (/printer:config/.test(cmd)) {
                    var currentPrinter = null;
                    var printers = [];
                    var paramParse;
                    try {
                        paramParse = JSON.parse(param);
                    } catch (e) {
                        console.warn('printers info is broken');
                    }
                    
                    if(paramParse){
                        paramParse.printers && (printers = paramParse.printers);
                        paramParse.current_printer && (currentPrinter = paramParse.current_printer);
                    }
                    const ctrl_print = webapp.getController('Print');
                    if ( ctrl_print )
                        ctrl_print.setPrintersInfo(currentPrinter, printers);
                } else
                if (/file:saveas/.test(cmd)) {
                    webapp.getController('Main').api.asc_DownloadAs();
                } else
                if (/file:save/.test(cmd)) {
                    webapp.getController('Main').api.asc_Save();
                } else
                if (/doccenter:shortcuts:toggle/.test(cmd)) {
                    _toggleWoShortcutsModal();
                } else
                if (/doccenter:zoom:pinch/.test(cmd)) {
                    _handleTrackpadPinch(param);
                } else
                if (/doccenter:zoom:delta/.test(cmd)) {
                    _handleTrackpadZoomDelta(parseFloat(param));
                } else
                if (/doccenter:gesture:smartzoom/.test(cmd)) {
                    _handleTrackpadSmartZoom();
                } else
                if (/doccenter:gesture:rotate/.test(cmd)) {
                    _handleTrackpadRotate(parseInt(param, 10) || 90);
                } else
                if (/doccenter:gesture:swipe/.test(cmd)) {
                    _handleTrackpadSwipe(String(param || 'next'));
                }
            };

            window.on_native_message('editor:config', 'request');
            if ( !!window.native_message_cmd ) {
                for ( var c in window.native_message_cmd ) {
                    if (c == 'uitheme:changed') continue;
                    window.on_native_message(c, window.native_message_cmd[c]);
                }
            }

            native.execCommand('webapps:features', JSON.stringify(features));
            setTimeout(function () { _applyWoEditorAppearance(); _mountWoShortcutsHint(); _attachEditorLifecycleHooks(); }, 60);
            setTimeout(function () { _applyWoEditorAppearance(); _mountWoShortcutsHint(); _attachEditorLifecycleHooks(); }, 450);
            setTimeout(function () { _mountWoShortcutsHint(); _attachEditorLifecycleHooks(); }, 1400);
            Common.NotificationCenter && Common.NotificationCenter.on('document:ready', function () {
                _attachEditorLifecycleHooks();
                var _bootPrefs = (window.RendererProcessVariable && window.RendererProcessVariable.docCenterPrefs) || {};
                _configureAutoSaveFromPrefs(_bootPrefs);
            });
            Common.NotificationCenter && Common.NotificationCenter.on('uitheme:changed', function () {
                setTimeout(function () { _applyWoEditorAppearance(); }, 30);
            });

            window.onupdaterecents = function (params) {
                recents = _parseRecents(params);
                Common.NotificationCenter.trigger('update:recents', recents);
            }

            // hide mask for modal window & inject Doc Center macOS visual refinements
            var style = document.createElement('style');
            style.appendChild(document.createTextNode([
                '.modals-mask{opacity:0 !important;}',
                'body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;}',
                '#status-dc-calc-box,#status-dc-autosave-box{display:inline-flex;align-items:center;gap:4px;padding:0 6px;height:100%;font-size:11px;flex-shrink:0;}',
                '#status-dc-calc-btn{background:#fef3c7;color:#92400e;border:1px solid #f59e0b66;border-radius:4px;padding:1px 7px;font-size:11px;font-weight:600;cursor:pointer;line-height:16px;}',
                '#status-dc-calc-btn:hover{background:#fde68a;}',
                'body.theme-type-dark #status-dc-calc-btn{background:rgba(217,119,6,0.25);color:#fbbf24;border-color:rgba(251,191,36,0.4);}',
                '#status-dc-autosave-label{color:#667085;font-size:11px;white-space:nowrap;}',
                'body.theme-type-dark #status-dc-autosave-label{color:#98a2b3;}',
                '#panel-opts .dc-section-heading{font-size:12px;font-weight:700;letter-spacing:0.02em;color:#475467;padding-top:10px;border-top:1px solid rgba(128,128,128,0.2);}',
                'body.theme-type-dark #panel-opts .dc-section-heading{color:#cbd5e1;}'
            ].join('')));
            document.getElementsByTagName('head')[0].appendChild(style);
        }

        var _serializeHeaderButton = function(action, config) {
            return {
                action: action,
                icon: config.icon || undefined,
                hint: config.btn.options.hint,
                disabled: config.btn.isDisabled(),
                visible: config.btn.isVisible(),
            };
        };

        var _onTitleButtonDisabled = function (action, e, status) {
            var _buttons = {};
            _buttons[action] = status;
            native.execCommand('title:button', JSON.stringify({disabled: _buttons}));
        };

        var _onSaveIconChanged = function (e, opts) {
            native.execCommand('title:button', JSON.stringify({'icon:changed': {'save': btnsave_icons[opts.next]}}));
        };

        var _onModalDialog = function (status) {
            if ( status == 'open' ) {
                native.execCommand('title:button', JSON.stringify({disabled: {'all':true}}));
            } else {
                var _buttons = {};
                for (var i in titlebuttons) {
                    _buttons[i] = titlebuttons[i].btn.isDisabled();
                }

                native.execCommand('title:button', JSON.stringify({'disabled': _buttons}));
            }
        };

        var _onHintsShow = function (visible, level) {
            let info = {
                visible: visible && !(level > 0),
            };

            if ( !!titlebuttons ) {
                info.hints = {};
                !!titlebuttons['print'] && (info.hints['print'] = titlebuttons['print'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['quickprint'] && (info.hints['quickprint'] = titlebuttons['quickprint'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['undo'] && (info.hints['undo'] = titlebuttons['undo'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['redo'] && (info.hints['redo'] = titlebuttons['redo'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['save'] && (info.hints['save'] = titlebuttons['save'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['startover'] && (info.hints['startover'] = titlebuttons['startover'].btn.btnEl.attr('data-hint-title-lang'));
            }

            native.execCommand('althints:show', JSON.stringify(info));
        }

        var _onKeyDown = function (e) {
            if ( Common.UI.HintManager && Common.UI.HintManager.isHintVisible() ) {
                native.execCommand('althints:keydown', JSON.stringify({code:e.keyCode}));
                console.log('hint keydown', e.keyCode);
            } else
            if ( e.keyCode == 78 /* N */ ) {
                if (config.canCreateNew && !e.shiftKey &&
                        ((Common.Utils.isWindows && e.ctrlKey && !e.metaKey) ||
                            (Common.Utils.isMac && e.metaKey && !e.ctrlKey)))
                {
                    this.process('create:new');
                }
            } else
            if ( e.keyCode == 120 /* F9 */ && window.SSE && !e.ctrlKey && !e.metaKey && !e.altKey ) {
                try {
                    var _mc = webapp && webapp.getController && webapp.getController('Main');
                    if (_mc && _mc.api && typeof _mc.api.asc_calculate === 'function') {
                        e.preventDefault();
                        var _calcType = (window.Asc && window.Asc.c_oAscCalculateType && window.Asc.c_oAscCalculateType.Full !== undefined) ? window.Asc.c_oAscCalculateType.Full : 0;
                        _mc.api.asc_calculate(_calcType);
                        Common.NotificationCenter && Common.NotificationCenter.trigger('doccenter:recalculated');
                    }
                } catch (_e) {}
            }
        }

        const _onApplySettings = function (menu) {
            if ( !!titlebuttons.quickprint ) {
                const var_name = window.SSE ? 'sse-settings-quick-print-button' :
                                    window.PE ? 'pe-settings-quick-print-button' :
                                    window.PDFE ? 'pdfe-settings-quick-print-button' :
                                    window.VE ? 've-settings-quick-print-button' : 'de-settings-quick-print-button';
                const is_btn_visible = Common.localStorage.getBool(var_name, false);

                if ( titlebuttons.quickprint.visible != is_btn_visible ) {
                    titlebuttons.quickprint.visible = is_btn_visible;
                    const obj = {
                        visible: {
                            quickprint: is_btn_visible,
                        }
                    };
                    native.execCommand('title:button', JSON.stringify(obj));
                }
            }
        }

        const _checkHelpAvailable = function () {
            // Disabled in local de-branded Doc Center build (no bundled external help manuals).
            helpUrl = undefined;
            return false;
        }

        const _onAppReady = function (opts) {
            _.extend(config, opts);

            if (!!window.keepfeaturesjson) {
                on_native_message('window:features', window.keepfeaturesjson);
                delete window.keepfeaturesjson;
            }

            !!native && native.execCommand('doc:onready', '');
            !!native && native.LocalFileRecents();

            $('.toolbar').addClass('editor-native-color');
        }

        const _onDocumentReady = function () {
            if ( config.isEdit ) {
                function get_locked_message (t) {
                    switch (t) {
                        // case Asc.c_oAscLocalRestrictionType.Nosafe:
                        case Asc.c_oAscLocalRestrictionType.ReadOnly:
                            return Common.Locale.get("tipFileReadOnly",{name:"Common.Translation", default: "Document is read only. You can make changes and save its local copy later."});
                        default: return Common.Locale.get("tipFileLocked",{name:"Common.Translation", default: "Document is locked for editing. You can make changes and save its local copy later."});
                    }
                }

                const header = webapp.getController('Viewport').getView('Common.Views.Header');
                const api = webapp.getController('Main').api;
                const locktype = api.asc_getLocalRestrictions ? api.asc_getLocalRestrictions() : Asc.c_oAscLocalRestrictionType.None;
                if ( Asc.c_oAscLocalRestrictionType.None !== locktype ) {
                    features.readonly = true;

                    header.setDocumentReadOnly(true);
                    api.asc_setLocalRestrictions(Asc.c_oAscLocalRestrictionType.None);
                    if (window.PDFE) api.asc_setRestriction(Asc.c_oAscRestrictionType.OnlyForms);

                    (new Common.UI.SynchronizeTip({
                        extCls: 'no-arrow',
                        placement: 'bottom',
                        target: $('.toolbar'),
                        text: get_locked_message(locktype),
                        showLink: false,
                    })).on('closeclick', function () {
                        this.close();
                    }).show();

                    native.execCommand('webapps:features', JSON.stringify(features));

                    api.asc_registerCallback('asc_onDocumentName', function () {
                        if ( features.readonly ) {
                            if ( api.asc_getLocalRestrictions() == Asc.c_oAscLocalRestrictionType.None ) {
                                features.readonly = false;
                                header.setDocumentReadOnly(false);
                                native.execCommand('webapps:features', JSON.stringify(features));
                            }
                        }
                    });
                }
            }
        }

        const _onHidePreloader = function (mode) {
            features.viewmode = !window.PDFE ? !mode.isEdit : !!mode.isXpsViewer;
            features.viewmode && (features.btnhome = false);
            features.crypted = mode.isCrypted;
            native.execCommand('webapps:features', JSON.stringify(features));

            titlebuttons = {};
            if ( !features.viewmode ) {
                var header = webapp.getController('Viewport').getView('Common.Views.Header');

                {
                    let viewport;
                    if ( native.getViewportSettings ) {
                        viewport = native.getViewportSettings();
                    }

                    header.btnHome = (new Common.UI.Button({
                        cls: 'btn-header',
                        iconCls: 'toolbar__icon icon--inverse btn-home',
                        visible: viewport && viewport.widgetType == 'window',
                        hint: Common.Locale.get('hintBtnHome', {name:"Common.Controllers.Desktop", default: 'Show Main window'}),
                        dataHint:'0',
                        dataHintDirection: 'right',
                        dataHintOffset: '10, -18',
                        dataHintTitle: 'K'
                    })).render($('#box-document-title #slot-btn-dt-home'));
                    titlebuttons['home'] = {btn: header.btnHome};

                    header.btnHome.on('click', function (e) {
                        native.execCommand('title:button', JSON.stringify({click: "home"}));
                    });

                    $('#id-box-doc-name').on({
                        'dblclick': function (e) {
                            native.execCommand('title:dblclick', JSON.stringify({x: e.originalEvent.screenX, y: e.originalEvent.screenY}))
                        },
                        'mousedown': function (e) {
                            native.execCommand('title:mousedown', JSON.stringify({x: e.originalEvent.screenX, y: e.originalEvent.screenY}))
                        },
                        'mousemove': function (e) {
                            native.execCommand('title:mousemove', JSON.stringify({x: e.originalEvent.screenX, y: e.originalEvent.screenY}))
                        },
                        'mouseup': function (e) {
                            native.execCommand('title:mouseup', JSON.stringify({x: e.originalEvent.screenX, y: e.originalEvent.screenY}))
                        }
                    });
                }

                if (!!header.btnSave) {
                    titlebuttons['save'] = {btn: header.btnSave};

                    var iconname = /\s?([^\s]+)$/.exec(titlebuttons.save.btn.$icon.attr('class'));
                    !!iconname && iconname.length && (titlebuttons.save.icon = btnsave_icons[iconname]);
                }

                if (!!header.btnPrint)
                    titlebuttons['print'] = {btn: header.btnPrint};

                if (!!header.btnPrintQuick) {
                    titlebuttons['quickprint'] = {
                        btn: header.btnPrintQuick,
                        visible: header.btnPrintQuick.isVisible(),
                    };
                }

                if (!!header.btnUndo)
                    titlebuttons['undo'] = {btn: header.btnUndo};

                if (!!header.btnRedo)
                    titlebuttons['redo'] = {btn: header.btnRedo};

                if (!!header.btnStartOver) {
                    titlebuttons['startover'] = {btn: header.btnStartOver};
                }

                if (!!header.btnQuickAccess)
                    titlebuttons['quickaccess'] = {btn: header.btnQuickAccess};

                for (var i in titlebuttons) {
                    titlebuttons[i].btn.options.signals = ['disabled'];
                    titlebuttons[i].btn.on('disabled', _onTitleButtonDisabled.bind(this, i));
                }

                if (!!titlebuttons.save) {
                    titlebuttons.save.btn.options.signals.push('icon:changed');
                    titlebuttons.save.btn.on('icon:changed', _onSaveIconChanged.bind(this));
                }
            }

            if ( !!config.callback_editorconfig ) {
                config.callback_editorconfig();
                delete config.callback_editorconfig;
            }

            if ( native.features.singlewindow !== undefined ) {
                if ( config.isFillFormApp )
                    $("#title-doc-name")[native.features.singlewindow ? 'hide' : 'show']();

                // $('#box-document-title .hedset')[native.features.singlewindow ? 'hide' : 'show']();
                !!titlebuttons.home && titlebuttons.home.btn.setVisible(native.features.singlewindow);
            }
        }

        const _parseRecents = function (rawarray) {
            let _files_arr = [];

            const _is_win = /Win/.test(navigator.platform);
            const _re_name = !_is_win ? /([^/]+\.[a-zA-Z0-9]{1,})$/ : /([^\\/]+\.[a-zA-Z0-9]{1,})$/;
            for ( let i in rawarray ) {
                const _f_ = rawarray[i];
                if ( utils.matchFileFormat( _f_.type ) ) {
                    if (_re_name.test(_f_.path)) {
                        _f_.path = $('<div>').html(_f_.path).text();
                        const name = _re_name.exec(_f_.path)[1],
                            dir = _f_.path.slice(0, _f_.path.length - name.length - 1);

                        _files_arr.push({
                            fileid: _f_.id,
                            type: _f_.type,
                            format: utils.parseFileFormat(_f_.type),
                            title: name,
                            url: _f_.path,
                            folder: dir,
                        });
                    }
                }
            }

            return _files_arr;
        }

        const _onOpenRecent = function (menu, url, record) {
            console.log('open recent');
        }

        const _onChangeQuickAccess = function (props) {
            native.execCommand("quickaccess:changed", JSON.stringify(props));
        }

        const _extend_menu_file = function (args) {
            // Template creation menu item intentionally omitted in de-branded Doc Center desktop builds.
        }

        const _tr = function (id, defvalue) {
            return Common.Locale.get(id, {name:"Common.Controllers.Desktop", default: defvalue});
        }

        return {
            init: function (opts) {
                _.extend(config, opts);
                _syncDocCenterPrefs();

                if ( config.isDesktopApp ) {
                    let is_win_xp = nativevars && nativevars.os === 'winxp';

                    Common.UI.Themes.setAvailable(!is_win_xp);
                    Common.NotificationCenter.on({
                        'app:ready': _onAppReady,
                        'document:ready': _onDocumentReady.bind(this),
                        'app:face': _onHidePreloader.bind(this),
                        'modal:show': _onModalDialog.bind(this, 'open'),
                        'modal:close': _onModalDialog.bind(this, 'close'),
                        'modal:hide': _onModalDialog.bind(this, 'hide'),
                        'uitheme:changed' : function (name, caller) {
                            if ( caller != 'native' ) {
                                if (window.uitheme.is_theme_system()) {
                                    native.execCommand("uitheme:changed", JSON.stringify({name: 'theme-system'}));
                                } else {
                                    var theme = Common.UI.Themes.get(name);
                                    if (theme)
                                        native.execCommand("uitheme:changed", JSON.stringify({
                                            name: name,
                                            type: theme.type
                                        }));
                                }
                            }
                        },
                        'hints:show': _onHintsShow.bind(this),
                        'quickaccess:changed': _onChangeQuickAccess.bind(this),
                    });

                    webapp.addListeners({
                        'FileMenu': {
                            'item:click': function (menu, action, isopts) {
                                if ( action == 'file:exit' ) {
                                    native.execCommand('editor:event', JSON.stringify({action: 'file:close'}));
                                    menu.hide();
                                } else
                                if ( action == 'file:open' ) {
                                    native.execCommand('editor:event', JSON.stringify({action: 'file:open'}));
                                    menu.hide();
                                } else
                                if ( action == 'create:fromtemplate' ) {
                                    native.execCommand('create:new', 'template:' + (!!window.SSE ? 'cell' : !!window.PE ? 'slide' : !!window.VE ? 'visio' : !!window.PDFE ? 'form' :
                                                            window.PDFE || config.isPDFForm ? 'form' : 'word'));
                                    menu.hide();
                                }
                            },
                            'settings:apply': _onApplySettings.bind(this),
                            'recent:open': _onOpenRecent.bind(this),
                            'render:after': _extend_menu_file,
                        },
                    }, {id: 'desktop'});

                    $(document).on('keydown', _onKeyDown.bind(this));

                    if ( features.uitype == 'fillform' ) {
                        config.isFillFormApp = true;
                        $('#header-logo, .brand-logo').hide();
                    }

                    _checkHelpAvailable.call(this);
                }
            },
            process: function (opts) {
                if ( config.isDesktopApp && !!native ) {
                    if ( opts == 'goback' ) {
                        native.execCommand('go:folder',
                            config.isOffline ? 'offline' : config.customization.goback.url);
                        return true;
                    } else
                    if ( opts == 'preloader:hide' ) {
                        native.execCommand('editor:onready', '');
                        var _ivKey = window.SSE ? 'sse-settings-autosave-interval' : 'de-settings-autosave-interval';
                        var _savedIv = Common.localStorage && Common.localStorage.getItem(_ivKey);
                        var _mins = _savedIv !== null ? parseInt(_savedIv, 10) : parseInt(_getDocCenterPref('autoSaveInterval', 5), 10);
                        _updateAutoSaveTimer(_mins);
                        return true;
                    } else
                    if ( opts == 'create:new' ) {
                        if (config.createUrl == 'desktop://create.new') {
                            native.execCommand("create:new", !!window.SSE ? 'cell' : !!window.PE ? 'slide' :!!window.VE ? 'visio' :
                                                    window.PDFE || config.isPDFForm ? 'form' : 'word');
                            return true;
                        }
                    }
                }

                return false;
            },
            requestClose: function () {
                if ( config.isDesktopApp && !!native ) {
                    native.execCommand('editor:event', JSON.stringify({action:'file:close', url: config.customization.goback.url}));
                }
            },
            removeRecent: function () {
                if ( config.isDesktopApp && !!native ) {
                    native.execCommand('recent:forget');
                }
            },
            isActive: function () {
                return !!native;
            },
            isOffline: function () {
                if ( config.isFillFormApp )
                    return webapp.getController('ApplicationController').appOptions.isOffline;
                return webapp.getController('Main').appOptions.isOffline;
            },
            isFeatureAvailable: function (feature) {
                return !!native && !!native[feature];
            },
            isWinXp: function () {
                return nativevars && nativevars.os === 'winxp';
            },
            call: function (name) {
                if ( native[name] ) {
                    let args = [].slice.call(arguments, 1);
                    // return native[name](...args);
                    return native[name].apply(this, args);
                }
            },
            helpUrl: function () {
                if ( helpUrl )
                    return helpUrl;

                if ( !!nativevars && nativevars.helpUrl ) {
                    var webapp = window.SSE ? 'spreadsheeteditor' :
                                    window.PE ? 'presentationeditor' :
                                        window.PDFE ? 'pdfeditor' :
                                            window.VE ? 'visioeditor' : 'documenteditor';
                    return nativevars.helpUrl + '/' + webapp + '/main/resources/help';
                }

                return undefined;
            },
            isHelpAvailable: function () {
                return false;
            },
            getDocCenterPrefs: _getDocCenterPrefs,
            getDocCenterPref: _getDocCenterPref,
            syncDocCenterPrefs: _syncDocCenterPrefs,
            updateAutoSaveTimer: _updateAutoSaveTimer,
            getDefaultPrinterName: function () {
                return nativevars ? nativevars.defaultPrinterName : '';
            },
            systemThemeType: function () {
                return nativevars.theme && !!nativevars.theme.system ? nativevars.theme.system :
                            window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
            },
            systemThemeSupported: function () {
                return nativevars.theme && nativevars.theme.system !== 'disabled';
            },

            localThemes: function () {
                return nativevars ? nativevars.localthemes : undefined;
            },
            recentFiles: function () {
                return recents;
            },
            openRecent: function (model) {
                if ( this.isActive() ) {
                    const params = {
                        name: Common.Utils.String.htmlDecode(model.get('title')),
                        path: Common.Utils.String.htmlDecode(model.get('url')),
                    };
                    if ( model.get('fileid') != undefined && model.get('fileid') != null ) {
                        params.id = model.get('fileid');
                        params.type = model.type;
                    } else {
                        params.id = -1;
                    }

                    native.execCommand("open:recent", JSON.stringify(params));
                    return true;
                }

                return false;
            },
            uiRtlSupported: function () {
                return nativevars && nativevars.rtl != undefined;
            },
            systemLangs: function () {
                return nativevars && nativevars.keyboard ? nativevars.keyboard.langs : undefined;
            },
        };
    };

    !Common.Controllers && (Common.Controllers = {});
    Common.Controllers.Desktop = new Desktop();

    const FILE_DOCUMENT = 0x0040,
        FILE_PRESENTATION = 0x0080,
        FILE_SPREADSHEET = 0x0100,
        FILE_CROSSPLATFORM = 0x0200,
        FILE_DRAW = 0x4000;

    const utils = {};
    utils.defines = {}
    utils.defines.FileFormat = {
        FILE_UNKNOWN:       0x0000,

        FILE_DOCUMENT:      FILE_DOCUMENT,
        FILE_DOCUMENT_DOCX: FILE_DOCUMENT + 0x0001,
        FILE_DOCUMENT_DOC:  FILE_DOCUMENT + 0x0002,
        FILE_DOCUMENT_ODT:  FILE_DOCUMENT + 0x0003,
        FILE_DOCUMENT_RTF:  FILE_DOCUMENT + 0x0004,
        FILE_DOCUMENT_TXT:  FILE_DOCUMENT + 0x0005,
        FILE_DOCUMENT_HTML: FILE_DOCUMENT + 0x0006,
        FILE_DOCUMENT_MHT:  FILE_DOCUMENT + 0x0007,
        FILE_DOCUMENT_EPUB: FILE_DOCUMENT + 0x0008,
        FILE_DOCUMENT_FB2:  FILE_DOCUMENT + 0x0009,
        FILE_DOCUMENT_MOBI: FILE_DOCUMENT + 0x000a,
        FILE_DOCUMENT_DOCM: FILE_DOCUMENT + 0x000b,
        FILE_DOCUMENT_DOTX: FILE_DOCUMENT + 0x000c,
        FILE_DOCUMENT_DOTM: FILE_DOCUMENT + 0x000d,
        FILE_DOCUMENT_ODT_FLAT: FILE_DOCUMENT + 0x000e,
        FILE_DOCUMENT_OTT:  FILE_DOCUMENT + 0x000f,
        FILE_DOCUMENT_DOC_FLAT: FILE_DOCUMENT + 0x0010,
        FILE_DOCUMENT_OFORM: FILE_DOCUMENT + 0x0015,
        FILE_DOCUMENT_DOCXF: FILE_DOCUMENT + 0x0016,
        FILE_DOCUMENT_OFORM_PDF: FILE_DOCUMENT + 0x0017,
        FILE_DOCUMENT_PAGES:    FILE_DOCUMENT + 0x0018,
        FILE_DOCUMENT_HWP:      FILE_DOCUMENT + 0x0019,
        FILE_DOCUMENT_HWPX:     FILE_DOCUMENT + 0x001a,
        FILE_DOCUMENT_MD:       FILE_DOCUMENT + 0x001c,
        FILE_DOCUMENT_XML: FILE_DOCUMENT + 0x0030,

        FILE_PRESENTATION:      FILE_PRESENTATION,
        FILE_PRESENTATION_PPTX: FILE_PRESENTATION + 0x0001,
        FILE_PRESENTATION_PPT:  FILE_PRESENTATION + 0x0002,
        FILE_PRESENTATION_ODP:  FILE_PRESENTATION + 0x0003,
        FILE_PRESENTATION_PPSX: FILE_PRESENTATION + 0x0004,
        FILE_PRESENTATION_PPTM: FILE_PRESENTATION + 0x0005,
        FILE_PRESENTATION_PPSM: FILE_PRESENTATION + 0x0006,
        FILE_PRESENTATION_POTX: FILE_PRESENTATION + 0x0007,
        FILE_PRESENTATION_POTM: FILE_PRESENTATION + 0x0008,
        FILE_PRESENTATION_ODP_FLAT: FILE_PRESENTATION + 0x0009,
        FILE_PRESENTATION_OTP:  FILE_PRESENTATION + 0x000a,
        FILE_PRESENTATION_ODG:  FILE_PRESENTATION + 0x000c,
        FILE_PRESENTATION_KEY:  FILE_PRESENTATION + 0x000d,

        FILE_SPREADSHEET:       FILE_SPREADSHEET,
        FILE_SPREADSHEET_XLSX:  FILE_SPREADSHEET + 0x0001,
        FILE_SPREADSHEET_XLS:   FILE_SPREADSHEET + 0x0002,
        FILE_SPREADSHEET_ODS:   FILE_SPREADSHEET + 0x0003,
        FILE_SPREADSHEET_CSV:   FILE_SPREADSHEET + 0x0004,
        FILE_SPREADSHEET_XLSM:  FILE_SPREADSHEET + 0x0005,
        FILE_SPREADSHEET_XLTX:  FILE_SPREADSHEET + 0x0006,
        FILE_SPREADSHEET_XLTM:  FILE_SPREADSHEET + 0x0007,
        FILE_SPREADSHEET_XLSB:  FILE_SPREADSHEET + 0x0008,
        FILE_SPREADSHEET_ODS_FLAT: FILE_SPREADSHEET + 0x0009,
        FILE_SPREADSHEET_OTS:   FILE_SPREADSHEET + 0x000a,
        FILE_SPREADSHEET_NUMBERS: FILE_SPREADSHEET + 0x000d,

        FILE_CROSSPLATFORM:     FILE_CROSSPLATFORM,
        FILE_CROSSPLATFORM_PDF: FILE_CROSSPLATFORM + 0x0001,
        FILE_CROSSPLATFORM_SWF: FILE_CROSSPLATFORM + 0x0002,
        FILE_CROSSPLATFORM_DJVU: FILE_CROSSPLATFORM + 0x0003,
        FILE_CROSSPLATFORM_XPS: FILE_CROSSPLATFORM + 0x0004,
        FILE_CROSSPLATFORM_PDFA: FILE_CROSSPLATFORM + 0x0009,

        FILE_DRAW:              FILE_DRAW,
        FILE_DRAW_VSDX:         FILE_DRAW + 0x0001,
        FILE_DRAW_VSSX:         FILE_DRAW + 0x0002,
        FILE_DRAW_VSTX:         FILE_DRAW + 0x0003,
        FILE_DRAW_VSDM:         FILE_DRAW + 0x0004,
        FILE_DRAW_VSSM:         FILE_DRAW + 0x0005,
        FILE_DRAW_VSTM:         FILE_DRAW + 0x0006,
    };

    utils.parseFileFormat = function(format) {
        switch (format) {
            case utils.defines.FileFormat.FILE_DOCUMENT_DOC:        return 'doc';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOCX:       return 'docx';
            case utils.defines.FileFormat.FILE_DOCUMENT_ODT:        return 'odt';
            case utils.defines.FileFormat.FILE_DOCUMENT_RTF:        return 'rtf';
            case utils.defines.FileFormat.FILE_DOCUMENT_TXT:        return 'txt';
            case utils.defines.FileFormat.FILE_DOCUMENT_HTML:       return 'html';
            case utils.defines.FileFormat.FILE_DOCUMENT_MHT:        return 'mht';
            case utils.defines.FileFormat.FILE_DOCUMENT_EPUB:       return 'epub';
            case utils.defines.FileFormat.FILE_DOCUMENT_FB2:        return 'fb2';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOCM:       return 'docm';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOTX:       return 'dotx';
            case utils.defines.FileFormat.FILE_DOCUMENT_OTT:        return 'ott';
            case utils.defines.FileFormat.FILE_DOCUMENT_OFORM:      return 'oform';
            case utils.defines.FileFormat.FILE_DOCUMENT_OFORM_PDF:  return 'pdf';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOCXF:      return 'docxf';
            case utils.defines.FileFormat.FILE_DOCUMENT_ODT_FLAT:   return 'fodt';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOTM:       return 'dotm';
            case utils.defines.FileFormat.FILE_DOCUMENT_XML:       return 'xml';
            case utils.defines.FileFormat.FILE_DOCUMENT_PAGES:      return 'pages';
            case utils.defines.FileFormat.FILE_DOCUMENT_HWP:        return 'hwp';
            case utils.defines.FileFormat.FILE_DOCUMENT_HWPX:       return 'hwpx';
            case utils.defines.FileFormat.FILE_DOCUMENT_MD:         return 'md';

            case utils.defines.FileFormat.FILE_SPREADSHEET_XLS:     return 'xls';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLTX:    return 'xltx';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLSX:    return 'xlsx';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLSB:    return 'xlsb';
            case utils.defines.FileFormat.FILE_SPREADSHEET_ODS:     return 'ods';
            case utils.defines.FileFormat.FILE_SPREADSHEET_CSV:     return 'csv';
            case utils.defines.FileFormat.FILE_SPREADSHEET_OTS:     return 'ots';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLTM:    return 'xltm';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLSM:    return 'xlsm';
            case utils.defines.FileFormat.FILE_SPREADSHEET_ODS_FLAT:return 'fods';
            case utils.defines.FileFormat.FILE_SPREADSHEET_NUMBERS: return 'numbers';

            case utils.defines.FileFormat.FILE_PRESENTATION_PPT:    return 'ppt';
            case utils.defines.FileFormat.FILE_PRESENTATION_POTX:   return 'potx';
            case utils.defines.FileFormat.FILE_PRESENTATION_PPTX:   return 'pptx';
            case utils.defines.FileFormat.FILE_PRESENTATION_ODP:    return 'odp';
            case utils.defines.FileFormat.FILE_PRESENTATION_PPSX:   return 'ppsx';
            case utils.defines.FileFormat.FILE_PRESENTATION_OTP:    return 'otp';
            case utils.defines.FileFormat.FILE_PRESENTATION_PPTM:   return 'pptm';
            case utils.defines.FileFormat.FILE_PRESENTATION_PPSM:   return 'ppsm';
            case utils.defines.FileFormat.FILE_PRESENTATION_POTM:   return 'potm';
            case utils.defines.FileFormat.FILE_PRESENTATION_ODP_FLAT: return 'fodp';
            case utils.defines.FileFormat.FILE_PRESENTATION_ODG:    return 'odg';
            case utils.defines.FileFormat.FILE_PRESENTATION_KEY:    return 'key';

            case utils.defines.FileFormat.FILE_CROSSPLATFORM_PDFA:
            case utils.defines.FileFormat.FILE_CROSSPLATFORM_PDF:   return 'pdf';
            case utils.defines.FileFormat.FILE_CROSSPLATFORM_DJVU:  return 'djvu';
            case utils.defines.FileFormat.FILE_CROSSPLATFORM_XPS:   return 'xps';

            case utils.defines.FileFormat.FILE_DRAW_VSTX:
            case utils.defines.FileFormat.FILE_DRAW_VSSX:
            case utils.defines.FileFormat.FILE_DRAW_VSDM:
            case utils.defines.FileFormat.FILE_DRAW_VSSM:
            case utils.defines.FileFormat.FILE_DRAW_VSTM:
            case utils.defines.FileFormat.FILE_DRAW_VSDX:           return 'vsdx';
        }

        return '';
    };

    utils.matchFileFormat = function (t) {
        if ( window.PE ) {
            return t > utils.defines.FileFormat.FILE_PRESENTATION &&
                !(t > utils.defines.FileFormat.FILE_SPREADSHEET );
        } else
        if ( window.DE ) {
            return (t > utils.defines.FileFormat.FILE_DOCUMENT &&
                    !(t > utils.defines.FileFormat.FILE_PRESENTATION)) ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_PDF ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_PDFA ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_DJVU;
        } else
        if ( window.SSE ) {
            return (t > utils.defines.FileFormat.FILE_SPREADSHEET &&
                    !(t > utils.defines.FileFormat.FILE_CROSSPLATFORM)) ||
                t == utils.defines.FileFormat.FILE_CROSSPLATFORM_XPS;
        } else
        if ( window.PDFE ) {
            return t == utils.defines.FileFormat.FILE_CROSSPLATFORM_PDFA ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_PDF ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_DJVU ||
                    t ==  utils.defines.FileFormat.FILE_CROSSPLATFORM_XPS;
        } else
        if ( window.VE ) {
            return t == utils.defines.FileFormat.FILE_DRAW_VSDX ||
                    t == utils.defines.FileFormat.FILE_DRAW_VSDM ||
                    t == utils.defines.FileFormat.FILE_DRAW_VSTX ||
                    t == utils.defines.FileFormat.FILE_DRAW_VSTM ||
                    t == utils.defines.FileFormat.FILE_DRAW_VSSX ||
                    t ==  utils.defines.FileFormat.FILE_DRAW_VSSM;
        }

        return false;
    }
});
