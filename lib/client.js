window.__ModuleLoader__.load({
	id: "dsh-workbench-plus",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		var React = require("react");
		var primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		var MenuItemButton = primitives.MenuItemButton;

		var PACKAGE_ID = "dsh-workbench-plus";
		var LOCALE_NAMESPACE = "workbenchPlus";
		var STORAGE_KEY = "dsh.workbench-plus.v1";
		var POSITION_ATTRIBUTE = "data-dsh-dock-position";
		var DRAGGING_ATTRIBUTE = "data-dsh-dock-dragging";
		var HANDLE_ATTRIBUTE = "data-dsh-dock-handle";
		var STYLE_ATTRIBUTE = "data-plugin-css";
		var STYLE_ID = "dsh-workbench-plus/dock.css";
		var MIN_HEIGHT = 160;
		var DEFAULT_HEIGHT_RATIO = 0.42;
		var MAX_HEIGHT_RATIO = 0.75;
		var BOTTOM_INSET = 120;
		var HEARTBEAT_MS = 1000;

		// ── Copy ──────────────────────────────────────────────────────────────
		var zh = {
			dockToBottom: "将面板停靠到下方",
			dockToRight: "将面板停靠回右侧",
			resetHeight: "重置底部面板高度",
			resizeAria: "调整面板高度",
			linkOpenFailed: "宿主未能打开这个路径",
			linkOpenNotFound: "文件不存在",
			linkOpenOutside: "路径在工作区之外，Host 无权打开",
			linkOpenNoAccess: "Host 没有访问这个路径的权限",
		};
		var en = {
			dockToBottom: "Dock panel to bottom",
			dockToRight: "Dock panel to right",
			resetHeight: "Reset bottom panel height",
			resizeAria: "Resize panel",
			linkOpenFailed: "The host could not open this path",
			linkOpenNotFound: "File not found",
			linkOpenOutside: "Path is outside the workspace, so the host cannot open it",
			linkOpenNoAccess: "The host has no access to this path",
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
		/**
		 * Normalize a stored preference object.
		 * @param {unknown} raw - parsed storage value.
		 * @returns {{ position: 'right' | 'bottom', height: number | null }} safe value.
		 */
		function normalizePrefs(raw) {
			var source = raw !== null && typeof raw === "object" ? raw : {};
			var height = Number(source.height);
			return {
				position: source.position === "bottom" ? "bottom" : "right",
				height: Number.isFinite(height) && height > 0 ? height : null,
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
		 * @param {Storage | undefined | null} storage - browser storage.
		 * @param {{ position: 'right' | 'bottom', height: number | null }} prefs - preferences.
		 * @returns {void}
		 */
		function writePrefs(storage, prefs) {
			try {
				if (storage === undefined || storage === null) return;
				storage.setItem(STORAGE_KEY, JSON.stringify({
					position: prefs.position,
					height: prefs.height,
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
			if (/^[A-Za-z]:[\\/]/u.test(raw) && !/^[A-Za-z][A-Za-z\d+.-]*:\/\//u.test(raw)) {
				try {
					return decodeURIComponent(raw);
				} catch {
					return raw;
				}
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
		 * @param {(failedPath: string, error: unknown) => void} [options.onFailure] - called with the Host's structured failure.
		 * @param {(failedPath: string) => void} [options.onVerify] - called when the pre-check refuses the path.
		 * @returns {() => void} disposer.
		 */
		function installLocalLinkOpener(options) {
			var doc = options.document;
			var getOpenPath = options.getOpenPath;
			var getVerifyPath = typeof options.getVerifyPath === "function" ? options.getVerifyPath : function () { return null; };
			var onFailure = typeof options.onFailure === "function" ? options.onFailure : function () {};
			var onVerify = typeof options.onVerify === "function" ? options.onVerify : function () {};
			if (doc === undefined || doc === null || typeof doc.addEventListener !== "function") return function () {};

			/**
			 * Run the pre-check, then hand the path to the Host.
			 * @param {string} path - decoded Host path.
			 * @param {string | null} sessionId - owning Session, when the link names one.
			 * @param {(path: string) => Promise<object>} opener - Host opener.
			 * @returns {void}
			 */
			function open(path, sessionId, opener) {
				var verify = null;
				try {
					verify = sessionId === null ? null : getVerifyPath();
				} catch {
					verify = null;
				}
				var settle = function (result) {
					if (result !== null && typeof result === "object" && result.ok === false) {
						onFailure(path, result.error);
						return;
					}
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
					if (event.defaultPrevented === true) return;
					if (event.button !== undefined && event.button !== 0) return;
					if (event.metaKey === true || event.ctrlKey === true || event.shiftKey === true || event.altKey === true) return;
					var target = event.target;
					if (target === null || typeof target !== "object" || typeof target.closest !== "function") return;
					var anchor = target.closest("a[href]");
					if (anchor === null || anchor === undefined) return;
					var href = anchor.getAttribute("href");
					var path = decodeLocalFilePath(href);
					if (path === null) return;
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
					open(path, findSessionId(target), opener);
				} catch {
					/* A gesture that cannot be claimed must never break the page. */
				}
			}

			doc.addEventListener("click", onClick, true);
			return function () {
				try {
					doc.removeEventListener("click", onClick, true);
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
		 * @returns {() => void} disposer.
		 */
		function installLocalLinkContextMenu(options) {
			var doc = options.document;
			var getContextMenus = options.getContextMenus;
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
		 * Bind the Host opener through the Session Remote.
		 *
		 * `remote.session` is a nested namespace: touching the property without the
		 * scoped injection throws, so it is bound in its own `ctx.inject`.
		 * @param {object} ctx - client plugin context.
		 * @param {{ current: ((path: string) => Promise<boolean>) | null }} slot - holder read by the click handler.
		 * @returns {void}
		 */
		function installHostPathOpener(ctx, slot) {
			try {
				if (typeof ctx.inject !== "function") return;
				ctx.inject(["remote", "remote.session"], function (scope) {
					var session = null;
					try {
						session = typeof scope.remote === "object" && scope.remote !== null ? scope.remote.session : null;
					} catch {
						session = null;
					}
					if (session === null || typeof session.openWorkspacePath !== "function") return;
					slot.current = function (path) {
						// The Remote face may answer synchronously, return a promise, or throw
						// before either: one shape for the caller, always a promise.
						var pending;
						try {
							pending = Promise.resolve(session.openWorkspacePath({ path: path }));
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
				if (typeof ctx.inject !== "function") return;
				ctx.inject(["remote", "remote.workspaceFiles"], function (scope) {
					var files = null;
					try {
						files = typeof scope.remote === "object" && scope.remote !== null ? scope.remote.workspaceFiles : null;
					} catch {
						files = null;
					}
					if (files === null || typeof files.stat !== "function") return;
					slot.current = function (sessionId, path) {
						return Promise.resolve(files.stat(sessionId, path)).then(function (result) {
							return result;
						}, function (error) {
							return { ok: false, error: error };
						});
					};
				});
			} catch {
				/* Without the verifier the opener's own verdict stands. */
			}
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
		 * Keep the bottom panel between a usable minimum and a sane ceiling.
		 * @param {unknown} value - requested height.
		 * @param {number} frameHeight - frame height in pixels.
		 * @returns {number} clamped integer height.
		 */
		function clampDockHeight(value, frameHeight) {
			var total = Number.isFinite(frameHeight) && frameHeight > 0 ? frameHeight : 800;
			var height = Number(value);
			if (!Number.isFinite(height)) height = total * DEFAULT_HEIGHT_RATIO;
			var min = MIN_HEIGHT;
			var max = Math.max(min, Math.min(total - BOTTOM_INSET, total * MAX_HEIGHT_RATIO));
			return Math.round(Math.min(max, Math.max(min, height)));
		}

		// ── Dock CSS ──────────────────────────────────────────────────────────
		var DOCK_CSS = [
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
			"    transform: translate(-50%, -50%); border-radius: 999px;",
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

		/**
		 * Insert the plugin stylesheet once and return it for cleanup.
		 * @returns {HTMLStyleElement | null} injected style, or null outside a browser.
		 */
		function installStyles() {
			try {
				if (typeof document === "undefined" || document.head === null) return null;
				var existing = document.querySelector("style[" + STYLE_ATTRIBUTE + "=\"" + STYLE_ID + "\"]");
				if (existing !== null) return existing;
				var style = document.createElement("style");
				style.setAttribute(STYLE_ATTRIBUTE, STYLE_ID);
				style.setAttribute("data-plugin", PACKAGE_ID);
				style.textContent = DOCK_CSS;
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
			var style = null;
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
				} catch {
					/* The heartbeat must never surface an error. */
				}
			}

			function start() {
				if (started) return dispose;
				started = true;
				style = installStyles();
				tick();
				try {
					heartbeat = setInterval(tick, HEARTBEAT_MS);
					resizeListener = function () {
						syncSidebarWidth();
						clampToFrame();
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
				try {
					if (style !== null) style.remove();
				} catch {
					/* ignore */
				}
				style = null;
			}

			return {
				start: start,
				dispose: dispose,
				applyPosition: applyPosition,
				applyHeight: applyHeightValue,
				resetHeight: function () {
					setHeight(defaultHeight(), true);
				},
			};
		}

		// ── Menu rows ─────────────────────────────────────────────────────────
		/**
		 * A small panel glyph; the bottom variant fills the lower band.
		 * @param {{ bottom?: boolean }} props - glyph orientation.
		 * @returns {object} React element.
		 */
		function DockGlyph(props) {
			var bottom = props.bottom === true;
			return React.createElement("svg", {
				width: "16",
				height: "16",
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
			}, [
				React.createElement("rect", {
					key: "frame",
					x: "2.25",
					y: "3.25",
					width: "11.5",
					height: "9.5",
					rx: "1.5",
					stroke: "currentColor",
					strokeWidth: "1",
				}),
				React.createElement("rect", {
					key: "band",
					x: "2.75",
					y: bottom ? "8.25" : "3.75",
					width: "10.5",
					height: bottom ? "3.5" : "8.5",
					rx: "1",
					fill: "currentColor",
					opacity: "0.35",
				}),
			]);
		}

		/**
		 * One More-tools menu row that toggles the panel dock position.
		 * @param {object} props - owner and injected callbacks.
		 * @returns {object} React fragment with one or two rows.
		 */
		function DockMenuItem(props) {
			var t = props.t;
			var position = typeof props.getPosition === "function" ? props.getPosition() : "right";
			var bottom = position === "bottom";
			var children = [
				React.createElement(MenuItemButton, {
					key: "toggle",
					icon: React.createElement(DockGlyph, { bottom: bottom }),
					onSelect: function () {
						try {
							if (typeof props.onDismiss === "function") props.onDismiss();
						} catch {
							/* ignore */
						}
						try {
							if (typeof props.togglePosition === "function") props.togglePosition();
						} catch {
							/* ignore */
						}
					},
				}, translate(t, bottom ? "dockToRight" : "dockToBottom")),
			];
			if (bottom) {
				children.push(React.createElement(MenuItemButton, {
					key: "reset",
					separatorBefore: true,
					onSelect: function () {
						try {
							if (typeof props.onDismiss === "function") props.onDismiss();
						} catch {
							/* ignore */
						}
						try {
							if (typeof props.resetHeight === "function") props.resetHeight();
						} catch {
							/* ignore */
						}
					},
				}, translate(t, "resetHeight")));
			}
			return React.createElement(React.Fragment, null, children);
		}

		// ── Plugin wiring ─────────────────────────────────────────────────────
		var inject = ["slots", "locale"];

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

			function currentPosition() {
				return prefs.position;
			}

			function togglePosition() {
				prefs.position = prefs.position === "bottom" ? "right" : "bottom";
				persist();
				if (dock !== null) dock.applyPosition();
			}

			function resetHeight() {
				if (dock !== null) dock.resetHeight();
				else {
					prefs.height = null;
					persist();
				}
			}

			try {
				ctx.slots.inject("sidebar.right.tab.guide.actions", function () {
					return ctx.slots.register({
						name: "sidebar.right.tab.guide.actions",
						id: "workbench-plus-dock",
						order: 30,
						locale: LOCALE_NAMESPACE,
						inject: function () {
							return {
								getPosition: currentPosition,
								togglePosition: togglePosition,
								resetHeight: resetHeight,
							};
						},
					}, DockMenuItem);
				});
			} catch (error) {
				try {
					console.warn("[workbench-plus] dock menu registration failed", error);
				} catch {
					/* ignore */
				}
			}

			installTerminalKeepMounted(ctx);

			// Local-file links: claim the click before DSH's inert anchor gets it.
			var openPathSlot = { current: null };
			installHostPathOpener(ctx, openPathSlot);
			// Pre-check through the workspace files so a missing target is named
			// instead of opening the Documents folder.
			var verifyPathSlot = { current: null };
			installPathVerifier(ctx, verifyPathSlot);
			// …and hand right-clicks to DSH's own file menu instead of the browser's.
			var contextMenusSlot = { current: null };
			installContextMenuService(ctx, contextMenusSlot);
			if (typeof document !== "undefined") {
				try {
					ctx.effect(function () {
						return installLocalLinkOpener({
							document: document,
							getOpenPath: function () {
								return openPathSlot.current;
							},
							getVerifyPath: function () {
								return verifyPathSlot.current;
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

			if (typeof document !== "undefined" && typeof window !== "undefined") {
				try {
					dock = createDockController({ prefs: prefs, persist: persist, t: t });
					ctx.effect(function () {
						return dock.start();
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
			LOCALE_NAMESPACE: LOCALE_NAMESPACE,
			STORAGE_KEY: STORAGE_KEY,
			POSITION_ATTRIBUTE: POSITION_ATTRIBUTE,
			DOCK_CSS: DOCK_CSS,
			zh: zh,
			en: en,
			normalizePrefs: normalizePrefs,
			readPrefs: readPrefs,
			writePrefs: writePrefs,
			parseSidebarTrack: parseSidebarTrack,
			clampDockHeight: clampDockHeight,
			DockMenuItem: DockMenuItem,
			decodeLocalFilePath: decodeLocalFilePath,
			isNativelyHandledScheme: isNativelyHandledScheme,
			installLocalLinkOpener: installLocalLinkOpener,
			installHostPathOpener: installHostPathOpener,
			findSessionId: findSessionId,
			lineFromHref: lineFromHref,
			installLocalLinkContextMenu: installLocalLinkContextMenu,
			installContextMenuService: installContextMenuService,
			failureKeyOf: failureKeyOf,
			reportLinkFailure: reportLinkFailure,
			installPathVerifier: installPathVerifier,
		};
		return module.exports;
	}
});
