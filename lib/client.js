window.__ModuleLoader__.load({
	id: "dsh-workbench-plus",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		var React = require("react");

		var PACKAGE_ID = "dsh-workbench-plus";
		/**
		 * Loader entry id, which is what `ctx.configForms` keys a form by.
		 *
		 * Not the package name: the settings provider addresses a form by the
		 * `id` on the loader row (`workbench-plus`), while `name` on that row is
		 * the package (`dsh-workbench-plus`). Asking for the package name yields
		 * a form for an entry that does not exist, and the write is refused with
		 * no visible effect — the switch flipped in the browser and the Host
		 * never heard about it.
		 */
		var ENTRY_ID = "workbench-plus";
		/** Config field mirrored to the Host half so it can skip the skill. */
		var LINK_ENABLED_FIELD = "linkEnabled";
		/** Config field mirrored to the Host half so it can skip the appended shells. */
		var SHELL_ENABLED_FIELD = "shellEnabled";
		var LOCALE_NAMESPACE = "workbenchPlus";
		var STORAGE_KEY = "dsh.workbench-plus.v1";
		var POSITION_ATTRIBUTE = "data-dsh-dock-position";
		var DRAGGING_ATTRIBUTE = "data-dsh-dock-dragging";
		var HANDLE_ATTRIBUTE = "data-dsh-dock-handle";
		var DOCK_SIDE_ROOT_ATTRIBUTE = "data-wbp-dock-side";
		var DOCK_SIDE_POSITION_ATTRIBUTE = "data-wbp-dock-side-pos";
		var DOCK_SIDE_TIP_ATTRIBUTE = "data-wbp-dock-tip";
		var STYLE_ATTRIBUTE = "data-plugin-css";
		var STYLE_ID = "dsh-workbench-plus/dock.css";
		var MIN_HEIGHT = 160;
		var DEFAULT_HEIGHT_RATIO = 0.42;
		var MAX_HEIGHT_RATIO = 0.75;
		var BOTTOM_INSET = 120;
		var HEARTBEAT_MS = 1000;

		// ── Copy ──────────────────────────────────────────────────────────────
		var zh = {
			dockSideLabel: "停靠位置",
			dockSideRight: "停靠于右侧",
			dockSideBottom: "停靠于底部",
			resizeAria: "调整面板高度",
			resizeAriaHint: "上、下方向键调整高度，按住 Shift 加快步进，Enter 恢复默认高度",
			linkOpenFailed: "宿主未能打开这个路径",
			linkOpenNotFound: "文件不存在",
			linkOpenOutside: "路径在工作区之外，Host 无权打开",
			linkOpenNoAccess: "Host 没有访问这个路径的权限",
			barTitle: "会话状态",
			barAwaiting: "待确认",
			barFailed: "失败",
			barUnread: "未读",
			barRunning: "运行中",
			barToday: "今日",
			barLiveSummary: "会话状态：{summary}",
			barLiveSeparator: "，",
			barEmpty: "这里目前没有会话",
			barUntitled: "未命名会话",
			timeNow: "刚刚",
			timeMinutes: "{n} 分钟",
			timeHours: "{n} 小时",
			timeDays: "{n} 天",
			settingsTitle: "工作台增强",
			settingEnabled: "显示底部状态条",
			settingEnabledHint: "关闭后侧栏底部不再显示会话状态",
			settingAwaitingHint: "审批、计划审阅与提问：有会话在等你处理",
			settingFailedHint: "运行失败且还没看过的会话",
			settingUnreadHint: "跑完但还没看过的会话",
			settingRunningHint: "正在执行（含子代理）的会话",
			settingTodayHint: "本地零点之后有更新的会话，默认关闭",
			settingPulse: "待确认时轻微呼吸",
			settingPulseHint: "有待确认会话时，数字轻微明暗变化",
			settingStyle: "样式",
			settingPalette: "配色",
			settingRadius: "圆角",
			settingSolid: "待确认用实心强调",
			settingSolidHint: "只在「实心」和「渐变」两种样式下有效",
			"style.solid": "白底细边",
			"style.filled": "实心强调",
			"style.dots": "极简圆点",
			"style.gradient": "渐变柔光",
			"style.glyph": "仅图标和数字",
			settingRadiusOff: "「仅图标和数字」没有容器，圆角不生效；切回其他样式后恢复。",
			"palette.native": "DSH 原生",
			"palette.default": "经典",
			"palette.cool": "冷色系",
			"palette.soft": "低饱和",
			"palette.strong": "高对比",
			"palette.custom": "自定义",
			customPaletteTitle: "自定义配色",
			customPaletteReset: "恢复默认",
			customPaletteFoot: "浅色底自动生成，无需另选。",
			customPaletteColorSuffix: "颜色",
			customPaletteHexSuffix: "色值",
			"radius.pill": "胶囊",
			"radius.small": "小圆角",
			"radius.square": "方形",
			settingPreview: "用示例数据预览",
			settingPreviewHint: "临时把状态条换成示例会话，看清它长什么样；刷新即恢复真实数据",
			settingPreviewOn: "预览已开启：状态条现在显示的是示例数据，可以点开查看效果。一旦出现真实的待确认、未读或运行中会话，预览会自动关闭，不会遮住真实提醒。",
						settingPreviewOff: "没有待确认或未读会话时，状态条会整条隐藏 —— 这是设计行为，不是没装好。想确认外观可以打开右边的开关。",
			tabAppearance: "会话状态条",
			tabFiles: "本地文件链接",
			tabSidebar: "右侧边栏",
			sidebarDockSection: "停靠",
			sidebarDockEnabled: "启用底部停靠",
			sidebarDockEnabledHint: "关闭后不再将面板停靠到底部。",
			sidebarTerminalSection: "终端",
			sidebarShellEnabled: "启用终端自动识别",
			sidebarShellEnabledHint: "关闭后本插件不再向「新建终端」补充 Shell。",
			hostSyncReading: "正在读取 Host 设置…",
			hostSyncPending: "正在保存到 Host…",
			hostSyncRefused: "Host 未接受这次修改，开关保持原值。",
			hostSyncTransport: "无法连接 Host，设置未保存。",
			hostSyncUnavailable: "Host 设置服务不可用，暂时无法修改。",
			hostSyncReadOnly: "Host 当前不可写，暂时无法修改。",
			hostSyncRetry: "重试",
			openModeTitle: "本地文件打开方式",
			openModeScope: "这些设置只作用于 file:/// 形式的链接。对话里裸写的路径（如 C:/a/b.md）由 DSH 自己处理，始终走侧栏预览，不受本页控制。",
			openModeEnabled: "接管本地文件链接",
			openModeEnabledHint: "关闭后恢复 DSH 原生行为：file:/// 链接点了没反应、右键无菜单；Agent 也不再收到 local-file-links 提示（它教 Agent 把本地文件写成可点链接）。下一轮起生效，不需要重启。",
			openModeDefault: "默认方式",
			openModeFallbackSmart: "智能判断",
			openModeFallbackSidebar: "总是侧栏预览",
			openModeFallbackSystem: "总是系统程序",
			openModeFallbackSmartHint: "能预览的在侧栏，其余交给系统",
			openModeFallbackSidebarHint: "全部先在侧栏尝试，渲染不了再说",
			openModeFallbackSystemHint: "全部交给系统默认程序",
			openModePerType: "按类型调整",
			openModeAuto: "跟随默认",
			openModeSidebar: "侧栏预览",
			openModeSystem: "系统程序",
			openModeSummary: "当前 {auto} 个类型跟随默认，{custom} 个已单独设置。",
			openModeOff: "本地文件链接已关闭，上面两项不再生效；Agent 也不再收到 local-file-links 提示。",
			openModeGroupMarkdown: "Markdown",
			openModeGroupText: "纯文本",
			openModeGroupHtml: "HTML 网页",
			openModeGroupImage: "图片",
			openModeGroupCode: "代码",
			openModeGroupConfig: "配置文件",
			openModeGroupPdf: "PDF",
			openModeGroupDoc: "Office 文档",
			openModeGroupSheet: "表格",
			openModeGroupArchive: "压缩包",
			openModeGroupMedia: "音视频",
			openModeGroupExec: "可执行 / 脚本",
		};
		var en = {
			dockSideLabel: "Dock position",
			dockSideRight: "Dock to the right",
			dockSideBottom: "Dock to the bottom",
			resizeAria: "Resize panel",
			resizeAriaHint: "Use Up and Down arrows to resize, hold Shift for larger steps, Enter resets the default height",
			linkOpenFailed: "The host could not open this path",
			linkOpenNotFound: "File not found",
			linkOpenOutside: "Path is outside the workspace, so the host cannot open it",
			linkOpenNoAccess: "The host has no access to this path",
			barTitle: "Session status",
			barAwaiting: "Waiting",
			barFailed: "Failed",
			barUnread: "Unread",
			barRunning: "Running",
			barToday: "Today",
			barLiveSummary: "Session status: {summary}",
			barLiveSeparator: ", ",
			barEmpty: "No sessions here right now",
			barUntitled: "Untitled session",
			timeNow: "now",
			timeMinutes: "{n} min",
			timeHours: "{n} h",
			timeDays: "{n} d",
			settingsTitle: "Workbench Plus",
			settingEnabled: "Show the footer status bar",
			settingEnabledHint: "Turn off to hide session status from the sidebar foot",
			settingAwaitingHint: "Approvals, plan reviews and questions waiting for you",
			settingFailedHint: "Sessions whose run failed and are still unseen",
			settingUnreadHint: "Sessions that finished while you were away",
			settingRunningHint: "Sessions running now, including subagents",
			settingTodayHint: "Sessions updated since local midnight; off by default",
			settingPulse: "Pulse while something waits",
			settingPulseHint: "Gently dim the count while a session awaits your answer",
			settingStyle: "Style",
			settingPalette: "Colours",
			settingRadius: "Corners",
			settingSolid: "Emphasise waiting with a solid chip",
			settingSolidHint: "Applies to the solid and gradient styles only",
			"style.solid": "Outlined",
			"style.filled": "Solid lead",
			"style.dots": "Minimal dots",
			"style.gradient": "Gradient glow",
			"style.glyph": "Icon + number",
			settingRadiusOff: "Icon + number has no container, so corners do not apply; they return with another style.",
			"palette.native": "DSH native",
			"palette.default": "Classic",
			"palette.cool": "Cool",
			"palette.soft": "Muted",
			"palette.strong": "High contrast",
			"palette.custom": "Custom",
			customPaletteTitle: "Custom colours",
			customPaletteReset: "Reset to defaults",
			customPaletteFoot: "Soft tints are generated automatically; no extra setting needed.",
			customPaletteColorSuffix: " colour",
			customPaletteHexSuffix: " hex value",
			"radius.pill": "Pill",
			"radius.small": "Soft",
			"radius.square": "Square",
			settingPreview: "Preview with sample data",
			settingPreviewHint: "Temporarily swaps in sample sessions so you can see the bar; a reload restores real data",
			settingPreviewOn: "Preview is on: the bar and its popover are showing sample sessions. As soon as a real session starts waiting, finishing or running, the preview switches itself off so it can never hide real work.",
			settingPreviewOff: "With nothing waiting or unread the bar hides itself entirely — that is by design, not a broken install. Turn on the switch to see the appearance.",
			tabAppearance: "Status bar",
			tabFiles: "Local file links",
			tabSidebar: "Right sidebar",
			sidebarDockSection: "Docking",
			sidebarDockEnabled: "Enable bottom docking",
			sidebarDockEnabledHint: "When off, the panel is no longer docked to the bottom.",
			sidebarTerminalSection: "Terminal",
			sidebarShellEnabled: "Enable terminal auto-detection",
			sidebarShellEnabledHint: "When off, the plugin stops adding shells to New terminal.",
			hostSyncReading: "Reading host settings…",
			hostSyncPending: "Saving to host…",
			hostSyncRefused: "The host did not accept this change. The switch keeps its previous value.",
			hostSyncTransport: "Could not reach the host. Nothing was saved.",
			hostSyncUnavailable: "Host settings are unavailable. This switch cannot be changed right now.",
			hostSyncReadOnly: "Host settings are read-only. This switch cannot be changed right now.",
			hostSyncRetry: "Retry",
			openModeTitle: "Local file opening",
			openModeScope: "These settings reach file:/// links only. A bare path in a transcript (like C:/a/b.md) is rendered as inline code and opened by DSH itself, always in the sidebar preview, and is not affected by this page.",
			openModeEnabled: "Take over local file links",
			openModeEnabledHint: "Off restores stock DSH behaviour: file:/// links stop responding and right-click shows no menu; the model also stops receiving the local-file-links skill (which teaches it to write clickable local paths). Applies from the next turn, no restart.",
			openModeDefault: "Default",
			openModeFallbackSmart: "Smart",
			openModeFallbackSidebar: "Always preview",
			openModeFallbackSystem: "Always system",
			openModeFallbackSmartHint: "Preview what can be previewed, the OS for the rest",
			openModeFallbackSidebarHint: "Try the sidebar first for everything",
			openModeFallbackSystemHint: "Hand everything to the system default program",
			openModePerType: "Adjust by type",
			openModeAuto: "Follow default",
			openModeSidebar: "Sidebar preview",
			openModeSystem: "System program",
			openModeSummary: "{auto} types follow the default, {custom} are set individually.",
			openModeOff: "Local file links are off; the two settings above do not apply, and the model no longer receives the local-file-links skill.",
			openModeGroupMarkdown: "Markdown",
			openModeGroupText: "Plain text",
			openModeGroupHtml: "HTML pages",
			openModeGroupImage: "Images",
			openModeGroupCode: "Code",
			openModeGroupConfig: "Config files",
			openModeGroupPdf: "PDF",
			openModeGroupDoc: "Office documents",
			openModeGroupSheet: "Spreadsheets",
			openModeGroupArchive: "Archives",
			openModeGroupMedia: "Audio and video",
			openModeGroupExec: "Executables and scripts",
		};
		var FALLBACK = en;

		/**
		 * Translate one owned key, falling back to English when the locale
		 * service or its dictionary is unavailable.
		 * @param {(key: string) => string} t - bound translator.
		 * @param {string} key - dictionary key.
		 * @returns {string} localized text.
		 */
		function translate(t, key) {
			try {
				var value = typeof t === "function" ? t(key) : undefined;
				if (typeof value === "string" && value !== "" && value !== key) return value;
			} catch {
				/* fall through */
			}
			return FALLBACK[key] ?? key;
		}

		// ── Persisted preferences ─────────────────────────────────────────────
		/** Visual directions the bar can be drawn in. */
		var BAR_STYLES = ["solid", "filled", "dots", "gradient", "glyph"];

		/** Colour keys the custom palette edits, in display order. */
		var CUSTOM_PALETTE_KEYS = ["awaiting", "unread", "running", "today"];

		/** Seed for the custom palette: the classic three colours plus a neutral "today". */
		var DEFAULT_CUSTOM_PALETTE = {
			awaiting: "#f59e0b",
			unread: "#7c3aed",
			running: "#4176e6",
			today: "#61666b",
		};

		/** Representative colours per preset, for the settings swatches. */
		var PALETTE_SWATCHES = {
			// The native palette follows the theme, so the swatch names the tokens
			// instead of freezing one theme's hex values into the settings page.
			native: ["var(--dsw-alias-state-warn-primary)", "var(--dsw-alias-state-success-primary)", "var(--dsw-alias-label-tertiary)"],
			default: ["#f59e0b", "#7c3aed", "#4176e6"],
			cool: ["#ea580c", "#6366f1", "#0ea5e9"],
			soft: ["#b4823c", "#7864b4", "#5a78aa"],
			strong: ["#d97706", "#6d28d9", "#2563eb"],
			custom: [
				DEFAULT_CUSTOM_PALETTE.awaiting,
				DEFAULT_CUSTOM_PALETTE.unread,
				DEFAULT_CUSTOM_PALETTE.running,
				DEFAULT_CUSTOM_PALETTE.today,
			],
		};

		/** Colour presets; the CSS keys off these names. */
		var BAR_PALETTES = ["native", "default", "cool", "soft", "strong", "custom"];

		/** Corner shapes, from roundest to squarest. */
		var BAR_RADII = ["pill", "small", "square"];

		/**
		 * A fresh copy of the custom palette's starting colours.
		 * @returns {{ awaiting: string, unread: string, running: string, today: string }} colours.
		 */
		function defaultCustomPalette() {
			return {
				awaiting: DEFAULT_CUSTOM_PALETTE.awaiting,
				unread: DEFAULT_CUSTOM_PALETTE.unread,
				running: DEFAULT_CUSTOM_PALETTE.running,
				today: DEFAULT_CUSTOM_PALETTE.today,
			};
		}

		/**
		 * Default session-status bar settings.
		 *
		 * `today` ships off: it is a bulk count with the least urgency, and the
		 * bar is meant to carry only what is waiting for the user. `filled` is the
		 * recommended look, so it is the default even though all four styles ship.
		 * @returns {object} a fresh default settings object.
		 */
		function defaultStatusBar() {
			return {
				enabled: true,
				awaiting: true,
				failed: true,
				unread: true,
				running: true,
				today: false,
				pulse: true,
				style: "filled",
				palette: "native",
				custom: defaultCustomPalette(),
				radius: "pill",
				solid: true,
			};
		}

		/**
		 * Validate one custom palette colour.
		 *
		 * Accepts the full six-digit hex form with or without the leading `#`;
		 * anything else keeps the fallback. The stored form is lowercase so
		 * repeated saves compare equal.
		 * @param {unknown} value - raw value.
		 * @param {string | null} fallback - value to keep when invalid.
		 * @returns {string | null} normalised `#rrggbb`, or fallback/null.
		 */
		function normalizePaletteColor(value, fallback) {
			if (typeof value !== "string") return fallback;
			var text = value.trim();
			if (!/^#?[0-9a-fA-F]{6}$/.test(text)) return fallback;
			return (text.charAt(0) === "#" ? text : "#" + text).toLowerCase();
		}

		/**
		 * Normalise the stored custom palette, key by key.
		 * @param {unknown} raw - stored custom palette.
		 * @returns {{ awaiting: string, unread: string, running: string, today: string }} safe colours.
		 */
		function normalizeCustomPalette(raw) {
			var source = raw !== null && typeof raw === "object" ? raw : {};
			var base = defaultCustomPalette();
			return {
				awaiting: normalizePaletteColor(source.awaiting, base.awaiting),
				unread: normalizePaletteColor(source.unread, base.unread),
				running: normalizePaletteColor(source.running, base.running),
				today: normalizePaletteColor(source.today, base.today),
			};
		}

		/**
		 * CSS custom properties that override a preset when `palette === "custom"`.
		 * @param {object} custom - custom palette colours.
		 * @returns {object} inline style properties consumed by the bar, rail and popover.
		 */
		function customPaletteVars(custom) {
			var colours = normalizeCustomPalette(custom);
			return {
				"--wbp-a": colours.awaiting,
				"--wbp-a-soft": "color-mix(in srgb, " + colours.awaiting + " 12%, transparent)",
				"--wbp-u": colours.unread,
				"--wbp-u-soft": "color-mix(in srgb, " + colours.unread + " 12%, transparent)",
				"--wbp-r": colours.running,
				"--wbp-r-soft": "color-mix(in srgb, " + colours.running + " 12%, transparent)",
				"--wbp-t": colours.today,
				"--wbp-t-soft": "color-mix(in srgb, " + colours.today + " 12%, transparent)",
			};
		}

		/**
		 * Read a boolean field, falling back to its default.
		 * @param {object} source - parsed object.
		 * @param {string} key - field name.
		 * @param {boolean} fallback - value when the field is absent or not boolean.
		 * @returns {boolean} normalized value.
		 */
		function readFlag(source, key, fallback) {
			var value = source[key];
			return typeof value === "boolean" ? value : fallback;
		}

		/**
		 * Read an enumerated field, falling back when the value is not one of the
		 * known members.
		 * @param {object} source - parsed object.
		 * @param {string} key - field name.
		 * @param {string[]} allowed - permitted values.
		 * @param {string} fallback - value when absent or unknown.
		 * @returns {string} normalized value.
		 */
		function readChoice(source, key, allowed, fallback) {
			var value = source[key];
			return typeof value === "string" && allowed.indexOf(value) !== -1 ? value : fallback;
		}

		/**
		 * Normalize the status-bar section of a stored preference object.
		 *
		 * Absent fields take their default, so an archive written by an earlier
		 * version gains the new switches without a migration step.
		 * @param {unknown} raw - the stored `statusBar` value.
		 * @returns {object} safe settings.
		 */
		function normalizeStatusBar(raw) {
			var source = raw !== null && typeof raw === "object" ? raw : {};
			var base = defaultStatusBar();
			return {
				enabled: readFlag(source, "enabled", base.enabled),
				awaiting: readFlag(source, "awaiting", base.awaiting),
				failed: readFlag(source, "failed", base.failed),
				unread: readFlag(source, "unread", base.unread),
				running: readFlag(source, "running", base.running),
				today: readFlag(source, "today", base.today),
				pulse: readFlag(source, "pulse", base.pulse),
				style: readChoice(source, "style", BAR_STYLES, base.style),
				palette: readChoice(source, "palette", BAR_PALETTES, base.palette),
				custom: normalizeCustomPalette(source.custom),
				radius: readChoice(source, "radius", BAR_RADII, base.radius),
				solid: readFlag(source, "solid", base.solid),
			};
		}

		/**
		 * Normalize a stored preference object.
		 * @param {unknown} raw - parsed storage value.
		 * @returns {{ position: 'right' | 'bottom', height: number | null, statusBar: object, openMode: object, dockEnabled: boolean, shellEnabled: boolean }} safe value.
		 */
		function normalizePrefs(raw) {
			var source = raw !== null && typeof raw === "object" ? raw : {};
			var height = Number(source.height);
			return {
				position: source.position === "bottom" ? "bottom" : "right",
				height: Number.isFinite(height) && height > 0 ? height : null,
				statusBar: normalizeStatusBar(source.statusBar),
				openMode: normalizeOpenMode(source.openMode),
				// Feature switches default to on: older profiles never stored them.
				// Only an explicit false turns a feature off; the Host readers use
				// the same "not false means on" rule for their config fields.
				dockEnabled: source.dockEnabled !== false,
				shellEnabled: source.shellEnabled !== false,
			};
		}

		/**
		 * Read preferences from a Storage-like object.
		 * @param {Storage | undefined | null} storage - browser storage.
		 * @returns {{ position: 'right' | 'bottom', height: number | null }} safe value.
		 */
		function readPrefs(storage) {
			try {
				if (storage === undefined || storage === null) return normalizePrefs(null);
				var raw = storage.getItem(STORAGE_KEY);
				if (raw === null || raw === undefined || raw === "") return normalizePrefs(null);
				return normalizePrefs(JSON.parse(raw));
			} catch {
				return normalizePrefs(null);
			}
		}

		/**
		 * Persist preferences without making storage a dependency.
		 *
		 * Every field is listed explicitly rather than spreading `prefs`: the
		 * stored shape is a contract read by `normalizePrefs`, and a spread would
		 * silently persist fields that were never meant to be durable. The cost
		 * of listing them is that a new durable field has to be added in two
		 * places — which is exactly what was missed for `openMode`, where the
		 * setting survived in memory and vanished on the next reload.
		 * @param {Storage | undefined | null} storage - browser storage.
		 * @param {{ position: 'right' | 'bottom', height: number | null, statusBar?: object, openMode?: object, dockEnabled?: boolean, shellEnabled?: boolean }} prefs - preferences.
		 * @returns {void}
		 */
		function writePrefs(storage, prefs) {
			try {
				if (storage === undefined || storage === null) return;
				storage.setItem(STORAGE_KEY, JSON.stringify({
					position: prefs.position,
					height: prefs.height,
					statusBar: normalizeStatusBar(prefs.statusBar),
					openMode: normalizeOpenMode(prefs.openMode),
					dockEnabled: prefs.dockEnabled !== false,
					shellEnabled: prefs.shellEnabled !== false,
				}));
			} catch {
				/* Private browsing or quota failure keeps the in-memory value. */
			}
		}

		/**
		 * Access localStorage without throwing.
		 * @returns {Storage | null} storage or null.
		 */
		function getStorage() {
			try {
				return typeof localStorage === "undefined" ? null : localStorage;
			} catch {
				return null;
			}
		}

		// ── Link opening ──────────────────────────────────────────────────────
		//
		// DSH renders a Markdown `[label](file:///D:/…/report.html)` as a plain
		// `<a href="file:///…">` with NO click handler and NO target: its renderer
		// only attaches `openExternalLink` to http(s) links, and the Electron main
		// process answers every other scheme on `will-navigate` with
		// `preventDefault()` and no follow-up action. The link therefore looks
		// clickable, does nothing, and reports nothing.
		//
		// The Host already owns the correct behavior: `session.openWorkspacePath`
		// verifies the path through the composed filesystem and hands it to the OS
		// (`explorer.exe "<file-uri>"` on Windows), which resolves the default
		// application exactly like a double-click — a browser for `.html`.

		/** Schemes whose clicks are already handled by DSH itself. */
		var NATIVE_LINK_SCHEMES = ["http:", "https:", "mailto:", "tel:", "javascript:", "vbscript:", "data:", "blob:", "dsh-resource:", "dsh-app:"];

		/**
		 * Whether a URL scheme is one DSH already opens natively.
		 * @param {string} protocol - `URL#protocol`, such as `file:`.
		 * @returns {boolean} true when this plugin must not interfere.
		 */
		function isNativelyHandledScheme(protocol) {
			return NATIVE_LINK_SCHEMES.indexOf(protocol) !== -1;
		}

		// ── Preview vs. system open ───────────────────────────────────────────
		//
		// The bar used to send every `file:` click to the OS. That is wrong for
		// the files the sidebar can already show: a `.md` in the workspace opens
		// as a preview there, which is richer than handing it to Notepad, and the
		// first-party renderer does exactly that for bare paths. Matching that
		// rule keeps one file behaving the same way however it was written.
		//
		// The decision is by extension only. Content sniffing (reading the file to
		// see whether an HTML page uses frameset) would cost a round trip on every
		// click, and a preview that cannot render still fails visibly in the
		// sidebar — which is better than a guess here.

		/** Extensions the sidebar preview can render usefully. */
		var PREVIEWABLE_EXTENSIONS = [
			// Prose and structured text
			".md", ".markdown", ".txt", ".log", ".csv", ".tsv",
			// Configuration
			".json", ".jsonc", ".yaml", ".yml", ".toml", ".ini", ".env", ".properties",
			// Source code
			".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".py", ".rb", ".go", ".rs",
			".java", ".kt", ".c", ".h", ".cpp", ".hpp", ".cs", ".php", ".swift",
			".css", ".scss", ".less", ".html", ".htm", ".xml", ".svg",
			".sh", ".bash", ".ps1", ".bat", ".cmd", ".sql", ".vue", ".svelte",
			// Media the preview surfaces
			".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".ico",
			".pdf",
		];

		/** Extensions that must go to the OS even though a preview might open them. */
		var SYSTEM_ONLY_EXTENSIONS = [
			// Formats the desktop preview cannot render (see the workspace's
			// documentpreview package): these would show an empty tab.
			".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
			// Archives and installers: the point of clicking is to run or unpack.
			".zip", ".rar", ".7z", ".gz", ".tar", ".bz2", ".xz", ".iso", ".msi", ".exe",
			// Media players rather than viewers
			".mp4", ".mkv", ".avi", ".mov", ".mp3", ".wav", ".flac",
		];

		/**
		 * Extract the lowercase extension from one path.
		 * @param {string} path - host path.
		 * @returns {string} extension with its dot, or an empty string.
		 */
		function extensionOf(path) {
			if (typeof path !== "string" || path === "") return "";
			var base = path;
			var slash = Math.max(base.lastIndexOf("\\"), base.lastIndexOf("/"));
			if (slash !== -1) base = base.slice(slash + 1);
			var dot = base.lastIndexOf(".");
			// A leading dot is a hidden file's name, not an extension.
			if (dot <= 0) return "";
			return base.slice(dot).toLowerCase();
		}

		/**
		 * Decide whether a local file should open in the sidebar preview.
		 *
		 * Fail-open in the direction that keeps the old behaviour reachable: an
		 * unknown extension is sent to the OS, because a viewer that cannot render
		 * it would otherwise look like a broken click.
		 * @param {string} path - decoded host path.
		 * @param {boolean} [previewAvailable] - whether the preview service resolved.
		 * @returns {boolean} true when the sidebar should show it instead of the OS.
		 */
		function shouldPreviewInSidebar(path, previewAvailable) {
			if (previewAvailable === false) return false;
			var extension = extensionOf(path);
			if (extension === "") return false;
			if (SYSTEM_ONLY_EXTENSIONS.indexOf(extension) !== -1) return false;
			return PREVIEWABLE_EXTENSIONS.indexOf(extension) !== -1;
		}

		// ── Open-mode preference ──────────────────────────────────────────────
		//
		// The extension tables above answer "can the sidebar render this?" — one
		// fixed answer per format. That is not the same question as "where does
		// the user want it to open". A `.html` file can be previewed and still be
		// the wrong choice: a frameset report or a page with relative script
		// sources renders blank in the column, while the browser shows it
		// correctly. So the decision is split in two: the tables say what is
		// possible, the preference says what is wanted.
		//
		// Groups exist so the setting surfaces stay short. Nobody wants a
		// per-extension list of ninety checkboxes; twelve rows cover the formats
		// people actually click, and anything ungrouped falls through to the
		// smart default, which is the behaviour every earlier version had.

		/** Group identifier -> the extensions it covers, in display order. */
		var OPEN_MODE_GROUPS = [
			{
				id: "markdown",
				labelZh: "Markdown",
				labelEn: "Markdown",
				extensions: [".md", ".markdown", ".mdown", ".mkd"],
				fallback: "sidebar",
			},
			{
				id: "text",
				labelZh: "纯文本",
				labelEn: "Plain text",
				extensions: [".txt", ".log", ".text", ".nfo", ".tsv"],
				fallback: "sidebar",
			},
			{
				// The one group whose default is not "sidebar". A local HTML page
				// with a frameset, a local stylesheet or a script source renders
				// blank in the preview; the browser is what the author tested
				// against. Everything else here is a format the preview was built
				// for, so it keeps the preview.
				id: "html",
				labelZh: "HTML 网页",
				labelEn: "HTML pages",
				extensions: [".html", ".htm", ".xhtml"],
				fallback: "system",
			},
			{
				id: "image",
				labelZh: "图片",
				labelEn: "Images",
				extensions: [".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".ico", ".svg", ".avif"],
				fallback: "sidebar",
			},
			{
				id: "code",
				labelZh: "代码",
				labelEn: "Code",
				extensions: [
					".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte",
					".py", ".rb", ".go", ".rs", ".java", ".kt", ".swift",
					".c", ".h", ".cpp", ".hpp", ".cc", ".cs", ".php",
					".lua", ".dart", ".scala", ".r", ".sql",
				],
				fallback: "sidebar",
			},
			{
				id: "config",
				labelZh: "配置文件",
				labelEn: "Config files",
				extensions: [
					".json", ".jsonc", ".yaml", ".yml", ".toml", ".ini", ".cfg",
					".conf", ".env", ".properties", ".xml", ".plist",
				],
				fallback: "sidebar",
			},
			{
				id: "pdf",
				labelZh: "PDF",
				labelEn: "PDF",
				extensions: [".pdf"],
				fallback: "sidebar",
			},
			{
				id: "doc",
				labelZh: "Office 文档",
				labelEn: "Office documents",
				extensions: [".doc", ".docx", ".ppt", ".pptx", ".odt", ".odp", ".rtf"],
				fallback: "system",
			},
			{
				// `.csv` sits with spreadsheets rather than with plain text: the
				// OS almost always routes it to Excel, which is what someone
				// clicking a data file expects.
				id: "sheet",
				labelZh: "表格",
				labelEn: "Spreadsheets",
				extensions: [".xls", ".xlsx", ".csv", ".ods"],
				fallback: "system",
			},
			{
				id: "archive",
				labelZh: "压缩包",
				labelEn: "Archives",
				extensions: [".zip", ".rar", ".7z", ".tar", ".gz", ".bz2", ".xz", ".tgz", ".iso"],
				fallback: "system",
			},
			{
				id: "media",
				labelZh: "音视频",
				labelEn: "Audio and video",
				extensions: [
					".mp4", ".mkv", ".avi", ".mov", ".wmv", ".webm", ".flv",
					".mp3", ".wav", ".flac", ".aac", ".m4a", ".ogg", ".wma",
				],
				fallback: "system",
			},
			{
				id: "exec",
				labelZh: "可执行 / 脚本",
				labelEn: "Executables and scripts",
				extensions: [".exe", ".msi", ".bat", ".cmd", ".com", ".scr", ".ps1", ".sh", ".bash"],
				fallback: "system",
			},
		];

		/** Group id -> the copy key that names it in settings. */
		var OPEN_MODE_LABEL_KEY = {
			markdown: "openModeGroupMarkdown",
			text: "openModeGroupText",
			html: "openModeGroupHtml",
			image: "openModeGroupImage",
			code: "openModeGroupCode",
			config: "openModeGroupConfig",
			pdf: "openModeGroupPdf",
			doc: "openModeGroupDoc",
			sheet: "openModeGroupSheet",
			archive: "openModeGroupArchive",
			media: "openModeGroupMedia",
			exec: "openModeGroupExec",
		};

		/** Extension -> group id, built once from the table above. */
		var EXTENSION_GROUP = (function () {
			var map = {};
			for (var i = 0; i < OPEN_MODE_GROUPS.length; i++) {
				var group = OPEN_MODE_GROUPS[i];
				for (var j = 0; j < group.extensions.length; j++) map[group.extensions[j]] = group.id;
			}
			return map;
		})();

		/** Per-type preference values. `auto` means "follow the global default". */
		var OPEN_MODE_VALUES = ["auto", "sidebar", "system"];

		/** Global default values. */
		var OPEN_MODE_DEFAULTS = ["smart", "sidebar", "system"];

		/**
		 * The open-mode defaults: on, smart routing, every group on `auto`.
		 * @returns {object} fresh preference object.
		 */
		function defaultOpenMode() {
			var types = {};
			for (var i = 0; i < OPEN_MODE_GROUPS.length; i++) types[OPEN_MODE_GROUPS[i].id] = "auto";
			return { enabled: true, fallback: "smart", types: types };
		}

		/**
		 * Read one enum field, falling back when the value is not allowed.
		 * @param {object} source - parsed object.
		 * @param {string} key - field name.
		 * @param {string[]} allowed - accepted values.
		 * @param {string} fallback - value when absent or invalid.
		 * @returns {string} the value or the fallback.
		 */
		function readEnum(source, key, allowed, fallback) {
			var value = source !== null && typeof source === "object" ? source[key] : undefined;
			return typeof value === "string" && allowed.indexOf(value) !== -1 ? value : fallback;
		}

		/**
		 * Normalize a stored open-mode object.
		 *
		 * Unknown group keys are dropped rather than kept: a stored value for a
		 * group that no longer exists is noise, and keeping it would let a future
		 * group reuse the id and inherit a stale setting.
		 * @param {unknown} raw - parsed storage value.
		 * @returns {object} safe preference object.
		 */
		function normalizeOpenMode(raw) {
			var base = defaultOpenMode();
			var source = raw !== null && typeof raw === "object" ? raw : {};
			var stored = source.types !== null && typeof source.types === "object" ? source.types : {};
			var types = {};
			for (var i = 0; i < OPEN_MODE_GROUPS.length; i++) {
				var id = OPEN_MODE_GROUPS[i].id;
				types[id] = readEnum(stored, id, OPEN_MODE_VALUES, base.types[id]);
			}
			return {
				// Absent means on: every version before this one routed links, so
				// an old profile must not suddenly stop opening them.
				enabled: readFlag(source, "enabled", base.enabled),
				fallback: readEnum(source, "fallback", OPEN_MODE_DEFAULTS, base.fallback),
				types: types,
			};
		}

		/**
		 * The group a path belongs to.
		 * @param {string} path - host path.
		 * @returns {string | null} group id, or null when no group claims the extension.
		 */
		function groupOfPath(path) {
			var extension = extensionOf(path);
			if (extension === "") return null;
			return EXTENSION_GROUP[extension] ?? null;
		}

		/**
		 * The built-in answer for one group when the user has expressed no
		 * preference, derived from the extension tables so a format added to a
		 * table cannot silently disagree with the group defaults.
		 * @param {string} groupId - group identifier.
		 * @returns {'preview' | 'system'} the default destination.
		 */
		function groupFallback(groupId) {
			for (var i = 0; i < OPEN_MODE_GROUPS.length; i++) {
				if (OPEN_MODE_GROUPS[i].id === groupId) {
					return OPEN_MODE_GROUPS[i].fallback === "system" ? "system" : "preview";
				}
			}
			return "system";
		}

		/**
		 * Decide where one local file should open.
		 *
		 * Precedence, highest first:
		 *   1. the preview service is gone            -> system (no choice exists)
		 *   2. the group has an explicit preference   -> that preference
		 *   3. the global fallback is sidebar/system  -> that fallback
		 *   4. smart: the extension tables decide, with the group default as the
		 *      answer for any extension no table claims
		 *
		 * Step 4 keeps every earlier release's behaviour reachable: an unknown
		 * extension still goes to the OS rather than to a viewer that would show
		 * a blank tab.
		 * @param {string} path - decoded host path.
		 * @param {object} openMode - normalized preference.
		 * @param {boolean} [previewAvailable] - whether the preview service resolved.
		 * @returns {'preview' | 'system'} the destination.
		 */
		function decideOpenMode(path, openMode, previewAvailable) {
			if (previewAvailable === false) return "system";
			var preference = openMode !== null && typeof openMode === "object" ? openMode : defaultOpenMode();
			var extension = extensionOf(path);
			if (extension === "") return "system";

			var groupId = EXTENSION_GROUP[extension] ?? null;
			var types = preference.types !== null && typeof preference.types === "object" ? preference.types : {};
			var typeValue = groupId === null ? "auto" : (types[groupId] ?? "auto");

			if (typeValue === "sidebar") return "preview";
			if (typeValue === "system") return "system";

			if (preference.fallback === "sidebar") return "preview";
			if (preference.fallback === "system") return "system";

			// smart
			if (groupId !== null) return groupFallback(groupId);
			if (SYSTEM_ONLY_EXTENSIONS.indexOf(extension) !== -1) return "system";
			return PREVIEWABLE_EXTENSIONS.indexOf(extension) !== -1 ? "preview" : "system";
		}

		/**
		 * Build the resource address the sidebar opens for one workspace file.
		 *
		 * Mirrors `dsh-resource://file/session/<sessionId>/<path>`: the Host
		 * resolves the path against the Session's workspace root, so an absolute
		 * path works and a relative one is resolved the same way the renderer does.
		 * @param {string} sessionId - owning Session.
		 * @param {string} path - host path.
		 * @returns {string | null} the address, or null when a part is unusable.
		 */
		function fileResourceAddress(sessionId, path) {
			if (typeof sessionId !== "string" || sessionId === "") return null;
			if (typeof path !== "string" || path === "") return null;
			var normalized = path.replace(/\\/gu, "/");
			// A drive letter keeps its colon; every other segment is encoded so a
			// name with `#`, `?` or a space survives the round trip.
			var encoded = normalized.split("/").map(function (segment) {
				return encodeURIComponent(segment).replace(/%3A/giu, ":");
			}).join("/");
			if (encoded.charAt(0) === "/") encoded = encoded.slice(1);
			return "dsh-resource://file/session/" + encodeURIComponent(sessionId) + "/" + encoded;
		}

		/**
		 * Decode one `file:` URL into a Host path.
		 *
		 * Accepted shapes, all of which the Markdown renderer can produce:
		 * `file:///D:/a/b.html`, `file:///D:/a/b%20c.html`, `file://server/share/a`,
		 * and the non-URL spelling `D:\a\b.html` / `D:/a/b.html`.
		 *
		 * A Windows drive keeps its letter and loses the leading slash. A UNC host
		 * becomes `\\server\share\…`. Query and fragment are dropped, because they
		 * address a position inside the file, never a different file.
		 * @param {string} href - anchor `href`, already resolved by the caller.
		 * @returns {string | null} absolute Host path, or null when this is not a local file.
		 */
		function decodeLocalFilePath(href) {
			if (typeof href !== "string" || href === "") return null;
			var raw = href;
			var cut = raw.search(/[?#]/u);
			if (cut !== -1) raw = raw.slice(0, cut);
			if (raw === "") return null;

			// A bare Windows path is already a path; only URL escapes need decoding.
			//
			// The separators are normalised here rather than left as authored: the
			// Host half hands this string to `explorer.exe` and to the workspace
			// file API, both of which are Windows programs, while a model writing
			// a link naturally types `C:/a/b.md`. The `file://` branch below has
			// always flattened to backslashes; without the same step here the same
			// file arrived spelled two ways depending on how the link was written,
			// and only one of those spellings is what the Host expects.
			if (/^[A-Za-z]:[\\/]/u.test(raw) && !/^[A-Za-z][A-Za-z\d+.-]*:\/\//u.test(raw)) {
				var bare;
				try {
					bare = decodeURIComponent(raw);
				} catch {
					bare = raw;
				}
				return bare.replace(/\//gu, "\\");
			}
			if (!/^file:\/\//iu.test(raw)) return null;

			var rest = raw.slice("file://".length);
			var host = "";
			if (!rest.startsWith("/")) {
				var slash = rest.indexOf("/");
				host = slash === -1 ? rest : rest.slice(0, slash);
				rest = slash === -1 ? "" : rest.slice(slash);
			}
			var path;
			try {
				path = decodeURIComponent(rest);
			} catch {
				path = rest;
			}
			if (host !== "" && host.toLowerCase() !== "localhost") return "\\\\" + host + path.replace(/\//gu, "\\");
			if (/^\/[A-Za-z]:[\\/]/u.test(path)) path = path.slice(1);
			path = path.replace(/\//gu, "\\");
			return path === "" ? null : path;
		}

		/**
		 * Start intercepting clicks on local-file links.
		 *
		 * Runs in the capture phase so a claim lands before anything else looks at
		 * the event, and only when nothing earlier has claimed it. Fail-open: with
		 * no Host opener the stock (inert) behavior stays exactly as it was.
		 *
		 * When a Session is known and the verifier is bound, the target is stat'ed
		 * first: the Host opener trusts `explorer.exe`'s exit code, and that process
		 * opens the Documents folder rather than failing on a missing path. The stat
		 * is what keeps a broken link from opening something else entirely.
		 * @param {object} options - hook configuration.
		 * @param {Document} options.document - page document.
		 * @param {() => ((path: string) => Promise<object>) | null} options.getOpenPath - resolves the Host opener once it is available.
		 * @param {() => ((sessionId: string, path: string) => Promise<object>) | null} [options.getVerifyPath] - resolves the pre-check.
		 * @param {() => ((sessionId: string, path: string) => boolean) | null} [options.getPreviewPath] - resolves the sidebar preview.
		 * @param {(failedPath: string, error: unknown) => void} [options.onFailure] - called with the Host's structured failure.
		 * @param {(failedPath: string) => void} [options.onVerify] - called when the pre-check refuses the path.
		 * @returns {() => void} disposer.
		 */
		function installLocalLinkOpener(options) {
			var doc = options.document;
			var getOpenPath = options.getOpenPath;
			var getVerifyPath = typeof options.getVerifyPath === "function" ? options.getVerifyPath : function () { return null; };
			var getPreviewPath = typeof options.getPreviewPath === "function" ? options.getPreviewPath : function () { return null; };
			var getOpenMode = typeof options.getOpenMode === "function" ? options.getOpenMode : function () { return null; };
			var onFailure = typeof options.onFailure === "function" ? options.onFailure : function () {};
			var onVerify = typeof options.onVerify === "function" ? options.onVerify : function () {};
			if (doc === undefined || doc === null || typeof doc.addEventListener !== "function") return function () {};

			// Track the primary-button origin so a drag that ends over the link is
			// read as a text selection, not as an open. The first-party anchor
			// suppresses clicks that moved more than 4px, multi-clicks and clicks
			// while a non-collapsed selection exists; claiming the event in the
			// capture phase would otherwise bypass all three. Keyboard clicks carry
			// detail === 0 and stay unconditional.
			var pointerOrigin = null;
			function onPointerDown(event) {
				try {
					if (event === null || typeof event !== "object") { pointerOrigin = null; return; }
					if (event.button !== undefined && event.button !== 0) { pointerOrigin = null; return; }
					pointerOrigin = { x: Number(event.clientX) || 0, y: Number(event.clientY) || 0 };
				} catch {
					pointerOrigin = null;
				}
			}
			function yieldsToSelection(event, origin) {
				var detail = Number(event.detail);
				if (detail > 1) return true;
				if (detail === 0) return false;
				if (origin !== null && origin !== undefined) {
					var dx = (Number(event.clientX) || 0) - origin.x;
					var dy = (Number(event.clientY) || 0) - origin.y;
					if (Math.sqrt(dx * dx + dy * dy) > 4) return true;
				}
				try {
					var selection = typeof doc.getSelection === "function" ? doc.getSelection() : null;
					if (selection !== null && selection !== undefined && selection.isCollapsed === false) return true;
				} catch {
					/* A selection that cannot be read never blocks the click. */
				}
				return false;
			}

			/**
			 * Run the pre-check, then hand the path to whichever surface owns it.
			 *
			 * The sidebar preview is tried first for the formats it can render. It
			 * fails synchronously when no tab type claims the address or the column
			 * is unmounted, and that is exactly the case the OS should take over —
			 * so a preview attempt that throws falls through to the opener, and the
			 * click never ends up doing nothing.
			 * @param {string} path - decoded Host path.
			 * @param {string | null} sessionId - owning Session, when the link names one.
			 * @param {(path: string) => Promise<object>} opener - Host opener.
			 * @returns {void}
			 */
			function open(path, sessionId, opener, line) {
				var verify = null;
				try {
					verify = sessionId === null ? null : getVerifyPath();
				} catch {
					verify = null;
				}

				/**
				 * Hand the path to the preview, or to the OS when it declines.
				 *
				 * `line` travels as a navigation parameter, not as part of the
				 * address: the file is one piece of content whether it is opened at
				 * its top or at line 400, so the same tab is revealed and told where
				 * to land. Only the plain-text and code viewers honour it — the
				 * markdown viewer renders formatted output, where a source line has
				 * no position to scroll to, so it ignores the parameter by design.
				 * @returns {boolean} true when the preview took it.
				 */
				var tryPreview = function () {
					if (sessionId === null) return false;
					var preview = null;
					try {
						preview = typeof getPreviewPath === "function" ? getPreviewPath() : null;
					} catch {
						preview = null;
					}
					if (typeof preview !== "function") return false;
					// The preference decides, not the extension alone: a `.html`
					// page is previewable and still usually the wrong choice, and a
					// user who turned this feature off must get the OS here.
					var mode = null;
					try {
						mode = typeof getOpenMode === "function" ? getOpenMode() : null;
					} catch {
						mode = null;
					}
					if (decideOpenMode(path, mode, true) !== "preview") return false;
					try {
						return preview(sessionId, path, line) === true;
					} catch {
						// A refused preview is not an error: the OS is next.
						return false;
					}
				};

				var settle = function (result) {
					if (result !== null && typeof result === "object" && result.ok === false) {
						onFailure(path, result.error);
						return;
					}
					if (tryPreview()) return;
					var opened;
					try {
						opened = opener(path);
					} catch (error) {
						onFailure(path, error);
						return;
					}
					Promise.resolve(opened).then(function (answer) {
						if (answer === null || typeof answer !== "object" || answer.ok !== true) {
							onFailure(path, answer === null || typeof answer !== "object" ? undefined : answer.error);
						}
					}, function (error) {
						onFailure(path, error);
					});
				};
				if (typeof verify !== "function") {
					settle(undefined);
					return;
				}
				var checked;
				try {
					checked = verify(sessionId, path);
				} catch (error) {
					// An unusable pre-check must not block the gesture the world had before it.
					settle(undefined);
					return;
				}
				Promise.resolve(checked).then(function (result) {
					if (result !== null && typeof result === "object" && result.ok === false) {
						var code = result.error !== null && typeof result.error === "object" ? result.error.code : undefined;
						// Only a definite "no entry" is a verdict of its own; every other
						// pre-check failure falls through to the opener, which has the
						// authority to say what happened.
						if (code === "workspace-file/not-found") {
							onVerify(path);
							return;
						}
						settle(undefined);
						return;
					}
					settle(undefined);
				}, function () {
					settle(undefined);
				});
			}

			/**
			 * @param {Event} event - document click.
			 * @returns {void}
			 */
			function onClick(event) {
				try {
					// Only a plain primary click; every modified click keeps its own meaning.
					if (event === null || typeof event !== "object") return;
					var origin = pointerOrigin;
					pointerOrigin = null;
					if (event.defaultPrevented === true) return;
					if (event.button !== undefined && event.button !== 0) return;
					if (event.metaKey === true || event.ctrlKey === true || event.shiftKey === true || event.altKey === true) return;
					var target = event.target;
					if (target === null || typeof target !== "object" || typeof target.closest !== "function") return;
					var anchor = target.closest("a[href]");
					if (anchor === null || anchor === undefined) return;
					if (yieldsToSelection(event, origin)) return;
					var href = anchor.getAttribute("href");
					var path = decodeLocalFilePath(href);
					if (path === null) return;
					// The feature has a master switch. Turning it off restores the
					// stock behaviour exactly — including the stock defect, where a
					// local link looks clickable and does nothing. That is the honest
					// meaning of "off": the user asked not to intercept, so nothing
					// here may intercept, not even to improve on it.
					var current = null;
					try {
						current = typeof getOpenMode === "function" ? getOpenMode() : null;
					} catch {
						current = null;
					}
					if (current !== null && typeof current === "object" && current.enabled === false) return;
					var opener = null;
					try {
						opener = getOpenPath();
					} catch {
						opener = null;
					}
					// No Host opener: leave the stock handler (and its silence) in place
					// rather than claiming a click that would then do nothing at all.
					if (typeof opener !== "function") return;
					var protocol;
					try {
						protocol = new URL(href, doc.baseURI).protocol;
					} catch {
						protocol = "file:";
					}
					if (isNativelyHandledScheme(protocol)) return;

					event.preventDefault();
					event.stopPropagation();
					// A `#L12` fragment addresses a position inside the file, so it rides
					// along as navigation rather than changing which file is opened.
					open(path, findSessionId(target), opener, lineFromHref(href));
				} catch {
					/* A gesture that cannot be claimed must never break the page. */
				}
			}

			doc.addEventListener("click", onClick, true);
			doc.addEventListener("pointerdown", onPointerDown, true);
			return function () {
				try {
					doc.removeEventListener("click", onClick, true);
				} catch {
					/* ignore */
				}
				try {
					doc.removeEventListener("pointerdown", onPointerDown, true);
				} catch {
					/* ignore */
				}
			};
		}

		/**
		 * Find the Session that owns one element inside the conversation surface.
		 *
		 * The context-menu `file` target requires a Session identity, and both the
		 * transcript and the right sidebar publish theirs on an ancestor attribute.
		 * @param {Element | null | undefined} element - the clicked element.
		 * @returns {string | null} the owning Session id, or null when neither surface claims it.
		 */
		function findSessionId(element) {
			if (element === null || element === undefined || typeof element.closest !== "function") return null;
			for (var selector of ["[data-conversation-session]", "[data-sidebar-right-session]"]) {
				var owner = null;
				try {
					owner = element.closest(selector);
				} catch {
					owner = null;
				}
				if (owner === null || owner === undefined) continue;
				var value = owner.getAttribute("data-conversation-session") ?? owner.getAttribute("data-sidebar-right-session");
				if (typeof value === "string" && value !== "") return value;
			}
			return null;
		}

		/**
		 * Read an optional `#L12`/`#L12-L20` line anchor from a local-file href.
		 * @param {string} href - anchor `href`.
		 * @returns {number | undefined} the first line, when the fragment names one.
		 */
		function lineFromHref(href) {
			if (typeof href !== "string") return undefined;
			var hash = href.indexOf("#");
			if (hash === -1) return undefined;
			var match = /^L(\d+)(?:-L\d+)?$/u.exec(href.slice(hash + 1));
			if (match === null) return undefined;
			var line = Number(match[1]);
			return Number.isSafeInteger(line) && line >= 1 ? line : undefined;
		}

		/**
		 * Start opening DSH's own file menu on right-click over a local-file link.
		 *
		 * DSH renders a `file://` destination as a plain anchor that never receives
		 * `getTriggerProps`, so right-clicking it yields the browser's native menu.
		 * Opening the built-in `file` target instead lets the shipped
		 * `open-in-app` and `file-actions` plugins contribute their own rows —
		 * "open in sidebar", "reveal in file manager", "open with <associated app>",
		 * "copy path", "save as" — with their own live association lookup and icons,
		 * so this plugin carries none of that logic.
		 * @param {object} options - hook configuration.
		 * @param {Document} options.document - page document.
		 * @param {() => ({ open: (target: object, point: { x: number, y: number }) => void }) | null} options.getContextMenus - resolves the menu service once available.
		 * @param {() => (object | null)} [options.getOpenMode] - resolves the open-mode preference, read per gesture.
		 * @returns {() => void} disposer.
		 */
		function installLocalLinkContextMenu(options) {
			var doc = options.document;
			var getContextMenus = options.getContextMenus;
			var getOpenMode = typeof options.getOpenMode === "function" ? options.getOpenMode : function () { return null; };
			if (doc === undefined || doc === null || typeof doc.addEventListener !== "function") return function () {};

			/**
			 * @param {Event} event - document contextmenu.
			 * @returns {void}
			 */
			function onContextMenu(event) {
				try {
					if (event === null || typeof event !== "object") return;
					if (event.defaultPrevented === true) return;
					var target = event.target;
					if (target === null || typeof target !== "object" || typeof target.closest !== "function") return;
					var anchor = target.closest("a[href]");
					if (anchor === null || anchor === undefined) return;
					var href = anchor.getAttribute("href");
					var path = decodeLocalFilePath(href);
					if (path === null) return;
					// The menu belongs to the same capability as the left click, so
					// the master switch turns both off together.
					var current = null;
					try {
						current = getOpenMode();
					} catch {
						current = null;
					}
					if (current !== null && typeof current === "object" && current.enabled === false) return;
					var protocol;
					try {
						protocol = new URL(href, doc.baseURI).protocol;
					} catch {
						protocol = "file:";
					}
					if (isNativelyHandledScheme(protocol)) return;
					var sessionId = findSessionId(target);
					// The `file` target cannot exist without its Session; a link outside
					// any conversation keeps the browser's own menu.
					if (sessionId === null) return;
					var menus = null;
					try {
						menus = getContextMenus();
					} catch {
						menus = null;
					}
					// No menu service: the native menu is all that is left, which is the
					// stock behavior and not a regression.
					if (menus === null || typeof menus.open !== "function") return;

					var line = lineFromHref(href);
					event.preventDefault();
					event.stopPropagation();
					menus.open(
						{ kind: "file", value: { sessionId: sessionId, path: path, ...(line === undefined ? {} : { line: line }) } },
						{ x: event.clientX ?? 0, y: event.clientY ?? 0 },
					);
				} catch {
					/* A gesture that cannot be claimed must never break the page. */
				}
			}

			doc.addEventListener("contextmenu", onContextMenu, true);
			return function () {
				try {
					doc.removeEventListener("contextmenu", onContextMenu, true);
				} catch {
					/* ignore */
				}
			};
		}

		/**
		 * Bind DSH's context-menu service through a scoped injection.
		 * @param {object} ctx - client plugin context.
		 * @param {{ current: { open: Function } | null }} slot - holder read by the gesture handler.
		 * @returns {void}
		 */
		function installContextMenuService(ctx, slot) {
			try {
				if (typeof ctx.inject !== "function") return;
				ctx.inject(["contextMenus"], function (scope) {
					var menus = null;
					try {
						menus = typeof scope.get === "function" ? scope.get("contextMenus") : scope.contextMenus;
					} catch {
						menus = null;
					}
					if (menus === null || menus === undefined || typeof menus.open !== "function") return;
					slot.current = menus;
				});
			} catch {
				/* Without the service the native menu stays in force. */
			}
		}

		/**
		 * Map one Host failure onto localized copy.
		 *
		 * The Host reports the reason as a stable code, so the message can say what
		 * actually happened instead of a single shrug. `gateway/cancelled` maps to
		 * null: the user cancelled, and complaining about their own cancellation is
		 * noise.
		 * @param {unknown} error - the `ok: false` branch of a RemoteResult.
		 * @returns {string | null} the copy key to show, or null for silence.
		 */
		function failureKeyOf(error) {
			var code = null;
			if (error !== null && typeof error === "object" && typeof error.code === "string") code = error.code;
			switch (code) {
				case "workspace-file/not-found":
					return "linkOpenNotFound";
				case "workspace-file/outside-workspace":
					return "linkOpenOutside";
				case "gateway/bad-request":
					return "linkOpenNoAccess";
				case "gateway/cancelled":
					return null;
				default:
					return "linkOpenFailed";
			}
		}

		/**
		 * Announce one refused local-file gesture.
		 *
		 * A silently swallowed gesture is the worst outcome: the Host refused for a
		 * real reason, and only a console line said so. DSH's own menu service
		 * carries a toast channel that outlives the panel, so use it, and fall back
		 * to the console when the service is absent.
		 * @param {{ current: { notify?: Function } | null }} slot - the bound menu service, if any.
		 * @param {(key: string) => string} t - localized copy.
		 * @param {string} failedPath - the path the Host refused.
		 * @param {unknown} [error] - the Host's structured failure, when it has one.
		 * @returns {void}
		 */
		function reportLinkFailure(slot, t, failedPath, error) {
			var key = failureKeyOf(error);
			// The user cancelled: silence is the correct response.
			if (key === null) return;
			var message;
			try {
				message = t(key);
			} catch {
				message = FALLBACK[key] ?? FALLBACK.linkOpenFailed;
			}
			var text = typeof failedPath === "string" && failedPath !== ""
				? message + "  " + failedPath
				: message;
			var menus = null;
			try {
				menus = slot === null || slot === undefined ? null : slot.current;
			} catch {
				menus = null;
			}
			if (menus !== null && menus !== undefined && typeof menus.notify === "function") {
				try {
					menus.notify(text);
					return;
				} catch {
					/* fall through to the console */
				}
			}
			try {
				console.warn("[workbench-plus] " + text);
			} catch {
				/* ignore */
			}
		}

		/**
		 * Bind one nested Remote namespace across DSH releases.
		 *
		 * DSH 0.4 renamed Cordis associated-service keys from `remote.<name>` to
		 * `remote:<name>`. The old spelling is only a transition alias on 0.4 and
		 * 0.2.x/0.3.x know nothing about the colon key, so both are registered and
		 * the first callback to arrive wins. The namespace object itself is still
		 * read through the dotted property (`scope.remote.<name>`).
		 * @param {object} ctx - client plugin context.
		 * @param {string} namespace - nested Remote namespace, e.g. `desktopFiles`.
		 * @param {(scope: object) => void} callback - binding for the namespace.
		 * @returns {void}
		 */
		function injectRemoteNamespace(ctx, namespace, callback) {
			if (typeof ctx.inject !== "function") return;
			var bound = false;
			var bind = function (scope) {
				if (bound) return;
				bound = true;
				callback(scope);
			};
			ctx.inject(["remote", "remote:" + namespace], bind);
			ctx.inject(["remote", "remote." + namespace], bind);
		}

		/**
		 * Bind the Host opener through the Session Remote, or the desktop Remote.
		 *
		 * DSH 0.3 removed `session.openWorkspacePath`; the replacement is
		 * `remote.desktopFiles.open({ path })`, which verifies the path against the
		 * Host filesystem and hands it to the OS itself. The old call is still
		 * tried first so a 0.2.x host keeps working: both answer the same
		 * `{ ok, error }` shape, so the click handler does not care which one ran.
		 * On 0.4 the Remote carrier wraps the Host's `{ opened: true }` in the same
		 * `RemoteResult` envelope, so `ok` is still the success flag.
		 *
		 * `remote.session` and `remote.desktopFiles` are nested namespaces: touching
		 * either property without the scoped injection throws, so each is bound in
		 * its own `ctx.inject`.
		 * @param {object} ctx - client plugin context.
		 * @param {{ current: ((path: string) => Promise<object>) | null }} slot - holder read by the click handler.
		 * @returns {void}
		 */
		function installHostPathOpener(ctx, slot) {
			try {
				injectRemoteNamespace(ctx, "desktopFiles", function (scope) {
					var desktop = null;
					try {
						desktop = typeof scope.remote === "object" && scope.remote !== null ? scope.remote.desktopFiles : null;
					} catch {
						desktop = null;
					}
					if (desktop === null || typeof desktop.open !== "function") return;
					slot.current = function (path) {
						// The Remote face may answer synchronously, return a promise, or throw
						// before either: one shape for the caller, always a promise.
						//
						// `action` is deliberately omitted. Its only legal value is
						// `'reveal'`; omitting it means "the default application", which is
						// what a left click means. Sending `action: 'open'` looked right and
						// was rejected by the gateway's argument check, which surfaces as a
						// generic "the host could not open this path".
						var pending;
						try {
							pending = Promise.resolve(desktop.open({ path: path }));
						} catch (error) {
							return Promise.resolve({ ok: false, error: error });
						}
						return pending.then(function (result) {
							return result;
						}, function (error) {
							// A carrier rejection is a failure like any other; hand its
							// code on so the message can still be specific.
							return { ok: false, error: error };
						});
					};
				});
			} catch {
				/* Without the Remote the link keeps its stock behavior. */
			}
		}

		/**
		 * Bind the 0.2.x opener as the fallback.
		 *
		 * `session.openWorkspacePath` is what `dsh.desktopFiles` replaced, but the
		 * two live on different namespaces and a host may have exactly one of
		 * them. Whichever answers first wins; the 0.3 face is bound by
		 * {@link installHostPathOpener} and only fills an empty slot.
		 * @param {object} ctx - client plugin context.
		 * @param {{ current: ((path: string) => Promise<object>) | null }} slot - holder read by the click handler.
		 * @returns {void}
		 */
		function installLegacyHostPathOpener(ctx, slot) {
			try {
				if (slot.current !== null) return;
				injectRemoteNamespace(ctx, "session", function (scope) {
					var session = null;
					try {
						session = typeof scope.remote === "object" && scope.remote !== null ? scope.remote.session : null;
					} catch {
						session = null;
					}
					if (session === null || typeof session.openWorkspacePath !== "function") return;
					if (slot.current !== null) return;
					slot.current = function (path) {
						var pending;
						try {
							pending = Promise.resolve(session.openWorkspacePath({ path: path }));
						} catch (error) {
							return Promise.resolve({ ok: false, error: error });
						}
						return pending.then(function (result) {
							return result;
						}, function (error) {
							return { ok: false, error: error };
						});
					};
				});
			} catch {
				/* Without the legacy Remote the newer face, if any, is already bound. */
			}
		}

		/**
		 * Bind the sidebar preview through the first-party navigation service.
		 *
		 * `sidebarRight` is provided by the sidebar-right package with
		 * `ctx.reflect.provide`, and that package is itself loaded as a client
		 * dependency of ui-chat — so it may not exist yet when this plugin's
		 * `apply` runs. Resolving lazily at click time is what makes the lookup
		 * order-independent; capturing the service once here would freeze a null.
		 *
		 * `openResource` is synchronous and throws when no tab type claims the
		 * address or the column is unmounted — the two cases where the OS should
		 * take the file instead. The flag tells the caller which happened.
		 *
		 * Every outcome that sends the click to the OS is reported through the
		 * `notify` seat, because "it still opens Notepad" is otherwise
		 * indistinguishable from the service never resolving: the user has no
		 * console to read and the plugin has no other visible channel.
		 * @param {object} ctx - client plugin context.
		 * @param {{ current: ((sessionId: string, path: string) => boolean) | null }} slot - holder read by the click handler.
		 * @param {{ current: { notify?: Function } | null }} [menusSlot] - menu service used to surface the reason.
		 * @returns {void}
		 */
		function installSidebarPreviewOpener(ctx, slot, menusSlot) {
			var explain = function (reason) {
				try {
					if (menusSlot === undefined || menusSlot === null) return;
					var menus = menusSlot.current;
					if (menus === null || menus === undefined || typeof menus.notify !== "function") return;
					menus.notify(reason);
				} catch {
					/* A missing toast must not affect the click. */
				}
			};
			try {
				if (typeof ctx.get !== "function") return;
				slot.current = function (sessionId, path, line) {
					var service = null;
					try {
						service = ctx.get("sidebarRight");
					} catch (error) {
						service = null;
						explain("[workbench-plus] 侧栏服务读取失败，已用系统程序打开：" + String(error && error.message ? error.message : error));
					}
					if (service === null || service === undefined || typeof service.openResource !== "function") {
						explain("[workbench-plus] 拿不到侧栏服务（sidebarRight），已用系统程序打开");
						return false;
					}
					var address = fileResourceAddress(sessionId, path);
					if (address === null) {
						explain("[workbench-plus] 无法为这个路径构造侧栏地址，已用系统程序打开");
						return false;
					}
					// A line anchor is navigation, not identity: the same file opened
					// twice with different anchors is one tab told to scroll twice.
					var options = typeof line === "number" && Number.isSafeInteger(line) && line >= 1
						? { params: { line: line } }
						: undefined;
					try {
						service.openResource(address, options);
						return true;
					} catch (error) {
						// No tab type claims it, or no surface is mounted: let the OS
						// have the click rather than swallowing it.
						explain("[workbench-plus] 侧栏拒绝了这个文件，已用系统程序打开：" + String(error && error.message ? error.message : error));
						return false;
					}
				};
			} catch {
				/* Without the service every file keeps going to the OS. */
			}
		}

		/**
		 * Pre-check one path through the Session's workspace files.
		 *
		 * `session.openWorkspacePath` trusts `explorer.exe`'s exit code, and that
		 * process opens the Documents folder instead of failing when the target is
		 * missing. A stat first is what turns "something opened, wrongly" into
		 * "nothing opened, and the reason is named". It needs a Session, so a link
		 * that names none keeps the opener's own behaviour.
		 * @param {object} ctx - client plugin context.
		 * @param {{ current: ((sessionId: string, path: string) => Promise<object>) | null }} slot - holder read by the click handler.
		 * @returns {void}
		 */
		function installPathVerifier(ctx, slot) {
			try {
				injectRemoteNamespace(ctx, "workspaceFiles", function (scope) {
					var files = null;
					try {
						files = typeof scope.remote === "object" && scope.remote !== null ? scope.remote.workspaceFiles : null;
					} catch {
						files = null;
					}
					if (files === null || typeof files.stat !== "function") return;
					/**
					 * Normalize one call to the carrier's `RemoteResult` shape.
					 * @param {() => unknown} invoke - performs the Remote call.
					 * @returns {Promise<object>} success or failure envelope, never a rejection.
					 */
					var settle = function (invoke) {
						try {
							return Promise.resolve(invoke()).then(function (result) {
								return result;
							}, function (error) {
								return { ok: false, error: error };
							});
						} catch (error) {
							return Promise.resolve({ ok: false, error: error });
						}
					};
					/**
					 * Whether a failed stat looks like the old host rejecting the
					 * location object itself rather than judging the file. DSH 0.3
					 * read `path` as a string; given an object it throws inside the
					 * host, which the gateway reports as `gateway/internal` (an
					 * argument-schema refusal is `gateway/bad-request`).
					 * @param {object} result - failed RemoteResult.
					 * @returns {boolean} true when the legacy string call should be tried.
					 */
					var shapeRejected = function (result) {
						if (result === null || typeof result !== "object" || result.ok !== false) return false;
						var error = result.error;
						if (error === null || error === undefined) return false;
						var code = typeof error === "object" ? error.code : undefined;
						if (code === "gateway/bad-request" || code === "gateway/internal") return true;
						var name = typeof error === "object" ? error.name : undefined;
						return name === "TypeError";
					};
					slot.current = function (sessionId, path) {
						// DSH 0.4 changed stat to (sessionId, WorkspaceLocation, signal)
						// where the location is `{ path, hostId? }` with an absolute
						// path. Ask in the new shape first so 0.4 answers in one call,
						// and retry the 0.2/0.3 string shape only when the call was
						// rejected as malformed. A genuine `workspace-file/not-found`
						// verdict is never hidden by a second attempt.
						return settle(function () {
							return files.stat(sessionId, { path: path });
						}).then(function (result) {
							if (!shapeRejected(result)) return result;
							return settle(function () {
								return files.stat(sessionId, path);
							});
						});
					};
				});
			} catch {
				/* Without the verifier the opener's own verdict stands. */
			}
		}

		// ── Session status bar: derivation ─────────────────────────────────────
		//
		// The sidebar list shows one status dot per session, inside its workspace
		// group. That is enough while a group is expanded and the row is on
		// screen; it is not enough to answer "is anything waiting for me?" across
		// a dozen folders, most of them folded. The bar below the navigation
		// answers exactly that question: it counts the sessions that need a human
		// and lists them on click, across every workspace.
		//
		// Nothing here invents status. It reads the same three facts the stock
		// list reads — `running`, `pendingInteraction`, and `completionUnread` —
		// and follows the stock precedence, so a session can never look idle in
		// the bar while its own row shows a dot.

		/** Pending-interaction kinds a Session can be waiting on, strongest first. */
		var PENDING_KINDS = ["approval", "plan-review", "question"];

		/** Bar dimensions that would otherwise be magic numbers in the view. */
		var BAR_MIN_WIDTH = 200;
		var BAR_MAX_WIDTH = 360;

		/**
		 * Classify one session's pending interaction.
		 *
		 * The Remote publishes the interaction as an object carrying `kind`; a
		 * bare string is accepted too so a flattened carrier still classifies.
		 * @param {unknown} pending - `status.pendingInteraction`.
		 * @returns {string | null} one of PENDING_KINDS, or null when nothing is pending.
		 */
		function pendingKindOf(pending) {
			if (pending === null || pending === undefined) return null;
			var kind = typeof pending === "string" ? pending : (typeof pending === "object" ? pending.kind : null);
			return typeof kind === "string" && PENDING_KINDS.indexOf(kind) !== -1 ? kind : null;
		}

		/**
		 * Decide one session's bar status.
		 *
		 * Precedence matches the stock list: a pending interaction outranks live
		 * activity, live activity outranks the finished-but-unviewed reminder, and
		 * a failed completion is an error instead of a green done.
		 * @param {object} summary - session list summary (`running`, `updatedAt`, `blank`).
		 * @param {object | undefined} status - `sessionStatus` entry for this session.
		 * @param {number} subagents - running direct children.
		 * @returns {{ dot: string, awaiting: boolean, running: boolean, unread: boolean, failed: boolean }} the row status.
		 */
		function classifySession(summary, status, subagents) {
			var kind = pendingKindOf(status === undefined || status === null ? undefined : status.pendingInteraction);
			var running = status !== null && status !== undefined && status.running !== undefined
				? status.running === true
				: Boolean(summary && summary.running);
			// Host `completionUnread` is the single source of "finished, not
			// read": it already folds in read marks made from the stock sidebar
			// and the stock context menu. A failed completion is shown as an
			// error instead of a green done, and replaces the unread bucket so a
			// failed session is never counted twice.
			var failed = status !== null && status !== undefined && status.completionFailed === true;
			var completed = Boolean(status !== null && status !== undefined && status.completionUnread === true) || failed;
			var unread = completed && !failed;
			var dot = "idle";
			if (kind !== null) dot = "warning";
			else if (running === true) dot = "ongoing";
			else if (subagents > 0) dot = "ongoing";
			else if (failed) dot = "error";
			else if (unread) dot = "done";
			return {
				dot: dot,
				awaiting: kind !== null,
				running: running === true || subagents > 0,
				unread: unread,
				failed: failed,
			};
		}

		/**
		 * Count running direct children of one session.
		 * @param {object} list - session list snapshot.
		 * @param {string} sessionId - parent session id.
		 * @param {Map<string, object>} [statuses] - per-session status entries.
		 * @returns {number} running direct children.
		 */
		function runningChildCount(list, sessionId, statuses) {
			if (list === null || list === undefined || typeof list !== "object") return 0;
			if (typeof sessionId !== "string" || sessionId === "") return 0;
			var byId = list.byId || {};
			var statusMap = statuses instanceof Map ? statuses : null;
			var runningOf = function (childId) {
				if (statusMap !== null) {
					var status = statusMap.get(childId);
					if (status !== null && status !== undefined && status.running !== undefined && status.running !== null) {
						return status.running === true;
					}
				}
				var row = byId[childId];
				return row !== null && row !== undefined && row.running === true;
			};
			// Mirror the stock sidebar: the subagent catalog is the authoritative
			// list of direct children, and each child's own status entry decides
			// whether it is running (the row's `running` flag is only a fallback).
			var projections = list.projectionsBySession && list.projectionsBySession[sessionId];
			var catalog = projections && projections.values && projections.values.subagentCatalog;
			if (Array.isArray(catalog)) {
				var running = 0;
				for (var child of catalog) {
					if (child === null || typeof child !== "object") continue;
					if (typeof child.id === "string" && runningOf(child.id)) running += 1;
				}
				return running;
			}
			// Older snapshots carry no catalog: client rows spell the parent as
			// `parentId` (not the Host field name `parentSessionId`).
			var total = 0;
			for (var id of Array.isArray(list.ids) ? list.ids : []) {
				var row = byId[id];
				if (row === null || row === undefined) continue;
				if (row.parentId !== sessionId) continue;
				if (runningOf(id)) total += 1;
			}
			return total;
		}

		/**
		 * Derive the counts and the grouped rows the bar displays.
		 *
		 * Archived sessions, blank drafts, and subagent children are left out, so
		 * the numbers describe the sessions the stock list would actually open.
		 * @param {object} input - `{ list, workspaces, statuses, settings, now }`.
		 * @returns {{ counts: object, groups: Array<object>, total: number, currentId: string | null }} derived view.
		 */
		function deriveStatusView(input) {
			var list = input.list || {};
			var workspaces = input.workspaces || {};
			var statuses = input.statuses instanceof Map ? input.statuses : new Map();
			var settings = normalizeStatusBar(input.settings);
			var now = Number(input.now) || 0;
			var byId = list.byId || {};
			var ids = list.ids || [];

			var archived = new Set(workspaces.archivedSessionIds || []);
			var currentId = null;
			for (var id of ids) {
				var summary = byId[id];
				if (summary !== null && summary !== undefined && summary.retainedBy && (summary.retainedBy.mainView || 0) > 0) {
					currentId = id;
					break;
				}
			}

			var midnight = (function () {
				var date = new Date(now);
				date.setHours(0, 0, 0, 0);
				return date.getTime();
			})();

			var rows = new Map();
			var ordinary = [];
			for (var sessionId of ids) {
				var row = byId[sessionId];
				if (row === null || row === undefined) continue;
				// A blank draft only counts while it is the open one.
				if (row.blank === true && sessionId !== currentId) continue;
				if (archived.has(sessionId)) continue;
				if (row.origin === "subagent") continue;
				var status = statuses.get(sessionId);
				var children = runningChildCount(list, sessionId, statuses);
				var verdict = classifySession(row, status, children);
				var title = "";
				if (typeof row.title === "string" && row.title !== "") title = row.title;
				else if (typeof row.displayTitle === "string" && row.displayTitle !== "" && row.displayTitle !== sessionId) title = row.displayTitle;
				var built = {
					id: sessionId,
					title: title,
					blank: row.blank === true,
					updatedAt: Number(row.updatedAt) || 0,
					current: sessionId === currentId,
					today: (Number(row.updatedAt) || 0) >= midnight,
					dot: verdict.dot,
					awaiting: verdict.awaiting,
					running: verdict.running,
					unread: verdict.unread,
					failed: verdict.failed,
					pendingKind: pendingKindOf(status === undefined || status === null ? undefined : status.pendingInteraction),
				};
				rows.set(sessionId, built);
				ordinary.push(built);
			}

			var countOf = function (predicate) {
				var total = 0;
				for (var candidate of ordinary) if (predicate(candidate)) total += 1;
				return total;
			};

			var counts = {
				awaiting: countOf(function (row) { return row.awaiting; }),
				failed: countOf(function (row) { return row.failed; }),
				unread: countOf(function (row) { return row.unread; }),
				running: countOf(function (row) { return row.running; }),
				today: countOf(function (row) { return row.today; }),
			};
			// The rail badge counts sessions, not chips: a session that is both
			// waiting and running (or unread and running) is one session.
			counts.attention = countOf(function (row) {
				return row.awaiting || row.failed || row.unread || row.running;
			});

			return {
				counts: counts,
				groups: groupRows(workspaces, rows, ordinary, settings),
				total: ordinary.length,
				currentId: currentId,
			};
		}

		/**
		 * Bucket the derived rows by workspace, preserving workspace order.
		 * @param {object} workspaces - workspace snapshot.
		 * @param {Map<string, object>} rows - derived rows by session id.
		 * @param {Array<object>} ordinary - every derived row.
		 * @param {object} settings - normalized bar settings.
		 * @returns {Array<{ key: string, title: string, rows: Array<object> }>} groups with content only.
		 */
		function groupRows(workspaces, rows, ordinary, settings) {
			var groups = [];
			var claimed = new Set();
			for (var workspace of workspaces.items || []) {
				var members = [];
				for (var sessionId of workspace.sessionIds || []) {
					claimed.add(sessionId);
					var row = rows.get(sessionId);
					if (row !== undefined) members.push(row);
				}
				if (members.length === 0) continue;
				members.sort(function (left, right) { return (right.updatedAt || 0) - (left.updatedAt || 0); });
				groups.push({
					key: workspace.workspaceId,
					title: workspaceTitle(workspace),
					rows: members,
				});
			}
			var stray = [];
			for (var candidate of ordinary) {
				if (!claimed.has(candidate.id)) stray.push(candidate);
			}
			if (stray.length > 0) {
				stray.sort(function (left, right) { return (right.updatedAt || 0) - (left.updatedAt || 0); });
				groups.push({ key: "__ungrouped__", title: "", rows: stray });
			}
			return groups;
		}

		/**
		 * Pick a display title for one workspace group.
		 * @param {object} workspace - workspace entry.
		 * @returns {string} trimmed title, directory basename, or empty.
		 */
		function workspaceTitle(workspace) {
			var title = typeof workspace.title === "string" ? workspace.title.trim() : "";
			if (title !== "") return title;
			var path = typeof workspace.path === "string" ? workspace.path : "";
			var parts = path.split(/[\\/]/).filter(function (part) { return part !== ""; });
			return parts.length === 0 ? "" : parts[parts.length - 1];
		}

		/**
		 * Whether one chip has anything to show, honouring its own switch.
		 *
		 * `hideZero` is part of the interaction contract, not a user setting: a
		 * chip with a zero count would otherwise add a permanent, meaningless row
		 * of labels to the sidebar foot.
		 * @param {string} key - chip key.
		 * @param {object} counts - derived counts.
		 * @param {object} settings - normalized bar settings.
		 * @returns {boolean} true when the chip should render.
		 */
		function chipVisible(key, counts, settings) {
			var normalized = normalizeStatusBar(settings);
			if (normalized.enabled !== true) return false;
			if (normalized[key] !== true) return false;
			return (Number(counts[key]) || 0) > 0;
		}

		/**
		 * Total sessions asking for attention, for the collapsed-rail badge.
		 * @param {object} counts - derived counts.
		 * @returns {number} combined figure (deduplicated when the counts came from deriveStatusView).
		 */
		function attentionTotal(counts) {
			if (counts === null || counts === undefined || typeof counts !== "object") return 0;
			// A derived counts object carries its deduplicated total; a hand-built
			// counts object has no session identities, so fall back to the sum.
			if (typeof counts.attention === "number" && Number.isFinite(counts.attention)) return counts.attention;
			return (Number(counts.awaiting) || 0)
				+ (Number(counts.failed) || 0)
				+ (Number(counts.unread) || 0)
				+ (Number(counts.running) || 0);
		}

		// ── Preview data ──────────────────────────────────────────────────────
		//
		// The bar is deliberately invisible when nothing needs a human, which also
		// means a fresh install looks exactly like a broken install. The preview
		// (switched on from Settings) drives the same render path from a sample
		// snapshot, so both the bar and its popover can be judged before a real
		// alert exists. It never touches the host: the sample lives in this
		// module and is discarded the moment the switch goes back off.

		/** Markers carried by every synthetic row, so the view can label them. */
		var PREVIEW_PREFIX = "wbp-preview-";

		/**
		 * Whether an id belongs to the sample snapshot rather than a real session.
		 * @param {unknown} id - candidate session id.
		 * @returns {boolean} true for a synthetic id.
		 */
		function isPreviewId(id) {
			return typeof id === "string" && id.indexOf(PREVIEW_PREFIX) === 0;
		}

		/**
		 * Whether the live data now carries something a human should see.
		 *
		 * Sample data exists to be looked at while nothing is happening. The
		 * moment a real session starts waiting, finishing, or running, the bar
		 * must stop showing fiction: a preview that hides real work is worse
		 * than no plugin at all.
		 *
		 * `today` is deliberately excluded — it counts every session touched
		 * since midnight, so it is almost always non-zero and would end every
		 * preview immediately.
		 * @param {object} counts - derived live counts.
		 * @returns {boolean} true when real attention exists.
		 */
		function hasRealAttention(counts) {
			if (counts === null || counts === undefined || typeof counts !== "object") return false;
			return attentionTotal(counts) > 0;
		}

		/**
		 * Build one synthetic session summary.
		 * @param {string} id - synthetic id.
		 * @param {string} title - display title.
		 * @param {number} updatedAt - epoch ms.
		 * @param {object} [extra] - field overrides.
		 * @returns {object} a summary shaped like the host's.
		 */
		function previewSummary(id, title, updatedAt, extra) {
			return {
				id: id,
				title: title,
				blank: false,
				running: false,
				updatedAt: updatedAt,
				retainedBy: { mainView: 0 },
				...(extra || {}),
			};
		}

		/**
		 * Build the sample snapshot the preview renders.
		 *
		 * Real workspaces title these rows when there are any, so the preview reads
		 * like this machine's own sidebar instead of a screenshot; without
		 * workspaces it falls back to generic group names.
		 * @param {object} list - live session list (used only for workspace names).
		 * @param {object} workspaces - live workspace snapshot (used only for names).
		 * @param {number} now - current epoch ms.
		 * @returns {{ list: object, workspaces: object, statuses: Map<string, object> }} sample snapshot.
		 */
		function buildPreviewSnapshot(list, workspaces, now) {
			var minute = 60000;
			var stamp = Number(now) || Date.now();
			var titles = [];
			for (var workspace of (workspaces && workspaces.items) || []) {
				var name = workspaceTitle(workspace);
				if (name !== "") titles.push(name);
				if (titles.length >= 3) break;
			}
			var groupName = function (index) {
				return titles[index] !== undefined ? titles[index] : "";
			};

			var rows = [
				previewSummary(PREVIEW_PREFIX + "waiting-1", "示例：等你确认这一个", stamp - 2 * minute),
				previewSummary(PREVIEW_PREFIX + "waiting-2", "示例：还有一个待批准", stamp - 9 * minute),
				previewSummary(PREVIEW_PREFIX + "unread-1", "示例：跑完了但还没看", stamp - 35 * minute),
				previewSummary(PREVIEW_PREFIX + "unread-2", "示例：后台又更新了一次", stamp - 3 * 60 * minute),
				previewSummary(PREVIEW_PREFIX + "running-1", "示例：正在执行", stamp - minute),
			];
			var statuses = new Map([
				[PREVIEW_PREFIX + "waiting-1", { running: false, completionUnread: false, pendingInteraction: { kind: "question" } }],
				[PREVIEW_PREFIX + "waiting-2", { running: false, completionUnread: false, pendingInteraction: { kind: "approval" } }],
				[PREVIEW_PREFIX + "unread-1", { running: false, completionUnread: true, pendingInteraction: undefined }],
				[PREVIEW_PREFIX + "unread-2", { running: false, completionUnread: true, pendingInteraction: undefined }],
				[PREVIEW_PREFIX + "running-1", { running: true, completionUnread: false, pendingInteraction: undefined }],
			]);

			var byId = {};
			for (var row of rows) byId[row.id] = row;

			// Two groups keep the popover's grouping visible; the second one takes a
			// real workspace name when this machine has one to offer.
			var first = groupName(0);
			var second = groupName(1);
			var items = [
				{
					workspaceId: PREVIEW_PREFIX + "ws-1",
					title: first === "" ? "示例工作区 · 一" : first,
					sessionIds: [PREVIEW_PREFIX + "waiting-1", PREVIEW_PREFIX + "unread-1", PREVIEW_PREFIX + "running-1"],
				},
				{
					workspaceId: PREVIEW_PREFIX + "ws-2",
					title: second === "" ? "示例工作区 · 二" : second,
					sessionIds: [PREVIEW_PREFIX + "waiting-2", PREVIEW_PREFIX + "unread-2"],
				},
			];

			return {
				list: { ids: rows.map(function (entry) { return entry.id; }), byId: byId, phase: "ready" },
				workspaces: { items: items, archivedSessionIds: [] },
				statuses: statuses,
			};
		}

		/**
		 * Choose the strongest tone across the visible chips.
		 *
		 * The bar paints itself with this one colour instead of four, so a glance
		 * answers "does anything need me, and how badly" before any label is read.
		 * @param {object} counts - derived counts.
		 * @param {object} settings - normalized bar settings.
		 * @returns {'awaiting' | 'failed' | 'unread' | 'running' | 'today' | null} tone, or null when nothing shows.
		 */
		function barTone(counts, settings) {
			if (chipVisible("awaiting", counts, settings)) return "awaiting";
			if (chipVisible("failed", counts, settings)) return "failed";
			if (chipVisible("unread", counts, settings)) return "unread";
			if (chipVisible("running", counts, settings)) return "running";
			if (chipVisible("today", counts, settings)) return "today";
			return null;
		}

		/**
		 * Keep the popover inside the window.
		 *
		 * The sidebar container clips absolutely positioned children, so the
		 * popover is fixed-positioned; that makes the window the only clip, and
		 * both edges have to be clamped against it.
		 * @param {{ left: number, top: number, width: number, height: number }} rect - anchor box.
		 * @param {number} viewportWidth - window width.
		 * @param {number} viewportHeight - window height.
		 * @returns {{ left: number, bottom: number, width: number }} clamped placement.
		 */
		function placeBarPopover(rect, viewportWidth, viewportHeight) {
			var width = Math.round(Math.min(BAR_MAX_WIDTH, Math.max(BAR_MIN_WIDTH, viewportWidth - 16)));
			var left = Math.round(rect.left);
			var limit = Math.max(8, viewportWidth - width - 8);
			if (left > limit) left = limit;
			if (left < 8) left = 8;
			var bottom = Math.round(viewportHeight - rect.top + 8);
			if (!Number.isFinite(bottom) || bottom < 0) bottom = 8;
			return { left: left, bottom: bottom, width: width };
		}

		/**
		 * Compare two popover placements with the equality React should use.
		 *
		 * While the popover is open the anchor is followed every animation frame.
		 * Returning the previous object when the numbers did not move keeps that
		 * follower from re-rendering the whole bar 60 times a second.
		 * @param {{ left: number, bottom: number, width: number } | null} previous - last committed placement.
		 * @param {{ left: number, bottom: number, width: number }} next - freshly measured placement.
		 * @returns {boolean} true when three visible numbers are identical.
		 */
		function samePopoverPlacement(previous, next) {
			if (previous === next) return true;
			if (previous === null || previous === undefined || next === null || next === undefined) return false;
			return previous.left === next.left && previous.bottom === next.bottom && previous.width === next.width;
		}

		/**
		 * Read the popover placement from the bar / rail anchor right now.
		 *
		 * `anchor` is the current `.wbp-bar` or `.wbp-rail` node (the React ref
		 * may already point at a different element after the sidebar switches
		 * between wide and collapsed). `view` is a window-like object.
		 * @param {{ getBoundingClientRect?: () => { left: number, top: number } } | null} anchor - current anchor node.
		 * @param {{ innerWidth?: number, innerHeight?: number } | null} view - window-like viewport.
		 * @returns {{ left: number, bottom: number, width: number }} clamped placement.
		 */
		function barPopoverPlacement(anchor, view) {
			var rect = anchor !== null && anchor !== undefined && typeof anchor.getBoundingClientRect === "function"
				? anchor.getBoundingClientRect()
				: { left: 24, top: 0 };
			var width = view !== null && view !== undefined && Number.isFinite(view.innerWidth) ? view.innerWidth : 1280;
			var height = view !== null && view !== undefined && Number.isFinite(view.innerHeight) ? view.innerHeight : 800;
			return placeBarPopover(rect, width, height);
		}

		/**
		 * Whether the popover should exist for the current state.
		 *
		 * The open filter can vanish because its count dropped to zero, because
		 * the Switch for that chip was turned off in Settings, or because the
		 * whole bar was disabled. The first-party list is rebuilt on every
		 * snapshot update, so the popover has to follow the chips rather than
		 * keep a stale filter alive.
		 * @param {boolean} open - whether the user asked for the popover.
		 * @param {boolean} enabled - whether the bar itself is enabled.
		 * @param {{ key: string }[]} visible - chips currently rendered.
		 * @param {string} mode - open chip key.
		 * @returns {boolean} true only while the open filter still has a chip.
		 */
		function popoverShouldShow(open, enabled, visible, mode) {
			if (open !== true || enabled !== true) return false;
			if (!Array.isArray(visible)) return false;
			for (var chip of visible) {
				if (chip !== null && chip !== undefined && chip.key === mode) return true;
			}
			return false;
		}

		/**
		 * Keep a popover's fixed placement glued to its anchor while it is open.
		 *
		 * A window resize, a sidebar width drag, an expand / collapse transition
		 * or a sibling footer plugin appearing can all move the anchor without
		 * the component re-rendering. Reading the rect and the viewport through a
		 * requestAnimationFrame loop catches every one of them (including CSS
		 * transitions, which emit no single final event); the window `resize`
		 * listener is a fallback for hosts without rAF. Only changed numbers are
		 * committed. The returned function stops the loop and removes listeners.
		 * @param {{ current: any }} anchorRef - React ref to the bar / rail node.
		 * @param {(updater: (previous: any) => any) => void} setPlacement - React state setter for the placement.
		 * @param {object | null} [view] - window-like object (injectable for tests).
		 * @returns {() => void} cleanup.
		 */
		function installPopoverPlacementFollower(anchorRef, setPlacement, view) {
			var win = view === undefined ? (typeof window !== "undefined" ? window : null) : view;
			if (win === null || win === undefined) return function () {};
			var stopped = false;
			var frame = null;
			var raf = typeof win.requestAnimationFrame === "function" ? win.requestAnimationFrame.bind(win) : null;
			var caf = typeof win.cancelAnimationFrame === "function" ? win.cancelAnimationFrame.bind(win) : null;
			var listen = typeof win.addEventListener === "function";
			var unlisten = typeof win.removeEventListener === "function";
			function sync() {
				if (stopped) return;
				var anchor = anchorRef !== null && anchorRef !== undefined ? anchorRef.current : null;
				var next = barPopoverPlacement(anchor, win);
				setPlacement(function (previous) {
					return samePopoverPlacement(previous, next) ? previous : next;
				});
			}
			function tick() {
				if (stopped) return;
				sync();
				if (raf !== null) frame = raf(tick);
			}
			sync();
			if (raf !== null) frame = raf(tick);
			if (listen) win.addEventListener("resize", sync);
			return function stop() {
				if (stopped) return;
				stopped = true;
				if (frame !== null && caf !== null) caf(frame);
				if (unlisten) win.removeEventListener("resize", sync);
			};
		}

		/**
		 * Pick where keyboard focus lands when the status popover opens.
		 *
		 * The first session row is the useful destination. An empty result
		 * still focuses the dialog itself (`tabIndex="-1"`), so the keyboard
		 * does not silently fall back to the page behind the popover.
		 * @param {any} popover - `.wbp-pop` node or a test double.
		 * @returns {any | null} a focusable node, or null when none is available.
		 */
		function popoverFocusTarget(popover) {
			if (popover === null || popover === undefined || typeof popover !== "object") return null;
			try {
				var row = typeof popover.querySelector === "function" ? popover.querySelector(".wbp-popRow") : null;
				if (row !== null && row !== undefined && typeof row.focus === "function") return row;
			} catch {
				/* Fall back to the dialog itself. */
			}
			return typeof popover.focus === "function" ? popover : null;
		}

		/**
		 * Move focus into an opened popover.
		 *
		 * The popover is rendered before the chips in DOM order, so without
		 * this a keyboard user who opens a chip with Enter would have to walk
		 * backwards through the page to reach its rows. `preventScroll` keeps
		 * focusing from moving the app behind the fixed popover.
		 * @param {any} popover - `.wbp-pop` node.
		 * @returns {boolean} whether a target was focused.
		 */
		function focusPopoverOnOpen(popover) {
			var target = popoverFocusTarget(popover);
			if (target === null) return false;
			try {
				target.focus({ preventScroll: true });
				return true;
			} catch {
				try {
					target.focus();
					return true;
				} catch {
					return false;
				}
			}
		}

		/**
		 * Put focus back on the button that opened the popover.
		 *
		 * Only a focus that is actually inside the popover is handed back: an
		 * outside click has already moved focus to its own target and must not
		 * be stolen. A disconnected trigger (the count dropped to zero) is no
		 * longer a valid destination.
		 * @param {any} popover - node that is about to be unmounted.
		 * @param {any} trigger - the chip or rail button that opened it.
		 * @param {any} doc - document-like object with `activeElement`.
		 * @returns {boolean} whether focus was restored.
		 */
		function restorePopoverTriggerFocus(popover, trigger, doc) {
			try {
				var active = doc !== null && doc !== undefined ? doc.activeElement : null;
				if (active === null || active === undefined) return false;
				if (
					popover === null
					|| popover === undefined
					|| typeof popover.contains !== "function"
					|| !popover.contains(active)
				) return false;
				if (
					trigger === null
					|| trigger === undefined
					|| trigger.isConnected === false
					|| typeof trigger.focus !== "function"
				) return false;
				trigger.focus();
				return true;
			} catch {
				return false;
			}
		}

		/**
		 * Build the polite live-region sentence for the status bar.
		 *
		 * Only the chips that are actually visible are named, so the
		 * announcement matches the bar rather than every configured dimension.
		 * @param {{ [key: string]: number }} counts - per-chip counts.
		 * @param {Array<{ key: string, labelKey: string }>} visible - rendered chips.
		 * @param {(key: string) => string} t - translator.
		 * @returns {string} the announced summary.
		 */
		function barLiveSummary(counts, visible, t) {
			var parts = [];
			for (var index = 0; index < visible.length; index++) {
				var chip = visible[index];
				var count = Number(counts !== null && counts !== undefined ? counts[chip.key] : 0) || 0;
				parts.push(translate(t, chip.labelKey) + " " + count);
			}
			return translate(t, "barLiveSummary")
				.replace("{summary}", parts.join(translate(t, "barLiveSeparator")));
		}

		/**
		 * Read one Host-backed switch out of a ConfigForm snapshot.
		 *
		 * The schema defaults both fields to true, so an absent field means
		 * true just like the Host readers do. A snapshot that is not ready
		 * carries no trustworthy value and returns null instead.
		 * @param {any} snapshot - ConfigForm snapshot.
		 * @param {string} field - `linkEnabled` / `shellEnabled`.
		 * @returns {boolean | null} effective Host value, or null while unknown.
		 */
		function hostFieldEnabledFromSnapshot(snapshot, field) {
			if (snapshot === null || snapshot === undefined || typeof snapshot !== "object") return null;
			if (snapshot.status !== "ready") return null;
			var value = snapshot.value;
			if (value === null || value === undefined || typeof value !== "object") return null;
			return value[field] !== false;
		}

		/**
		 * Copy key for the line shown under a Host-backed setting.
		 * @param {{ phase?: string, error?: string | null } | null} state - sync state.
		 * @returns {string | null} translation key, or null when no line is needed.
		 */
		function hostSyncCopyKey(state) {
			if (state === null || state === undefined || typeof state !== "object") return null;
			if (state.phase === "loading") return "hostSyncReading";
			if (state.phase === "pending") return "hostSyncPending";
			if (state.phase === "unavailable") return "hostSyncUnavailable";
			if (state.phase === "readonly") return "hostSyncReadOnly";
			if (state.phase === "failed") return state.error === "transport" ? "hostSyncTransport" : "hostSyncRefused";
			return null;
		}

		/**
		 * One line of Host-write feedback for a settings row.
		 *
		 * Failures are alerts and carry the retry action; progress states are
		 * polite status text. Returning null for `ready` keeps the row exactly
		 * as it was before a write needed to explain itself.
		 * @param {Function} t - translator.
		 * @param {object | null} state - `{ phase, error }`.
		 * @param {Function} [onRetry] - retry callback for failed writes.
		 * @returns {object | null} feedback element.
		 */
		function hostSyncFeedback(t, state, onRetry) {
			var key = hostSyncCopyKey(state);
			if (key === null) return null;
			var failed = state.phase === "failed";
			var children = [
				React.createElement("span", { key: "text", className: "wbp-hostSyncText" }, translate(t, key)),
			];
			if (failed && typeof onRetry === "function") {
				children.push(React.createElement("button", {
					key: "retry",
					type: "button",
					className: "wbp-hostRetry",
					onClick: function () { onRetry(); },
				}, translate(t, "hostSyncRetry")));
			}
			return React.createElement("div", {
				className: "wbp-hostSync",
				"data-phase": state.phase,
				role: failed ? "alert" : "status",
			}, children);
		}

		/**
		 * Read Host-sync state from an injected getter, tolerating old callers.
		 * @param {object} props - component props.
		 * @param {string} field - Host config field.
		 * @returns {{ phase: string, error: string | null }} sync state.
		 */
		function readHostSync(props, field) {
			try {
				if (typeof props.getHostSync === "function") {
					var state = props.getHostSync(field);
					if (state !== null && state !== undefined && typeof state === "object" && typeof state.phase === "string") {
						return { phase: state.phase, error: state.error ?? null };
					}
				}
			} catch {
				/* A missing reader must not hide the rest of the settings page. */
			}
			return { phase: "ready", error: null };
		}

		// ── Pure layout helpers ───────────────────────────────────────────────
		/**
		 * Extract the left sidebar track from an inline `grid-template-columns`.
		 * The frame writes `${sidebar}px minmax(...) minmax(...)`.
		 * @param {unknown} value - inline or computed value.
		 * @returns {number | null} pixels, or null when the value is not a plain first track.
		 */
		function parseSidebarTrack(value) {
			var text = typeof value === "string" ? value.trim() : "";
			if (text === "") return null;
			var match = text.match(/^(-?\d+(?:\.\d+)?)px\b/u);
			if (match === null) return null;
			var pixels = Number(match[1]);
			return Number.isFinite(pixels) && pixels >= 0 ? pixels : null;
		}

		/**
		 * The integer bounds for a bottom-panel height.
		 *
		 * The same bounds feed clamping, the ARIA separator range and the
		 * keyboard step, so a screen reader never reports a value the mouse
		 * path could not produce.
		 * @param {number} frameHeight - frame height in pixels.
		 * @returns {{ min: number, max: number }} inclusive integer bounds.
		 */
		function dockHeightBounds(frameHeight) {
			var total = Number.isFinite(frameHeight) && frameHeight > 0 ? frameHeight : 800;
			var min = MIN_HEIGHT;
			var max = Math.round(Math.max(min, Math.min(total - BOTTOM_INSET, total * MAX_HEIGHT_RATIO)));
			return { min: min, max: max };
		}

		/**
		 * Keep the bottom panel between a usable minimum and a sane ceiling.
		 * @param {unknown} value - requested height.
		 * @param {number} frameHeight - frame height in pixels.
		 * @returns {number} clamped integer height.
		 */
		function clampDockHeight(value, frameHeight) {
			var total = Number.isFinite(frameHeight) && frameHeight > 0 ? frameHeight : 800;
			var bounds = dockHeightBounds(total);
			var height = Number(value);
			if (!Number.isFinite(height)) height = total * DEFAULT_HEIGHT_RATIO;
			return Math.round(Math.min(bounds.max, Math.max(bounds.min, height)));
		}

		// ── Dock CSS ──────────────────────────────────────────────────────────
		var DOCK_CSS = [
			// Dock side: the top-strip radio pair that swaps the right sidebar between
			// the native right column and the conversation-bottom dock. DSH exposes no
			// slot for a top-strip control, so this node is inserted beside the
			// pane's own chrome (see ensureDockSideControls). Every selector is
			// namespaced; theme colours ride first-party tokens only.
			".wbp-dock-side {",
			"  display: inline-flex; flex: none; align-items: center; gap: 1px; height: 28px; padding: 1px;",
			"  box-sizing: border-box; border: 1px solid var(--dsw-alias-border-l2);",
			"  border-radius: var(--dsw-radius-sm, 6px); background: var(--dsw-alias-bg-base);",
			"}",
			".wbp-dock-sideBtn {",
			"  position: relative; display: inline-flex; flex: none; align-items: center; justify-content: center;",
			"  width: 24px; height: 24px; padding: 3px; box-sizing: border-box;",
			"  border: 1px solid transparent; border-radius: calc(var(--dsw-radius-sm, 6px) - 1px);",
			"  background: transparent; color: var(--dsw-alias-label-secondary); line-height: 1; cursor: pointer;",
			"}",
			".wbp-dock-sideBtn svg { display: block; flex: none; width: 16px; height: 16px; }",
			".wbp-dock-sideBtn:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }",
			".wbp-dock-sideBtn[aria-checked=\"true\"] {",
			"  border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-state-business-primary);",
			"  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent);",
			"}",
			".wbp-dock-sideBtn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }",
			".wbp-dock-sideBtn::after {",
			"  content: attr(data-wbp-dock-tip); position: absolute; top: calc(100% + 8px); right: -4px; z-index: 100;",
			"  padding: 3px 7px; border-radius: var(--dsw-radius-sm, 6px);",
			"  background: var(--dsw-alias-tooltip-bg); color: var(--dsw-alias-tooltip-label);",
			"  font-size: 13px; font-weight: 500; line-height: 20px; white-space: nowrap;",
			"  pointer-events: none; opacity: 0; visibility: hidden; transform: translateY(-2px);",
			"  transition: opacity .12s ease, transform .12s ease, visibility .12s ease;",
			"}",
			".wbp-dock-sideBtn:hover::after, .wbp-dock-sideBtn:focus-visible::after { opacity: 1; visibility: visible; transform: none; }",
			"@media (prefers-reduced-motion: reduce) { .wbp-dock-sideBtn::after { transition: none; } }",
			// The frame is a CSS grid. Zero the right track, then take the same
			// rightbar column out of the grid and anchor it to the bottom of the
			// conversation column only (right of the left sidebar). The
			// conversation column gets matching bottom padding, so the composer
			// stays above the dock instead of underneath it.
			"@media (min-width: 768px) {",
			"  [data-dsh-dock-position=\"bottom\"]:not([data-rightbar-fullscreen]) {",
			"    grid-template-columns: var(--dsh-dock-sidebar-width, 280px) minmax(0, 1fr) 0px !important;",
			"    --dsh-dock-row: 0px;",
			"  }",
			"  [data-dsh-dock-position=\"bottom\"]:not([data-rightbar-fullscreen]):not([data-rightbar-collapsed]) {",
			"    --dsh-dock-row: var(--dsh-dock-height, 360px);",
			"  }",
			"  [data-dsh-dock-position=\"bottom\"]:not([data-rightbar-fullscreen]) > [data-rightbar-col] {",
			"    position: absolute !important;",
			"    grid-area: auto !important;",
			"    top: auto !important;",
			"    bottom: 0 !important;",
			"    left: var(--dsh-dock-sidebar-width, 280px) !important;",
			"    right: 0 !important;",
			"    width: auto !important;",
			"    height: var(--dsh-dock-row, 0px) !important;",
			"    min-height: 0;",
			"    box-sizing: border-box;",
			"    background: var(--dsw-alias-bg-base);",
			"    border-top: .5px solid var(--dsw-alias-border-l3);",
			"    z-index: 5;",
			"    transition: height var(--ds-transition-duration-slow) var(--ds-ease-in-out);",
			"  }",
			"  [data-dsh-dock-position=\"bottom\"]:not([data-rightbar-fullscreen]) [data-dsh-dock-center-col] {",
			"    box-sizing: border-box !important;",
			"    padding-bottom: var(--dsh-dock-row, 0px) !important;",
			"    transition: padding-bottom var(--ds-transition-duration-slow) var(--ds-ease-in-out);",
			"  }",
			"  [data-dsh-dock-position=\"bottom\"][data-dragging] > [data-rightbar-col],",
			"  [data-dsh-dock-position=\"bottom\"][data-dsh-dock-dragging] > [data-rightbar-col],",
			"  [data-dsh-dock-position=\"bottom\"][data-dragging] [data-dsh-dock-center-col],",
			"  [data-dsh-dock-position=\"bottom\"][data-dsh-dock-dragging] [data-dsh-dock-center-col] { transition: none; }",
			// While the handle is dragged, keep the pointer path free of hover and
			// focus work inside the panel and the conversation column.
			"  [data-dsh-dock-position=\"bottom\"][data-dsh-dock-dragging] [data-sidebar-right-panel],",
			"  [data-dsh-dock-position=\"bottom\"][data-dsh-dock-dragging] [data-dsh-dock-center-col] { pointer-events: none; }",
			"  [data-dsh-dock-position=\"bottom\"][data-dsh-dock-dragging] { cursor: row-resize; }",
			"  [data-dsh-dock-position=\"bottom\"]:not([data-rightbar-fullscreen]) [data-sidebar-right-panel] {",
			"    top: 0; right: 0; bottom: 0; left: 0;",
			"    width: auto !important;",
			"    --dsh-sidebar-width: 0px !important;",
			"  }",
			"  [data-dsh-dock-position=\"bottom\"] [data-side=\"rightbar\"] { display: none !important; }",
			// The stock expand/collapse glyphs are right-edge panels that first-party
			// CSS already flips horizontally. Rotating that flipped glyph 90deg
			// clockwise puts the divider at the bottom, so bottom mode reuses DSH's
			// own icon instead of redrawing it (style stays identical by design).
			"  [data-dsh-dock-position=\"bottom\"] [data-sidebar-right-expand] svg,",
			"  [data-dsh-dock-position=\"bottom\"] [data-sidebar-right-toggle] svg { transform: rotate(90deg) scaleX(-1); }",
			// The guide is a vertically centered column inside a non-scrolling body.
			// In a short bottom dock its cards would be clipped and unreachable. Turn
			// it into a top-aligned wrapping row that scrolls vertically, drop the
			// decorative hero and trailing spacer, and let cards shrink with the track.
			"  [data-dsh-dock-position=\"bottom\"] [data-sidebar-right-guide] {",
			"    flex-direction: row !important;",
			"    flex-wrap: wrap !important;",
			"    justify-content: flex-start !important;",
			"    align-items: stretch !important;",
			"    align-content: flex-start !important;",
			"    box-sizing: border-box;",
			"    height: 100%;",
			"    min-height: 0;",
			"    padding: 12px !important;",
			"    gap: 12px !important;",
			"    overflow-x: hidden;",
			"    overflow-y: auto;",
			"    scrollbar-gutter: stable;",
			"  }",
			"  [data-dsh-dock-position=\"bottom\"] [data-sidebar-right-guide] > span:first-child { display: none !important; }",
			"  [data-dsh-dock-position=\"bottom\"] [data-sidebar-right-guide]::after { content: none !important; }",
			"  [data-dsh-dock-position=\"bottom\"] [data-sidebar-right-guide] > div {",
			"    display: flex;",
			"    flex: 1 1 300px;",
			"    width: auto !important;",
			"    min-width: 0;",
			"    max-width: 380px;",
			"  }",
			// One row's cards share the tallest card's height: the More card has no
			// description line, so without stretching it would sit visibly shorter.
			"  [data-dsh-dock-position=\"bottom\"] [data-sidebar-right-guide] > div > * {",
			"    flex: 1 1 auto;",
			"    width: 100%;",
			"    height: auto;",
			"  }",
			"  [data-dsh-dock-handle] {",
			"    display: none;",
			"    position: absolute; top: -4px; left: 0; right: 0; height: 8px;",
			"    z-index: 12; cursor: row-resize; touch-action: none; outline: none;",
			"  }",
			"  [data-dsh-dock-position=\"bottom\"]:not([data-rightbar-fullscreen]):not([data-rightbar-collapsed]) [data-dsh-dock-handle] { display: block; }",
			"  [data-dsh-dock-handle]::after {",
			"    content: \"\"; position: absolute; left: 50%; top: 50%; width: 36px; height: 3px;",
			"    transform: translate(-50%, -50%); border-radius: 999px; corner-shape: round;",
			"    background: var(--dsw-alias-border-l3); opacity: 0;",
			"    transition: opacity .12s ease;",
			"  }",
			"  [data-dsh-dock-handle]:hover::after,",
			"  [data-dsh-dock-handle]:focus-visible::after { opacity: 1; }",
			"  [data-dsh-dock-handle]:focus-visible { box-shadow: inset 0 0 0 2px var(--dsw-alias-state-business-primary, #4d93f8); }",
			"  @media (prefers-reduced-motion: reduce) {",
			"    [data-dsh-dock-position=\"bottom\"] > [data-rightbar-col],",
			"    [data-dsh-dock-position=\"bottom\"] [data-dsh-dock-center-col] { transition: none; }",
			"  }",
			"}",
		].join("\n");

		// Status-bar styles. Kept separate from DOCK_CSS so the docking sheet stays
		// limited to the frame, and so a host without the bar still gets the dock.
		// Every colour comes from a design token: no literal palette values, so
		// light and dark themes both resolve through the same rules.
		var BAR_CSS = [
			// The bar owns its own box only. The slot's outlet is shared with other
			// plugins' footer entries, so nothing here may target the outlet itself.
			".wbp-bar {",
			"  display: flex; flex-direction: column; gap: 2px;",
			"  width: 100%; min-width: 0; box-sizing: border-box; padding: 4px 8px 2px;",
			"}",
			// DSH 0.3 renders the footer slot outlet as `display: contents` inside
			// `.footerActions`, which is a single non-wrapping flex row. dsh-cost-meter
			// injects a wrapping rule for that shared outlet, but only while its own
			// `[data-cm-sidebar-card]` is mounted. Without cost-meter the footer stays
			// one nowrap row, so this 100%-wide bar shrinks into the leftover space
			// beside Remote / arena and its chips wrap into a narrow column (and
			// Remote's footer-lane measurement counts this bar as a third seat and
			// collapses its label to an icon). Restore the wrapping layout only while
			// our wide bar is present: `:has()` never matches the collapsed `.wbp-rail`,
			// and this rule only changes the outlet's flex flow, not any sibling's
			// colours, sizes or content. Keep it in sync with cost-meter's equivalent.
			"[data-slot=\"sidebar.footer.action\"]:has(> [data-slot-item] > .wbp-bar) {",
			"  display: flex !important; flex: 1 1 auto; min-width: 0;",
			"  flex-wrap: wrap; align-content: flex-start;",
			"}",
			".wbp-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; min-width: 0; }",
			// Visually hidden only: the live summary still has to be in the
			// accessibility tree. `clip` is kept alongside clip-path for hosts
			// whose Chromium predates the latter.
			".wbp-srOnly {",
			"  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;",
			"  overflow: hidden; clip: rect(0, 0, 0, 0); clip-path: inset(50%);",
			"  white-space: nowrap; border: 0;",
			"}",
			// One chip widget, four looks. The look is chosen by data-style on the
			// bar, the colours by data-palette, the corner by data-radius. Nothing
			// here is per-instance, so a settings change repaints everything.
			".wbp-chip {",
			"  display: inline-flex; align-items: center; gap: 6px; flex: 0 1 auto; min-width: 0;",
			"  height: 24px; padding: 0 10px; border: 0; background: transparent;",
			"  border-radius: var(--wbp-radius, 999px);",
			"  color: var(--dsw-alias-label-caption); font-family: inherit;",
			"  font-size: 12px; line-height: 1; cursor: pointer; white-space: nowrap;",
			"  transition: background-color .18s cubic-bezier(.22,1,.36,1),",
			"    color .18s cubic-bezier(.22,1,.36,1),",
			"    box-shadow .18s cubic-bezier(.22,1,.36,1),",
			"    transform .12s cubic-bezier(.22,1,.36,1);",
			"}",
			".wbp-chip:hover { background: var(--dsw-alias-interactive-bg-hover); }",
			".wbp-chip:active { transform: scale(.97); }",
			".wbp-chip:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }",
			".wbp-chipLabel { flex: 0 0 auto; white-space: nowrap; }",
			// The count is a filled pill rather than faint caption text: it has to
			// survive next to a status light, not disappear behind one.
			".wbp-chipCount {",
			"  flex: 0 0 auto; min-width: 18px; height: 18px; padding: 0 5px;",
			"  border-radius: var(--wbp-count-radius, 9px);",
			"  display: inline-flex; align-items: center; justify-content: center;",
			"  font-size: 11px; line-height: 18px; font-weight: 700;",
			"  font-variant-numeric: tabular-nums; overflow: hidden;",
			"  background: var(--dsw-alias-interactive-bg-active); color: inherit;",
			"  transition: background-color .18s cubic-bezier(.22,1,.36,1), color .18s cubic-bezier(.22,1,.36,1);",
			"}",
			// The number itself swaps with a short slide, so a count change is felt
			// rather than just repainted.
			".wbp-chipCount > span { display: inline-block; animation: wbp-num-in .16s cubic-bezier(.22,1,.36,1) both; }",
			"@keyframes wbp-num-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }",
			"@keyframes wbp-num-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(-6px); } }",
			".wbp-chipCount > span[data-out=\"true\"] { animation: wbp-num-out .12s cubic-bezier(.22,1,.36,1) both; }",
			// Entering and leaving chips expand and collapse instead of popping.
			"@keyframes wbp-chip-in { from { opacity: 0; transform: translateY(3px) scale(.96); } to { opacity: 1; transform: none; } }",
			".wbp-chip { animation: wbp-chip-in .18s cubic-bezier(.22,1,.36,1) both; }",
			"",
			"/* ── radius ─────────────────────────────────────────────────────────── */",
			".wbp-bar[data-radius=\"pill\"] { --wbp-radius: 999px; --wbp-count-radius: 9px; }",
			// DSH 0.4's theme gives every element/pseudo a superellipse(1.5)
			// corner-shape. Full-round shapes must opt out, exactly as the
			// first-party StateDot does; otherwise a circle becomes a squircle
			// (a rounded square at these icon sizes). Only the pill radius is
			// effectively uncapped; the small/square corners keep the theme look.
			".wbp-bar[data-radius=\"pill\"] .wbp-chip, .wbp-bar[data-radius=\"pill\"] .wbp-chipCount { corner-shape: round; }",
			".wbp-bar[data-radius=\"small\"] { --wbp-radius: 7px; --wbp-count-radius: 5px; }",
			".wbp-bar[data-radius=\"square\"] { --wbp-radius: 2px; --wbp-count-radius: 2px; }",
			"",
			"/* ── palette ────────────────────────────────────────────────────────── */",
			// The palette lives on the bar and on the two surfaces that can show the
			// session list or the collapsed rail. The popover carries its own
			// data-palette so its row markers follow the chosen preset even while the
			// sidebar is collapsed and the popover hangs off the rail.
			".wbp-bar, .wbp-rail, .wbp-pop {",
			"  --wbp-a: var(--dsw-alias-state-warn-primary);",
			"  --wbp-a-soft: var(--dsw-alias-state-warn-tertiary);",
			"  --wbp-u: var(--dsw-alias-state-done-primary);",
			"  --wbp-u-soft: color-mix(in srgb, var(--dsw-alias-state-done-primary) 12%, transparent);",
			"  --wbp-r: var(--dsw-alias-state-business-primary);",
			"  --wbp-r-soft: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent);",
			"  --wbp-t: var(--dsw-alias-label-secondary);",
			"  --wbp-t-soft: var(--dsw-alias-interactive-bg-hover);",
			"}",
			// "native" mirrors the first-party StateDot vocabulary (StateDot.module.css):
			// warn-primary for a pending interaction, success-primary for a finished /
			// unread session, label-tertiary for the running spinner. The stock row dot
			// and these chips say the same thing in the same colour; it is the default
			// palette, while "default" and the three named presets keep their old values.
			".wbp-bar[data-palette=\"native\"], .wbp-rail[data-palette=\"native\"], .wbp-pop[data-palette=\"native\"] {",
			"  --wbp-a: var(--dsw-alias-state-warn-primary);",
			"  --wbp-a-soft: var(--dsw-alias-state-warn-tertiary);",
			"  --wbp-u: var(--dsw-alias-state-success-primary);",
			"  --wbp-u-soft: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent);",
			"  --wbp-r: var(--dsw-alias-label-tertiary);",
			"  --wbp-r-soft: color-mix(in srgb, var(--dsw-alias-label-tertiary) 12%, transparent);",
			"}",
			".wbp-bar[data-palette=\"cool\"], .wbp-rail[data-palette=\"cool\"], .wbp-pop[data-palette=\"cool\"] {",
			"  --wbp-a: #ea580c; --wbp-a-soft: color-mix(in srgb, #ea580c 12%, transparent);",
			"  --wbp-u: #6366f1; --wbp-u-soft: color-mix(in srgb, #6366f1 12%, transparent);",
			"  --wbp-r: #0ea5e9; --wbp-r-soft: color-mix(in srgb, #0ea5e9 12%, transparent);",
			"}",
			".wbp-bar[data-palette=\"soft\"], .wbp-rail[data-palette=\"soft\"], .wbp-pop[data-palette=\"soft\"] {",
			"  --wbp-a: #b4823c; --wbp-a-soft: color-mix(in srgb, #b4823c 12%, transparent);",
			"  --wbp-u: #7864b4; --wbp-u-soft: color-mix(in srgb, #7864b4 12%, transparent);",
			"  --wbp-r: #5a78aa; --wbp-r-soft: color-mix(in srgb, #5a78aa 12%, transparent);",
			"}",
			".wbp-bar[data-palette=\"strong\"], .wbp-rail[data-palette=\"strong\"], .wbp-pop[data-palette=\"strong\"] {",
			"  --wbp-a: #d97706; --wbp-a-soft: color-mix(in srgb, #d97706 12%, transparent);",
			"  --wbp-u: #6d28d9; --wbp-u-soft: color-mix(in srgb, #6d28d9 12%, transparent);",
			"  --wbp-r: #2563eb; --wbp-r-soft: color-mix(in srgb, #2563eb 12%, transparent);",
			"}",
			// Per-chip colour assignment is shared by every style; only the surface
			// treatment differs below.
			".wbp-chip[data-chip=\"awaiting\"] { --wbp-c: var(--wbp-a); --wbp-soft: var(--wbp-a-soft); }",
			".wbp-chip[data-chip=\"failed\"] { --wbp-c: var(--dsw-alias-state-error-primary); --wbp-soft: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); }",
			".wbp-chip[data-chip=\"unread\"] { --wbp-c: var(--wbp-u); --wbp-soft: var(--wbp-u-soft); }",
			".wbp-chip[data-chip=\"running\"] { --wbp-c: var(--wbp-r); --wbp-soft: var(--wbp-r-soft); }",
			".wbp-chip[data-chip=\"today\"] { --wbp-c: var(--dsw-alias-label-secondary); --wbp-soft: var(--dsw-alias-interactive-bg-hover); }",
			// "今日" only joins the palette in custom mode; the five presets keep it neutral.
			".wbp-bar[data-palette=\"custom\"] .wbp-chip[data-chip=\"today\"] { --wbp-c: var(--wbp-t); --wbp-soft: var(--wbp-t-soft); }",
			"",
			"/* ── style: solid — white card, hairline ring, coloured text ─────────── */",
			".wbp-bar[data-style=\"solid\"] .wbp-chip {",
			"  background: var(--dsw-alias-bg-base); color: var(--wbp-c);",
			"  box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l3), 0 1px 2px var(--dsw-alias-border-l2);",
			"}",
			".wbp-bar[data-style=\"solid\"] .wbp-chip:hover { background: var(--wbp-soft); }",
			".wbp-bar[data-style=\"solid\"] .wbp-chip .wbp-chipCount { background: var(--wbp-soft); color: var(--wbp-c); }",
			"",
			"/* ── style: filled — awaiting solid, the rest soft-tinted ────────────── */",
			".wbp-bar[data-style=\"filled\"] .wbp-chip[data-chip=\"awaiting\"] {",
			"  background: var(--wbp-a); color: #fff; font-weight: 600;",
			"  box-shadow: 0 1px 2px color-mix(in srgb, var(--wbp-a) 30%, transparent);",
			"}",
			".wbp-bar[data-style=\"filled\"] .wbp-chip[data-chip=\"awaiting\"]:hover { filter: brightness(1.04); }",
			".wbp-bar[data-style=\"filled\"] .wbp-chip[data-chip=\"awaiting\"] .wbp-chipCount {",
			"  background: color-mix(in srgb, #fff 94%, transparent); color: var(--wbp-a);",
			"}",
			".wbp-bar[data-style=\"filled\"] .wbp-chip:not([data-chip=\"awaiting\"]) {",
			"  background: var(--wbp-soft); color: var(--wbp-c);",
			"}",
			".wbp-bar[data-style=\"filled\"] .wbp-chip:not([data-chip=\"awaiting\"]) .wbp-chipCount {",
			"  background: var(--dsw-alias-bg-base); color: var(--wbp-c);",
			"}",
			// With solid switched off, "filled" degrades to tinted-only.
			".wbp-bar[data-style=\"filled\"][data-solid=\"false\"] .wbp-chip {",
			"  background: var(--wbp-soft); color: var(--wbp-c); font-weight: 500; box-shadow: none;",
			"}",
			".wbp-bar[data-style=\"filled\"][data-solid=\"false\"] .wbp-chip .wbp-chipCount {",
			"  background: var(--dsw-alias-bg-base); color: var(--wbp-c);",
			"}",
			"",
			"/* ── style: dots — no surface, a status dot and a bare figure ─────────── */",
			".wbp-bar[data-style=\"dots\"] .wbp-chip { padding: 0 2px; background: transparent !important; box-shadow: none !important; }",
			".wbp-bar[data-style=\"dots\"] .wbp-chip::before {",
			"  content: \"\"; flex: none; width: 7px; height: 7px; border-radius: 50%; corner-shape: round;",
			"  background: var(--wbp-c);",
			"}",
			".wbp-bar[data-style=\"dots\"] .wbp-chip .wbp-chipLabel { color: var(--dsw-alias-label-secondary); }",
			".wbp-bar[data-style=\"dots\"] .wbp-chip .wbp-chipCount {",
			"  background: transparent; color: var(--wbp-c); min-width: 0; padding: 0;",
			"}",
			"",
			"/* ── style: glyph — no container, only the stock dot / spinner + number ── */",
			// The icons mirror DSH's StateDot (10px slot, 6px core; OngoingLoader 14px
			// rotating arc with a 25% track). The glyph span is hidden in every other
			// style, so the markup can stay attribute-driven.
			".wbp-glyph { display: none; }",
			".wbp-bar[data-style=\"glyph\"] .wbp-chip {",
			"  padding: 0 4px; gap: 5px; border-radius: 6px;",
			"  background: transparent !important; box-shadow: none !important;",
			"  color: var(--wbp-c); font-weight: 600; font-size: 12px;",
			"}",
			".wbp-bar[data-style=\"glyph\"] .wbp-chip:hover { background: var(--dsw-alias-interactive-bg-hover); }",
			".wbp-bar[data-style=\"glyph\"] .wbp-chip .wbp-chipLabel { display: none; }",
			".wbp-bar[data-style=\"glyph\"] .wbp-chip .wbp-chipCount {",
			"  background: transparent; color: var(--wbp-c); min-width: 0; padding: 0;",
			"  height: auto; line-height: 1; font-size: 12px; font-weight: 600;",
			"}",
			".wbp-bar[data-style=\"glyph\"] .wbp-glyph {",
			"  position: relative; flex: none; display: inline-block; width: 10px; height: 10px;",
			"  color: var(--wbp-c);",
			"}",
			".wbp-bar[data-style=\"glyph\"] .wbp-glyph::after {",
			"  content: \"\"; position: absolute; inset: 20%; border-radius: 50%; corner-shape: round;",
			"  background: currentColor;",
			"}",
			".wbp-bar[data-style=\"glyph\"] .wbp-glyph[data-glyph=\"running\"] { width: 14px; height: 14px; }",
			".wbp-bar[data-style=\"glyph\"] .wbp-glyph[data-glyph=\"running\"]::after { display: none; }",
			".wbp-glyphTrack, .wbp-glyphArc {",
			"  position: absolute; box-sizing: border-box;",
			"  border: 1.2px solid currentColor; border-radius: 50%; corner-shape: round;",
			"}",
			".wbp-glyphTrack { inset: .9px; opacity: .25; }",
			".wbp-glyphRotor { position: absolute; inset: 0; animation: wbp-glyph-rotate 1.5s linear infinite; will-change: transform; }",
			".wbp-glyphClip { position: absolute; top: 0; width: 50%; height: 100%; overflow: hidden; }",
			".wbp-glyphClip[data-side=\"left\"] { left: 0; }",
			".wbp-glyphClip[data-side=\"right\"] { right: 0; }",
			".wbp-glyphArc { top: .9px; width: calc(200% - 1.8px); height: calc(100% - 1.8px); will-change: transform; }",
			".wbp-glyphClip[data-side=\"left\"] .wbp-glyphArc { left: .9px; border-color: currentColor transparent transparent currentColor; transform: rotate(81deg); animation: wbp-glyph-breathe-left 1.5s ease-in-out infinite; }",
			".wbp-glyphClip[data-side=\"right\"] .wbp-glyphArc { right: .9px; border-color: currentColor currentColor transparent transparent; transform: rotate(-81deg); animation: wbp-glyph-breathe-right 1.5s ease-in-out infinite; }",
			"@keyframes wbp-glyph-rotate { to { transform: rotate(360deg); } }",
			"@keyframes wbp-glyph-breathe-left { 0%, 100% { transform: rotate(99deg); } 50% { transform: rotate(62.5deg); } }",
			"@keyframes wbp-glyph-breathe-right { 0%, 100% { transform: rotate(-99deg); } 50% { transform: rotate(-62.5deg); } }",
			"",
			"/* ── style: gradient — awaiting gradient + glow, the rest tinted ──────── */",
			".wbp-bar[data-style=\"gradient\"] .wbp-chip[data-chip=\"awaiting\"] {",
			"  color: #fff; font-weight: 600;",
			"  background: linear-gradient(180deg,",
			"    color-mix(in srgb, var(--wbp-a) 86%, #fff),",
			"    color-mix(in srgb, var(--wbp-a) 92%, #000));",
			"  box-shadow: 0 2px 8px -1px color-mix(in srgb, var(--wbp-a) 45%, transparent),",
			"    0 0 0 3px color-mix(in srgb, var(--wbp-a) 12%, transparent);",
			"}",
			".wbp-bar[data-style=\"gradient\"] .wbp-chip[data-chip=\"awaiting\"] .wbp-chipCount {",
			"  background: #fff; color: var(--wbp-a);",
			"}",
			".wbp-bar[data-style=\"gradient\"] .wbp-chip:not([data-chip=\"awaiting\"]) {",
			"  background: var(--wbp-soft); color: var(--wbp-c);",
			"}",
			".wbp-bar[data-style=\"gradient\"] .wbp-chip:not([data-chip=\"awaiting\"]) .wbp-chipCount {",
			"  background: var(--dsw-alias-bg-base); color: var(--wbp-c);",
			"}",
			".wbp-bar[data-style=\"gradient\"][data-solid=\"false\"] .wbp-chip {",
			"  background: var(--wbp-soft); color: var(--wbp-c); font-weight: 500;",
			"  box-shadow: none;",
			"}",
			".wbp-bar[data-style=\"gradient\"][data-solid=\"false\"] .wbp-chip .wbp-chipCount {",
			"  background: var(--dsw-alias-bg-base); color: var(--wbp-c);",
			"}",
			"",
			"/* ── interaction states ──────────────────────────────────────────────── */",
			".wbp-chip[data-active=\"true\"] { filter: brightness(1.06); }",
			// The awaiting count pulses only while a session actually waits on a
			// human, and only while motion is not explicitly unwelcome.
			"@keyframes wbp-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }",
			".wbp-bar[data-pulse=\"true\"] .wbp-chip[data-chip=\"awaiting\"] .wbp-chipCount,",
			".wbp-rail[data-pulse=\"true\"][data-tone=\"awaiting\"] .wbp-railBadge {",
			"  animation: wbp-pulse 2s ease-in-out infinite;",
			"}",
			"@media (prefers-reduced-motion: reduce) {",
			"  .wbp-chip, .wbp-chipCount > span { animation: none !important; transition: none !important; }",
			"  .wbp-bar[data-pulse=\"true\"] .wbp-chipCount, .wbp-rail[data-pulse=\"true\"] .wbp-railBadge { animation: none; }",
			"  .wbp-glyphRotor, .wbp-glyphArc { animation: none; }",
			"}",
			// Collapsed rail: one icon-sized target carrying the combined count.
			".wbp-rail { display: flex; align-items: center; justify-content: center; width: 100%; }",
			".wbp-railButton {",
			"  display: inline-flex; align-items: center; justify-content: center; gap: 2px;",
			"  width: 32px; height: 32px; padding: 0; border: 0; border-radius: var(--dsw-radius-md, 8px);",
			"  background: transparent; color: var(--dsw-alias-label-caption); cursor: pointer;",
			"  transition: background-color .15s cubic-bezier(.22,1,.36,1), color .15s cubic-bezier(.22,1,.36,1);",
			"}",
			".wbp-railButton:hover { background: var(--dsw-alias-interactive-bg-hover); }",
			".wbp-rail[data-tone=\"awaiting\"] .wbp-railButton { color: var(--wbp-a); }",
			".wbp-rail[data-tone=\"failed\"] .wbp-railButton { color: var(--dsw-alias-state-error-primary); }",
			".wbp-rail[data-tone=\"unread\"] .wbp-railButton { color: var(--wbp-u); }",
			".wbp-rail[data-tone=\"running\"] .wbp-railButton { color: var(--wbp-r); }",
			".wbp-rail[data-tone=\"awaiting\"] .wbp-railButton { background: var(--wbp-a); color: #fff; }",
			".wbp-railBadge {",
			"  display: inline-flex; align-items: center; justify-content: center;",
			"  min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; corner-shape: round;",
			"  font-size: 10px; line-height: 16px; font-variant-numeric: tabular-nums;",
			"  background: var(--dsw-alias-interactive-bg-active); color: var(--dsw-alias-label-secondary);",
			"}",
			".wbp-rail[data-tone=\"awaiting\"] .wbp-railBadge { background: #fff; color: var(--wbp-a); }",
			// Popover: fixed, because the sidebar column clips absolute children.
			".wbp-pop {",
			"  position: fixed; z-index: 60; max-height: 60vh; overflow: hidden;",
			"  display: flex; flex-direction: column; padding: 8px; box-sizing: border-box;",
			"  background: var(--dsw-alias-bg-layer-1); border: .5px solid var(--dsw-alias-border-l2);",
			"  border-radius: var(--dsw-radius-lg, 10px); box-shadow: var(--dsw-elevation-prominent);",
			"  animation: wbp-pop-in .16s cubic-bezier(.22,1,.36,1) both;",
			"}",
			"@keyframes wbp-pop-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }",
			".wbp-popHead { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 2px 4px 6px; }",
			".wbp-popTitle { font-size: 12px; color: var(--dsw-alias-label-primary); }",
			".wbp-popCount { font-size: 11px; color: var(--dsw-alias-label-caption); font-variant-numeric: tabular-nums; }",
			".wbp-popBody { display: flex; flex-direction: column; overflow-y: auto; min-height: 0; }",
			".wbp-popEmpty { padding: 12px 4px; font-size: 12px; color: var(--dsw-alias-label-caption); }",
			".wbp-popRow {",
			"  display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0;",
			"  padding: 6px; border: 0; border-radius: var(--dsw-radius-sm, 6px);",
			"  background: transparent; color: var(--dsw-alias-label-primary);",
			"  font-family: inherit; font-size: 12px; text-align: start; cursor: pointer;",
			"  transition: background-color .12s cubic-bezier(.22,1,.36,1);",
			"}",
			".wbp-popRow:hover { background: var(--dsw-alias-interactive-bg-hover); }",
			".wbp-popRow:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }",
			".wbp-popRowBody { display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1 1 auto; }",
			".wbp-popRowTitle { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
			".wbp-popRowGroup { font-size: 10px; color: var(--dsw-alias-label-caption); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
			".wbp-popRowTime { flex: none; font-size: 10px; color: var(--dsw-alias-label-caption); font-variant-numeric: tabular-nums; }",
			// Row dots reuse the stock status vocabulary — warning / ongoing / done —
			// but take their colour from the active palette, exactly like the chips.
			// In the glyph style they also take its look: the 10px StateDot slot with
			// a 6px core, and the 14px spinner when a row is running.
			".wbp-dot { flex: none; width: 6px; height: 6px; border-radius: 50%; corner-shape: round; background: var(--wbp-dot-c, var(--dsw-alias-state-idle-primary)); }",
			".wbp-dot[data-dot=\"warning\"] { --wbp-dot-c: var(--wbp-a); }",
			".wbp-dot[data-dot=\"ongoing\"] { --wbp-dot-c: var(--wbp-r); }",
			".wbp-dot[data-dot=\"done\"] { --wbp-dot-c: var(--wbp-u); }",
			".wbp-dot[data-dot=\"error\"] { --wbp-dot-c: var(--dsw-alias-state-error-primary); }",
			".wbp-dot[data-dot=\"idle\"] { --wbp-dot-c: var(--dsw-alias-state-idle-primary); }",
			".wbp-pop[data-style=\"glyph\"] .wbp-dot { position: relative; width: 10px; height: 10px; background: transparent; }",
			".wbp-pop[data-style=\"glyph\"] .wbp-dot::after { content: \"\"; position: absolute; inset: 20%; border-radius: 50%; corner-shape: round; background: var(--wbp-dot-c, var(--dsw-alias-state-idle-primary)); }",
			".wbp-pop[data-style=\"glyph\"] .wbp-dot[data-dot=\"ongoing\"] { width: 14px; height: 14px; color: var(--wbp-dot-c, var(--dsw-alias-state-idle-primary)); }",
			".wbp-pop[data-style=\"glyph\"] .wbp-dot[data-dot=\"ongoing\"]::after { display: none; }",
			// Settings page.
			".wbp-settings { display: flex; flex-direction: column; gap: 2px; }",
			".wbp-settingRow { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 0; }",
			".wbp-settingCopy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }",
			".wbp-settingLabel { font-size: 13px; color: var(--dsw-alias-label-primary); }",
			".wbp-settingHint { font-size: 11px; color: var(--dsw-alias-label-caption); }",
			".wbp-hostSync {",
			"  display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px;",
			"  margin-top: 1px; font-size: 11px; line-height: 1.45;",
			"  color: var(--dsw-alias-label-caption);",
			"}",
			".wbp-hostSync[data-phase=\"failed\"] { color: var(--dsw-alias-state-error-primary); }",
			".wbp-hostRetry {",
			"  appearance: none; border: 0; background: transparent; padding: 2px 4px; margin: -2px -4px;",
			"  border-radius: 4px; font: inherit; font-size: 11px; cursor: pointer;",
			"  color: var(--dsw-alias-state-business-primary); text-decoration: underline; text-underline-offset: 2px;",
			"}",
			".wbp-hostRetry:hover { background: var(--dsw-alias-interactive-bg-hover); }",
			".wbp-hostRetry:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }",
			".wbp-settingDivider { height: .5px; margin: 6px 0; background: var(--dsw-alias-border-l3); }",
			".wbp-sectionTitle { font-size: 11px; font-weight: 600; color: var(--dsw-alias-label-caption); margin: 10px 0 2px; }",
			// Segmented control for the style / palette / radius pickers.
			".wbp-seg { display: flex; flex-wrap: wrap; gap: 6px; padding: 2px 0 6px; }",
			".wbp-segBtn {",
			"  font-family: inherit; font-size: 12px; padding: 6px 12px; cursor: pointer;",
			"  border-radius: var(--dsw-radius-sm, 6px); border: 1px solid var(--dsw-alias-border-l2);",
			"  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary);",
			"  transition: background-color .15s cubic-bezier(.22,1,.36,1), color .15s cubic-bezier(.22,1,.36,1),",
			"    border-color .15s cubic-bezier(.22,1,.36,1);",
			"}",
			".wbp-segBtn:hover { border-color: var(--dsw-alias-border-l4, var(--dsw-alias-border-l3)); color: var(--dsw-alias-label-primary); }",
			".wbp-segBtn[data-on=\"true\"] {",
			"  background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-base);",
			"  border-color: var(--dsw-alias-label-primary); font-weight: 600;",
			"}",
			".wbp-segBtn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }",
			".wbp-segBtn[data-disabled=\"true\"] { opacity: .45; cursor: default; }",
			".wbp-radiusOff { margin: -2px 0 6px; }",
			// Swatch row for palettes: three colour keys per preset.
			".wbp-swatch {",
			"  display: inline-flex; flex-direction: column; align-items: center; gap: 4px;",
			"  border: 0; background: transparent; padding: 0; cursor: pointer; font-family: inherit;",
			"}",
			".wbp-swatchBody {",
			"  display: flex; flex-direction: column; gap: 2px; justify-content: center;",
			"  width: 42px; height: 42px; padding: 0 8px; border-radius: 9px;",
			"  background: var(--dsw-alias-bg-base);",
			"  box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l3);",
			"  transition: box-shadow .15s cubic-bezier(.22,1,.36,1);",
			"}",
			".wbp-swatchBody i { display: block; height: 4px; border-radius: 2px; }",
			".wbp-swatchName { font-size: 10px; color: var(--dsw-alias-label-caption); }",
			".wbp-swatch[data-on=\"true\"] .wbp-swatchBody { box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l3), 0 0 0 2px var(--dsw-alias-label-primary); }",
			".wbp-swatch:focus-visible .wbp-swatchBody { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }",
			// Custom palette editor: opens under the swatches only while "自定义" is active.
			".wbp-customPalette { margin: 2px 0 6px; padding: 10px 12px 9px; border-radius: var(--dsw-radius-lg, 10px); background: var(--dsw-alias-interactive-bg-hover); border: 1px solid var(--dsw-alias-border-l2); }",
			".wbp-customPaletteHead { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 2px; }",
			".wbp-customPaletteTitle { font-size: 11px; font-weight: 600; color: var(--dsw-alias-label-secondary); }",
			".wbp-customPaletteReset { appearance: none; border: 0; background: transparent; padding: 2px 6px; margin: -2px -6px -2px 0; border-radius: 5px; font: inherit; font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-secondary); cursor: pointer; }",
			".wbp-customPaletteReset:hover { color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-interactive-bg-hover); }",
			".wbp-customPaletteReset:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }",
			".wbp-customColorRow { display: flex; align-items: center; gap: 9px; padding: 3px 0; }",
			".wbp-customColor { appearance: none; -webkit-appearance: none; flex: none; width: 30px; height: 30px; padding: 2px; border: 1px solid var(--dsw-alias-border-l3); border-radius: 8px; background: var(--dsw-alias-bg-base); cursor: pointer; }",
			".wbp-customColor:hover { border-color: var(--dsw-alias-border-l4, var(--dsw-alias-border-l3)); }",
			".wbp-customColor:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }",
			".wbp-customColor::-webkit-color-swatch-wrapper { padding: 0; }",
			".wbp-customColor::-webkit-color-swatch { border: 0; border-radius: 5px; }",
			".wbp-customColor::-moz-color-swatch { border: 0; border-radius: 5px; }",
			".wbp-customColorName { flex: 1 1 auto; min-width: 0; font-size: 12.5px; line-height: 1.5; color: var(--dsw-alias-label-primary); }",
			".wbp-customHex { flex: none; width: 86px; height: 30px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--dsw-alias-border-l3); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-family: ui-monospace, \"Cascadia Code\", Consolas, monospace; font-size: 11px; font-weight: 500; letter-spacing: .015em; text-align: center; }",
			".wbp-customHex:hover { border-color: var(--dsw-alias-border-l4, var(--dsw-alias-border-l3)); }",
			".wbp-customHex:focus { outline: none; border-color: var(--dsw-alias-state-business-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-business-primary) 16%, transparent); }",
			".wbp-customHex[data-invalid=\"true\"] { border-color: var(--dsw-alias-state-error-primary, #d14343); }",
			".wbp-customPaletteFoot { margin-top: 5px; padding-top: 7px; border-top: .5px solid var(--dsw-alias-border-l2); font-size: 10.5px; line-height: 1.6; color: var(--dsw-alias-label-caption); }",
			".wbp-switch { flex: none; border: 0; background: transparent; padding: 0; cursor: pointer; }",
			".wbp-switch:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; border-radius: 10px; }",
			".wbp-switchTrack {",
			"  display: inline-flex; align-items: center; width: 32px; height: 18px; padding: 2px; box-sizing: border-box;",
			// The off track must be visible on a white card: bg-layer-1/2/3 all
			// resolve to pure white in the light theme, so a layer token here makes
			// the switch disappear. state-idle is a mid neutral in both themes.
			"  border-radius: 9px; corner-shape: round; background: var(--dsw-alias-state-idle-primary);",
			"  transition: background-color var(--ds-transition-duration-fast, 120ms) var(--ds-ease-in-out, ease);",
			"}",
			".wbp-switchTrack[data-on=\"true\"] { background: var(--dsw-alias-state-business-primary); }",
			".wbp-switchThumb {",
			"  width: 14px; height: 14px; border-radius: 50%; corner-shape: round; background: var(--dsw-alias-bg-base);",
			// A hairline keeps the thumb legible when the track and card are close
			// in value (light theme off-state sits on a white card).
			"  box-shadow: 0 0 0 .5px var(--dsw-alias-border-l3), 0 1px 2px var(--dsw-alias-border-l2);",
			"  transition: transform var(--ds-transition-duration-fast, 120ms) var(--ds-ease-in-out, ease);",
			"}",
			".wbp-switchTrack[data-on=\"true\"] .wbp-switchThumb { transform: translateX(14px); }",
			".wbp-switch[data-disabled=\"true\"] { opacity: .5; cursor: default; }",
			// The preview note explains why a quiet bar is correct; without it a fresh
			// install reads as a broken one.
			".wbp-previewNote {",
			"  margin-top: 4px; padding: 8px 10px; border-radius: var(--dsw-radius-sm, 6px);",
			"  font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-caption);",
			"  background: var(--dsw-alias-interactive-bg-hover);",
			"}",
			".wbp-previewNote[data-on=\"true\"] { color: var(--dsw-alias-state-warn-primary); }",
			// Local file opening: a title, one switch, then a list of dropdowns.
			// The native select is deliberate — it keeps keyboard and screen-reader
			// behaviour for free, and a settings page is where users expect one.
						// A two-tab strip above the panels. Deliberately not a segmented control:
			// this switches pages, so it reads as tabs (role=tab, underline on the
			// active one) rather than as a choice that changes a value.
			".wbp-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--dsw-alias-border-l2); margin-bottom: 14px; }",
			".wbp-tab {",
			"  position: relative; padding: 7px 12px 9px; border: 0; background: none;",
			"  color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px;",
			"  border-radius: var(--dsw-radius-sm, 6px) var(--dsw-radius-sm, 6px) 0 0; cursor: pointer;",
			"}",
			".wbp-tab:hover { color: var(--dsw-alias-label-primary); }",
			".wbp-tab[data-on=\"true\"] { color: var(--dsw-alias-label-primary); font-weight: 600; }",
			".wbp-tab[data-on=\"true\"]::after {",
			"  content: \"\"; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 2px;",
			"  border-radius: 2px 2px 0 0; background: var(--dsw-alias-state-business-primary);",
			"}",
			".wbp-panel { display: flex; flex-direction: column; gap: 6px; }",
".wbp-open { display: flex; flex-direction: column; gap: 6px; }",
			".wbp-openSubtitle { margin-top: 10px; }",
			".wbp-openRow { gap: 12px; }",
			".wbp-openRow[data-disabled=\"true\"] { opacity: .55; }",
			".wbp-openSelect {",
			"  flex: none; min-width: 132px; height: 30px; padding: 0 26px 0 10px;",
			"  border-radius: var(--dsw-radius-sm, 8px);",
			"  border: 1px solid var(--dsw-alias-border-l2);",
			// bg-layer-* resolve to pure white on the light theme and would erase the
			// control on a white card; the card colour is the safe fill here.
			"  background-color: var(--dsw-alias-bg-layer-1);",
			"  color: var(--dsw-alias-label-primary);",
			"  font: inherit; font-size: 12px; appearance: none;",
			"  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);",
			"  background-position: calc(100% - 14px) 13px, calc(100% - 9px) 13px;",
			"  background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; cursor: pointer;",
			"}",
						// A small circled glyph beside a group name. The tooltip itself is the
			// browser's own, driven by `title` — no bubble, no positioning, and
			// nothing to theme.
			".wbp-info {",
			"  display: inline-flex; align-items: center; justify-content: center;",
			"  width: 13px; height: 13px; margin-left: 5px; flex: none;",
			"  border-radius: 50%; corner-shape: round; border: 1px solid var(--dsw-alias-label-caption);",
			"  color: var(--dsw-alias-label-caption); font-size: 9px; line-height: 1;",
			"  font-weight: 600; cursor: help; position: relative; vertical-align: 1px;",
			"}",
			".wbp-info:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-label-primary); }",
".wbp-openSelect:disabled { cursor: default; }",
			".wbp-openHint { margin: -2px 0 4px; }",
		].join("\n");

		/**
		 * Insert the plugin stylesheet once and return it for cleanup.
		 *
		 * Owned by `apply`, not by the dock controller: the bar needs these rules
		 * whether or not docking ever starts, and a failed dock setup must not
		 * leave the bar rendering without its sheet. The function is idempotent —
		 * a second call reuses the tag and refreshes its contents for hot reload.
		 * @returns {HTMLStyleElement | null} injected style, or null outside a browser.
		 */
		function installStyles() {
			try {
				if (typeof document === "undefined" || document.head === null) return null;
				var existing = document.querySelector("style[" + STYLE_ATTRIBUTE + "=\"" + STYLE_ID + "\"]");
				if (existing !== null) {
					// A hot reload may add rules to this sheet; keep it current.
					if (existing.textContent !== DOCK_CSS + "\n" + BAR_CSS) existing.textContent = DOCK_CSS + "\n" + BAR_CSS;
					return existing;
				}
				var style = document.createElement("style");
				style.setAttribute(STYLE_ATTRIBUTE, STYLE_ID);
				style.setAttribute("data-plugin", PACKAGE_ID);
				style.textContent = DOCK_CSS + "\n" + BAR_CSS;
				document.head.appendChild(style);
				return style;
			} catch {
				return null;
			}
		}

		/**
		 * Find the three-column application frame that owns the rightbar column.
		 * @returns {HTMLElement | null} frame element or null.
		 */
		function findFrame() {
			try {
				if (typeof document === "undefined") return null;
				var column = document.querySelector("[data-rightbar-col]");
				return column !== null && column.parentElement !== null ? column.parentElement : null;
			} catch {
				return null;
			}
		}

		// ── Right-sidebar top-strip Dock side control ─────────────────────────
		//
		// DSH's right-sidebar strip owns the split / fullscreen / collapse chrome
		// privately: Dockkit's strip-chrome container receives only the embedder's
		// node, and no slot is declared for adding controls there. The radio pair
		// is therefore inserted as the sibling immediately left of the strip's
		// split control. It is documented DOM (the same data attributes the owner
		// exposes for its own tests and plugins) and every step fails open: if the
		// strip or its chrome marker disappears, no control is inserted and the
		// existing More-tools rows remain the fallback.

		/**
		 * Build one SVG node for the Dock side glyphs.
		 * @param {string} name - SVG element name.
		 * @param {Record<string, string>} attributes - attributes to set.
		 * @returns {Element} the new SVG node.
		 */
		function dockSideSvgNode(name, attributes) {
			var node;
			try {
				node = typeof document.createElementNS === "function"
					? document.createElementNS("http://www.w3.org/2000/svg", name)
					: document.createElement(name);
			} catch {
				node = document.createElement(name);
			}
			for (var key in attributes) {
				if (Object.prototype.hasOwnProperty.call(attributes, key)) node.setAttribute(key, attributes[key]);
			}
			return node;
		}

		/**
		 * Draw one 16px Dock side glyph: a panel outline whose right column or
		 * bottom band is tinted, matching the chrome it sits beside.
		 * @param {"right" | "bottom"} position - dock position the glyph names.
		 * @returns {Element} the SVG node.
		 */
		function createDockSideGlyph(position) {
			var svg = dockSideSvgNode("svg", {
				viewBox: "0 0 20 18",
				width: "16",
				height: "16",
				fill: "none",
				"aria-hidden": "true",
			});
			svg.appendChild(dockSideSvgNode("rect", {
				x: "1.8",
				y: "1.8",
				width: "16.4",
				height: "14.4",
				rx: "2.4",
				fill: "none",
				stroke: "currentColor",
				"stroke-width": "1.35",
			}));
			if (position === "bottom") {
				svg.appendChild(dockSideSvgNode("path", {
					d: "M1.8 11.5H18.2V13.8A2.4 2.4 0 0 1 15.8 16.2H4.2A2.4 2.4 0 0 1 1.8 13.8Z",
					fill: "currentColor",
					"fill-opacity": ".28",
				}));
				svg.appendChild(dockSideSvgNode("path", {
					d: "M1.8 11.5H18.2",
					fill: "none",
					stroke: "currentColor",
					"stroke-width": "1.25",
				}));
			} else {
				svg.appendChild(dockSideSvgNode("path", {
					d: "M11.9 1.8H15.8A2.4 2.4 0 0 1 18.2 4.2V13.8A2.4 2.4 0 0 1 15.8 16.2H11.9Z",
					fill: "currentColor",
					"fill-opacity": ".28",
				}));
				svg.appendChild(dockSideSvgNode("path", {
					d: "M11.9 1.8V16.2",
					fill: "none",
					stroke: "currentColor",
					"stroke-width": "1.25",
				}));
			}
			return svg;
		}

		/**
		 * Create one top-strip Dock side radiogroup.
		 * @param {Function} t - translator.
		 * @param {(position: "right" | "bottom") => void} onChoose - apply a choice.
		 * @returns {HTMLElement} the radiogroup root.
		 */
		function createDockSideControl(t, onChoose) {
			var root = document.createElement("span");
			root.className = "wbp-dock-side";
			root.setAttribute("role", "radiogroup");
			root.setAttribute("aria-label", translate(t, "dockSideLabel"));
			root.setAttribute(DOCK_SIDE_ROOT_ATTRIBUTE, "");

			function appendOption(position) {
				var label = translate(t, position === "bottom" ? "dockSideBottom" : "dockSideRight");
				var button = document.createElement("button");
				button.type = "button";
				button.className = "wbp-dock-sideBtn";
				button.setAttribute("role", "radio");
				button.setAttribute("aria-checked", "false");
				button.setAttribute("aria-label", label);
				button.setAttribute(DOCK_SIDE_POSITION_ATTRIBUTE, position);
				button.setAttribute(DOCK_SIDE_TIP_ATTRIBUTE, label);
				button.setAttribute("tabindex", "-1");
				button.appendChild(createDockSideGlyph(position));
				button.addEventListener("click", function (event) {
					try {
						if (event && typeof event.stopPropagation === "function") event.stopPropagation();
					} catch {
						/* propagation is a nicety; the choice must still apply. */
					}
					try {
						if (typeof onChoose === "function") onChoose(position);
					} catch {
						/* A refused write leaves the selected radio in place. */
					}
				});
				root.appendChild(button);
			}

			appendOption("right");
			appendOption("bottom");
			root.addEventListener("keydown", function (event) {
				try {
					var key = event === null || event === undefined ? "" : event.key;
					if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "ArrowUp" && key !== "ArrowDown") return;
					if (typeof event.preventDefault === "function") event.preventDefault();
					var current = "right";
					var buttons = root.children;
					for (var i = 0; i < buttons.length; i++) {
						if (buttons[i].getAttribute("aria-checked") === "true") {
							current = buttons[i].getAttribute(DOCK_SIDE_POSITION_ATTRIBUTE);
						}
					}
					var next = current === "bottom" ? "right" : "bottom";
					if (typeof onChoose === "function") onChoose(next);
					for (var j = 0; j < buttons.length; j++) {
						if (buttons[j].getAttribute("aria-checked") === "true" && typeof buttons[j].focus === "function") {
							buttons[j].focus();
						}
					}
				} catch {
					/* Keyboard steering must never escape the strip's event loop. */
				}
			});
			return root;
		}

		/**
		 * Find the Dock side root that is a direct child of one tab strip.
		 * @param {Element} strip - the Dockkit tab strip.
		 * @returns {Element | null} the root, or null.
		 */
		function findDockSideControl(strip) {
			var children = strip.children;
			for (var i = 0; i < children.length; i++) {
				if (children[i].getAttribute(DOCK_SIDE_ROOT_ATTRIBUTE) !== null) return children[i];
			}
			return null;
		}

		/**
		 * Whether a tab strip still carries the host's top-right chrome.
		 * @param {Element} strip - a tab strip candidate.
		 * @returns {boolean} true when its chrome child is present.
		 */
		function stripHasDockSideChrome(strip) {
			var children = strip.children;
			for (var i = 0; i < children.length; i++) {
				if (children[i].getAttribute("data-dockkit-strip-chrome") !== null) return true;
			}
			return false;
		}

		/**
		 * Mirror the selected dock position and the translated copy onto one root.
		 * @param {Element} root - Dock side radiogroup root.
		 * @param {Function} t - translator.
		 * @param {string} position - current `right` or `bottom`.
		 * @returns {void}
		 */
		function syncDockSideControl(root, t, position) {
			var current = position === "bottom" ? "bottom" : "right";
			var groupLabel = translate(t, "dockSideLabel");
			if (root.getAttribute("aria-label") !== groupLabel) root.setAttribute("aria-label", groupLabel);
			var buttons = root.children;
			for (var i = 0; i < buttons.length; i++) {
				var button = buttons[i];
				var option = button.getAttribute(DOCK_SIDE_POSITION_ATTRIBUTE);
				if (option === null) continue;
				var selected = option === current;
				var checked = selected ? "true" : "false";
				var tabIndex = selected ? "0" : "-1";
				var label = translate(t, option === "bottom" ? "dockSideBottom" : "dockSideRight");
				if (button.getAttribute("aria-checked") !== checked) button.setAttribute("aria-checked", checked);
				if (button.getAttribute("tabindex") !== tabIndex) button.setAttribute("tabindex", tabIndex);
				if (button.getAttribute("aria-label") !== label) button.setAttribute("aria-label", label);
				if (button.getAttribute(DOCK_SIDE_TIP_ATTRIBUTE) !== label) button.setAttribute(DOCK_SIDE_TIP_ATTRIBUTE, label);
			}
		}

		/**
		 * Insert / reconcile the Dock side controls on every right-sidebar strip.
		 *
		 * The host may retain more than one Session panel; each visible strip gets
		 * its own control. A strip that lost its chrome (a pane split or move) has
		 * its injected control removed again. Missing DOM is a no-op, never a throw.
		 * @param {Function} t - translator.
		 * @param {(position: "right" | "bottom") => void} onChoose - apply a choice.
		 * @param {string} position - current preference.
		 * @param {Element[]} roots - controller-owned list of injected roots.
		 * @returns {number} number of controls inserted this call.
		 */
		function ensureDockSideControls(t, onChoose, position, roots) {
			var inserted = 0;
			try {
				if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return 0;
				if (!Array.isArray(roots)) return 0;
				var strips = document.querySelectorAll("[data-dockkit-strip-chrome]");
				for (var i = 0; i < strips.length; i++) {
					var chrome = strips[i];
					var strip = chrome === null || chrome === undefined ? null : chrome.parentElement;
					if (strip === null || strip === undefined) continue;
					var root = findDockSideControl(strip);
					if (root === null) {
						root = createDockSideControl(t, onChoose);
						roots.push(root);
						inserted += 1;
					}
					var anchor = null;
					for (var c = 0; c < strip.children.length; c++) {
						if (strip.children[c].getAttribute("data-dockkit-split-control") !== null) {
							anchor = strip.children[c];
							break;
						}
					}
					if (anchor === null) anchor = chrome;
					if (root.parentElement !== strip || root.nextElementSibling !== anchor) {
						strip.insertBefore(root, anchor);
					}
					syncDockSideControl(root, t, position);
				}
				for (var r = roots.length - 1; r >= 0; r--) {
					var existing = roots[r];
					if (existing === null || existing === undefined || existing.isConnected === false) {
						roots.splice(r, 1);
						continue;
					}
					var parent = existing.parentElement;
					if (parent === null || parent === undefined || !stripHasDockSideChrome(parent)) {
						try {
							existing.remove();
						} catch {
							/* A detached node has nothing left to remove. */
						}
						roots.splice(r, 1);
					}
				}
			} catch {
				/* Top-strip DOM is private and may change; leave stock controls alone. */
			}
			return inserted;
		}

		/**
		 * Mirror the preference onto every currently injected Dock side control.
		 * @param {Function} t - translator.
		 * @param {string} position - current preference.
		 * @param {Element[]} roots - controller-owned list of injected roots.
		 * @returns {void}
		 */
		function syncDockSideControls(t, position, roots) {
			try {
				if (!Array.isArray(roots)) return;
				for (var i = 0; i < roots.length; i++) {
					var root = roots[i];
					if (root === null || root === undefined || root.isConnected === false) continue;
					syncDockSideControl(root, t, position);
				}
			} catch {
				/* A stale node must not stop the dock or the status bar. */
			}
		}

		/**
		 * Whether one mutation-tree node contains (or is) a strip anchor or an
		 * injected Dock side control. Used to keep a streaming terminal's text
		 * mutations from scheduling needless reconciliations.
		 * @param {Node} node - an added or removed node from a mutation record.
		 * @returns {boolean} true when the node can change the control's placement.
		 */
		function dockSideMutationTouchesControl(node) {
			if (node === null || node === undefined || node.nodeType !== 1) return false;
			try {
				if (typeof node.matches !== "function") return false;
				if (node.matches("[data-dockkit-strip-chrome], [data-dockkit-split-control], [" + DOCK_SIDE_ROOT_ATTRIBUTE + "]")) return true;
				return typeof node.querySelector === "function"
					&& node.querySelector("[data-dockkit-strip-chrome], [data-dockkit-split-control], [" + DOCK_SIDE_ROOT_ATTRIBUTE + "]") !== null;
			} catch {
				return false;
			}
		}

		/**
		 * Whether any record of a rightbar-column batch can affect the control.
		 * Missing records (a test double calling the callback without a batch)
		 * means "reconcile", the conservative direction.
		 * @param {MutationRecord[] | undefined} records - batch supplied by the observer.
		 * @returns {boolean} true when reconciliation is warranted.
		 */
		function dockSideMutationRelevant(records) {
			if (records === null || records === undefined) return true;
			for (var i = 0; i < records.length; i++) {
				var record = records[i];
				var lists = [record.addedNodes, record.removedNodes];
				for (var l = 0; l < lists.length; l++) {
					var list = lists[l];
					if (list === null || list === undefined) continue;
					for (var j = 0; j < list.length; j++) {
						if (dockSideMutationTouchesControl(list[j])) return true;
					}
				}
			}
			return false;
		}

		// ── Dock controller ───────────────────────────────────────────────────
		/**
		 * Own the browser-only docking behavior. It never touches the React tree:
		 * it adds one attribute, one stylesheet, one resize handle and two root
		 * CSS variables, and removes them all again on dispose.
		 * @param {object} options - preferences, persistence and copy.
		 * @returns {object} controller with start/applyPosition/applyHeight/resetHeight.
		 */
		function createDockController(options) {
			var prefs = options.prefs;
			var persist = options.persist;
			var t = options.t;
			var frame = null;
			var observer = null;
			var handle = null;
			var centerColumn = null;
			var heartbeat = null;
			var resizeListener = null;
			var drag = null;
			var raf = null;
			var widthRaf = null;
			var lastSidebarWidth = null;
			var started = false;
			var dockSideRoots = [];
			var dockSideObserver = null;
			var dockSideObservedHost = null;
			var dockSideRaf = null;

			/**
			 * Write one dock custom property on the frame, where it inherits into
			 * every rule that reads it. Writing on :root would restyle the whole
			 * document on each drag frame; the frame scopes that invalidation.
			 * @param {string} name - custom property.
			 * @param {string} value - property value.
			 */
			function setDockVariable(name, value) {
				try {
					if (typeof document === "undefined") return;
					var target = frame !== null && frame.isConnected ? frame : null;
					if (target !== null) target.style.setProperty(name, value);
					else document.documentElement.style.setProperty(name, value);
				} catch {
					/* CSS variables are a progressive enhancement. */
				}
			}

			/**
			 * Remove one dock custom property from both possible hosts.
			 * @param {string} name - custom property.
			 */
			function removeDockVariable(name) {
				try {
					if (typeof document === "undefined") return;
					if (frame !== null) frame.style.removeProperty(name);
				} catch {
					/* ignore */
				}
				try {
					document.documentElement.style.removeProperty(name);
				} catch {
					/* ignore */
				}
			}

			function frameHeight() {
				try {
					var current = frame !== null && frame.isConnected ? frame : findFrame();
					if (current !== null) {
						var height = current.getBoundingClientRect().height;
						if (height > 0) return height;
					}
					return typeof window !== "undefined" && window.innerHeight > 0 ? window.innerHeight : 800;
				} catch {
					return 800;
				}
			}

			function defaultHeight() {
				return clampDockHeight(Math.round(frameHeight() * DEFAULT_HEIGHT_RATIO), frameHeight());
			}

			function currentDockHeight() {
				try {
					var column = typeof document === "undefined" ? null : document.querySelector("[data-rightbar-col]");
					if (column !== null) {
						var height = column.getBoundingClientRect().height;
						if (height > 0) return height;
					}
				} catch {
					/* fall through */
				}
				return frameHeight();
			}

			/**
			 * Publish the current height and its bounds on the focusable
			 * separator. `aria-valuenow` is the panel height the handle
			 * actually controls; min and max come from the same helper as
			 * clamping. No writes when the handle is absent (right mode).
			 * @returns {void}
			 */
			function syncHandleSemantics() {
				if (handle === null) return;
				try {
					var total = frameHeight();
					var bounds = dockHeightBounds(total);
					handle.setAttribute("aria-valuemin", String(bounds.min));
					handle.setAttribute("aria-valuemax", String(bounds.max));
					handle.setAttribute("aria-valuenow", String(clampDockHeight(prefs.height, total)));
				} catch {
					/* The range is an enhancement; resizing still works. */
				}
			}

			function applyHeightValue() {
				try {
					if (typeof document === "undefined") return;
					var height = prefs.height;
					if (!Number.isFinite(height) || height <= 0) {
						height = defaultHeight();
						prefs.height = height;
					}
					setDockVariable("--dsh-dock-height", height + "px");
				} catch {
					/* CSS variables are a progressive enhancement. */
				}
			}

			function syncSidebarWidth() {
				try {
					if (typeof document === "undefined") return;
					// A height drag owns the frame style for its duration; the left
					// sidebar cannot change under a captured pointer, so skip the work.
					if (drag !== null) return;
					// Only bottom mode reads this variable; skipping the write in right
					// mode keeps first-party width drags from paying a restyle per frame.
					if (prefs.position !== "bottom") {
						if (lastSidebarWidth !== null) {
							lastSidebarWidth = null;
							removeDockVariable("--dsh-dock-sidebar-width");
						}
						return;
					}
					var current = frame !== null && frame.isConnected ? frame : findFrame();
					if (current === null) return;
					var parsed = parseSidebarTrack(current.style ? current.style.gridTemplateColumns : "");
					if (parsed === null) {
						try {
							parsed = parseSidebarTrack(window.getComputedStyle(current).gridTemplateColumns);
						} catch {
							parsed = null;
						}
					}
					if (parsed === null) {
						if (lastSidebarWidth !== null) {
							lastSidebarWidth = null;
							removeDockVariable("--dsh-dock-sidebar-width");
						}
						return;
					}
					var value = parsed + "px";
					if (value === lastSidebarWidth) return;
					lastSidebarWidth = value;
					setDockVariable("--dsh-dock-sidebar-width", value);
				} catch {
					/* ignore */
				}
			}

			function scheduleSidebarWidth() {
				if (widthRaf !== null) return;
				try {
					widthRaf = requestAnimationFrame(function () {
						widthRaf = null;
						syncSidebarWidth();
					});
				} catch {
					widthRaf = null;
					syncSidebarWidth();
				}
			}

			function applyPosition() {
				try {
					if (typeof document === "undefined") return;
					var current = frame !== null && frame.isConnected ? frame : findFrame();
					if (current === null) return;
					if (prefs.position === "bottom") current.setAttribute(POSITION_ATTRIBUTE, "bottom");
					else current.removeAttribute(POSITION_ATTRIBUTE);
					syncSidebarWidth();
				} catch {
					/* ignore */
				}
				syncDockSideControls(t, prefs.position, dockSideRoots);
			}

			/**
			 * Apply a position chosen from the top-strip Dock side radiogroup.
			 * Keeps the existing `prefs.position` contract and persistence path.
			 * @param {"right" | "bottom"} next - chosen side.
			 * @returns {boolean} true when the preference changed.
			 */
			function choosePosition(next) {
				try {
					if (prefs.dockEnabled === false) return false;
					if (next !== "right" && next !== "bottom") return false;
					if (prefs.position === next) {
						syncDockSideControls(t, prefs.position, dockSideRoots);
						return false;
					}
					prefs.position = next;
					persist();
					applyPosition();
					syncHandleSemantics();
					return true;
				} catch {
					return false;
				}
			}

			/**
			 * Drop the private-DOM observer and forget its host.
			 * @returns {void}
			 */
			function releaseDockSideObserver() {
				try {
					if (dockSideObserver !== null) dockSideObserver.disconnect();
				} catch {
					/* ignore */
				}
				dockSideObserver = null;
				dockSideObservedHost = null;
			}

			/**
			 * Watch the rightbar column for the strip chrome appearing, being
			 * replaced, or changing pane. The observer is private-DOM-only and
			 * best effort: the 1s heartbeat still reconciles the control if the
			 * observer API is absent.
			 * @returns {void}
			 */
			function ensureDockSideObserver() {
				try {
					if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
					var host = document.querySelector("[data-rightbar-col]");
					if (host === null) {
						releaseDockSideObserver();
						return;
					}
					if (dockSideObserver !== null && dockSideObservedHost === host) return;
					releaseDockSideObserver();
					dockSideObserver = new MutationObserver(function (records) {
						if (dockSideMutationRelevant(records)) scheduleDockSideRefresh();
					});
					dockSideObserver.observe(host, { childList: true, subtree: true });
					dockSideObservedHost = host;
				} catch {
					releaseDockSideObserver();
				}
			}

			/**
			 * Coalesce DOM-change notifications into one rAF reconciliation.
			 * @returns {void}
			 */
			function scheduleDockSideRefresh() {
				if (!started || dockSideRaf !== null) return;
				try {
					dockSideRaf = requestAnimationFrame(function () {
						dockSideRaf = null;
						if (!started) return;
						ensureDockSideControls(t, choosePosition, prefs.position, dockSideRoots);
						ensureDockSideObserver();
					});
				} catch {
					dockSideRaf = null;
					ensureDockSideControls(t, choosePosition, prefs.position, dockSideRoots);
				}
			}

			function attachFrame(next) {
				detachFrame();
				frame = next;
				lastSidebarWidth = null;
				if (frame === null || typeof MutationObserver === "undefined") return;
				try {
					observer = new MutationObserver(scheduleSidebarWidth);
					observer.observe(frame, { attributes: true, attributeFilter: ["style"] });
				} catch {
					observer = null;
				}
			}

			function detachFrame() {
				if (observer !== null) {
					try {
						observer.disconnect();
					} catch {
						/* ignore */
					}
					observer = null;
				}
				frame = null;
			}

			function ensureCenterColumn() {
				try {
					if (typeof document === "undefined") return;
					var column = document.querySelector("[data-rightbar-col]");
					var center = column !== null ? column.previousElementSibling : null;
					if (center === null || center.nodeType !== 1) return;
					if (centerColumn !== center) {
						if (centerColumn !== null) {
							try {
								centerColumn.removeAttribute("data-dsh-dock-center-col");
							} catch {
								/* ignore */
							}
						}
						centerColumn = center;
					}
					if (!centerColumn.hasAttribute("data-dsh-dock-center-col")) {
						centerColumn.setAttribute("data-dsh-dock-center-col", "");
					}
				} catch {
					/* The padding marker is a progressive enhancement. */
				}
			}

			function ensureHandle() {
				try {
					if (typeof document === "undefined" || document.body === null) return;
					var column = document.querySelector("[data-rightbar-col]");
					if (column === null) return;
					if (handle === null) {
						handle = document.createElement("div");
						handle.setAttribute(HANDLE_ATTRIBUTE, "");
						handle.setAttribute("role", "separator");
						handle.setAttribute("aria-orientation", "horizontal");
						handle.setAttribute("tabindex", "0");
						handle.setAttribute("aria-label", translate(t, "resizeAria"));
						handle.setAttribute("aria-description", translate(t, "resizeAriaHint"));
						handle.addEventListener("pointerdown", onPointerDown);
						handle.addEventListener("pointermove", onPointerMove);
						handle.addEventListener("pointerup", onPointerUp);
						handle.addEventListener("pointercancel", onPointerUp);
						handle.addEventListener("lostpointercapture", onPointerUp);
						handle.addEventListener("keydown", onKeyDown);
						handle.addEventListener("dblclick", onDoubleClick);
					}
					if (handle.parentElement !== column) column.appendChild(handle);
				} catch {
					/* A failed handle only removes the resize affordance. */
				}
			}

			function setFrameDragging(on) {
				try {
					if (frame === null) return;
					if (on) frame.setAttribute(DRAGGING_ATTRIBUTE, "");
					else frame.removeAttribute(DRAGGING_ATTRIBUTE);
				} catch {
					/* ignore */
				}
			}

			function setHeight(value, persistNow) {
				var next = clampDockHeight(value, frameHeight());
				prefs.height = next;
				applyHeightValue();
				syncHandleSemantics();
				if (persistNow) persist();
				return next;
			}

			function onPointerDown(event) {
				try {
					if (prefs.position !== "bottom") return;
					if (event.button !== undefined && event.button !== 0) return;
					var column = document.querySelector("[data-rightbar-col]");
					if (column === null) return;
					var rect = column.getBoundingClientRect();
					if (rect.height <= 0) return;
					event.preventDefault();
					drag = {
						pointerId: event.pointerId,
						startY: event.clientY,
						clientY: event.clientY,
						startHeight: rect.height,
						applied: rect.height,
						// Read the frame height once per drag: pointermove must not force
						// a synchronous layout on every raw pointer event.
						frameHeight: frameHeight(),
					};
					try {
						handle.setPointerCapture(event.pointerId);
					} catch {
						/* Pointer capture is optional on older engines. */
					}
					setFrameDragging(true);
				} catch {
					drag = null;
				}
			}

			function onPointerMove(event) {
				if (drag === null || event.pointerId !== drag.pointerId) return;
				drag.clientY = event.clientY;
				if (raf !== null) return;
				raf = requestAnimationFrame(function () {
					raf = null;
					if (drag === null) return;
					var next = clampDockHeight(drag.startHeight - (drag.clientY - drag.startY), drag.frameHeight);
					if (next === drag.applied) return;
					drag.applied = next;
					prefs.height = next;
					applyHeightValue();
					try {
						handle.setAttribute("aria-valuenow", String(next));
					} catch {
						/* The range is an enhancement; resizing still works. */
					}
				});
			}

			function onPointerUp(event) {
				if (drag === null) return;
				if (event !== undefined && event.pointerId !== undefined && event.pointerId !== drag.pointerId) return;
				var finalHeight = clampDockHeight(
					drag.startHeight - (drag.clientY - drag.startY),
					drag.frameHeight,
				);
				if (raf !== null) {
					try {
						cancelAnimationFrame(raf);
					} catch {
						/* ignore */
					}
					raf = null;
				}
				drag = null;
				setFrameDragging(false);
				setHeight(finalHeight, true);
			}

			function onKeyDown(event) {
				try {
					if (event.key === "Enter") {
						event.preventDefault();
						setHeight(defaultHeight(), true);
						return;
					}
					if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
					event.preventDefault();
					var delta = event.shiftKey ? 64 : 16;
					var base = currentDockHeight();
					setHeight(base + (event.key === "ArrowUp" ? delta : -delta), true);
				} catch {
					/* ignore */
				}
			}

			function onDoubleClick(event) {
				try {
					event.preventDefault();
					setHeight(defaultHeight(), true);
				} catch {
					/* ignore */
				}
			}

			function clampToFrame() {
				try {
					if (!Number.isFinite(prefs.height) || prefs.height <= 0) return;
					var clamped = clampDockHeight(prefs.height, frameHeight());
					if (clamped !== prefs.height) {
						prefs.height = clamped;
						applyHeightValue();
					}
				} catch {
					/* ignore */
				}
			}

			function tick() {
				try {
					if (typeof document === "undefined") return;
					// A drag frame already owns the layout work this heartbeat would
					// repeat; skip it so the pointer path stays the only writer.
					if (drag !== null) return;
					var next = findFrame();
					if (next !== frame) {
						attachFrame(next);
						applyPosition();
						applyHeightValue();
						syncSidebarWidth();
					}
					ensureCenterColumn();
					ensureHandle();
					syncHandleSemantics();
					ensureDockSideControls(t, choosePosition, prefs.position, dockSideRoots);
					ensureDockSideObserver();
				} catch {
					/* The heartbeat must never surface an error. */
				}
			}

			function start() {
				if (started) return dispose;
				started = true;
				// The stylesheet is owned by apply(); docking never installs or
				// removes it, so the status bar keeps its rules either way.
				tick();
				try {
					heartbeat = setInterval(tick, HEARTBEAT_MS);
					resizeListener = function () {
						syncSidebarWidth();
						clampToFrame();
						syncHandleSemantics();
					};
					if (typeof window !== "undefined") window.addEventListener("resize", resizeListener);
				} catch {
					/* interval/listener failure only stops later re-attachment. */
				}
				return dispose;
			}

			function dispose() {
				if (!started) return;
				started = false;
				try {
					if (heartbeat !== null) clearInterval(heartbeat);
				} catch {
					/* ignore */
				}
				heartbeat = null;
				try {
					if (resizeListener !== null && typeof window !== "undefined") window.removeEventListener("resize", resizeListener);
				} catch {
					/* ignore */
				}
				resizeListener = null;
				if (raf !== null) {
					try {
						cancelAnimationFrame(raf);
					} catch {
						/* ignore */
					}
					raf = null;
				}
				if (widthRaf !== null) {
					try {
						cancelAnimationFrame(widthRaf);
					} catch {
						/* ignore */
					}
					widthRaf = null;
				}
				if (dockSideRaf !== null) {
					try {
						cancelAnimationFrame(dockSideRaf);
					} catch {
						/* ignore */
					}
					dockSideRaf = null;
				}
				releaseDockSideObserver();
				for (var dockSideIndex = dockSideRoots.length - 1; dockSideIndex >= 0; dockSideIndex--) {
					try {
						dockSideRoots[dockSideIndex].remove();
					} catch {
						/* ignore */
					}
				}
				dockSideRoots.length = 0;
				lastSidebarWidth = null;
				drag = null;
				setFrameDragging(false);
				try {
					if (frame !== null) frame.removeAttribute(POSITION_ATTRIBUTE);
				} catch {
					/* ignore */
				}
				// The variables live on the frame, so clear them before dropping it.
				removeDockVariable("--dsh-dock-height");
				removeDockVariable("--dsh-dock-sidebar-width");
				detachFrame();
				try {
					if (handle !== null && handle.parentElement !== null) handle.remove();
				} catch {
					/* ignore */
				}
				handle = null;
				try {
					if (centerColumn !== null) centerColumn.removeAttribute("data-dsh-dock-center-col");
				} catch {
					/* ignore */
				}
				centerColumn = null;
				// The stylesheet belongs to apply(), not to this controller: disposing
				// docking must leave the bar's rules in place.
			}

			return {
				start: start,
				dispose: dispose,
				applyPosition: applyPosition,
				applyHeight: applyHeightValue,
				choosePosition: choosePosition,
				resetHeight: function () {
					setHeight(defaultHeight(), true);
				},
			};
		}

		// ── Session status bar: view ──────────────────────────────────────────
		var BAR_CHIPS = [
			{ key: "awaiting", labelKey: "barAwaiting" },
			{ key: "failed", labelKey: "barFailed" },
			{ key: "unread", labelKey: "barUnread" },
			{ key: "running", labelKey: "barRunning" },
			{ key: "today", labelKey: "barToday" },
		];

		/**
		 * Relative time for popover rows ("3分钟" / "3 min").
		 * @param {number} updatedAt - epoch ms.
		 * @param {number} now - current epoch ms.
		 * @param {(key: string) => string} t - translator.
		 * @returns {string} compact label.
		 */
		function relativeTimeLabel(updatedAt, now, t) {
			var delta = Math.max(0, now - (Number(updatedAt) || 0));
			var minutes = Math.floor(delta / 60000);
			if (minutes < 1) return translate(t, "timeNow");
			if (minutes < 60) return translate(t, "timeMinutes").replace("{n}", String(minutes));
			var hours = Math.floor(minutes / 60);
			if (hours < 24) return translate(t, "timeHours").replace("{n}", String(hours));
			var days = Math.floor(hours / 24);
			return translate(t, "timeDays").replace("{n}", String(days));
		}

		/**
		 * Session-status bar entry point.
		 *
		 * Guards the standard snapshot hooks before rendering anything: a host
		 * that does not publish them gets no bar rather than a broken one. The
		 * exception is the preview: sample data needs no host at all, so a host
		 * whose hooks went missing can still show what the bar looks like.
		 * @param {object} props - slot props plus this plugin's injected share.
		 * @returns {object | null} the bar, or null when the host cannot feed it.
		 */
		function StatusBarEntry(props) {
			var ready = typeof props.useSessions === "function"
				&& typeof props.useWorkspaces === "function"
				&& typeof props.useSessionStatus === "function";
			var preview = false;
			try {
				preview = typeof props.getPreview === "function" && props.getPreview() === true;
			} catch {
				preview = false;
			}
			if (!ready && !preview) return null;
			return React.createElement(StatusBar, props);
		}

		/**
		 * The sidebar-foot status bar.
		 *
		 * Collapsed to the 56px rail it is one icon plus a count; expanded it is
		 * one row of chips. Every chip carries its own fixed semantic colour.
		 * @param {object} props - slot props plus injected `{ t, settings, onOpen }`.
		 * @returns {object} the bar element.
		 */
		function StatusBar(props) {
			var t = props.t;
			var wide = props.wide !== false;
			// `props.settings` is read once at registration; the subscribe seat is
			// what keeps the bar in step when a switch moves in Settings.
			var settingsState = React.useState(function () {
				return normalizeStatusBar(typeof props.getSettings === "function" ? props.getSettings() : props.settings);
			});
			var settings = normalizeStatusBar(settingsState[0]);
			var setSettings = settingsState[1];
			React.useEffect(function () {
				if (typeof props.subscribe !== "function") return undefined;
				return props.subscribe(function () {
					try {
						setSettings(normalizeStatusBar(typeof props.getSettings === "function" ? props.getSettings() : props.settings));
					} catch {
						/* A broken settings read leaves the last good value. */
					}
				});
			}, []);
			var popoverRef = React.useRef(null);
			var barRef = React.useRef(null);
			var triggerRef = React.useRef(null);
			var state = React.useState(false);
			var open = state[0];
			var setOpen = state[1];
			var modeState = React.useState("awaiting");
			var mode = modeState[0];
			var setMode = modeState[1];
			var placementState = React.useState(null);
			var placement = placementState[0];
			var setPlacement = placementState[1];
			var tickState = React.useState(0);
			var setTick = tickState[1];

			// The preview switch lives in Settings and must reach this bar too, so the
			// "try it" buttons can show the result without leaving the page.
			var previewState = React.useState(function () {
				return typeof props.getPreview === "function" ? props.getPreview() === true : false;
			});
			var preview = previewState[0];
			var setPreview = previewState[1];
			React.useEffect(function () {
				if (typeof props.subscribePreview !== "function") return undefined;
				return props.subscribePreview(function () {
					try {
						setPreview(typeof props.getPreview === "function" && props.getPreview() === true);
					} catch {
						/* ignore */
					}
				});
			}, []);

			// Relative times and the "today" boundary move on their own; one timer
			// per minute keeps the labels honest without re-deriving on every render.
			React.useEffect(function () {
				if (typeof setInterval !== "function") return undefined;
				var timer = setInterval(function () { setTick(function (value) { return value + 1; }); }, 60000);
				return function () { clearInterval(timer); };
			}, []);

			// The hooks are read through guards rather than called directly: a host
			// that lost them still renders the preview from sample data instead of
			// throwing inside the sidebar.
			var selector = function (value) { return value; };
			var liveList = typeof props.useSessions === "function" ? props.useSessions(selector) : null;
			var liveWorkspaces = typeof props.useWorkspaces === "function" ? props.useWorkspaces(selector) : null;
			var liveStatuses = typeof props.useSessionStatus === "function" ? props.useSessionStatus(selector) : null;
			var now = Date.now();

			// What the live data says right now, independent of the preview. It
			// decides both the auto-exit and what the bar falls back to.
			var liveView = deriveStatusView({
				list: liveList,
				workspaces: liveWorkspaces,
				statuses: liveStatuses,
				settings: settings,
				now: now,
			});
			var liveHasAttention = hasRealAttention(liveView.counts);

			// Real work outranks sample data: turn the preview off as soon as the
			// host reports something that needs a human, so the bar never hides a
			// waiting session behind a demo. Dropping the switch also clears it in
			// Settings, leaving no stale "on" state behind.
			React.useEffect(function () {
				if (!preview || !liveHasAttention) return;
				setPreview(false);
				if (typeof props.setPreview === "function") {
					try {
						props.setPreview(false);
					} catch {
						/* The bar already shows live data; the switch is cosmetic. */
					}
				}
			}, [preview, liveHasAttention]);

			// A preview that could not be turned off (no setter seat) still yields
			// to live data rather than painting samples over real work.
			var showingPreview = preview && !liveHasAttention;
			var view = liveView;
			if (showingPreview) {
				var sample = buildPreviewSnapshot(liveList, liveWorkspaces, now);
				view = deriveStatusView({
					list: sample.list,
					workspaces: sample.workspaces,
					statuses: sample.statuses,
					settings: settings,
					now: now,
				});
			}
			var tone = barTone(view.counts, settings);
			var visible = BAR_CHIPS.filter(function (chip) {
				return chipVisible(chip.key, view.counts, settings);
			});
			// The popover is only alive while its chip is still on the bar. A count
			// can drop to zero, a switch can be turned off in Settings, or the whole
			// bar can be disabled — in each case the stale open mode must not leave
			// an "empty" popover (or a ghost that reopens next time the chip returns).
			var popupOpen = popoverShouldShow(open, settings.enabled === true, visible, mode);

			React.useEffect(function () {
				if (!popupOpen || typeof document === "undefined") return undefined;
				var onPointerDown = function (event) {
					var node = popoverRef.current;
					var bar = barRef.current;
					var target = event.target;
					if (node && target && typeof node.contains === "function" && node.contains(target)) return;
					if (bar && target && typeof bar.contains === "function" && bar.contains(target)) return;
					setOpen(false);
				};
				var onKeyDown = function (event) {
					if (event.key !== "Escape" || event.defaultPrevented) return;
					event.preventDefault();
					restorePopoverTriggerFocus(popoverRef.current, triggerRef.current, document);
					setOpen(false);
				};
				document.addEventListener("pointerdown", onPointerDown, true);
				document.addEventListener("keydown", onKeyDown, true);
				return function () {
					document.removeEventListener("pointerdown", onPointerDown, true);
					document.removeEventListener("keydown", onKeyDown, true);
				};
			}, [popupOpen]);

			// Keep the open filter's state in sync with what is actually rendered:
			// once its chip disappears, forget the mode so it does not magically
			// reopen when the same count comes back.
			React.useEffect(function () {
				if (open && !popupOpen) setOpen(false);
			}, [open, popupOpen]);

			// While the popover is open, follow the anchor every frame. A fixed
			// popover cannot rely on a single measurement: the user may drag the
			// window, resize or collapse the sidebar, or another footer plugin may
			// mount and shift the bar. Only changed numbers cause a re-render.
			React.useEffect(function () {
				if (!popupOpen) return undefined;
				return installPopoverPlacementFollower(barRef, setPlacement, typeof window !== "undefined" ? window : null);
			}, [popupOpen]);

			// Opening with Enter / Space on a chip or the rail must not leave
			// focus on the trigger: the popover precedes the chips in DOM order,
			// so Tab would skip its rows entirely. Move focus into the dialog
			// after it is mounted; changing the active filter repeats that so
			// the new list is immediately usable from the keyboard.
			React.useEffect(function () {
				if (!popupOpen) return undefined;
				focusPopoverOnOpen(popoverRef.current);
				return undefined;
			}, [popupOpen, mode]);

			if (settings.enabled !== true) return null;
			// Nothing to report: leave the foot exactly as the host drew it.
			if (visible.length === 0) return null;

			/**
			 * Anchor the popover above the bar, inside the window.
			 * @returns {void}
			 */
			function place() {
				var next = barPopoverPlacement(barRef.current, typeof window !== "undefined" ? window : null);
				setPlacement(function (previous) {
					return samePopoverPlacement(previous, next) ? previous : next;
				});
			}

			/**
			 * Open the popover on one chip, or close it when already open there.
			 * @param {string} key - chip key.
			 * @param {object} [event] - the click that opened it; its currentTarget is the focus to restore.
			 * @returns {void}
			 */
			function openWith(key, event) {
				try {
					if (event !== null && event !== undefined && event.currentTarget !== null && event.currentTarget !== undefined) {
						triggerRef.current = event.currentTarget;
					}
				} catch {
					triggerRef.current = null;
				}
				if (open && mode === key) {
					setOpen(false);
					return;
				}
				setMode(key);
				place();
				setOpen(true);
			}

			/**
			 * Open one session and record it as read.
			 * @param {string} sessionId - target session.
			 * @returns {void}
			 */
			function openSession(sessionId) {
				// A sample row has no session behind it: close and do nothing, rather
				// than asking the host to open an id it has never heard of.
				if (isPreviewId(sessionId)) {
					setOpen(false);
					return;
				}
				setOpen(false);
				if (typeof props.onOpen !== "function") return;
				try {
					props.onOpen(sessionId);
				} catch {
					/* Navigation is the host's; a refusal leaves the bar usable. */
				}
			}

			var rows = [];
			for (var group of view.groups) {
				for (var row of group.rows) rows.push({ group: group.title, row: row });
			}
			var matching = rows.filter(function (entry) {
				return entry.row[mode] === true;
			});

			// Custom palette colours travel as inline custom properties so the bar,
			// the collapsed rail and the popover share one source. Presets keep
			// using the stylesheet rules unchanged.
			var customVars = settings.palette === "custom" ? customPaletteVars(settings.custom) : null;
			var liveSummary = barLiveSummary(view.counts, visible, t);

			var popover = popupOpen && placement !== null
				? React.createElement("div", {
					className: "wbp-pop",
					ref: popoverRef,
					style: Object.assign({ left: placement.left + "px", bottom: placement.bottom + "px", width: placement.width + "px" }, customVars || {}),
					role: "dialog",
					tabIndex: -1,
					"aria-label": translate(t, "barTitle"),
					// The list carries the same look as the chips that opened it:
					// palette colours for the row markers, and the glyph look in the
					// icon + number style. Set here because the popover is fixed and
					// can hang off the collapsed rail as well as the bar.
					"data-style": settings.style,
					"data-palette": settings.palette,
				},
					React.createElement("div", { className: "wbp-popHead" },
						React.createElement("span", { className: "wbp-popTitle" }, translate(t, BAR_CHIP_LABEL[mode])),
						React.createElement("span", { className: "wbp-popCount" }, String(matching.length))
					),
					matching.length === 0
						? React.createElement("div", { className: "wbp-popEmpty" }, translate(t, "barEmpty"))
						: React.createElement("div", { className: "wbp-popBody" },
							matching.map(function (entry) {
								return React.createElement("button", {
									key: entry.row.id,
									type: "button",
									className: "wbp-popRow",
									"data-dot": entry.row.dot,
									onClick: function () { openSession(entry.row.id); },
								},
									React.createElement("span", { className: "wbp-dot", "data-dot": entry.row.dot, "aria-hidden": "true" },
										settings.style === "glyph" && entry.row.dot === "ongoing"
											? [
												React.createElement("span", { key: "track", className: "wbp-glyphTrack" }),
												React.createElement("span", { key: "rotor", className: "wbp-glyphRotor" },
													React.createElement("span", { className: "wbp-glyphClip", "data-side": "left" },
														React.createElement("span", { className: "wbp-glyphArc" })
													),
													React.createElement("span", { className: "wbp-glyphClip", "data-side": "right" },
														React.createElement("span", { className: "wbp-glyphArc" })
													)
												),
											]
											: null
									),
									React.createElement("span", { className: "wbp-popRowBody" },
										React.createElement("span", { className: "wbp-popRowTitle" }, entry.row.title === "" ? translate(t, "barUntitled") : entry.row.title),
										entry.group === ""
											? null
											: React.createElement("span", { className: "wbp-popRowGroup" }, entry.group)
									),
									React.createElement("span", { className: "wbp-popRowTime" }, relativeTimeLabel(entry.row.updatedAt, now, t))
								);
							})
						)
				)
				: null;

			var toneAttr = tone === null ? "none" : tone;
			var pulse = settings.pulse === true && view.counts.awaiting > 0;

			if (!wide) {
				return React.createElement("div", {
					className: "wbp-rail",
					ref: barRef,
					"data-tone": toneAttr,
					"data-pulse": pulse ? "true" : "false",
					// The rail's own colour and the popover hanging off it read the
					// same palette / style variables as the expanded bar.
					"data-style": settings.style,
					"data-palette": settings.palette,
					"data-solid": settings.solid ? "true" : "false",
					style: customVars || undefined,
				},
					popover,
					React.createElement("span", {
						className: "wbp-srOnly",
						role: "status",
						"aria-live": "polite",
						"aria-atomic": "true",
					}, liveSummary),
					React.createElement("button", {
						type: "button",
						className: "wbp-railButton",
						"aria-label": liveSummary,
						"aria-haspopup": "dialog",
						"aria-expanded": popupOpen ? "true" : "false",
						title: translate(t, "barTitle"),
						onClick: function (event) {
							try {
								if (event !== null && event !== undefined && event.currentTarget !== null && event.currentTarget !== undefined) {
									triggerRef.current = event.currentTarget;
								}
							} catch {
								triggerRef.current = null;
							}
							if (popupOpen) { setOpen(false); return; }
							setMode(tone === null ? "awaiting" : tone);
							place();
							setOpen(true);
						},
					},
						React.createElement("span", { className: "wbp-railBadge" }, String(attentionTotal(view.counts)))
					)
				);
			}

			return React.createElement("div", {
				className: "wbp-bar",
				ref: barRef,
				"data-tone": toneAttr,
				"data-pulse": pulse ? "true" : "false",
				"data-preview": showingPreview ? "true" : "false",
				// The look is entirely attribute-driven, so a settings change repaints
				// without re-registering anything.
				"data-style": settings.style,
				"data-palette": settings.palette,
				"data-radius": settings.radius,
				"data-solid": settings.solid ? "true" : "false",
				style: customVars || undefined,
			},
				popover,
				React.createElement("span", {
					className: "wbp-srOnly",
					role: "status",
					"aria-live": "polite",
					"aria-atomic": "true",
				}, liveSummary),
				React.createElement("div", { className: "wbp-chips", role: "group", "aria-label": translate(t, "barTitle") },
					visible.map(function (chip) {
						return React.createElement("button", {
							key: chip.key,
							type: "button",
							className: "wbp-chip",
							"data-chip": chip.key,
							"data-active": popupOpen && mode === chip.key ? "true" : "false",
							"aria-pressed": popupOpen && mode === chip.key ? "true" : "false",
							"aria-haspopup": "dialog",
							"aria-expanded": popupOpen && mode === chip.key ? "true" : "false",
							onClick: function (event) { openWith(chip.key, event); },
						},
							React.createElement("span", {
								className: "wbp-glyph",
								"data-glyph": chip.key,
								"aria-hidden": "true",
							},
								chip.key === "running"
									? [
										React.createElement("span", { key: "track", className: "wbp-glyphTrack" }),
										React.createElement("span", { key: "rotor", className: "wbp-glyphRotor" },
											React.createElement("span", { className: "wbp-glyphClip", "data-side": "left" },
												React.createElement("span", { className: "wbp-glyphArc" })
											),
											React.createElement("span", { className: "wbp-glyphClip", "data-side": "right" },
												React.createElement("span", { className: "wbp-glyphArc" })
											)
										),
									]
									: null
							),
							React.createElement("span", { className: "wbp-chipLabel" }, translate(t, chip.labelKey)),
							React.createElement("span", { className: "wbp-chipCount" },
								React.createElement(CountValue, { value: view.counts[chip.key] })
							)
						);
					})
				)
			);
		}

		/**
		 * One chip's number, with a slide when it changes.
		 *
		 * The key carries the value, so each change mounts a fresh node and the
		 * CSS slide-in runs exactly once. Without the changing key React would
		 * reuse the node and the animation would never restart.
		 * @param {object} props - `{ value }`.
		 * @returns {object} the figure element.
		 */
		function CountValue(props) {
			var value = Number(props.value) || 0;
			return React.createElement("span", { key: "n-" + value }, String(value));
		}

		/** Chip key to copy key, so the popover title can name the open filter. */
		var BAR_CHIP_LABEL = {
			awaiting: "barAwaiting",
			failed: "barFailed",
			unread: "barUnread",
			running: "barRunning",
			today: "barToday",
		};

		/**
		 * The "Right sidebar" tab: master switches for docking and terminal
		 * auto-detection.
		 *
		 * Both are plugin features around the right sidebar, so they live in the
		 * same place instead of being scattered in the menu or in unrelated tabs.
		 * The state is read through injected getters and refreshed from the shared
		 * settings subscription — reading the getter only on render would leave a
		 * switch frozen after a write that is refused or normalised.
		 * @param {object} props - `t`, the two getters, `subscribe`, `onToggle`.
		 * @returns {object} the panel element.
		 */
		function SidebarSettings(props) {
			var t = props.t;
			var read = function () {
				var dock = true;
				var shell = true;
				try {
					if (typeof props.getDockEnabled === "function") dock = props.getDockEnabled() !== false;
				} catch {
					/* An unreadable preference keeps the feature on, matching the Host. */
				}
				try {
					if (typeof props.getShellEnabled === "function") shell = props.getShellEnabled() !== false;
				} catch {
					/* ignore */
				}
				return { dock: dock, shell: shell };
			};
			var state = React.useState(read);
			var features = state[0];
			var setFeatures = state[1];
			var hostState = React.useState(function () {
				return readHostSync(props, SHELL_ENABLED_FIELD);
			});
			var shellSync = hostState[0];
			var setShellSync = hostState[1];
			React.useEffect(function () {
				if (typeof props.subscribe !== "function") return undefined;
				return props.subscribe(function () {
					setFeatures(read());
					setShellSync(readHostSync(props, SHELL_ENABLED_FIELD));
				});
			}, []);

			/**
			 * Flip one feature switch and re-read what was actually stored.
			 * @param {string} key - `dockEnabled` or `shellEnabled`.
			 * @param {boolean} next - desired state.
			 * @returns {void}
			 */
			var commit = function (key, next) {
				if (typeof props.onToggle !== "function") return;
				try {
					props.onToggle(key, next === true);
				} catch {
					/* A refused write leaves the control where the host put it. */
				}
				setFeatures(read());
			};

			/**
			 * One switch row with its own accessible name.
			 * @param {string} key - preference field.
			 * @param {string} labelKey - visible label and aria-label copy key.
			 * @param {string} hintKey - hint copy key.
			 * @param {boolean} on - current state.
			 * @param {{ phase: string, error: string | null }} sync - Host-sync state for this field.
			 * @returns {object} row element.
			 */
			var switchRow = function (key, labelKey, hintKey, on, sync) {
				var blocked = sync.phase === "pending" || sync.phase === "loading"
					|| sync.phase === "unavailable" || sync.phase === "readonly";
				var busy = sync.phase === "pending" || sync.phase === "loading";
				var feedback = hostSyncFeedback(t, sync, function () { commit(key, !on); });
				return React.createElement("div", { className: "wbp-settingRow", key: key },
					React.createElement("div", { className: "wbp-settingCopy" },
						React.createElement("span", { className: "wbp-settingLabel" }, translate(t, labelKey)),
						React.createElement("span", { className: "wbp-settingHint" }, translate(t, hintKey)),
						feedback
					),
					React.createElement("button", {
						type: "button",
						role: "switch",
						className: "wbp-switch",
						"data-on": on ? "true" : "false",
						"aria-checked": on ? "true" : "false",
						"aria-label": translate(t, labelKey),
						disabled: blocked,
						"aria-busy": busy ? "true" : undefined,
						"data-disabled": blocked ? "true" : "false",
						onClick: function () { commit(key, !on); },
					},
						React.createElement("span", { className: "wbp-switchTrack", "data-on": on ? "true" : "false", "aria-hidden": "true" },
							React.createElement("span", { className: "wbp-switchThumb" })
						)
					)
				);
			};

			return React.createElement("div", { className: "wbp-panel", role: "tabpanel", "aria-label": translate(t, "tabSidebar") },
				React.createElement("div", { className: "wbp-sectionTitle", style: { marginTop: "2px" } }, translate(t, "sidebarDockSection")),
				switchRow("dockEnabled", "sidebarDockEnabled", "sidebarDockEnabledHint", features.dock, { phase: "ready", error: null }),
				React.createElement("div", { className: "wbp-settingDivider", role: "separator" }),
				React.createElement("div", { className: "wbp-sectionTitle" }, translate(t, "sidebarTerminalSection")),
				switchRow("shellEnabled", "sidebarShellEnabled", "sidebarShellEnabledHint", features.shell, shellSync)
			);
		}

		/**
		 * Plugin settings page: one switch per bar feature.
		 * @param {object} props - slot props plus injected `{ t, settings, onToggle }`.
		 * @returns {object} the settings section body.
		 */
		function StatusBarSettings(props) {
			var t = props.t;
			// The registration injects `getSettings` (a reader), not a snapshot: a
			// plain `props.settings` read here froze every switch at its default.
			var read = function () {
				try {
					return normalizeStatusBar(typeof props.getSettings === "function" ? props.getSettings() : props.settings);
				} catch {
					return normalizeStatusBar(null);
				}
			};
			var state = React.useState(read);
			var settings = normalizeStatusBar(state[0]);
			var setSettings = state[1];
			var previewState = React.useState(function () {
				return typeof props.getPreview === "function" ? props.getPreview() === true : false;
			});
			var preview = previewState[0];
			var setPreview = previewState[1];

			React.useEffect(function () {
				if (typeof props.subscribe !== "function") return undefined;
				return props.subscribe(function () { setSettings(read()); });
			}, []);
			React.useEffect(function () {
				if (typeof props.subscribePreview !== "function") return undefined;
				return props.subscribePreview(function () {
					try {
						setPreview(typeof props.getPreview === "function" && props.getPreview() === true);
					} catch {
						/* ignore */
					}
				});
			}, []);

			/**
			 * Persist one setting.
			 *
			 * Booleans come from the switches; the style / palette / radius pickers
			 * pass a string that `normalizeStatusBar` validates against its allowed
			 * members, so a bad value can never reach storage.
			 * @param {string} key - field name, or `__preview` for the sample switch.
			 * @param {boolean | string} next - desired value.
			 * @returns {void}
			 */
			function commit(key, next) {
				// The preview is not a stored preference: it only affects this mount.
				if (key === "__preview") {
					if (typeof props.setPreview === "function") {
						try {
							props.setPreview(next === true);
						} catch {
							/* ignore */
						}
					}
					setPreview(next === true);
					return;
				}
				if (typeof props.onToggle !== "function") return;
				try {
					props.onToggle(key, next);
				} catch {
					/* A refused write leaves the switch where the host put it. */
				}
				setSettings(read());
			}

			/**
			 * Persist one custom palette colour, keeping the other three.
			 * @param {string} key - awaiting / unread / running / today.
			 * @param {string} value - hex colour.
			 * @returns {void}
			 */
			function commitCustomColor(key, value) {
				var next = normalizeCustomPalette(settings.custom);
				next[key] = normalizePaletteColor(value, next[key]);
				commit("custom", next);
			}

			var rows = [
				{ key: "enabled", labelKey: "settingEnabled", hintKey: "settingEnabledHint" },
				{ key: "awaiting", labelKey: "barAwaiting", hintKey: "settingAwaitingHint" },
				{ key: "failed", labelKey: "barFailed", hintKey: "settingFailedHint" },
				{ key: "unread", labelKey: "barUnread", hintKey: "settingUnreadHint" },
				{ key: "running", labelKey: "barRunning", hintKey: "settingRunningHint" },
				{ key: "today", labelKey: "barToday", hintKey: "settingTodayHint" },
				{ key: "pulse", labelKey: "settingPulse", hintKey: "settingPulseHint" },
				{ key: "solid", labelKey: "settingSolid", hintKey: "settingSolidHint" },
			];

			var switchOf = function (key, labelKey, on, disabled) {
				return React.createElement("button", {
					type: "button",
					role: "switch",
					className: "wbp-switch",
					"data-on": on ? "true" : "false",
					"aria-checked": on ? "true" : "false",
					"aria-label": translate(t, labelKey),
					disabled: disabled === true,
					"data-disabled": disabled === true ? "true" : "false",
					onClick: function () { commit(key, !on); },
				},
					React.createElement("span", { className: "wbp-switchTrack", "data-on": on ? "true" : "false", "aria-hidden": "true" },
						React.createElement("span", { className: "wbp-switchThumb" })
					)
				);
			};

			/**
			 * One labelled row of choices.
			 * @param {string} titleKey - section title copy key.
			 * @param {Array<{ key: string, labelKey: string }>} options - choices.
			 * @param {string} current - selected key.
			 * @param {string} field - settings field this group writes.
			 * @param {boolean} [disabled] - render the choices as unavailable (kept visible so the setting does not vanish).
			 * @returns {object} the group element.
			 */
			function choiceGroup(titleKey, options, current, field, disabled) {
				return React.createElement("div", { key: titleKey },
					React.createElement("div", { className: "wbp-sectionTitle" }, translate(t, titleKey)),
					React.createElement("div", { className: "wbp-seg", role: "group", "aria-label": translate(t, titleKey), "aria-disabled": disabled === true ? "true" : "false" },
						options.map(function (option) {
							var on = current === option.key;
							return React.createElement("button", {
								key: option.key,
								type: "button",
								className: "wbp-segBtn",
								"data-on": on ? "true" : "false",
								"data-disabled": disabled === true ? "true" : "false",
								"aria-pressed": on ? "true" : "false",
								disabled: disabled === true,
								onClick: function () { if (disabled === true) return; commit(field, option.key); },
							}, translate(t, option.labelKey));
						})
					)
				);
			}

			/**
			 * Palette picker: one swatch per preset; the custom swatch shows all
			 * four colours it owns, including the "today" colour that only the
			 * custom palette can change.
			 * @param {string} current - selected palette.
			 * @param {object} custom - the saved custom palette colours.
			 * @returns {object} the swatch row.
			 */
			function paletteGroup(current, custom) {
				var customColours = normalizeCustomPalette(custom);
				return React.createElement("div", { key: "palette" },
					React.createElement("div", { className: "wbp-sectionTitle" }, translate(t, "settingPalette")),
					React.createElement("div", { className: "wbp-seg", role: "group", "aria-label": translate(t, "settingPalette") },
						BAR_PALETTES.map(function (name) {
							var on = current === name;
							var colours = name === "custom"
								? CUSTOM_PALETTE_KEYS.map(function (key) { return customColours[key]; })
								: (PALETTE_SWATCHES[name] || PALETTE_SWATCHES.default);
							return React.createElement("button", {
								key: name,
								type: "button",
								className: "wbp-swatch",
								"data-palette": name,
								"data-on": on ? "true" : "false",
								"aria-pressed": on ? "true" : "false",
								"aria-label": translate(t, "palette." + name),
								onClick: function () { commit("palette", name); },
							},
								React.createElement("span", { className: "wbp-swatchBody" },
									colours.map(function (colour, index) {
										return React.createElement("i", { key: index, style: { background: colour } });
									})
								),
								React.createElement("span", { className: "wbp-swatchName" }, translate(t, "palette." + name))
							);
						})
					)
				);
			}

			/**
			 * Inline editor shown under the swatches while "自定义" is selected.
			 *
			 * Each row has a native colour well and a hex field. The hex field is
			 * uncontrolled (keyed by the committed value) so typing never gets
			 * rewritten mid-edit; valid hex commits on blur / Enter, invalid text
			 * is flagged and restored on blur. The colour well writes live.
			 * @param {object} custom - current custom palette colours.
			 * @returns {object} the editor element.
			 */
			function customPaletteEditor(custom) {
				var current = normalizeCustomPalette(custom);
				var labels = { awaiting: "barAwaiting", unread: "barUnread", running: "barRunning", today: "barToday" };
				return React.createElement("div", { className: "wbp-customPalette" },
					React.createElement("div", { className: "wbp-customPaletteHead" },
						React.createElement("span", { className: "wbp-customPaletteTitle" }, translate(t, "customPaletteTitle")),
						React.createElement("button", {
							type: "button",
							className: "wbp-customPaletteReset",
							onClick: function () { commit("custom", defaultCustomPalette()); },
						}, translate(t, "customPaletteReset"))
					),
					CUSTOM_PALETTE_KEYS.map(function (colourKey) {
						var label = translate(t, labels[colourKey]);
						var value = current[colourKey];
						return React.createElement("div", { className: "wbp-customColorRow", key: colourKey },
							React.createElement("input", {
								type: "color",
								className: "wbp-customColor",
								value: value,
								"aria-label": label + translate(t, "customPaletteColorSuffix"),
								onChange: function (event) { commitCustomColor(colourKey, event.target.value); },
							}),
							React.createElement("span", { className: "wbp-customColorName" }, label),
							React.createElement("input", {
								type: "text",
								className: "wbp-customHex",
								key: colourKey + ":" + value,
								defaultValue: value.toUpperCase(),
								spellCheck: false,
								autoComplete: "off",
								maxLength: 8,
								"aria-label": label + translate(t, "customPaletteHexSuffix"),
								onInput: function (event) {
									var parsed = normalizePaletteColor(event.target.value, null);
									event.target.setAttribute("data-invalid", parsed === null && event.target.value.trim() !== "" ? "true" : "false");
								},
								onBlur: function (event) {
									var parsed = normalizePaletteColor(event.target.value, null);
									if (parsed === null) {
										event.target.value = value.toUpperCase();
										event.target.setAttribute("data-invalid", "false");
										return;
									}
									event.target.setAttribute("data-invalid", "false");
									if (parsed !== value) commitCustomColor(colourKey, parsed);
									else event.target.value = value.toUpperCase();
								},
								onKeyDown: function (event) {
									if (event.key === "Enter") {
										event.preventDefault();
										event.target.blur();
									} else if (event.key === "Escape") {
										event.target.value = value.toUpperCase();
										event.target.setAttribute("data-invalid", "false");
										event.target.blur();
									}
								},
							})
						);
					}),
					React.createElement("div", { className: "wbp-customPaletteFoot" }, translate(t, "customPaletteFoot"))
				);
			}

			// Three panels behind one tab strip. The settings shell gives a section
			// one page and no sub-navigation, so the split lives here: the status
			// bar look, local file links, and the right sidebar's own feature
			// switches. Without it these unrelated topics sat in one column and
			// none of them was findable.
			var tabState = React.useState("appearance");
			var activeTab = tabState[0];
			var setActiveTab = tabState[1];
			var tabOf = function (key, labelKey) {
				var on = activeTab === key;
				return React.createElement("button", {
					key: key,
					type: "button",
					role: "tab",
					className: "wbp-tab",
					"data-on": on ? "true" : "false",
					"aria-selected": on ? "true" : "false",
					onClick: function () { setActiveTab(key); },
				}, translate(t, labelKey));
			};

			var appearancePanel = React.createElement("div", { key: "appearance", className: "wbp-panel", role: "tabpanel" },
				choiceGroup("settingStyle", [
					{ key: "solid", labelKey: "style.solid" },
					{ key: "filled", labelKey: "style.filled" },
					{ key: "dots", labelKey: "style.dots" },
					{ key: "gradient", labelKey: "style.gradient" },
					{ key: "glyph", labelKey: "style.glyph" },
				], settings.style, "style"),
				paletteGroup(settings.palette, settings.custom),
				settings.palette === "custom" ? customPaletteEditor(settings.custom) : null,
				choiceGroup("settingRadius", [
					{ key: "pill", labelKey: "radius.pill" },
					{ key: "small", labelKey: "radius.small" },
					{ key: "square", labelKey: "radius.square" },
				], settings.radius, "radius", settings.style === "glyph"),
				settings.style === "glyph"
					? React.createElement("div", { className: "wbp-settingHint wbp-radiusOff" }, translate(t, "settingRadiusOff"))
					: null,
				React.createElement("div", { className: "wbp-settingDivider", role: "separator" }),
				rows.map(function (row) {
					var on = settings[row.key] === true;
					return React.createElement("div", { className: "wbp-settingRow", key: row.key },
						React.createElement("div", { className: "wbp-settingCopy" },
							React.createElement("span", { className: "wbp-settingLabel" }, translate(t, row.labelKey)),
							React.createElement("span", { className: "wbp-settingHint" }, translate(t, row.hintKey))
						),
						switchOf(row.key, row.labelKey, on, false)
					);
				}),
				React.createElement("div", { className: "wbp-settingDivider", role: "separator" }),
				React.createElement("div", { className: "wbp-settingRow" },
					React.createElement("div", { className: "wbp-settingCopy" },
						React.createElement("span", { className: "wbp-settingLabel" }, translate(t, "settingPreview")),
						React.createElement("span", { className: "wbp-settingHint" }, translate(t, "settingPreviewHint"))
					),
					switchOf("__preview", "settingPreview", preview, false)
				),
				React.createElement("div", { className: "wbp-previewNote", "data-on": preview ? "true" : "false" },
					translate(t, preview ? "settingPreviewOn" : "settingPreviewOff")
				)
			);

			var filePanel = React.createElement("div", { key: "files", className: "wbp-panel", role: "tabpanel" },
				React.createElement(LocalFileSettings, {
					t: t,
					getOpenMode: props.getOpenMode,
					onOpenMode: props.onOpenMode,
					getHostSync: props.getHostSync,
					subscribe: props.subscribe,
				})
			);

			var sidebarPanel = React.createElement(SidebarSettings, {
				key: "sidebar",
				t: t,
				getDockEnabled: props.getDockEnabled,
				getShellEnabled: props.getShellEnabled,
				getHostSync: props.getHostSync,
				subscribe: props.subscribe,
				onToggle: props.onToggle,
			});

			return React.createElement("div", { className: "wbp-settings" },
				React.createElement("div", { className: "wbp-tabs", role: "tablist", "aria-label": translate(t, "settingsTitle") },
					tabOf("appearance", "tabAppearance"),
					tabOf("files", "tabFiles"),
					tabOf("sidebar", "tabSidebar")
				),
				activeTab === "files" ? filePanel : activeTab === "sidebar" ? sidebarPanel : appearancePanel
			);
		}

		/**
		 * Settings-section icon: the same bar glyph the rail uses.
		 * @param {object} props - slot props (`size`, `active`).
		 * @returns {object} the icon element.
		 */
		function LocalFileSettings(props) {
			var t = props.t;
			var read = function () {
				try {
					return normalizeOpenMode(typeof props.getOpenMode === "function" ? props.getOpenMode() : null);
				} catch {
					return defaultOpenMode();
				}
			};
			// Held in state, and refreshed from the settings subscription below.
			// Reading the preference on every render is not enough: a commit does
			// not re-render this component, so the dropdown snapped back to the
			// stored value and every choice looked like it had been ignored.
			var state = React.useState(read);
			var mode = normalizeOpenMode(state[0]);
			var setMode = state[1];
			var hostState = React.useState(function () {
				return readHostSync(props, LINK_ENABLED_FIELD);
			});
			var linkSync = hostState[0];
			var setLinkSync = hostState[1];

			React.useEffect(function () {
				if (typeof props.subscribe !== "function") return undefined;
				return props.subscribe(function () {
					setMode(read());
					setLinkSync(readHostSync(props, LINK_ENABLED_FIELD));
				});
			}, []);

			/**
			 * Persist one open-mode field.
			 * @param {string} field - `enabled` / `fallback`, or a group id via `type:`.
			 * @param {boolean | string} next - desired value.
			 * @returns {void}
			 */
			var commit = function (field, next) {
				if (typeof props.onOpenMode !== "function") return;
				try {
					props.onOpenMode(field, next);
				} catch {
					/* A refused write leaves the control where the host put it. */
				}
				// Re-read even when the host refused: the controls must show what
				// was actually stored, not what was asked for.
				setMode(read());
			};

			var disabled = mode.enabled === false;
			var linkBlocked = linkSync.phase === "pending" || linkSync.phase === "loading"
				|| linkSync.phase === "unavailable" || linkSync.phase === "readonly";
			var linkBusy = linkSync.phase === "pending" || linkSync.phase === "loading";
			var linkFeedback = hostSyncFeedback(t, linkSync, function () { commit("enabled", !mode.enabled); });

			/**
			 * One dropdown row.
			 * @param {string} key - React key and control id.
			 * @param {string} label - visible label.
			 * @param {string} value - current value.
			 * @param {Array<{ id: string, label: string }>} options - choices.
			 * @param {(next: string) => void} onPick - change handler.
			 * @returns {object} the row element.
			 */
			var selectRow = function (key, label, value, options, onPick, extensions) {
				// The group name alone does not say which extensions land in it —
				// "Code" could plausibly hold anything. `title` carries the list:
				// the platform draws that tooltip itself, so there is nothing here
				// to position, theme, or keep out of the way of the panel edges.
				var hasList = Array.isArray(extensions) && extensions.length > 0;
				var extensionText = hasList ? extensions.join("  ") : "";
				return React.createElement("div", {
					className: "wbp-settingRow wbp-openRow",
					key: key,
					"data-disabled": disabled ? "true" : "false",
				},
					React.createElement("div", { className: "wbp-settingCopy" },
						React.createElement("span", { className: "wbp-settingLabel" },
							label,
							hasList
								? React.createElement("span", {
									className: "wbp-info",
									"aria-label": label + ": " + extensionText,
									title: extensionText,
								}, "?")
								: null
						)
					),
					React.createElement("select", {
						className: "wbp-openSelect",
						value: value,
						"aria-label": label,
						disabled: disabled,
						onChange: function (event) {
							onPick(event.target.value);
						},
					},
						options.map(function (option) {
							return React.createElement("option", { key: option.id, value: option.id }, option.label);
						})
					)
				);
			};

			var autoCount = 0;
			var customCount = 0;
			var groupRows = OPEN_MODE_GROUPS.map(function (group) {
				var value = mode.types[group.id] ?? "auto";
				if (value === "auto") autoCount += 1;
				else customCount += 1;
				return selectRow(
					"type-" + group.id,
					translate(t, OPEN_MODE_LABEL_KEY[group.id]),
					value,
					[
						{ id: "auto", label: translate(t, "openModeAuto") },
						{ id: "sidebar", label: translate(t, "openModeSidebar") },
						{ id: "system", label: translate(t, "openModeSystem") },
					],
					function (next) {
						commit("type:" + group.id, next);
					},
					group.extensions
				);
			});

			return React.createElement("div", { className: "wbp-open" },
				React.createElement("div", { className: "wbp-settingDivider", role: "separator" }),
				React.createElement("div", { className: "wbp-sectionTitle" }, translate(t, "openModeTitle")),
				// Scope note, stated up front: these settings only reach links
				// written as file:/// URLs. A bare path in a transcript is rendered
				// as inline code and handled by DSH itself, with no path on the DOM
				// for this plugin to read — so a reader who expects those links to
				// follow these settings would otherwise see them silently ignored.
				React.createElement("div", { className: "wbp-previewNote", "data-on": "false" },
					translate(t, "openModeScope")
				),
				React.createElement("div", { className: "wbp-settingRow" },
					React.createElement("div", { className: "wbp-settingCopy" },
						React.createElement("span", { className: "wbp-settingLabel" }, translate(t, "openModeEnabled")),
						React.createElement("span", { className: "wbp-settingHint" }, translate(t, "openModeEnabledHint")),
						linkFeedback
					),
					React.createElement("button", {
						type: "button",
						role: "switch",
						className: "wbp-switch",
						"data-on": mode.enabled ? "true" : "false",
						"aria-checked": mode.enabled ? "true" : "false",
						"aria-label": translate(t, "openModeEnabled"),
						disabled: linkBlocked,
						"aria-busy": linkBusy ? "true" : undefined,
						"data-disabled": linkBlocked ? "true" : "false",
						onClick: function () { commit("enabled", !mode.enabled); },
					},
						React.createElement("span", { className: "wbp-switchTrack", "data-on": mode.enabled ? "true" : "false", "aria-hidden": "true" },
							React.createElement("span", { className: "wbp-switchThumb" })
						)
					)
				),
				selectRow(
					"fallback",
					translate(t, "openModeDefault"),
					mode.fallback,
					[
						{ id: "smart", label: translate(t, "openModeFallbackSmart") },
						{ id: "sidebar", label: translate(t, "openModeFallbackSidebar") },
						{ id: "system", label: translate(t, "openModeFallbackSystem") },
					],
					function (next) { commit("fallback", next); }
				),
				React.createElement("div", { className: "wbp-settingHint wbp-openHint" },
					translate(t, "openModeFallback" + (mode.fallback === "sidebar" ? "Sidebar" : mode.fallback === "system" ? "System" : "Smart") + "Hint")
				),
				React.createElement("div", { className: "wbp-sectionTitle wbp-openSubtitle" }, translate(t, "openModePerType")),
				groupRows,
				React.createElement("div", { className: "wbp-previewNote", "data-on": disabled ? "true" : "false" },
					disabled
						? translate(t, "openModeOff")
						: translate(t, "openModeSummary").replace("{auto}", String(autoCount)).replace("{custom}", String(customCount))
				)
			);
		}

		/**
		 * Settings-section icon: the same bar glyph the rail uses.
		 * @param {object} props - slot props (`size`, `active`).
		 * @returns {object} the icon element.
		 */
		function StatusBarGlyph(props) {
			var size = Number(props.size) > 0 ? Number(props.size) : 16;
			return React.createElement("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
			},
				React.createElement("rect", { x: 1.5, y: 3, width: 13, height: 1.6, rx: 0.8, fill: "currentColor" }),
				React.createElement("rect", { x: 1.5, y: 7.2, width: 9, height: 1.6, rx: 0.8, fill: "currentColor" }),
				React.createElement("rect", { x: 1.5, y: 11.4, width: 5, height: 1.6, rx: 0.8, fill: "currentColor" })
			);
		}

		// ── Plugin wiring ─────────────────────────────────────────────────────
		// `configForms` carries the link switch to the Host half. Without it in
		// this list the browser cannot see the service at all — assigning to a
		// service that was never injected is not an error in Cordis, the property
		// is simply absent, so the write became a silent no-op and the skill kept
		// being registered after the user turned the feature off.
		var inject = ["slots", "locale", "configForms"];

		/**
		 * Keep the built-in terminal tab bodies mounted while inactive.
		 *
		 * DSH currently unmounts a terminal body on tab switch, which detaches
		 * the Remote attach stream and reconnects (with a fresh screen) when the
		 * tab is activated again. The normal tab-type mechanism already supports
		 * `keepMounted`; the built-in terminal definition simply does not set it.
		 * This is a fail-open runtime supplement: if the registry or definition
		 * shape changes, the stock behavior is left untouched.
		 * @param {object} ctx - client plugin context.
		 * @returns {void}
		 */
		function installTerminalKeepMounted(ctx) {
			try {
				if (typeof ctx.inject !== "function") return;
				ctx.inject(["sidebarRightTabs"], function (scope) {
					var tabs = null;
					try {
						tabs = typeof scope.get === "function" ? scope.get("sidebarRightTabs") : scope.sidebarRightTabs;
					} catch {
						tabs = null;
					}
					if (tabs === null || typeof tabs.get !== "function") return;

					var applied = null;
					var previousValue;
					var hadOwn = false;

					function restoreApplied() {
						if (applied === null) return;
						try {
							if (hadOwn) applied.keepMounted = previousValue;
							else delete applied.keepMounted;
						} catch {
							/* ignore */
						}
						applied = null;
					}

					function ensure() {
						var definition = null;
						try {
							definition = tabs.get("terminal");
						} catch {
							definition = null;
						}
						if (definition === null || definition === applied) return;
						restoreApplied();
						try {
							if (typeof Object.isFrozen === "function" && Object.isFrozen(definition)) return;
							hadOwn = Object.prototype.hasOwnProperty.call(definition, "keepMounted");
							previousValue = definition.keepMounted;
							definition.keepMounted = true;
							applied = definition;
						} catch {
							applied = null;
						}
					}

					ensure();
					var off = null;
					try {
						if (typeof tabs.subscribe === "function") off = tabs.subscribe(ensure);
					} catch {
						off = null;
					}
					scope.effect(function () {
						return function () {
							try {
								if (typeof off === "function") off();
							} catch {
								/* ignore */
							}
							restoreApplied();
						};
					}, "workbench-plus: terminal keepMounted");
				});
			} catch {
				/* Stock tab lifecycle remains in force. */
			}
		}

		/**
		 * Register the More-tools row and, in a browser, the dock behavior.
		 * @param {object} ctx - client plugin context.
		 */
		function apply(ctx) {
			try {
				ctx.effect(function () {
					try {
						return ctx.locale.register(LOCALE_NAMESPACE, { zh: zh, en: en });
					} catch (error) {
						try {
							console.warn("[workbench-plus] locale registration failed", error);
						} catch {
							/* ignore */
						}
						return undefined;
					}
				}, "workbench-plus: copy");
			} catch {
				/* The menu still works with its English fallback. */
			}

			var boundTranslate = null;
			try {
				boundTranslate = ctx.locale.bind(LOCALE_NAMESPACE);
			} catch {
				boundTranslate = null;
			}
			var t = function (key) {
				try {
					var value = typeof boundTranslate === "function" ? boundTranslate(key) : undefined;
					if (typeof value === "string" && value !== "" && value !== key) return value;
				} catch {
					/* fall through */
				}
				return FALLBACK[key] ?? key;
			};
			var storage = getStorage();
			var prefs = readPrefs(storage);
			var dock = null;
			var persist = function () {
				writePrefs(storage, prefs);
			};

			// ── Status bar wiring ─────────────────────────────────────────────
			var settingsListeners = new Set();
			// Preview is session-scoped on purpose: it is a try-it switch, not a
			// preference, so a reload puts the bar back on real data.
			var preview = false;
			var previewListeners = new Set();

			function notifySettings() {
				for (var listener of Array.from(settingsListeners)) {
					try {
						listener();
					} catch {
						/* A listener that throws must not stop the others. */
					}
				}
			}

			/**
			 * Read the preview switch.
			 * @returns {boolean} true while the sample data drives the bar.
			 */
			function getPreview() {
				return preview === true;
			}

			/**
			 * Set the preview switch and notify both surfaces that read it.
			 * @param {boolean} next - desired state.
			 * @returns {void}
			 */
			function setPreview(next) {
				var value = next === true;
				if (preview === value) return;
				preview = value;
				for (var listener of Array.from(previewListeners)) {
					try {
						listener();
					} catch {
						/* ignore */
					}
				}
			}

			/**
			 * Subscribe to preview changes.
			 * @param {() => void} listener - called after each change.
			 * @returns {() => void} unsubscribe.
			 */
			function subscribePreview(listener) {
				previewListeners.add(listener);
				return function () { previewListeners.delete(listener); };
			}

			/**
			 * Read the status-bar settings.
			 * @returns {object} normalized settings.
			 */
			function getSettings() {
				try {
					return normalizeStatusBar(prefs.statusBar);
				} catch {
					return normalizeStatusBar(null);
				}
			}

			/**
			 * Flip one settings switch and persist it.
			 *
			 * Status-bar fields live inside `prefs.statusBar`; the right sidebar's
			 * two feature switches (`dockEnabled` / `shellEnabled`) live at the top
			 * level. `dockEnabled` re-applies the dock controller immediately;
			 * `shellEnabled` is mirrored to the Host, which reads the live value
			 * when its Terminal Controller is next asked for the shell list.
			 * @param {string} key - switch name (`dockEnabled`, `shellEnabled`, or a status-bar field).
			 * @param {boolean} value - desired state.
			 * @returns {Promise<boolean> | void} Host acceptance for `shellEnabled`, otherwise void.
			 */
			function toggleSetting(key, value) {
				if (key === "dockEnabled") {
					prefs.dockEnabled = value === true;
					persist();
					applyDockEnabled();
					notifySettings();
					return;
				}
				if (key === "shellEnabled") {
					// The switch stays where it was until the Host accepts; see
					// syncHostFlag for the pending / failed state transitions.
					return syncShellEnabled(value === true);
				}
				prefs.statusBar = normalizeStatusBar(prefs.statusBar);
				// Booleans come from switches, strings from the style/palette/radius
				// pickers; normalizeStatusBar rejects anything outside its sets, so
				// write through it rather than trusting the caller.
				prefs.statusBar[key] = value;
				prefs.statusBar = normalizeStatusBar(prefs.statusBar);
				persist();
				notifySettings();
			}

			/**
			 * Read the docking switch.
			 * @returns {boolean} whether the dock controller should be running.
			 */
			function getDockEnabled() {
				return prefs.dockEnabled !== false;
			}

			/**
			 * Read the terminal auto-detection switch.
			 * @returns {boolean} whether the Host should append discovered shells.
			 */
			function getShellEnabled() {
				return prefs.shellEnabled !== false;
			}

			/**
			 * Start or stop the dock controller for the current switch value.
			 *
			 * `dock.dispose()` already removes every attribute, CSS variable, the
			 * handle, listeners and in-flight drag state, so turning the feature off
			 * restores the stock layout immediately; the same controller can be
			 * started again when the switch goes back on (the saved position and
			 * height were never erased). The switch is also honoured on boot: a
			 * disabled profile never starts the heartbeat.
			 * @returns {void}
			 */
			function applyDockEnabled() {
				if (dock === null) return;
				try {
					if (prefs.dockEnabled !== false) dock.start();
					else dock.dispose();
				} catch (error) {
					try {
						console.warn("[workbench-plus] could not apply the dock switch", error);
					} catch {
						/* ignore */
					}
				}
			}

			/**
			 * Read the current local-file opening preference.
			 * @returns {object} normalized preference.
			 */
			function getOpenMode() {
				try {
					return normalizeOpenMode(prefs.openMode);
				} catch {
					return normalizeOpenMode(null);
				}
			}

			/**
			 * Change one local-file opening field and persist it.
			 *
			 * Three shapes reach here: `enabled` (a boolean), `fallback` (one of
			 * the global defaults), and `type:<group>` (one group's preference).
			 * Every value is written through `normalizeOpenMode`, so a bad value
			 * from a stale UI cannot reach storage.
			 * @param {string} field - field name, or `type:<group>`.
			 * @param {boolean | string} value - desired value.
			 * @returns {Promise<boolean> | void} Host acceptance for `enabled`, otherwise void.
			 */
			function commitOpenMode(field, value) {
				if (field === "enabled") return syncLinkEnabled(value === true);
				var next = getOpenMode();
				if (field === "fallback") {
					next.fallback = value;
				} else if (typeof field === "string" && field.indexOf("type:") === 0) {
					var group = field.slice(5);
					if (Object.prototype.hasOwnProperty.call(next.types, group)) next.types[group] = value;
				}
				prefs.openMode = normalizeOpenMode(next);
				persist();
				// The click handler reads this live, so the next gesture follows
				// the new preference without a reload. These fields are browser-only;
				// the master `enabled` write goes through syncLinkEnabled above.
				notifySettings();
			}

			// ── Host-backed switches ──────────────────────────────────────────
			// `linkEnabled` and `shellEnabled` drive the Host half as well as
			// this page. They are therefore not ordinary local preferences: a
			// click waits for the Host ConfigForm to accept the write before
			// the switch, prefs and browser-side behaviour move together. A
			// refusal or transport failure leaves every one of them at the old
			// value and surfaces a retryable inline message.
			var hostForm = null;
			var hostChannel = ctx.configForms !== undefined && ctx.configForms !== null ? "loading" : "unavailable";
			var hostPending = { linkEnabled: false, shellEnabled: false };
			var hostErrors = { linkEnabled: null, shellEnabled: null };
			var hostDesired = { linkEnabled: null, shellEnabled: null };

			/**
			 * Copy one Host-accepted value into the browser-side preference.
			 * @param {string} field - Host config field.
			 * @param {boolean} enabled - accepted Host value.
			 * @returns {boolean} whether local state changed.
			 */
			function applyLocalHostFlag(field, enabled) {
				var next = enabled === true;
				var changed = false;
				if (field === LINK_ENABLED_FIELD) {
					var current = getOpenMode();
					if (current.enabled !== next) {
						current.enabled = next;
						prefs.openMode = normalizeOpenMode(current);
						changed = true;
					}
				} else if (field === SHELL_ENABLED_FIELD) {
					if (prefs.shellEnabled !== next) {
						prefs.shellEnabled = next;
						changed = true;
					}
				}
				if (changed) persist();
				return changed;
			}

			/**
			 * The UI state of one Host-backed switch.
			 * @param {string} field - Host config field.
			 * @returns {{ phase: string, error: string | null }} phase and error kind.
			 */
			function getHostSync(field) {
				if (hostChannel === "loading") return { phase: "loading", error: null };
				if (hostChannel === "unavailable") return { phase: "unavailable", error: null };
				if (hostChannel === "readonly") return { phase: "readonly", error: null };
				if (hostPending[field] === true) return { phase: "pending", error: null };
				var error = hostErrors[field];
				if (error === "refused" || error === "transport") return { phase: "failed", error: error };
				return { phase: "ready", error: null };
			}

			/**
			 * Re-read the Host ConfigForm snapshot and follow it.
			 *
			 * When the Host is ready, its effective values win over a stale
			 * localStorage copy: that heals earlier failed writes and picks up
			 * changes made from another window. Fields with a write in flight
			 * are skipped until that write settles, so a snapshot from before
			 * the write cannot flip the control back mid-save.
			 * @returns {void}
			 */
			function refreshHostSnapshot() {
				if (hostForm === null) {
					hostChannel = "unavailable";
					return;
				}
				var snapshot = null;
				try {
					if (typeof hostForm.getSnapshot === "function") snapshot = hostForm.getSnapshot();
				} catch {
					hostChannel = "unavailable";
					return;
				}
				// Older ConfigForm face without a read API: writes still tell us
				// whether the Host accepted, but there is no truth to mirror.
				if (snapshot === null || snapshot === undefined || typeof snapshot !== "object") {
					hostChannel = "ready";
					return;
				}
				if (snapshot.status === "loading") {
					hostChannel = "loading";
					return;
				}
				if (snapshot.status !== "ready") {
					hostChannel = "unavailable";
					return;
				}
				if (hostPending[LINK_ENABLED_FIELD] !== true) {
					var linkValue = hostFieldEnabledFromSnapshot(snapshot, LINK_ENABLED_FIELD);
					if (linkValue !== null) {
						applyLocalHostFlag(LINK_ENABLED_FIELD, linkValue);
						if (hostErrors[LINK_ENABLED_FIELD] !== null && hostDesired[LINK_ENABLED_FIELD] === linkValue) {
							hostErrors[LINK_ENABLED_FIELD] = null;
							hostDesired[LINK_ENABLED_FIELD] = null;
						}
					}
				}
				if (hostPending[SHELL_ENABLED_FIELD] !== true) {
					var shellValue = hostFieldEnabledFromSnapshot(snapshot, SHELL_ENABLED_FIELD);
					if (shellValue !== null) {
						applyLocalHostFlag(SHELL_ENABLED_FIELD, shellValue);
						if (hostErrors[SHELL_ENABLED_FIELD] !== null && hostDesired[SHELL_ENABLED_FIELD] === shellValue) {
							hostErrors[SHELL_ENABLED_FIELD] = null;
							hostDesired[SHELL_ENABLED_FIELD] = null;
						}
					}
				}
				hostChannel = snapshot.writable === false ? "readonly" : "ready";
			}

			/**
			 * Write one Host-backed switch and only report success once the
			 * Host ConfigForm says the value was accepted.
			 *
			 * `set`/`mutate` resolve to a boolean. A false answer can mean a
			 * refusal OR a skipped write, so before showing failure we re-read
			 * the snapshot and treat an effective value that already equals the
			 * request as synchronized. Thrown/rejected writes are transport
			 * failures. Neither case moves the switch or the local pref.
			 * @param {string} field - Config field name (`linkEnabled` / `shellEnabled`).
			 * @param {boolean} enabled - desired state.
			 * @returns {Promise<boolean>} whether the Host ended in the desired state.
			 */
			async function syncHostFlag(field, enabled) {
				var next = enabled === true;
				if (hostChannel !== "ready" || hostForm === null) return false;
				if (hostPending[field] === true) return false;
				hostPending[field] = true;
				hostErrors[field] = null;
				hostDesired[field] = next;
				notifySettings();
				var accepted = false;
				var failedKind = null;
				try {
					var form = hostForm;
					var written;
					if (typeof form.set === "function") written = form.set(field, next);
					else if (typeof form.mutate === "function") {
						written = form.mutate([{ op: "set", path: [field], value: next }]);
					}
					accepted = (await written) === true;
					if (!accepted) {
						var snapshot = typeof form.getSnapshot === "function" ? form.getSnapshot() : null;
						if (hostFieldEnabledFromSnapshot(snapshot, field) === next) accepted = true;
						else failedKind = "refused";
					}
				} catch {
					failedKind = "transport";
				}
				hostPending[field] = false;
				if (accepted) {
					hostErrors[field] = null;
					hostDesired[field] = null;
					applyLocalHostFlag(field, next);
				} else {
					hostErrors[field] = failedKind === "transport" ? "transport" : "refused";
					if (hostChannel === "ready") refreshHostSnapshot();
				}
				notifySettings();
				return accepted;
			}

			/**
			 * Attach the Host ConfigForm subscription.
			 *
			 * Returns the cleanup for `ctx.effect`. The current form snapshot
			 * drives both the channel phase (loading / unavailable / readonly /
			 * ready) and the local mirror. A form without `getSnapshot` still
			 * supports write-acknowledgement from `set`; a missing form is
			 * explicitly unavailable, not a pretend success.
			 * @returns {(() => void) | undefined} disposer.
			 */
			function installHostSync() {
				if (ctx.configForms === undefined || ctx.configForms === null || typeof ctx.configForms.get !== "function") {
					hostChannel = "unavailable";
					return undefined;
				}
				var form = null;
				try {
					form = ctx.configForms.get(ENTRY_ID);
				} catch {
					form = null;
				}
				if (form === null || form === undefined || typeof form !== "object") {
					hostChannel = "unavailable";
					return undefined;
				}
				hostForm = form;
				refreshHostSnapshot();
				var active = true;
				var unsubscribe = null;
				if (typeof form.subscribe === "function") {
					try {
						unsubscribe = form.subscribe(function () {
							if (!active) return;
							refreshHostSnapshot();
							notifySettings();
						});
					} catch {
						unsubscribe = null;
					}
				}
				return function () {
					active = false;
					if (typeof unsubscribe === "function") {
						try {
							unsubscribe();
						} catch {
							/* A stale subscription must not keep the plugin alive. */
						}
					}
					hostForm = null;
					hostChannel = "loading";
				};
			}

			if (ctx.configForms !== undefined && ctx.configForms !== null) {
				try {
					ctx.effect(installHostSync, "workbench-plus: host settings");
				} catch (error) {
					hostChannel = "unavailable";
					try {
						console.warn("[workbench-plus] host settings subscription failed", error);
					} catch {
						/* ignore */
					}
				}
			}

			/**
			 * Mirror the local-file-links switch to the Host (skill + prompt rule).
			 * @param {boolean} enabled - desired state.
			 * @returns {Promise<boolean>} whether the Host accepted it.
			 */
			function syncLinkEnabled(enabled) {
				return syncHostFlag(LINK_ENABLED_FIELD, enabled === true);
			}

			/**
			 * Mirror the terminal auto-detection switch to the Host. The wrapper
			 * reads the live Config value on each `shells()` call.
			 * @param {boolean} enabled - desired state.
			 * @returns {Promise<boolean>} whether the Host accepted it.
			 */
			function syncShellEnabled(enabled) {
				return syncHostFlag(SHELL_ENABLED_FIELD, enabled === true);
			}

			/**
			 * Subscribe to status-bar setting changes.
			 * @param {() => void} listener - called after each change.
			 * @returns {() => void} unsubscribe.
			 */
			function subscribeSettings(listener) {
				settingsListeners.add(listener);
				return function () { settingsListeners.delete(listener); };
			}

			/**
			 * Open one session through the workspace service.
			 * @param {string} sessionId - target session.
			 * @returns {void}
			 */
			function openSession(sessionId) {
				try {
					var service = typeof ctx.get === "function" ? ctx.get("uiWorkspace") : undefined;
					if (service === undefined || service === null || typeof service.openSession !== "function") return;
					service.openSession(sessionId);
				} catch {
					/* A refusal leaves the bar usable; the row is still readable. */
				}
			}

			try {
				ctx.effect(function () {
					if (ctx.slots === undefined || ctx.slots === null) return undefined;
					try {
						return ctx.slots.inject("sidebar.footer.action", function () {
						return ctx.slots.register({
							name: "sidebar.footer.action",
							id: "workbench-plus-status",
							order: 40,
							label: function () { return translate(t, "barTitle"); },
							inject: function () {
								return {
									t: t,
									settings: prefs.statusBar,
									getSettings: getSettings,
									subscribe: subscribeSettings,
									getPreview: getPreview,
									setPreview: setPreview,
									subscribePreview: subscribePreview,
									getOpenMode: getOpenMode,
									onOpenMode: commitOpenMode,
									onOpen: openSession,
								};
							},
						}, StatusBarEntry);
						});
					} catch (error) {
						try {
							console.warn("[workbench-plus] status bar registration failed", error);
						} catch {
							/* ignore */
						}
						return undefined;
					}
				}, "workbench-plus: status bar");
			} catch (error) {
				try {
					console.warn("[workbench-plus] status bar registration failed", error);
				} catch {
					/* ignore */
				}
			}

			try {
				ctx.effect(function () {
					if (ctx.slots === undefined || ctx.slots === null) return undefined;
					try {
						return ctx.slots.inject("settings.section", function () {
						return ctx.slots.register({
							name: "settings.section",
							id: "workbench-plus",
							order: 40,
							label: function () { return translate(t, "settingsTitle"); },
							inject: function () {
								return {
									t: t,
									getSettings: getSettings,
									subscribe: subscribeSettings,
									onToggle: toggleSetting,
									getPreview: getPreview,
									setPreview: setPreview,
									subscribePreview: subscribePreview,
									getOpenMode: getOpenMode,
									onOpenMode: commitOpenMode,
									getDockEnabled: getDockEnabled,
									getShellEnabled: getShellEnabled,
									getHostSync: getHostSync,
								};
							},
						}, StatusBarSettings);
						});
					} catch (error) {
						try {
							console.warn("[workbench-plus] settings section registration failed", error);
						} catch {
							/* ignore */
						}
						return undefined;
					}
				}, "workbench-plus: settings section");
			} catch (error) {
				try {
					console.warn("[workbench-plus] settings section registration failed", error);
				} catch {
					/* ignore */
				}
			}

			try {
				ctx.effect(function () {
					if (ctx.slots === undefined || ctx.slots === null) return undefined;
					try {
						return ctx.slots.inject("settings.section.icon", function () {
						return ctx.slots.register({
							name: "settings.section.icon",
							id: "workbench-plus",
							order: 40,
							label: function () { return translate(t, "settingsTitle"); },
						}, StatusBarGlyph);
						});
					} catch (error) {
						try {
							console.warn("[workbench-plus] settings icon registration failed", error);
						} catch {
							/* ignore */
						}
						return undefined;
					}
				}, "workbench-plus: settings icon");
			} catch {
				/* The section still renders with the shell's default glyph. */
			}

			// 0.9.26: the "More tools" docking rows are retired. The right-strip
			// Dock side control is now the only position switch; keep the slot
			// untouched so other plugins' rows are not crowded by a duplicate.

			installTerminalKeepMounted(ctx);

			// Local-file links: claim the click before DSH's inert anchor gets it.
			var openPathSlot = { current: null };
			installHostPathOpener(ctx, openPathSlot);
			// 0.2.x kept this on the Session Remote; 0.3 moved it. Bind the older
			// face only when the newer one did not answer, so one host needs one call.
			installLegacyHostPathOpener(ctx, openPathSlot);
			// Pre-check through the workspace files so a missing target is named
			// instead of opening the Documents folder.
			var verifyPathSlot = { current: null };
			installPathVerifier(ctx, verifyPathSlot);
			// …and hand right-clicks to DSH's own file menu instead of the browser's.
			var contextMenusSlot = { current: null };
			installContextMenuService(ctx, contextMenusSlot);
			// Formats the sidebar can render go there instead of to the OS, matching
			// what the renderer already does for a bare workspace path. Bound after
			// the menu service so a refusal can be explained with a toast.
			var previewPathSlot = { current: null };
			installSidebarPreviewOpener(ctx, previewPathSlot, contextMenusSlot);
			if (typeof document !== "undefined") {
				try {
					ctx.effect(function () {
						return installLocalLinkOpener({
							document: document,
							getOpenMode: getOpenMode,
							getOpenPath: function () {
								return openPathSlot.current;
							},
							getVerifyPath: function () {
								return verifyPathSlot.current;
							},
							getPreviewPath: function () {
								return previewPathSlot.current;
							},
							onFailure: function (failedPath, error) {
								reportLinkFailure(contextMenusSlot, t, failedPath, error);
							},
							onVerify: function (failedPath) {
								reportLinkFailure(contextMenusSlot, t, failedPath, { code: "workspace-file/not-found" });
							},
						});
					}, "workbench-plus: local link opening");
					ctx.effect(function () {
						return installLocalLinkContextMenu({
							document: document,
							getOpenMode: getOpenMode,
							getContextMenus: function () {
								return contextMenusSlot.current;
							},
						});
					}, "workbench-plus: local link menu");
				} catch (error) {
					try {
						console.warn("[workbench-plus] local link setup failed", error);
					} catch {
						/* ignore */
					}
				}
			}

			// The stylesheet serves the dock, the status bar and the settings page, so
			// apply owns it. Installing it here (rather than from the dock controller)
			// keeps the bar styled even when docking never starts or its setup throws.
			if (typeof document !== "undefined") {
				try {
					ctx.effect(function () {
						if (typeof document === "undefined") return undefined;
						installStyles();
						return function () {
							// A hot reload reuses the tag; only remove our own instance.
							try {
								var tag = document.querySelector("style[" + STYLE_ATTRIBUTE + "=\"" + STYLE_ID + "\"]");
								if (tag !== null) tag.remove();
							} catch {
								/* ignore */
							}
						};
					}, "workbench-plus: styles");
				} catch (error) {
					try {
						console.warn("[workbench-plus] stylesheet install failed", error);
					} catch {
						/* ignore */
					}
				}
			}

			if (typeof document !== "undefined" && typeof window !== "undefined") {
				try {
					dock = createDockController({ prefs: prefs, persist: persist, t: t });
					ctx.effect(function () {
						applyDockEnabled();
						return function () {
							if (dock !== null) {
								try {
									dock.dispose();
								} catch {
									/* The controller is already going away. */
								}
							}
						};
					}, "workbench-plus: dock");
				} catch (error) {
					try {
						console.warn("[workbench-plus] dock setup failed", error);
					} catch {
						/* ignore */
					}
				}
			}
		}

		exports.apply = apply;
		exports.inject = inject;
		exports.__internals = {
			PACKAGE_ID: PACKAGE_ID,
			ENTRY_ID: ENTRY_ID,
			LOCALE_NAMESPACE: LOCALE_NAMESPACE,
			STORAGE_KEY: STORAGE_KEY,
			POSITION_ATTRIBUTE: POSITION_ATTRIBUTE,
			DOCK_SIDE_ROOT_ATTRIBUTE: DOCK_SIDE_ROOT_ATTRIBUTE,
			DOCK_SIDE_POSITION_ATTRIBUTE: DOCK_SIDE_POSITION_ATTRIBUTE,
			DOCK_SIDE_TIP_ATTRIBUTE: DOCK_SIDE_TIP_ATTRIBUTE,
			DOCK_CSS: DOCK_CSS,
			zh: zh,
			en: en,
			normalizePrefs: normalizePrefs,
			readPrefs: readPrefs,
			writePrefs: writePrefs,
			parseSidebarTrack: parseSidebarTrack,
			clampDockHeight: clampDockHeight,
			dockHeightBounds: dockHeightBounds,
			createDockSideGlyph: createDockSideGlyph,
			createDockSideControl: createDockSideControl,
			syncDockSideControl: syncDockSideControl,
			ensureDockSideControls: ensureDockSideControls,
			decodeLocalFilePath: decodeLocalFilePath,
			isNativelyHandledScheme: isNativelyHandledScheme,
			installLocalLinkOpener: installLocalLinkOpener,
			installHostPathOpener: installHostPathOpener,
			installLegacyHostPathOpener: installLegacyHostPathOpener,
			findSessionId: findSessionId,
			lineFromHref: lineFromHref,
			installLocalLinkContextMenu: installLocalLinkContextMenu,
			installContextMenuService: installContextMenuService,
			failureKeyOf: failureKeyOf,
			reportLinkFailure: reportLinkFailure,
			installPathVerifier: installPathVerifier,
			BAR_CSS: BAR_CSS,
			defaultStatusBar: defaultStatusBar,
			normalizeStatusBar: normalizeStatusBar,
			pendingKindOf: pendingKindOf,
			classifySession: classifySession,
			runningChildCount: runningChildCount,
			deriveStatusView: deriveStatusView,
			workspaceTitle: workspaceTitle,
			chipVisible: chipVisible,
			attentionTotal: attentionTotal,
			barTone: barTone,
			placeBarPopover: placeBarPopover,
			samePopoverPlacement: samePopoverPlacement,
			barPopoverPlacement: barPopoverPlacement,
			popoverShouldShow: popoverShouldShow,
			installPopoverPlacementFollower: installPopoverPlacementFollower,
			popoverFocusTarget: popoverFocusTarget,
			focusPopoverOnOpen: focusPopoverOnOpen,
			restorePopoverTriggerFocus: restorePopoverTriggerFocus,
			barLiveSummary: barLiveSummary,
			hostFieldEnabledFromSnapshot: hostFieldEnabledFromSnapshot,
			hostSyncCopyKey: hostSyncCopyKey,
			hostSyncFeedback: hostSyncFeedback,
			readHostSync: readHostSync,
			relativeTimeLabel: relativeTimeLabel,
			StatusBar: StatusBar,
			StatusBarEntry: StatusBarEntry,
			StatusBarSettings: StatusBarSettings,
			SidebarSettings: SidebarSettings,
			LocalFileSettings: LocalFileSettings,
			StatusBarGlyph: StatusBarGlyph,
			PREVIEW_PREFIX: PREVIEW_PREFIX,
			isPreviewId: isPreviewId,
			previewSummary: previewSummary,
			buildPreviewSnapshot: buildPreviewSnapshot,
			BAR_STYLES: BAR_STYLES,
			BAR_PALETTES: BAR_PALETTES,
			BAR_RADII: BAR_RADII,
			PALETTE_SWATCHES: PALETTE_SWATCHES,
			CUSTOM_PALETTE_KEYS: CUSTOM_PALETTE_KEYS,
			DEFAULT_CUSTOM_PALETTE: DEFAULT_CUSTOM_PALETTE,
			defaultCustomPalette: defaultCustomPalette,
			normalizePaletteColor: normalizePaletteColor,
			normalizeCustomPalette: normalizeCustomPalette,
			customPaletteVars: customPaletteVars,
			hasRealAttention: hasRealAttention,
			extensionOf: extensionOf,
			shouldPreviewInSidebar: shouldPreviewInSidebar,
			defaultOpenMode: defaultOpenMode,
			normalizeOpenMode: normalizeOpenMode,
			decideOpenMode: decideOpenMode,
			groupOfPath: groupOfPath,
			groupFallback: groupFallback,
			OPEN_MODE_GROUPS: OPEN_MODE_GROUPS,
			EXTENSION_GROUP: EXTENSION_GROUP,
			OPEN_MODE_VALUES: OPEN_MODE_VALUES,
			OPEN_MODE_DEFAULTS: OPEN_MODE_DEFAULTS,

			fileResourceAddress: fileResourceAddress,
			installSidebarPreviewOpener: installSidebarPreviewOpener,
			PREVIEWABLE_EXTENSIONS: PREVIEWABLE_EXTENSIONS,
			SYSTEM_ONLY_EXTENSIONS: SYSTEM_ONLY_EXTENSIONS,
		};
		return module.exports;
	}
});
