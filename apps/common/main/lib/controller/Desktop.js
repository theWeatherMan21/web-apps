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
            autoSaveTimerId = null;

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
                var iv = parseInt(prefs.autoSaveInterval, 10);
                if (!isNaN(iv)) {
                    ls.setItem('sse-settings-autosave-interval', String(iv));
                    ls.setItem('de-settings-autosave-interval', String(iv));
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
        }

        function _applyLiveDocCenterPrefs(prefs) {
            if (!prefs || typeof prefs !== 'object') return;
            window.RendererProcessVariable = window.RendererProcessVariable || {};
            window.RendererProcessVariable.docCenterPrefs = prefs;
            nativevars = window.RendererProcessVariable;
            _syncDocCenterPrefs(true);

            try {
                if (prefs.tabStyle && Common.UI && Common.UI.TabStyler && Common.UI.TabStyler.setStyle) {
                    Common.UI.TabStyler.setStyle(String(prefs.tabStyle));
                }
                if (prefs.tabBackground && Common.UI && Common.UI.TabStyler && Common.UI.TabStyler.setBackground) {
                    Common.UI.TabStyler.setBackground(String(prefs.tabBackground));
                }
            } catch (_e) {}

            try {
                var mins = (prefs.autoSaveEnabled === false) ? 0 : parseInt(prefs.autoSaveInterval, 10);
                _updateAutoSaveTimer(isNaN(mins) ? 0 : mins);
                Common.NotificationCenter && Common.NotificationCenter.trigger('doccenter:autosave:changed', isNaN(mins) ? 0 : mins);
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

        function _updateAutoSaveTimer(minutes) {
            if (autoSaveTimerId) {
                clearInterval(autoSaveTimerId);
                autoSaveTimerId = null;
            }
            var mins = parseInt(minutes, 10);
            if (isNaN(mins) || mins <= 0) return;
            autoSaveTimerId = setInterval(function () {
                try {
                    var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                    if (!mainCtrl || !mainCtrl.appOptions || !mainCtrl.appOptions.isEdit) return;
                    if (!mainCtrl.api || typeof mainCtrl.api.asc_isDocumentModified !== 'function') return;
                    if (!mainCtrl.api.asc_isDocumentModified()) return;
                    // Only auto-save existing saved local files (never pop a Save dialog for blank untitled files).
                    var docUrl = mainCtrl.editorConfig && mainCtrl.editorConfig.document && mainCtrl.editorConfig.document.url;
                    if (!docUrl || docUrl === '_offline_') return;
                    mainCtrl.api.asc_Save();
                } catch (_e) {}
            }, mins * 60000);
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

                        if ( Common.UI.Themes.currentThemeId() == 'theme-system' )
                            Common.UI.Themes.refreshTheme(true, 'native');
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
                if (/doccenter:zoom:delta/.test(cmd)) {
                    try {
                        var zDelta = parseFloat(param);
                        var mainCtrl = webapp && webapp.getController && webapp.getController('Main');
                        var api = mainCtrl && mainCtrl.api;
                        if (api && typeof api.asc_getZoom === 'function' && typeof api.asc_setZoom === 'function' && !isNaN(zDelta)) {
                            var curZoom = api.asc_getZoom();
                            if (typeof curZoom === 'number' && curZoom > 0) {
                                var nextZoom = Math.max(0.25, Math.min(5.0, curZoom * (1 + zDelta)));
                                nextZoom = Math.round(nextZoom * 100) / 100;
                                if (Math.abs(nextZoom - curZoom) >= 0.01) {
                                    api.asc_setZoom(nextZoom);
                                }
                            }
                        }
                    } catch (_e) {}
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
