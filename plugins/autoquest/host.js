/**
 * @name AutoQuest
 * @author 999none
 * @description AutoQuest integration for BDVencord with an embedded Rust/WebAssembly core. Based on aamiaa’s quest script.
 * @version 1.27.1
 */

module.exports = (() => {
    /* ================================================================
     *  CONFIGURATION
     * ================================================================ */
    const META = {
        name: "AutoQuest",
        version: "1.27.1",
        description: "Automatically completes Discord quests (aligned with aamiaa gist rev de novembre 2025, video-progress sleep-first pattern).",
        github: "https://github.com/lowserzeditexe-lab/Sparkle",
        updateCheckUrl: "https://api.github.com/repos/lowserzeditexe-lab/Sparkle/releases/latest"
    };



    const DEFAULT_SETTINGS = {
        theme: "obsidian", colors: ["obsidian"], fade: true, animateFade: true, directional: true, direction: 90, duration: 2,
        cursor: true,
        animated: true,
        companion: true,
        autoComplete: false,
        notifications: true,
        autoUpdate: true,
        questOrder: "todo",
        hideXbox: false,
        hideUnsupported: false,
        hideClaimed: false,
        hideAds: true,
        maxConcurrent: 3
    };

    // Ordre = priorité quand une quête propose plusieurs tâches (ex: PLAY_ON_DESKTOP + PLAY_ON_XBOX).
    // Les tâches console passent en dernier : on préfère toujours une tâche pilotable depuis Discord.
    const SUPPORTED_TASKS = [
        "WATCH_VIDEO",
        "PLAY_ON_DESKTOP",
        "PLAY_ON_DESKTOP_V2",
        "PLAY_ACTIVITY",
        "ACHIEVEMENT_IN_ACTIVITY",
        "STREAM_ON_DESKTOP",
        "WATCH_VIDEO_ON_MOBILE",
        "PLAY_ON_PLAYSTATION",
        "PLAY_ON_XBOX"
    ];
    const DESKTOP_ONLY_TASKS = ["PLAY_ON_DESKTOP", "PLAY_ON_DESKTOP_V2", "STREAM_ON_DESKTOP"];
    const CONSOLE_TASKS = ["PLAY_ON_PLAYSTATION","PLAY_ON_XBOX"];
    const MAX_CONCURRENT_LIMIT = 10;
    const STATES = ["available", "not_enrolled", "claimable", "unsupported", "claimed"];
    // Keep the page usable if the renderer disallows WebAssembly.
    const fallbackCore = {
        classify: (supported, enrolled, done, claimed) => claimed ? 4 : done ? 2 : !supported ? 3 : !enrolled ? 1 : 0,
        preferred: (tasks, started) => {
            const mask = (tasks & started) || tasks;
            return mask ? 31 - Math.clz32(mask & -mask) : 32;
        },
        percentage: (n,d) => d > 0 && Number.isFinite(+n) && Number.isFinite(+d)
            ? Math.max(0, Math.min(100,n/d*100)) : 0,
        valid_orbs: n => Number.isSafeInteger(n) && n >= 0,
        capacity: n => Math.max(1, Math.min(MAX_CONCURRENT_LIMIT,n || DEFAULT_SETTINGS.maxConcurrent)),
        resource: task => task === 1 || task === 2 ? 1 : task === 5 ? 2 : 0,
        can_start: (task,busy,enroll,enrolling,now,spacing,pause) =>
            !(fallbackCore.resource(task) & busy) && (!enroll || (!enrolling && now >= Math.max(spacing,pause))),
        retry_ms: (delay,failures) => Math.ceil((Number.isFinite(delay) && delay > 0
            ? delay : Math.min(900,60 * 2 ** failures)) * 1000) + 1000
    };
    const core = (() => {
        try {
            const data = Uint8Array.from(atob("__CORE_BASE64__"), ch => ch.charCodeAt(0));
            const api = new WebAssembly.Instance(new WebAssembly.Module(data)).exports;
            if (api.abi() !== 1 || Object.keys(fallbackCore).some(key => typeof api[key] !== "function"))
                throw Error("Incompatible WebAssembly module");
            return api;
        } catch (error) {
            console.warn("[AutoQuest] WebAssembly unavailable, using JavaScript", error.name);
            return fallbackCore;
        }
    })();
    const engine = core === fallbackCore ? "JavaScript" : "Rust/WASM";
    // Content location "QUEST_HOME_DESKTOP" (même valeur que le client officiel)
    const QUEST_LOCATION = 11;

    const API_BASE = "https://discord.com/api/v9";
    const CDN_BASE = "https://cdn.discordapp.com";

    /* ================================================================
     *  LOCALIZATION
     * ================================================================ */
    const L10N = {
        "en-US": {
            title: "AutoQuest",
            autoComplete: "Auto-Complete",
            noQuests: "No quests available",
            complete: "Complete",
            completing: "Completing...",
            completed: "Completed",
            notEnrolled: "Not enrolled",
            expired: "Expired",
            available: "Available",
            enrolling: "Enrolling...",
            minutesLeft: "min left",
            settingsNotifications: "Quest Notifications",
            settingsNotificationsNote: "Show a toast when a new quest becomes available",
            settingsAutoComplete: "Auto-Complete Quests",
            settingsAutoCompleteNote: "Complete quests automatically in the background (auto-enrolls if needed)",
            settingsAutoUpdate: "Auto-Update",
            settingsAutoUpdateNote: "Check GitHub for new versions and install them",
            newQuest: "New quest available!",
            questDone: "Quest completed!",
            updateReady: "AutoQuest update available!",
            desktopOnly: "This quest requires the desktop app",
            noChannel: "No suitable channel found for activity quest",
            started: "AutoQuest started",
            stopped: "AutoQuest stopped",
            moduleError: "Some modules could not be found. Check console for details.",
            enrollFailed: "Failed to enroll in quest",
            unsupportedTask: "Unsupported",
            hideXbox: "Hide Xbox quests",
            hideXboxNote: "Quests also available on PC stay visible.",
            filterAll: "All",
            filterAvailable: "Available",
            filterNotEnrolled: "Not enrolled",
            filterCompleted: "Completed",
            filterClaimable: "Claimable",
            claimed: "Claimed",
            claimAllRewards: "Claim {n} reward(s)",
            claimableReady: "reward(s) ready to claim",
            goToQuests: "Quests",
            claim: "Claim",
            claiming: "Claiming...",
            claimSuccess: "Reward claimed!",
            claimAllDone: "{n} reward(s) claimed",

            claimUnknown: "Discord did not confirm the reward. Check Quests.",
            claimFailed: "Failed to claim reward",
            claimCaptcha: "Discord requires a captcha: finish claiming from the Quests page",
            rewardCode: "Reward code copied to clipboard",
            completeAll: "Complete all ({n})",
            queued: "Queued",
            settingsConcurrency: "Simultaneous quests",
            settingsConcurrencyNote: "One desktop game and one stream at a time.",
            consoleNotStarted: "Could not start console quest",
            consoleHint: "Link your account and launch the game on your console, then retry",
            streamBusy: "Another stream quest is already running",
            achievementHint: "Earn the achievement in the activity",
            track: "Track",
            enrollPause: "Enrollment paused",
            tracking: "Tracking",
            openQuests: "Open quests"
        },
        fr: {
            title: "AutoQuest",
            autoComplete: "Auto-Completion",
            noQuests: "Aucune quete disponible",
            complete: "Completer",
            completing: "En cours...",
            completed: "Terminee",
            notEnrolled: "Non inscrit",
            expired: "Expiree",
            available: "Disponible",
            enrolling: "Inscription...",
            minutesLeft: "min restantes",
            settingsNotifications: "Notifications de Quetes",
            settingsNotificationsNote: "Afficher un toast quand une nouvelle quete est disponible",
            settingsAutoComplete: "Auto-Completion des Quetes",
            settingsAutoCompleteNote: "Completer automatiquement les quetes en arriere-plan (inscription auto si necessaire)",
            settingsAutoUpdate: "Mise a jour automatique",
            settingsAutoUpdateNote: "Verifier et installer les mises a jour depuis GitHub",
            newQuest: "Nouvelle quete disponible !",
            questDone: "Quete terminee !",
            updateReady: "Mise a jour AutoQuest disponible !",
            desktopOnly: "Cette quete necessite l'application de bureau",
            noChannel: "Aucun salon adapte trouve pour la quete activite",
            started: "AutoQuest demarre",
            stopped: "AutoQuest arrete",
            moduleError: "Certains modules n'ont pas pu etre trouves. Voir la console pour les details.",
            enrollFailed: "Echec de l'inscription a la quete",
            unsupportedTask: "Non prise en charge",
            hideXbox: "Masquer les quêtes Xbox",
            hideXboxNote: "Les quêtes jouables aussi sur PC restent visibles.",
            filterAll: "Toutes",
            filterAvailable: "Disponibles",
            filterNotEnrolled: "Non inscrit",
            filterCompleted: "Terminees",
            filterClaimable: "À réclamer",
            claimed: "Réclamé",
            claimAllRewards: "Réclamer {n} récompense(s)",
            claimableReady: "récompense(s) a reclamer",
            goToQuests: "Quetes",
            claim: "Réclamer",
            claiming: "Réclamation…",
            claimSuccess: "Récompense réclamée !",
            claimAllDone: "{n} récompense(s) réclamée(s)",

            claimUnknown: "Discord n’a pas confirmé la récompense. Vérifie la page Quêtes.",
            claimFailed: "Échec de la réclamation",
            claimCaptcha: "Discord demande un captcha : termine la réclamation depuis la page Quêtes",
            rewardCode: "Code de récompense copie dans le presse-papiers",
            completeAll: "Tout lancer ({n})",
            queued: "En file",
            settingsConcurrency: "Quêtes simultanées",
            settingsConcurrencyNote: "Un jeu PC et un stream à la fois.",
            consoleNotStarted: "Impossible de demarrer la quete console",
            consoleHint: "Lie ton compte et lance le jeu sur ta console, puis réessaie",
            streamBusy: "Une autre quete de stream est deja en cours",
            achievementHint: "Obtiens le succès dans l’activité",
            track: "Suivre",
            enrollPause: "Inscriptions en pause",
            tracking: "Suivi en cours",
            openQuests: "Ouvrir les quêtes"
        },
        de: {
            title: "AutoQuest",
            autoComplete: "Auto-Abschluss",
            noQuests: "Keine Quests verfuegbar",
            complete: "Abschliessen",
            completing: "Wird abgeschlossen...",
            completed: "Abgeschlossen",
            notEnrolled: "Nicht eingeschrieben",
            expired: "Abgelaufen",
            available: "Verfuegbar",
            enrolling: "Einschreiben...",
            minutesLeft: "Min uebrig",
            settingsNotifications: "Quest-Benachrichtigungen",
            settingsNotificationsNote: "Toast anzeigen wenn eine neue Quest verfuegbar ist",
            settingsAutoComplete: "Quests automatisch abschliessen",
            settingsAutoCompleteNote: "Quests automatisch im Hintergrund abschliessen (automatische Einschreibung)",
            settingsAutoUpdate: "Auto-Update",
            settingsAutoUpdateNote: "Auf GitHub nach neuen Versionen suchen",
            newQuest: "Neue Quest verfuegbar!",
            questDone: "Quest abgeschlossen!",
            updateReady: "AutoQuest-Update verfuegbar!",
            desktopOnly: "Diese Quest erfordert die Desktop-App",
            noChannel: "Kein passender Kanal fuer Aktivitaets-Quest gefunden",
            started: "AutoQuest gestartet",
            stopped: "AutoQuest gestoppt",
            moduleError: "Einige Module konnten nicht gefunden werden. Details in der Konsole.",
            enrollFailed: "Einschreibung fehlgeschlagen",
            unsupportedTask: "Nicht unterstuetzt",
            filterAll: "Alle",
            filterAvailable: "Verfuegbar",
            filterNotEnrolled: "Nicht eingeschrieben",
            filterCompleted: "Abgeschlossen",
            filterClaimable: "Abholbar",
            claimed: "Abgeholt",
            claimAllRewards: "{n} Belohnung(en) abholen",
            claimableReady: "Belohnung(en) abholbar",
            goToQuests: "Quests"
        },
        es: {
            title: "AutoQuest",
            autoComplete: "Auto-Completar",
            noQuests: "No hay misiones disponibles",
            complete: "Completar",
            completing: "Completando...",
            completed: "Completada",
            notEnrolled: "No inscrito",
            expired: "Expirada",
            available: "Disponible",
            enrolling: "Inscribiendo...",
            minutesLeft: "min restantes",
            settingsNotifications: "Notificaciones de Misiones",
            settingsNotificationsNote: "Mostrar un aviso cuando una nueva mision este disponible",
            settingsAutoComplete: "Auto-Completar Misiones",
            settingsAutoCompleteNote: "Completar misiones automaticamente en segundo plano (inscripcion automatica)",
            settingsAutoUpdate: "Actualizacion automatica",
            settingsAutoUpdateNote: "Buscar e instalar actualizaciones desde GitHub",
            newQuest: "Nueva mision disponible!",
            questDone: "Mision completada!",
            updateReady: "Actualizacion de AutoQuest disponible!",
            desktopOnly: "Esta mision requiere la aplicacion de escritorio",
            noChannel: "No se encontro un canal adecuado para la mision de actividad",
            started: "AutoQuest iniciado",
            stopped: "AutoQuest detenido",
            moduleError: "Algunos modulos no se pudieron encontrar. Ver la consola para detalles.",
            enrollFailed: "Error al inscribirse",
            unsupportedTask: "No soportado",
            filterAll: "Todas",
            filterAvailable: "Disponibles",
            filterNotEnrolled: "No inscrito",
            filterCompleted: "Completadas",
            filterClaimable: "Reclamables",
            claimed: "Reclamado",
            claimAllRewards: "Reclamar {n} recompensa(s)",
            claimableReady: "recompensa(s) para reclamar",
            goToQuests: "Misiones"
        },
        "pt-BR": {
            title: "AutoQuest",
            autoComplete: "Auto-Completar",
            noQuests: "Nenhuma missao disponivel",
            complete: "Completar",
            completing: "Completando...",
            completed: "Completada",
            notEnrolled: "Nao inscrito",
            expired: "Expirada",
            available: "Disponivel",
            enrolling: "Inscrevendo...",
            minutesLeft: "min restantes",
            settingsNotifications: "Notificacoes de Missoes",
            settingsNotificationsNote: "Mostrar notificacao quando uma nova missao estiver disponivel",
            settingsAutoComplete: "Auto-Completar Missoes",
            settingsAutoCompleteNote: "Completar missoes automaticamente em segundo plano (inscricao automatica)",
            settingsAutoUpdate: "Atualizacao automatica",
            settingsAutoUpdateNote: "Verificar e instalar atualizacoes do GitHub",
            newQuest: "Nova missao disponivel!",
            questDone: "Missao completada!",
            updateReady: "Atualizacao do AutoQuest disponivel!",
            desktopOnly: "Esta missao requer o aplicativo desktop",
            noChannel: "Nenhum canal adequado encontrado para a missao de atividade",
            started: "AutoQuest iniciado",
            stopped: "AutoQuest parado",
            moduleError: "Alguns modulos nao foram encontrados. Veja o console para detalhes.",
            enrollFailed: "Falha na inscricao",
            unsupportedTask: "Nao suportado",
            filterAll: "Todas",
            filterAvailable: "Disponiveis",
            filterNotEnrolled: "Nao inscrito",
            filterCompleted: "Completadas",
            filterClaimable: "Resgatavel",
            claimed: "Resgatado",
            claimAllRewards: "Resgatar {n} recompensa(s)",
            claimableReady: "recompensa(s) para resgatar",
            goToQuests: "Missoes"
        },
        ja: {
            title: "AutoQuest",
            autoComplete: "Auto Complete",
            noQuests: "Questnashi",
            complete: "Kanryou",
            completing: "Shori-chuu...",
            completed: "Kanryou",
            notEnrolled: "Mi-touroku",
            expired: "Kigen-gire",
            available: "Riyou-kanou",
            enrolling: "Touroku-chuu...",
            minutesLeft: "fun nokori",
            settingsNotifications: "Quest Tsuuchi",
            settingsNotificationsNote: "Atarashii quest ga aru toki tsuuchi wo hyouji suru",
            settingsAutoComplete: "Quest Jidou Kanryou",
            settingsAutoCompleteNote: "Background de quest wo jidou kanryou suru (jidou touroku)",
            settingsAutoUpdate: "Jidou Update",
            settingsAutoUpdateNote: "GitHub kara atarashii version wo check suru",
            newQuest: "Atarashii quest!",
            questDone: "Quest kanryou!",
            updateReady: "AutoQuest update!",
            desktopOnly: "Desktop app ga hitsuyou",
            noChannel: "Tekisetsu na channel ga mitsukaranai",
            started: "AutoQuest kaishi",
            stopped: "AutoQuest teishi",
            moduleError: "Module ga mitsukaranai. Console wo kakunin shite kudasai.",
            enrollFailed: "Touroku shippai",
            unsupportedTask: "Fusapo-to",
            filterAll: "Subete",
            filterAvailable: "Riyou-kanou",
            filterNotEnrolled: "Mi-touroku",
            filterCompleted: "Kanryou",
            filterClaimable: "Uketori-kanou",
            claimed: "Uketori-zumi",
            claimAllRewards: "Houshu wo {n} uketoru",
            claimableReady: "uketori kanou na houshu",
            goToQuests: "Quest"
        }
    };

    /* ================================================================
     *  Sparkle UI
     * ================================================================ */
    /* AQ_MOTION */
    const WORDMARK="M402-251L233-251L318-515L319-515ZM635 0L401-664L240-664L3 0L150 0L197-137L442-137L484 0ZM1078 0L1078-492L949-492L949-208C949-143 914-96 848-96C793-96 765-126 765-188L765-492L635-492L635-168C635-60 704 13 802 13C870 13 921-13 955-69L955 0ZM1414-196C1414-135 1390-100 1338-100C1285-100 1263-136 1263-198L1263-400L1535-400L1535-492L1263-492L1263-625L1135-625L1135-185C1135-79 1192 13 1336 13C1475 13 1535-80 1535-184L1535-324L1414-324ZM1830-96C1751-96 1711-146 1711-246C1711-346 1751-395 1830-395C1909-395 1949-346 1949-246C1949-146 1909-96 1830-96ZM1830 13C1983 13 2080-90 2080-246C2080-403 1984-505 1830-505C1674-505 1577-402 1577-246C1577-93 1671 13 1830 13ZM2643 14C2643 79 2613 112 2575 112C2533 112 2503 79 2503 4C2664-21 2752-163 2752-323C2752-551 2639-686 2435-686C2231-686 2116-551 2116-326C2116-124 2208-11 2374 12L2374 33C2374 151 2453 233 2563 233C2680 233 2765 141 2765 14ZM2435-96C2320-96 2253-166 2253-323C2253-480 2318-563 2435-563C2551-563 2615-480 2615-323C2615-166 2535-96 2435-96ZM3241 0L3241-492L3112-492L3112-208C3112-143 3077-96 3011-96C2956-96 2928-126 2928-188L2928-492L2798-492L2798-168C2798-60 2867 13 2965 13C3033 13 3084-13 3118-69L3118 0ZM3421-294C3426-362 3469-402 3521-402C3572-402 3620-367 3622-294ZM3756-212C3756-407 3676-505 3525-505C3374-505 3287-407 3287-255C3287-77 3369 13 3533 13C3638 13 3719-44 3749-145L3615-145C3606-111 3569-90 3527-90C3463-90 3421-138 3417-212ZM4222-343C4215-449 4151-505 4009-505C3859-505 3802-442 3802-359C3802-315 3818-277 3864-248C3899-226 3945-212 4028-192C4070-182 4107-171 4107-136C4107-99 4066-85 4020-85C3957-85 3918-112 3918-158L3784-158C3786-58 3870 13 4021 13C4161 13 4236-48 4236-150C4236-214 4207-248 4155-269C4117-284 4064-295 4008-311C3955-326 3928-338 3928-367C3928-396 3956-408 4005-408C4064-408 4090-391 4097-343ZM4546-196C4546-135 4522-100 4470-100C4417-100 4395-136 4395-198L4395-400L4667-400L4667-492L4395-492L4395-625L4267-625L4267-185C4267-79 4324 13 4468 13C4607 13 4667-80 4667-184L4667-324L4546-324Z";
    const CSS = `
[data-aq-order="-2"]{order:-2!important}
[data-aq-order="-1"]{order:-1!important}

[data-aq-icon-anchor]{position:relative!important}
.aq-unsupported-icon{display:inline-grid;place-items:center;box-sizing:border-box;vertical-align:middle;flex:none;color:#ffae82}
.aq-unsupported-icon svg{display:block;width:100%;height:100%}
.aq-unsupported-icon[data-aq-card-icon]{position:absolute;top:10px;left:10px;z-index:5;width:30px;height:30px;padding:5px;border-radius:50%;border:1px solid #ffc8a752;background:#19141bf2;box-shadow:0 2px 6px #0005;cursor:help}
[data-aq-hidden-quest]{display:none!important}

[data-aq-promo-hidden]{display:none!important}
.aq-page{container-type:inline-size;position:relative;isolation:isolate;contain:layout paint;box-sizing:border-box;display:block;width:100%;min-width:0;flex:none;grid-column:1/-1;color:white;background:#101010;border-radius:20px;overflow:clip;margin:0 0 20px}
.aq-page>div{position:relative}
/* AQ_THEME */
${paletteCSS()}
.aq-inline button{cursor:pointer;border:0;border-radius:8px;font:inherit;font-weight:600;line-height:18px;background:var(--brand-500,#5865f2);color:white}
.aq-inline button:hover{filter:brightness(1.12)}
.aq-inline{display:flex;flex:1 1 auto;min-width:0;align-items:stretch;position:relative;z-index:1;font-size:14px}
.aq-inline>*,.aq-inline button{width:100%;min-width:0}
.aq-inline button{display:flex;justify-content:center;align-items:center;gap:7px;min-height:34px;padding:6px 9px;white-space:normal}
.aq-inline .aq-btn-wait{background:linear-gradient(90deg,#4752c4 var(--aq-progress,0%),#36384a var(--aq-progress,0%))}
.aq-inline [aria-busy=true]::before{content:"";width:12px;height:12px;border:2px solid #fff6;border-top-color:white;border-radius:50%;animation:aq-rotate .85s linear infinite}
@keyframes aq-rotate{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.aq-inline [aria-busy=true]::before{animation:none}}
[data-aq-replaced]{display:none!important}
`;

    /* ================================================================
     *  PLUGIN CLASS
     * ================================================================ */
    return class AutoQuest {
        constructor() {
            this.engine = engine;
            this._updateEpoch=0;
            this._updateViews=new Set();
            this.settings = { ...DEFAULT_SETTINGS };
            this.modules = {};
            this.activeJobs = new Map();
            this._slots = new Map();
            this.observer = null;
            this.pollInterval = null;
            this.autoInterval = null;
            this.knownQuestIds = new Set();
            this._forceUpdate = null;
            this._token = null;
            this._cleanFetch = null;
            this._fetchIframe = null;
            this._cleanFetchFailStreak = 0;
            // Multi-quêtes
            this._running = false;
            this._queue = [];
            this._tracking = new Map();
            this._hiddenCards = new Set();
            this._manualChecks = new Set();
            this._ordered = new Set();
            this._unsupportedIcons = new Map();
            this._consoleSeconds = new Map();
            this._consoleErrors = new Map();
            this._consolePaused = new Set();
            this._stopping = new Set();
            this._retryAfter = new Map();
            this._enrollUntil = 0;
            this._nextEnroll = 0;
            this._enrollFailures = 0;
            this._enrolling = false;
            this._plans = new Map();
            // Récompenses
            this._claiming = new Set();
            this._claimedLocal = new Set();
            this._confirmed = new Set();
        }

        /* ================================================================
         *  LIFECYCLE
         * ================================================================ */
        start() {
            this._running = true;
            console.info("[AutoQuest] Engine", engine);
            this.loadSettings();
            const until = Number(BdApi.Data.load(META.name, "enrollUntil"));
            this._enrollUntil = Number.isFinite(until) ? until : 0;
            BdApi.DOM.addStyle(META.name, CSS);

            try {
                this.resolveModules();
            } catch (err) {
                console.error("[AutoQuest] Module resolution failed:", err);
                BdApi.UI.showToast(this.t("moduleError"), { type: "error" });
            }

            this._applyTheme();
            this._watchPage();

            if (this.settings.autoComplete) this.startAutoComplete();

            this.pollInterval = setInterval(() => this.checkNewQuests(), 300_000);
            this.checkNewQuests();

            this._scheduleUpdates();



            BdApi.UI.showToast(this.t("started"), { type: "success" });
        }

        stop() {
            this._clearUpdate();
            this._running = false;
            this.stopAutoComplete();
            this._clearConsoleWatch();
            this._consoleSeconds.clear();
            this._consolePaused.clear();
            this._consoleErrors.clear();
            this._stopActivityWatch();
            this._tracking.clear();
            this._claimedLocal.clear();
            this._claimNotice = null;
            this._nativeClaim = null;
            this._confirmed.clear();
            BdApi.DOM.removeStyle(META.name);
            BdApi.Patcher.unpatchAll(META.name);



            if (this.pollInterval) clearInterval(this.pollInterval);
            if (this.autoInterval) clearInterval(this.autoInterval);

            if (this.observer) { this.observer.disconnect(); this.observer = null; }

            clearInterval(this._routeTimer);
            clearTimeout(this._scanTimer);
            this._closeSettings();
            this._removeCompanion();
            this._stopFade?.();this._stopFade=null;
            if(typeof document!=="undefined"&&document.documentElement?.dataset){delete document.documentElement.dataset.aqTheme;delete document.documentElement.dataset.aqCursor;delete document.documentElement.dataset.aqAnimated;}
            this._clearNavBrand();
            this._unmountPage();

            // Clean up iframe used for unpatched fetch
            if (this._fetchIframe) {
                try { this._fetchIframe.remove(); } catch {}
                this._fetchIframe = null;
                this._cleanFetch = null;
            }
            this._token = null;

            BdApi.UI.showToast(this.t("stopped"), { type: "info" });
        }

        /* ================================================================
         *  SETTINGS
         * ================================================================ */
        loadSettings() {
            const saved = BdApi.Data.load(META.name, "settings");
            this.settings = { ...DEFAULT_SETTINGS, ...saved };
            const colors=validColors(saved?.colors);
            this.settings.colors=colors.length?colors:[validColors([saved?.theme])[0]||"obsidian"];
            this.settings.theme=this.settings.colors[0];
            for(const id of ["fade","animateFade","directional","duration","direction"])
                if(!validFadeField(id,this.settings[id]))this.settings[id]=DEFAULT_SETTINGS[id];
            const legacy=saved?.motion;
            const enabled=legacy==="on" || (legacy!=="off" && !(typeof matchMedia==="function" && matchMedia("(prefers-reduced-motion: reduce)").matches));
            for(const key of ["cursor","animated"])if(typeof saved?.[key]!=="boolean")this.settings[key]=enabled;
            delete this.settings.motion;
            if(typeof this.settings.companion!=="boolean")this.settings.companion=true;
            if (!["todo","claim","discord"].includes(this.settings.questOrder)) this.settings.questOrder="todo";
            this.settings.maxConcurrent = core.capacity(parseInt(this.settings.maxConcurrent, 10));
        }

        saveSettings() {
            BdApi.Data.save(META.name, "settings", this.settings);
            this._refresh();
        }

        _settingsFields() {
            const fr = this.getLocale().startsWith("fr");

            return [
                {id:"autoComplete", name:fr?"Lancement automatique":"Auto-complete",
                    note:fr?"Accepte et lance les quêtes compatibles en arrière-plan.":this.t("settingsAutoCompleteNote")},
                {id:"maxConcurrent", name:fr?"Quêtes simultanées":"Simultaneous quests",
                    note:fr?"De 1 à 10, dont un seul jeu PC et un seul stream.":this.t("settingsConcurrencyNote"),
                    options:Array.from({length:MAX_CONCURRENT_LIMIT},(_,i)=>({label:String(i+1),value:i+1}))},
                {id:"questOrder",name:fr?"Ordre des quêtes":"Quest order",
                    note:fr?"Le tri ne change pas la file d’exécution.":"Changes the display order without changing the queue.",
                    options:[
                        {value:"todo",label:fr?"À terminer d’abord":"Unfinished first"},
                        {value:"claim",label:fr?"À réclamer d’abord":"Unclaimed first"},
                        {value:"discord",label:fr?"Ordre de Discord":"Discord order"}
                    ]},
                {id:"hideAds",name:fr?"Masquer les publicités":"Hide ads",
                    note:fr?"Masquer les bannières promotionnelles au-dessus des quêtes.":"Hide promotional banners above the quest list."},
                {id:"hideXbox",name:this.t("hideXbox"),note:this.t("hideXboxNote")},
                {id:"hideUnsupported",name:fr?"Masquer les quêtes non prises en charge":"Hide unsupported quests",
                    note:fr?"Masque aussi les quêtes qui nécessitent une action manuelle.":"Also hide quests that require manual action."},
                {id:"hideClaimed",name:fr?"Masquer les quêtes déjà récupérées":"Hide claimed quests",
                    note:fr?"Les récompenses à réclamer restent visibles.":"Unclaimed rewards stay visible."},
                {id:"cursor",name:fr?"Curseur":"Cursor",
                    note:fr?"Les lignes suivent le curseur et ondulent au clic.":"Lines follow the cursor and ripple on click."},
                {id:"animated",name:fr?"Animé":"Animated",
                    note:fr?"Les lignes bougent en continu, même sans déplacer la souris.":"Lines move continuously, even when the pointer is still."},
                {id:"companion",name:fr?"Compagnon AutoQuest":"AutoQuest companion",
                    note:fr?"Afficher l’étoile dans la barre d’outils de Discord.":"Show the star in the Discord toolbar."},
                {id:"notifications",name:"Notifications",
                    note:fr?"Affiche une notification quand une nouvelle quête est disponible.":this.t("settingsNotificationsNote")},
                {id:"autoUpdate",name:fr?"Vérification automatique":"Automatic update checks",
                    note:fr?"Au démarrage puis toutes les 6 h. Tu choisis quand installer.":"At startup and every 6 hours. You choose when to install."}
            ];
        }

        _setPreference(id, value) {
            if (!Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS,id)) return;
            if (id==="maxConcurrent") value=core.capacity(Number(value));
            else if(id==="theme"||id==="colors"){
                const colors=validColors(id==="theme"?[value]:value);
                if(!colors.length)return;
                id="colors";value=colors;this.settings.theme=colors[0];
            }
            else if(id==="direction"||id==="duration"){if(!validFadeField(id,value))return;}
            else if (id==="questOrder") {
                if (!["todo","claim","discord"].includes(value)) return;
            } else if (typeof value !== "boolean") return;
            if (this.settings[id]===value) return;
            this.settings[id]=value;
            if(["colors","fade","animateFade","directional","direction","duration"].includes(id)){
                if(id!=="duration")this._applyTheme();
                this._updateViews.forEach(refresh=>refresh());
            }
            if((id==="cursor"||id==="animated")&&this._running&&typeof document!=="undefined")
                document.documentElement.dataset[id==="cursor"?"aqCursor":"aqAnimated"]=String(value);
            if(id==="companion"&&this._running&&typeof document!=="undefined")this._syncCompanion();
            this.saveSettings();
            if (id==="autoUpdate") value ? this._scheduleUpdates(500) : this._clearUpdate();
            if (id==="autoUpdate") this._updateViews.forEach(refresh=>refresh());
            if (!this._running) return;
            if(["hideXbox","hideUnsupported","hideClaimed"].includes(id) && this.observer)this._scanPage();
            if (id==="maxConcurrent") this._pump();
            if (id==="autoComplete") value ? this.startAutoComplete() : this.stopAutoComplete();
        }

        getSettingsPanel() {
            if (!this._running) this.loadSettings();
            return BdApi.React.createElement(()=>this._settingsView(null));
        }

        _settingsView(close) {
            const React=BdApi.React,h=React.createElement,fr=this.getLocale().startsWith("fr");
            const [,bump]=React.useReducer(n=>n+1,0);
            React.useEffect(()=>{
                this._updateViews.add(bump);
                return ()=>this._updateViews.delete(bump);
            },[]);
            const fields=this._settingsFields().map(({id,name,note,options})=>{
                const value=this.settings[id];
                const onChange=e=>{
                    this._setPreference(id,options?e.currentTarget.value:e.currentTarget.checked);
                    bump();
                };
                const props={onChange,"aria-label":name,"data-aq-field":id};
                return h("label",{key:id},h("span",null,name,h("small",null,note)),
                    options?h("select",{...props,value,className:id==="questOrder"?"aq-sort":undefined},options.map(o=>h("option",{key:o.value,value:o.value},o.label))):
                    h("input",{...props,type:"checkbox",role:"switch",checked:!!value}));
            });
            const rows=[...fields];
            function group(key,match,title,note){
                const items=rows.filter(row=>match(row.key));
                const count=items.filter(row=>row.props.children[1].props.checked).length;
                rows.splice(rows.indexOf(items[0]),items.length,
                    h("details",{key,className:"aq-display aq-"+key},
                        h("summary",null,h("span",null,title,h("small",null,note)),
                            h("span",{className:"aq-filter-count"},count+" / "+items.length)),
                        h("div",{className:"aq-visibility"},items)));
            }
            group("filters",key=>key.startsWith("hide"),fr?"Affichage":"Display",
                fr?"Publicités, Xbox, quêtes non prises en charge ou récupérées":"Ads, Xbox, unsupported and claimed quests");
            rows.splice(rows.findIndex(row=>row.key==="cursor"),0,
                themePicker(h,fr,this.settings,(key,value)=>this._setPreference(key,value)));
            group("animations",key=>key==="cursor"||key==="animated","Animations",
                fr?"Curseur et mouvement du fond":"Cursor effects and background motion");
            return h("div",{className:"aq-options"+(close?"":" aq-bd")},
                h(Contours),
                h("header",null,
                    h("div",null,
                        h("svg",{className:"aq-star",viewBox:"0 0 40 48","aria-hidden":true},
                            h("path",{d:"M20 0Q22 22 40 24Q22 26 20 48Q18 26 0 24Q18 22 20 0"})),
                        h("div",null,h("strong",null,"AutoQuest"),close&&h("small",null,fr?"Réglages":"Settings"))),
                    close&&h("button",{autoFocus:true,"aria-label":fr?"Fermer":"Close",onClick:close},
                        h("svg",{viewBox:"0 0 24 24","aria-hidden":true},h("path",{d:"M5 5l14 14M19 5L5 19",stroke:"currentColor",strokeWidth:1.75,strokeLinecap:"round"})))),
                h("div",{className:"aq-fields"},rows),
                h("footer",null,
                    h("span",null,"AutoQuest "+(this._updated||META.version)+" · "+engine),
                    this._updateButton(fr)));
        }

        _updateButton(fr,icon) {
            const h=BdApi.React.createElement;
            const busy=!!this._updateTask;
            const available=this._candidate && !busy;
            const label=this._updated?(fr?"Mise à jour installée":"Update installed"):
                busy?(fr?"Vérification…":"Checking…"):
                available?(fr?"Installer AutoQuest ":"Install AutoQuest ")+this._candidate.version:
                fr?"Vérifier les mises à jour":"Check for updates";
            const symbol=this._updated?"M5 12l5 5L20 7":available?
                "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4":
                "M20 5v5h-5M4 19v-5h5M20 10a8.2 8.2 0 0 0-15-2M4 14a8.2 8.2 0 0 0 15 2";
            return h("button",{type:"button",className:"aq-update"+(available?" aq-ready":""),
                title:label,"aria-label":label,"aria-busy":busy,disabled:busy||!!this._updated,
                onClick:()=>{
                    if(this._candidate)this._installUpdate(this._candidate);
                    else this.checkForUpdates(true);
                }},icon?icon(symbol):label);
        }

        /* ================================================================
         *  LOCALIZATION
         * ================================================================ */
        getLocale() {
            // Cache locale for 30s to avoid repeated Webpack lookups
            const now = Date.now();
            if (this._cachedLocale && now - this._cachedLocaleTs < 30_000) return this._cachedLocale;
            try {
                const store = BdApi.Webpack.getStore?.("LocaleStore");
                if (store?.locale) { this._cachedLocale = store.locale; this._cachedLocaleTs = now; return store.locale; }

                const localeModule = BdApi.Webpack.getModule(m => m?.getLocale, { searchExports: true });
                const loc = localeModule?.getLocale?.() || navigator.language || "en-US";
                this._cachedLocale = loc; this._cachedLocaleTs = now;
                return loc;
            } catch { return "en-US"; }
        }

        t(key) {
            const locale = this.getLocale();
            const lang = locale.split("-")[0];
            const strings = L10N[locale] || L10N[lang] || L10N["en-US"];
            return strings[key] || L10N["en-US"][key] || key;
        }

        /* ================================================================
         *  WEBPACK MODULE RESOLUTION
         * ================================================================ */
        resolveModules() {
            const log = (name, found, key) => {
                if (found) {
                    console.log(`[AutoQuest] Found: ${name}`);
                } else {
                    console.warn(`[AutoQuest] Not found: ${name} (expected export key: ${key})`);
                }
            };

            // Safely wrap each resolver so a single broken module doesn't cascade.
            const safe = (name, fn) => {
                try { return fn(); }
                catch (e) { console.warn(`[AutoQuest] Resolver failed for ${name}:`, e?.message || e); return null; }
            };

            // Token module - critical for native fetch
            this.modules.TokenStore = safe("TokenStore", () =>
                BdApi.Webpack.getModule(m => m?.getToken && typeof m.getToken === "function", { searchExports: true }) ||
                BdApi.Webpack.getStore?.("AuthenticationStore")
            );
            log("TokenStore", !!this.modules.TokenStore, "getToken");

            // QuestsStore — gist targets exports.A with getQuest on __proto__
            this.modules.QuestsStore = safe("QuestsStore", () =>
                BdApi.Webpack.getStore?.("QuestsStore") ||
                BdApi.Webpack.getModule(m => m?.getQuest && m?.quests, { searchExports: true }) ||
                BdApi.Webpack.getModule(m => m?.__proto__?.getQuest && m?.quests, { searchExports: true }) ||
                this._findByExportKey("A", "getQuest", true) ||
                this._findModuleByProto("getQuest", "quests")
            );
            if (this.modules.QuestsStore && !this._hasMethod(this.modules.QuestsStore, "getQuest")) {
                console.warn("[AutoQuest] QuestsStore missing getQuest signature; discarding.");
                this.modules.QuestsStore = null;
            }
            log("QuestsStore", !!this.modules.QuestsStore, "A");

            // RunningGameStore — gist targets exports.Ay with getRunningGames (own method)
            this.modules.RunningGameStore = safe("RunningGameStore", () =>
                BdApi.Webpack.getStore?.("RunningGameStore") ||
                BdApi.Webpack.getModule(m => m?.getRunningGames, { searchExports: true }) ||
                BdApi.Webpack.getModule(m => m?.__proto__?.getRunningGames, { searchExports: true }) ||
                this._findByExportKey("Ay", "getRunningGames", false) ||
                this._findModuleByProto("getRunningGames")
            );
            if (this.modules.RunningGameStore && !this._hasMethod(this.modules.RunningGameStore, "getRunningGames")) {
                console.warn("[AutoQuest] RunningGameStore missing getRunningGames signature; discarding.");
                this.modules.RunningGameStore = null;
            }
            log("RunningGameStore", !!this.modules.RunningGameStore, "Ay");

            // ApplicationStreamingStore — gist targets exports.A with getStreamerActiveStreamMetadata on __proto__
            this.modules.ApplicationStreamingStore = safe("ApplicationStreamingStore", () =>
                BdApi.Webpack.getStore?.("ApplicationStreamingStore") ||
                BdApi.Webpack.getModule(m => m?.getStreamerActiveStreamMetadata, { searchExports: true }) ||
                BdApi.Webpack.getModule(m => m?.__proto__?.getStreamerActiveStreamMetadata, { searchExports: true }) ||
                this._findByExportKey("A", "getStreamerActiveStreamMetadata", true) ||
                this._findModuleByProto("getStreamerActiveStreamMetadata")
            );
            if (this.modules.ApplicationStreamingStore && !this._hasMethod(this.modules.ApplicationStreamingStore, "getStreamerActiveStreamMetadata")) {
                console.warn("[AutoQuest] ApplicationStreamingStore missing getStreamerActiveStreamMetadata signature; discarding.");
                this.modules.ApplicationStreamingStore = null;
            }
            log("ApplicationStreamingStore", !!this.modules.ApplicationStreamingStore, "A");

            // ChannelStore — gist targets exports.A with getAllThreadsForParent on __proto__
            this.modules.ChannelStore = safe("ChannelStore", () =>
                BdApi.Webpack.getStore?.("ChannelStore") ||
                BdApi.Webpack.getModule(m => m?.getSortedPrivateChannels, { searchExports: true }) ||
                BdApi.Webpack.getModule(m => m?.__proto__?.getSortedPrivateChannels, { searchExports: true }) ||
                BdApi.Webpack.getModule(m => m?.getAllThreadsForParent, { searchExports: true }) ||
                this._findByExportKey("A", "getAllThreadsForParent", true)
            );
            log("ChannelStore", !!this.modules.ChannelStore, "A");

            // GuildChannelStore — gist targets exports.Ay with getSFWDefaultChannel (own method)
            this.modules.GuildChannelStore = safe("GuildChannelStore", () =>
                BdApi.Webpack.getStore?.("GuildChannelStore") ||
                BdApi.Webpack.getModule(m => m?.getSFWDefaultChannel, { searchExports: true }) ||
                BdApi.Webpack.getModule(m => m?.__proto__?.getSFWDefaultChannel, { searchExports: true }) ||
                this._findByExportKey("Ay", "getSFWDefaultChannel", false)
            );
            log("GuildChannelStore", !!this.modules.GuildChannelStore, "Ay");

            // FluxDispatcher — gist targets exports.h with flushWaitQueue on __proto__
            this.modules.FluxDispatcher = safe("FluxDispatcher", () =>
                BdApi.Webpack.getModule(m => m?.dispatch && m?.subscribe && m?.unsubscribe, { searchExports: true }) ||
                BdApi.Webpack.getModule(m => m?.__proto__?.flushWaitQueue && m?.dispatch, { searchExports: true }) ||
                this._findByExportKey("h", "flushWaitQueue", true) ||
                this._findFluxDispatcher()
            );
            if (this.modules.FluxDispatcher && typeof this.modules.FluxDispatcher.dispatch !== "function") {
                console.warn("[AutoQuest] FluxDispatcher missing dispatch signature; discarding.");
                this.modules.FluxDispatcher = null;
            }
            log("FluxDispatcher", !!this.modules.FluxDispatcher, "h");

            // Discord's internal HTTP API module (Bo) — has get/post
            this.modules.DiscordAPI = safe("DiscordAPI", () => this._findDiscordAPI());
            log("DiscordAPI", !!this.modules.DiscordAPI, "Bo");

            // Super Properties module (needed for proper API authentication)
            this.modules.SuperProperties = safe("SuperProperties", () => this._findSuperProperties());
            log("SuperProperties", !!this.modules.SuperProperties, "getSuperPropertiesBase64");

            // Navigation module (for internal Discord routing to /quests)
            this.modules.NavigationUtils = safe("NavigationUtils", () =>
                BdApi.Webpack.getModule(m => m?.transitionTo && typeof m.transitionTo === "function", { searchExports: true }) ||
                BdApi.Webpack.getModule(m => m?.transitionToGuild && typeof m.transitionTo === "function", { searchExports: true }) ||
                // Newer Discord builds renamed transitionTo -> replace/push/navigate
                BdApi.Webpack.getModule(m => m?.replaceWith && m?.transitionTo, { searchExports: true }) ||
                BdApi.Webpack.getModule(m => (typeof m?.replace === "function") && (typeof m?.push === "function") && (typeof m?.back === "function"), { searchExports: true }) ||
                BdApi.Webpack.getModule(m => typeof m?.navigate === "function" && typeof m?.push === "function", { searchExports: true })
            );
            if (!this.modules.NavigationUtils) {
                console.info("[AutoQuest] Navigation via discord://-/quests");
            }
            if (this.modules.NavigationUtils) log("NavigationUtils", true, "transitionTo");



            const found = Object.entries(this.modules).filter(([, v]) => !!v).length;
            const total = Object.keys(this.modules).length;
            console.log(`[AutoQuest] Module resolution: ${found}/${total} found`);

            if (!this.modules.QuestsStore) {
                console.error("[AutoQuest] CRITICAL: QuestsStore not found.");
            }
            if (!this.modules.TokenStore) {
                console.warn("[AutoQuest] WARNING: TokenStore not found. Will try fallback token methods.");
            }
        }

        /**
         * Version signature check — ensures the resolved module actually exposes
         * the expected method (as own or via __proto__) before we trust it.
         */
        _hasMethod(mod, methodName) {
            if (!mod) return false;
            try {
                if (typeof mod[methodName] === "function") return true;
                if (typeof mod?.__proto__?.[methodName] === "function") return true;
            } catch {}
            return false;
        }

        /**
         * Fast path finder aligned with the aamiaa gist: look up modules by an
         * exact minified export key (A, Ay, Bo, h, ...) and validate a specific
         * method signature either on the export itself or on its prototype.
         */
        _findByExportKey(exportKey, methodName, onProto) {
            try {
                let wpRequire;
                try {
                    wpRequire = webpackChunkdiscord_app.push([[Symbol()], {}, r => r]);
                    webpackChunkdiscord_app.pop();
                } catch { return null; }
                if (!wpRequire?.c) return null;
                for (const m of Object.values(wpRequire.c)) {
                    try {
                        const exp = m?.exports?.[exportKey];
                        if (!exp) continue;
                        const target = onProto ? (exp?.__proto__ || exp) : exp;
                        if (typeof target?.[methodName] === "function") return exp;
                    } catch {}
                }
            } catch (e) {
                console.warn(`[AutoQuest] _findByExportKey(${exportKey}, ${methodName}) failed:`, e?.message || e);
            }
            return null;
        }

        _findModuleByProto(...methodNames) {
            try {
                let wpRequire;
                try {
                    wpRequire = webpackChunkdiscord_app.push([[Symbol()], {}, r => r]);
                    webpackChunkdiscord_app.pop();
                } catch { return null; }
                if (!wpRequire?.c) return null;
                for (const m of Object.values(wpRequire.c)) {
                    try {
                        for (const key of ['exports', '']) {
                            const base = key ? m[key] : m;
                            if (!base) continue;
                            for (const expKey of ['Z', 'A', 'ZP', 'Ay', 'Bo', 'default', '']) {
                                const exp = expKey ? base[expKey] : base;
                                if (!exp) continue;
                                const proto = exp?.__proto__ || exp;
                                const hasAll = methodNames.every(name =>
                                    typeof proto[name] === "function" || typeof exp[name] === "function"
                                );
                                if (hasAll) return exp;
                            }
                        }
                    } catch {}
                }
            } catch (e) { console.warn("[AutoQuest] _findModuleByProto failed:", e); }
            return null;
        }

        _findFluxDispatcher() {
            try {
                let wpRequire;
                try {
                    wpRequire = webpackChunkdiscord_app.push([[Symbol()], {}, r => r]);
                    webpackChunkdiscord_app.pop();
                } catch { return null; }
                if (!wpRequire?.c) return null;
                for (const m of Object.values(wpRequire.c)) {
                    try {
                        for (const expKey of ['Z', 'h', 'A', 'default']) {
                            const exp = m?.exports?.[expKey];
                            if (exp?.__proto__?.flushWaitQueue && typeof exp?.dispatch === "function") return exp;
                        }
                    } catch {}
                }
            } catch {}
            return null;
        }

        _nativeRest() {
            try {
                const api = globalThis.Vencord?.Webpack?.Common?.RestAPI;
                if (typeof api?.get === "function" && typeof api.post === "function") return api;
            } catch {}
            return null;
        }

        _findDiscordAPI() {
            const native = this._nativeRest();
            if (native) return native;
            try {
                // Try BdApi.Webpack first
                const api = BdApi.Webpack.getModule(m => m?.get && m?.post && m?.patch && m?.del, { searchExports: true });
                if (api) return api;
            } catch {}
            // Gist-aligned fast path: exports.Bo with get + post
            try {
                const viaKey = this._findByExportKey("Bo", "get", false);
                if (viaKey && typeof viaKey.post === "function") return viaKey;
            } catch {}
            try {
                let wpRequire;
                try {
                    wpRequire = webpackChunkdiscord_app.push([[Symbol()], {}, r => r]);
                    webpackChunkdiscord_app.pop();
                } catch { return null; }
                if (!wpRequire?.c) return null;
                for (const m of Object.values(wpRequire.c)) {
                    try {
                        for (const expKey of ['Bo', 'Z', 'A', 'default', 'Ay', '']) {
                            const exp = expKey ? m?.exports?.[expKey] : m?.exports;
                            if (exp && typeof exp.get === "function" && typeof exp.post === "function") {
                                return exp;
                            }
                        }
                    } catch {}
                }
            } catch {}
            return null;
        }

        _findSuperProperties() {
            try {
                // Strategy 1: BdApi.Webpack
                const sp = BdApi.Webpack.getModule(m => m?.getSuperPropertiesBase64, { searchExports: true });
                if (sp) return sp;
            } catch {}
            try {
                const sp = BdApi.Webpack.getModule(m => typeof m?.getSuperProperties === "function", { searchExports: true });
                if (sp) return sp;
            } catch {}
            try {
                let wpRequire;
                try {
                    wpRequire = webpackChunkdiscord_app.push([[Symbol()], {}, r => r]);
                    webpackChunkdiscord_app.pop();
                } catch { return null; }
                if (!wpRequire?.c) return null;
                for (const m of Object.values(wpRequire.c)) {
                    try {
                        for (const expKey of ['Z', 'A', 'default', 'Ay', 'Bo', '']) {
                            const exp = expKey ? m?.exports?.[expKey] : m?.exports;
                            if (exp && typeof exp.getSuperPropertiesBase64 === "function") return exp;
                            if (exp && typeof exp.getSuperProperties === "function") return exp;
                        }
                    } catch {}
                }
            } catch {}
            return null;
        }

        _getSuperPropertiesHeader() {
            try {
                const sp = this.modules.SuperProperties;
                if (sp?.getSuperPropertiesBase64) return sp.getSuperPropertiesBase64();
                if (sp?.getSuperProperties) return btoa(JSON.stringify(sp.getSuperProperties()));
            } catch {}
            return null;
        }

        /* ================================================================
         *  NATIVE FETCH API (replaces api.post/api.get)
         *  Fixes the t[1].toLowerCase bug from Discord's internal HTTP module
         *  Uses an iframe to get an unpatched fetch that bypasses Discord's proxy
         * ================================================================ */
        _getCleanFetch() {
            if (this._cleanFetch) return this._cleanFetch;
            try {
                // Strategy 1: Grab fetch from a fresh iframe (bypasses Discord's fetch proxy)
                const iframe = document.createElement("iframe");
                iframe.style.display = "none";
                document.body.appendChild(iframe);
                if (iframe.contentWindow && typeof iframe.contentWindow.fetch === "function") {
                    this._cleanFetch = iframe.contentWindow.fetch.bind(iframe.contentWindow);
                    this._fetchIframe = iframe;
                    console.log("[AutoQuest] Using clean fetch from iframe (bypasses Discord HTTP proxy)");
                    return this._cleanFetch;
                }
                iframe.remove();
            } catch (e) {
                console.warn("[AutoQuest] iframe fetch failed:", e);
            }

            try {
                // Strategy 2: Try to find the original fetch on the window (some BD versions keep it)
                if (window.__ORIGINAL_FETCH__) {
                    this._cleanFetch = window.__ORIGINAL_FETCH__.bind(window);
                    console.log("[AutoQuest] Using __ORIGINAL_FETCH__");
                    return this._cleanFetch;
                }
            } catch {}

            // Strategy 3: Fallback to global fetch (may still have the bug)
            console.warn("[AutoQuest] Could not get clean fetch, falling back to global fetch");
            this._cleanFetch = fetch.bind(window);
            return this._cleanFetch;
        }

        _getToken() {
            // Clear cached token periodically to prevent stale tokens
            try {
                // Strategy 1: TokenStore module (most reliable)
                if (this.modules.TokenStore?.getToken) {
                    const freshToken = this.modules.TokenStore.getToken();
                    if (freshToken) {
                        this._token = freshToken;
                        return this._token;
                    }
                }
                // Strategy 2: Webpack search
                let wpRequire;
                try {
                    wpRequire = webpackChunkdiscord_app.push([[Symbol()], {}, r => r]);
                    webpackChunkdiscord_app.pop();
                } catch { /* ignore */ }
                if (wpRequire?.c) {
                    for (const m of Object.values(wpRequire.c)) {
                        try {
                            for (const key of ['Z', 'A', 'default', 'Ay', 'Bo', '']) {
                                const exp = key ? m?.exports?.[key] : m?.exports;
                                if (exp?.getToken && typeof exp.getToken === "function") {
                                    this._token = exp.getToken();
                                    if (this._token) return this._token;
                                }
                            }
                        } catch {}
                    }
                }
                // Strategy 3: document.body (last resort)
                const iframe = document.createElement("iframe");
                iframe.style.display = "none";
                document.body.appendChild(iframe);
                const token = iframe.contentWindow?.localStorage?.getItem?.("token");
                iframe.remove();
                if (token) {
                    this._token = JSON.parse(token);
                    return this._token;
                }
            } catch (e) {
                console.error("[AutoQuest] Token retrieval failed:", e);
            }
            return null;
        }

        _buildHeaders() {
            const token = this._getToken();
            const headers = {
                "Authorization": String(token || ""),
                "Content-Type": "application/json"
            };
            const sp = this._getSuperPropertiesHeader();
            if (sp) headers["X-Super-Properties"] = String(sp);
            return headers;
        }

        /**
         * Ensure all header values are strings to prevent t[1].toLowerCase crashes.
         */
        _sanitizeHeaders(headers) {
            const clean = {};
            for (const [k, v] of Object.entries(headers)) {
                if (v != null) {
                    clean[String(k)] = String(v);
                }
            }
            return clean;
        }

        async _apiGet(url, opts = {}) {
            // Strategy 1: Use Discord's internal API module (includes super-properties, proper auth)
            // Best for GET requests that need full headers
            const api = opts.direct ? null : this._nativeRest() ?? this.modules.DiscordAPI;
            if (api) {
                try {
                    const res = await api.get({ url });
                    return { body: res?.body ?? res?.data ?? res, status: res?.status ?? 200 };
                } catch (e) {
                    // If internal API fails, fall through to clean fetch
                    if (opts.internalOnly) throw e;
                    if (e?.status) {
                        const err = new Error(`API GET ${url} failed: ${e.status}`);
                        err.status = e.status;
                        err.body = e.body;
                        throw err;
                    }
                    // Non-HTTP error (like t[1].toLowerCase bug) - fall through to clean fetch
                }
            }
            // Strategy 2: Fallback to clean fetch with manual token + super-properties
            const token = this._getToken();
            if (!token) throw new Error("No auth token available");
            const cleanFetch = this._getCleanFetch();
            const res = await cleanFetch(`${API_BASE}${url}`, {
                method: "GET",
                headers: this._sanitizeHeaders(this._buildHeaders())
            });
            const body = await res.json().catch(() => null);
            if (!res.ok) {
                const err = new Error(`API GET ${url} failed: ${res.status}`);
                err.status = res.status;
                err.body = body;
                throw err;
            }
            return { body, status: res.status };
        }

        async _apiPost(url, bodyData = {}, singleAttempt = false) {
            // Strategy 1: Clean fetch with super-properties (avoids t[1].toLowerCase bug)
            // If we accumulate 3 consecutive non-HTTP failures we bypass this path
            // and fall straight to the internal api.Bo module.
            const token = this._getToken();
            const useCleanFetch = token && (this._cleanFetchFailStreak ?? 0) < 3;
            if (useCleanFetch) {
                try {
                    const cleanFetch = this._getCleanFetch();
                    const res = await cleanFetch(`${API_BASE}${url}`, {
                        method: "POST",
                        headers: this._sanitizeHeaders(this._buildHeaders()),
                        body: JSON.stringify(bodyData)
                    });
                    const body = await res.json().catch(() => null);
                    if (!res.ok) {
                        // HTTP error is a legitimate server-side response — reset streak
                        this._cleanFetchFailStreak = 0;
                        const err = new Error(`API POST ${url} failed: ${res.status}`);
                        err.status = res.status;
                        err.body = body;
                        err.retryAfter = res.headers?.get?.("Retry-After");
                        throw err;
                    }
                    this._cleanFetchFailStreak = 0;
                    return { body, status: res.status };
                } catch (e) {
                    // If error has a status, it's an HTTP error - re-throw
                    if (singleAttempt || e?.status) throw e;
                    // Otherwise it's a fetch/token error - bump streak and fall through
                    this._cleanFetchFailStreak = (this._cleanFetchFailStreak ?? 0) + 1;
                    if (this._cleanFetchFailStreak === 3) {
                        console.warn("[AutoQuest] Clean fetch failed 3x in a row — falling back to api.Bo for subsequent requests.");
                    }
                }
            }
            // Strategy 2: Fallback to Discord's internal API module (api.Bo)
            const api = this.modules.DiscordAPI;
            if (api) {
                try {
                    const res = await api.post({ url, body: bodyData });
                    return { body: res.body, status: res.status ?? 200 };
                } catch (e) {
                    const err = new Error(`API POST ${url} failed: ${e?.status || e?.message || "unknown"}`);
                    err.status = e?.status;
                    err.body = e?.body;
                    err.retryAfter = e?.headers?.get?.("Retry-After") ?? e?.headers?.["retry-after"];
                    throw err;
                }
            }
            throw new Error("No auth token or API module available");
        }

        _showSettings(trigger) {
            if (this._settingsDialog) return;
            const self=this, React=BdApi.React, dom=BdApi.ReactDOM, h=React.createElement;
            const fr=this.getLocale().startsWith("fr");
            const hint=fr?"Réglages AutoQuest":"AutoQuest settings";
            const dialog=document.createElement("dialog");
            dialog.className="aq-shade";
            dialog.setAttribute("aria-label",hint);
            dialog.setAttribute("aria-modal","true");
            this._settingsDialog=dialog;
            this._settingsTrigger=trigger;
            trigger?.setAttribute("aria-expanded","true");
            const closeOptions=()=>this._closeSettings();
            dialog.addEventListener("click",e=>{if(e.target===dialog)closeOptions();});
            dialog.addEventListener("cancel",e=>{e.preventDefault();closeOptions();});
            this._escapeSettings=e=>{
                if(e.key==="Escape"){
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    closeOptions();
                }
            };
            document.addEventListener("keydown",this._escapeSettings,true);
            const Settings=()=>self._settingsView(closeOptions);
            document.body.append(dialog);
            try {
                if (dialog.showModal) dialog.showModal();
                else dialog.setAttribute("open","");
                this._settingsRoot=dom.createRoot ? dom.createRoot(dialog) : {
                    render:el=>dom.render(el,dialog),
                    unmount:()=>dom.unmountComponentAtNode(dialog)
                };
                this._settingsRoot.render(h(Settings));
            } catch (error) {
                this._closeSettings();
                console.error("[AutoQuest] Settings",error);
            }
        }

        _closeSettings() {
            const dialog=this._settingsDialog;
            if (!dialog) return;
            this._settingsDialog=null;
            document.removeEventListener("keydown",this._escapeSettings,true);
            this._escapeSettings=null;
            dialog.close?.();
            try {this._settingsRoot?.unmount();} catch {}
            this._settingsRoot=null;
            dialog.remove();
            const btn=this._settingsTrigger;
            this._settingsTrigger=null;
            btn?.setAttribute("aria-expanded","false");
            if (this._running && btn?.isConnected) btn.focus({preventScroll:true});
        }

        _refresh() {
            this._refreshPage?.();
            this._refreshCompanion?.();
        }

        _clearNavBrand() {
            const entry=this._navBrand;
            if(!entry)return;
            entry.dispose?.();
            entry.canvas.remove();
            entry.logo.remove();
            entry.link.removeAttribute("data-aq-nav");
            entry.link.removeAttribute("data-aq-current");
            this._navBrand=null;
        }

        _syncNavBrand() {
            const link=[...document.querySelectorAll('a[href*="/quest-home"],a[href*="/quests"]')].find(el=>{
                if(!/^\/(quest-home|quests)\/?$/.test(el.pathname)||el.origin!==location.origin)return false;
                if(el.closest('main,[role=main],[role=dialog],article,[data-quest-id],.aq-page'))return false;
                return el.closest('nav,[role=navigation],aside,[class*="privateChannels_"],[role=listitem]') ||
                    /^(Quêtes|Quests)$/i.test(el.textContent.trim());
            });
            const old=this._navBrand;
            if(old && (link!==old.link||old.logo.parentNode!==link||old.canvas.parentNode!==link))this._clearNavBrand();
            if(!link)return;
            link.toggleAttribute("data-aq-current",/^\/(quest-home|quests)(?:\/|$)/.test(location.pathname));
            if(this._navBrand)return;
            const canvas=document.createElement("canvas");
            canvas.className="aq-contours";
            const ns="http://www.w3.org/2000/svg";
            const logo=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
            logo.setAttribute("viewBox","2 -687 4667 922");
            logo.setAttribute("class","aq-nav-logo");
            path.setAttribute("d",WORDMARK);
            logo.append(path);
            for(const node of [logo,canvas])node.setAttribute("aria-hidden","true");
            link.setAttribute("data-aq-nav","");
            link.append(canvas,logo);
            this._navBrand={link,canvas,logo,dispose:mountContours(canvas)};
        }


        _applyTheme() {
            if (typeof document!=="undefined" && this._running)
            {
                this._stopFade?.();this._stopFade=null;
                document.documentElement.dataset.aqTheme=this.settings.theme;
                if(this.settings.fade&&this.settings.colors.length>1&&typeof document.defaultView?.requestAnimationFrame==="function")
                    this._stopFade=cycleThemes(this.settings,document.documentElement);
                document.documentElement.dataset.aqCursor=String(this.settings.cursor);
                document.documentElement.dataset.aqAnimated=String(this.settings.animated);
            }
        }

        _onQuestPage() {
            return /\/(?:quest-home|quests)(?:\/|$)/i.test(location.pathname) || /^(Quêtes|Quests)\b/i.test(document.title);
        }

        _syncCompanion() {
            if (!this._running || !this.settings.companion || this._onQuestPage()) return this._removeCompanion();
            if(this._companion&&!this._companion.isConnected)this._closeCompanion();
            const bar=document.querySelector('header [class*="toolbar_"],[class*="title_"] [class*="toolbar_"],[class^="toolbar_"]:has([aria-label="Inbox"],[aria-label="Boîte de réception"])');
            const parent=bar||document.body;
            let btn=this._companionButton;
            if (!btn) {
                btn=this._companionButton=document.createElement("button");
                btn.type="button";
                btn.className="aq-companion-toggle";
                btn.title=this.getLocale().startsWith("fr")?"Compagnon AutoQuest":"AutoQuest companion";
                btn.setAttribute("aria-label",btn.title);
                btn.setAttribute("aria-expanded","false");
                btn.setAttribute("aria-haspopup","dialog");
                btn.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="M10 2Q11 11 20 12Q11 13 10 23Q9 13 0 12Q9 11 10 2M19 0Q19.5 4 24 5Q19.5 6 19 10Q18.5 6 14 5Q18.5 4 19 0"/></svg>';
                const incoming=btn.firstElementChild.cloneNode(true);
                incoming.classList.add("aq-star-incoming");
                btn.append(incoming);
                btn.onclick=()=>this._companion?this._closeCompanion():this._openCompanion();
            }
            if (btn.parentNode!==parent) {
                btn.classList.toggle("aq-floating",!bar);
                if (bar) bar.prepend(btn); else parent.append(btn);
                this._placeCompanion?.();
            }
        }

        _openCompanion() {
            const btn=this._companionButton;
            if (!btn || this._companion || this._onQuestPage()) return;
            const panel=this._companion=document.createElement("div");
            panel.id="aq-companion";
            panel.tabIndex=-1;
            panel.setAttribute("role","dialog");
            panel.setAttribute("aria-label",btn.title);
            document.body.append(panel);
            btn.setAttribute("aria-expanded","true");
            btn.setAttribute("aria-controls",panel.id);
            this._placeCompanion=()=>{
                const r=btn.getBoundingClientRect();
                const x=Math.max(8,Math.min(window.innerWidth-panel.offsetWidth-8,r.right-panel.offsetWidth));
                const y=btn.classList.contains("aq-floating")?r.top-panel.offsetHeight-10:r.bottom+10;
                panel.style.left=x+"px";
                panel.style.top=Math.max(8,Math.min(window.innerHeight-panel.offsetHeight-8,y))+"px";
            };
            this._outsideCompanion=e=>{
                if(this._settingsDialog||panel.contains(e.target)||btn.contains(e.target))return;
                this._closeCompanion();
            };
            this._escapeCompanion=e=>{
                if(e.key==="Escape"&&!this._settingsDialog){
                    e.preventDefault();e.stopPropagation();this._closeCompanion();btn.focus();
                }
            };
            window.addEventListener("resize",this._placeCompanion);
            document.addEventListener("pointerdown",this._outsideCompanion,true);
            document.addEventListener("keydown",this._escapeCompanion,true);
            if(typeof ResizeObserver!=="undefined"){
                this._companionSize=new ResizeObserver(this._placeCompanion);
                this._companionSize.observe(panel);
                this._companionSize.observe(btn);
            }
            this.renderPage(panel,true);
            this._placeCompanion();
            panel.focus({preventScroll:true});
        }

        _closeCompanion() {
            if(!this._companion)return;
            this._companionSize?.disconnect();
            this._companionSize=null;
            window.removeEventListener("resize",this._placeCompanion);
            document.removeEventListener("pointerdown",this._outsideCompanion,true);
            document.removeEventListener("keydown",this._escapeCompanion,true);
            this._placeCompanion=this._outsideCompanion=this._escapeCompanion=null;
            this._companionRoot?.unmount();
            this._companionRoot=null;
            this._companion.remove();
            this._companion=null;
            this._companionButton?.setAttribute("aria-expanded","false");
            this._companionButton?.removeAttribute("aria-controls");
        }

        _removeCompanion() {
            this._closeCompanion();
            this._companionButton?.remove();
            this._companionButton=null;
        }


        _watchPage() {
            const scan = () => {
                if (!this._running || this._scanTimer) return;
                this._scanTimer = setTimeout(() => {
                    this._scanTimer = null;
                    if (this._running) this._scanPage();
                }, 160);
            };
            this.observer = new MutationObserver(records => {
                if (this._navBrand && (!this._navBrand.logo.isConnected || !this._navBrand.canvas.isConnected)) scan();
                if (!this._navBrand && records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('a[href*="/quest"]')||n.querySelector('a[href*="/quest"]')))))scan();
                if (!this._page && !this._onQuestPage()) return;
                if (records.some(r => !r.target.closest?.(".aq-page,.aq-inline"))) scan();
            });
            this.observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-quest-id","id","href"]});
            this._routeTimer = setInterval(() => {
                if (this._navBrand && !this._navBrand.link.isConnected) this._clearNavBrand();
                if(this.settings.companion && (this._onQuestPage() ? this._companionButton : !this._companionButton?.isConnected || this._companionButton.parentNode===document.body))this._syncCompanion();
                if (this._path !== location.pathname || this._page && !this._page.isConnected) scan();
            },750);
            scan();
        }

        _releaseSlot(button) {
            const entry = this._slots.get(button);
            if (!entry) return;
            this._slots.delete(button);
            button.removeAttribute("data-aq-replaced");
            try { entry.root.unmount(); } catch {}
            entry.node.remove();
        }

        _setPromos(next) {
            for(const node of this._promos || []) {
                if(!next.has(node))node.removeAttribute("data-aq-promo-hidden");
            }
            for(const node of next) {
                if(!node.hasAttribute("data-aq-promo-hidden"))node.setAttribute("data-aq-promo-hidden","");
            }
            this._promos=next;
        }

        _findPromos(anchor) {
            const found=new Set();
            // Only inspect preceding siblings on the path from the quest header.
            // Never hide the list, page tabs, or actual quest tiles.
            const protectedNodes='nav,aside,[role=dialog],[role=tablist],[role=tab],[role=article],article,[id^="quest-tile-"],[data-quest-id],.aq-page,#balance-widget-pill';
            const scope=anchor.closest('main,[role=main]') || document.body;
            for(let child=anchor,depth=0;child && child!==scope && depth<6;child=child.parentElement,depth++){
                for(let el=child.previousElementSibling;el;el=el.previousElementSibling){
                    if(el.matches(protectedNodes)||el.querySelector(protectedNodes)) continue;
                    const text=el.textContent.replace(/\s+/g," ").trim();
                    if(!text || text.length>1400)continue;
                    const actions=[...el.querySelectorAll('button,a,[role=button]')].map(b=>(b.textContent.trim()||b.getAttribute("aria-label")||""));
                    const sponsored=/sponsoris[ée]e?|sponsored|publicité/i.test(text);
                    const promo=actions.some(t=>/^(?:voir les quêtes|view quests|see quests|obtenir des tickets|get tickets|buy tickets)$/i.test(t));
                    const orb=/discord orbs/i.test(text)&&actions.some(t=>/boutique d.orbs|orbs? shop|discord orbs terms|conditions d.utilisation des discord orbs/i.test(t));
                    if(orb || (promo && (sponsored || actions.length>=2)) || (sponsored && actions.length && el.querySelector("h1,h2,h3,[role=heading]")))found.add(el);
                }
                if(child.parentElement?.matches('body,nav,aside,[role=dialog]'))break;
            }
            return found;
        }

        _unmountPage() {
            this._styleActions(new Set());
            this._syncUnsupported(new Set());
            this._applyOrder(new Map());
            this._setHiddenCards(new Set());
            this._manualChecks.clear();
            this._setPromos(new Set());
            this._syncCards = null;
            for (const button of this._slots.keys()) this._releaseSlot(button);
            try { this._pageRoot?.unmount(); } catch {}
            this._pageRoot = null;
            this._page?.remove();
            this._page = null;
        }

        _scanPage() {
            this._syncCompanion();
            this._syncNavBrand();
            this._path = location.pathname;
            if (!this._onQuestPage()) return this._unmountPage();
            const headings = [...document.querySelectorAll('h1,h2,h3,h4,[role="heading"],[class*="title_"],[class*="heading-"]')];
            const isTitle = text => /^(quêtes disponibles|available quests|quests available)$/i.test(text.trim());
            let title = headings.find(el => isTitle(el.textContent));
            if (!title) {
                const walker = document.createTreeWalker(document.body, 4);
                for (let text; (text=walker.nextNode());) {
                    if (isTitle(text.nodeValue) && !text.parentElement.closest('nav,aside,[role="dialog"],.aq-page')) {
                        title = text.parentElement;
                        break;
                    }
                }
            }
            let anchor = title;
            if (title) {
                for (let p = title.parentElement, i = 0; p && i < 4; p=p.parentElement, i++) {
                    if (p.textContent.length > 250 || p.querySelector(".aq-page")) break;
                    if (p.querySelector('button,[role="button"],[role="combobox"]')) { anchor=p; break; }
                }
            } else {
                const tab = [...document.querySelectorAll('[role="tab"],a,button,[class*="tab_"],[class*="item_"]')]
                    .find(el => /^(toutes les quêtes|all quests)$/i.test(el.textContent.trim()));
                anchor = tab?.closest('[role="tablist"]') ?? tab?.parentElement;
            }
            const parent=anchor?.parentElement;
            if (!parent) {
                this._unmountPage();
                this._scanManualTasks(document);
                if(this._filteringCards()){const hidden=new Set();this._findHiddenTiles(document,hidden);this._setHiddenCards(hidden)}
                return;
            }
            if (!this._page?.isConnected || this._page.parentElement !== parent) {
                this._unmountPage();
                const node = document.createElement("div");
                node.className = "aq-page";
                this._page = node;
                anchor.before(node);
                this._syncCards = () => { if (!this._scanTimer) this._scanTimer = setTimeout(() => { this._scanTimer = null; if (this._running) this._scanPage(); }, 50); };
                this._scanManualTasks(parent.closest('main,[role=main]')??document);
                this.renderPage(node);
            }
            if(this._page.nextElementSibling!==anchor)anchor.before(this._page);
            this._setPromos(this.settings.hideAds && title ? this._findPromos(anchor) : new Set());
            this._decorateCards();
        }

        _matchQuest(button, byId, names) {
            const tile=button.closest('[id^="quest-tile-"]');
            const tileId=tile?.id.match(/^quest-tile-(\d+)$/)?.[1];
            if (tileId) return byId.get(tileId);
            // Prefer Discord's own quest id. Never match an ambiguous name.
            try {
                const key = Object.keys(button).find(k => k.startsWith("__reactFiber$"));
                let fiber = key ? button[key] : BdApi.ReactUtils?.getInternalInstance?.(button);
                for (let i=0; fiber && i<24; i++, fiber=fiber.return) {
                    const props = fiber.memoizedProps;
                    const id = props?.quest?.id ?? props?.questId ?? props?.questConfig?.id ?? props?.quest?.config?.id;
                    if (id != null) return byId.get(String(id));
                    if (byId.has(fiber.key)) return byId.get(fiber.key);
                }
            } catch {}
            for (let el=button.parentElement,i=0; el && i<8; el=el.parentElement,i++) {
                if (el.matches('main,body,[role="main"]') || el.querySelector(".aq-page")) break;
                if (el.dataset.questId) return byId.get(el.dataset.questId);
                const ids = new Set();
                for (const n of el.querySelectorAll("img[src],a[href],[data-quest-id]")) {
                    const id = n.dataset.questId ?? (n.src || n.href || "").match(/\/quests\/(\d{10,})/)?.[1];
                    if (id) ids.add(id);
                }
                if (ids.size) return ids.size === 1 ? byId.get([...ids][0]) : null;
                if (el.textContent.length>1200 || el.querySelectorAll("button").length>9) break;
                const matches = new Set();
                for (const label of el.querySelectorAll('h1,h2,h3,h4,h5,span,div,p,[role="heading"]')) {
                    const text = label.textContent.trim();
                    if (text.length>140) continue;
                    const name = this._normalizeTitle(text);
                    if (names.has(name)) matches.add(names.get(name));
                }
                if (matches.size) return matches.size === 1 ? [...matches][0] : null;
            }
        }

        _normalizeTitle(text) {
            return text.toLowerCase().replace(/^(quête|quest)\s*[:–-]\s*/,"").replace(/\s+/g," ").trim();
        }

        _xboxOnly(q) {
            const tasks=this._tasks(q);
            const types=new Set(Object.entries(tasks).filter(([,v])=>v!=null).flatMap(([k,v])=>[k,v?.type,v?.taskName,v?.task_name]));
            if(SUPPORTED_TASKS.some(t=>t!=="PLAY_ON_XBOX" && types.has(t)))return false;
            const status=q.userStatus??q.user_status;
            return types.has("PLAY_ON_XBOX") || status?.progress?.PLAY_ON_XBOX!=null;
        }

        _filteringCards() {
            return this.settings.hideXbox || this.settings.hideUnsupported || this.settings.hideClaimed;
        }

        _scanManualTasks(scope) {
            const checks=new Set();
            for(const tile of scope.querySelectorAll('[id^="quest-tile-"],[data-quest-id]')){
                if(tile.closest('nav,aside,[role=dialog],.aq-page'))continue;
                const id=tile.dataset.questId||tile.id.match(/^quest-tile-(\d+)(?:-|$)/)?.[1];
                if(!id)continue;
                for(const button of tile.querySelectorAll('button,[role=button],a[href]')){
                    if(button.closest('.aq-inline'))continue;
                    const text=(button.textContent.trim()||button.getAttribute('aria-label')||'').normalize('NFD')
                        .replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').toLowerCase();
                    if(/^(?:verifi(?:e|er|ez) (?:les |tes )?jeux (?:lances|en cours)|check(?:ing)? (?:for )?(?:running|active) games)\b/.test(text)){
                        checks.add(String(id));
                        break;
                    }
                }
            }
            this._manualChecks=checks;
        }

        _manualOnly(q) {
            const tasks=this._tasks(q);
            const check=this._manualChecks?.has(String(q.id));
            if(!check && !Object.keys(tasks).length)return q._status==="unsupported";
            // A tracking control cannot perform the required activity, stream or console play.
            return !SUPPORTED_TASKS.some(task=>{
                if(tasks[task]==null || CONSOLE_TASKS.includes(task) ||
                    task==="ACHIEVEMENT_IN_ACTIVITY" || task==="STREAM_ON_DESKTOP")return false;
                if(check && DESKTOP_ONLY_TASKS.includes(task))return false;
                return true;
            });
        }

        _needsManualAction(q) {
            const state=q.userStatus??q.user_status;
            if(this._claimedLocal.has(q.id)||this._hasClaim(q)||this._confirmed.has(q.id)||
                state?.completedAt||state?.completed_at||["claimable","claimed"].includes(q._status))return false;
            return this._manualOnly(q);
        }


        _hideQuest(q) {
            if(!this._filteringCards())return false;
            const state=q.userStatus??q.user_status;
            const claimed=this._claimedLocal.has(q.id)||this._hasClaim(q)||q._status==="claimed";
            if(!claimed && (q._status==="claimable"||this._confirmed.has(q.id)||state?.completedAt||state?.completed_at))return false;
            if(claimed && this.settings.hideClaimed)return true;
            if(this.settings.hideXbox && this._xboxOnly(q))return true;
            if(!claimed && this.settings.hideUnsupported)return this._manualOnly(q);
            return false;
        }

        _setHiddenCards(next) {
            for (const card of this._hiddenCards) {
                if (!next.has(card)) card.removeAttribute("data-aq-hidden-quest");
            }
            for (const card of next) {
                if (!card.hasAttribute("data-aq-hidden-quest")) card.setAttribute("data-aq-hidden-quest","");
            }
            this._hiddenCards = next;
        }

        _unsupportedIcon(h) {
            const label = "AutoQuest · " + this.t("unsupportedTask");
            return h("span",{className:"aq-unsupported-icon",role:"img","aria-label":label,title:label},
                h("svg",{viewBox:"0 0 24 24","aria-hidden":"true",fill:"none",stroke:"currentColor",strokeWidth:"2.4"},
                    h("circle",{cx:12,cy:12,r:9.25}),h("path",{d:"M5.5 5.5l13 13"})));
        }

        _syncUnsupported(cards) {
            for (const [card,icon] of this._unsupportedIcons) {
                if (cards.has(card) && icon.parentElement===card) continue;
                icon.remove();
                card.removeAttribute("data-aq-icon-anchor");
                this._unsupportedIcons.delete(card);
            }
            const create = (tag,attrs,...children) => {
                const node=tag==="span" ? document.createElement(tag) :
                    document.createElementNS("http://www.w3.org/2000/svg",tag);
                for(const [key,val] of Object.entries(attrs)) node.setAttribute(key==="className"?"class":key==="strokeWidth"?"stroke-width":key,val);
                node.append(...children);
                return node;
            };
            for(const card of cards) {
                if (this._unsupportedIcons.has(card)) continue;
                const icon=this._unsupportedIcon(create);
                icon.setAttribute("data-aq-card-icon","");
                const position=card.ownerDocument.defaultView.getComputedStyle(card).position;
                if (!position || position==="static") card.setAttribute("data-aq-icon-anchor","");
                card.append(icon);
                this._unsupportedIcons.set(card,icon);
            }
        }

        _findHiddenTiles(scope,hidden) {
            // Discord can render a nested reward list, archived tiles or a recycled grid cell.
            const known=new Map();
            for(const q of this.modules.QuestsStore?.quests?.values()??[])known.set(String(q.id),q);
            const tiles='[id^="quest-tile-"],[data-quest-id],article,[role="article"]';
            for(const node of scope.querySelectorAll(tiles)){
                if(node.closest('nav,aside,[role=dialog],.aq-page,.aq-inline'))continue;
                const tile=node.closest('[id^="quest-tile-"]')??node.closest('article,[role="article"]')??node;
                if(tile.querySelector('.aq-page,[role=tablist]'))continue;
                const ids=new Set();
                for(const el of [tile,...tile.querySelectorAll('[data-quest-id],[id^="quest-tile-"]')]){
                    const id=el.dataset.questId||el.id.match(/^quest-tile-(\d+)(?:-|$)/)?.[1];
                    if(id)ids.add(id);
                }
                if(ids.size>1)continue;
                const q=known.get([...ids][0]);
                if(q && !this._hideQuest(q))continue;
                if(!q && !this.settings.hideXbox && !this.settings.hideClaimed && !this.settings.hideUnsupported)continue;
                const label=[tile.textContent,...[...tile.querySelectorAll('[aria-label],[alt]')].map(e=>e.getAttribute("aria-label")||e.alt)].join(" ");
                const onlyXbox=/(?:joue(?:r|z)?|lancer)\s+sur\s+xbox\b|play\s+on\s+xbox\b|xbox\s+(?:only|uniquement)/i.test(label)
                    && !/\b(?:PC|desktop|PlayStation|PS[45]|mobile)\b/i.test(label);
                const redeemed=/tu as (?:déjà )?récupéré cette récompense|you (?:have )?claimed this reward|reward claimed/i.test(label)
                    || [...tile.querySelectorAll('button,[role=button]')].some(b=>/^(voir la récompense|view reward)$/i.test(b.textContent.trim()));
                const pending=[...tile.querySelectorAll('button,[role=button]')].some(b=>/^(réclamer|récupérer|claim|collect)\b/i.test(b.textContent.trim()));
                if(!q && (ids.size!==1 || pending || !(this.settings.hideXbox&&onlyXbox || this.settings.hideClaimed&&redeemed || this.settings.hideUnsupported&&!redeemed&&this._manualChecks.has([...ids][0]))))continue;
                hidden.add(tile);
                const cell=tile.parentElement;
                if(cell && cell!==scope && cell.children.length===1 && cell.matches('[role=listitem],li,[class*="gridItem_"],[class*="questTileContainer_"]'))hidden.add(cell);
            }
        }

        _markQuestCards(scope, byId, names) {
            const hidden = new Set();
            if(this._filteringCards())this._findHiddenTiles(scope,hidden);
            const unsupported = new Set();
            if (this._filteringCards() || [...byId.values()].some(q=>this._needsManualAction(q))) {
                const selectors = 'article,[role="article"],[data-quest-id],[class*="questCard_" i],[class*="card_" i],[role="listitem"]';
                for (const node of scope.querySelectorAll('[id^="quest-tile-"],button,[role="button"],[data-quest-id],img[src*="/quests/"]')) {
                    if (node.closest('.aq-inline,.aq-page,[role="dialog"],nav,aside,[role="navigation"]')) continue;
                    const id = node.closest('[id^="quest-tile-"]')?.id.match(/^quest-tile-(\d+)$/)?.[1] || node.dataset.questId || node.src?.match(/\/quests\/(\d{10,})/)?.[1];
                    const q = id ? byId.get(id) : this._matchQuest(node, byId, names);
                    if (!q) continue;
                    const hide = this._hideQuest(q);
                    if (!hide && !this._needsManualAction(q)) continue;
                    let card = node.closest('[id^="quest-tile-"]') ?? node.closest(selectors);
                    // A standalone card can also be the only named container in a grid cell.
                    if (!card) {
                        const name = this._normalizeTitle(q.config.messages?.questName ?? q.config.messages?.quest_name ?? "");
                        if (!name || names.get(name)!==q) continue;
                        for (let p=node.parentElement,i=0; p && p!==scope && i<7; p=p.parentElement,i++) {
                            if (p.matches('main,body,[role="main"]') || p.querySelector('.aq-page,article,[data-quest-id]')) break;
                            if (p.textContent.length>1200 || p.querySelectorAll("button").length>9) break;
                            if (this._normalizeTitle(p.textContent).includes(name) && p.querySelector("img,video,[role=heading],h2,h3,h4")) {
                                card=p;
                                break;
                            }
                        }
                    }
                    if (!card || card===scope || card.querySelector('.aq-page,article,[id^="quest-tile-"]')) continue;
                    if ([...card.querySelectorAll('[data-quest-id]')].some(n=>n.dataset.questId!==String(q.id))) continue;
                    if (hide) hidden.add(card);
                    else unsupported.add(card);
                }
            }
            this._setHiddenCards(hidden);
            for (const card of unsupported) {
                if (hidden.has(card) || card.parentElement?.closest('[data-aq-hidden-quest]') || [...unsupported].some(other=>other!==card && other.contains(card))) unsupported.delete(card);
            }
            this._syncUnsupported(unsupported);
        }

        _priority(q) {
            if (this.settings.questOrder === "discord") return 0;
            const claimFirst = this.settings.questOrder === "claim";
            if (q._status === "claimable") return claimFirst ? -2 : -1;
            if (q._status === "available" || q._status === "not_enrolled" || q._status === "unsupported")
                return claimFirst ? -1 : -2;
            return 0;
        }

        _displayOrder() {
            const quests = this.getAllDisplayQuests(false, false);
            return quests.sort((a,b) => this._priority(a) - this._priority(b));
        }

        _applyOrder(next) {
            for (const card of this._ordered) {
                if (!next.has(card)) card.removeAttribute("data-aq-order");
            }
            for (const [card,rank] of next) {
                if (card.getAttribute("data-aq-order") !== String(rank)) card.setAttribute("data-aq-order",String(rank));
            }
            this._ordered = new Set(next.keys());
        }

        _sortPage(scope,byId,names) {
            const next = new Map();
            if (this.settings.questOrder === "discord") return this._applyOrder(next);
            // Find the siblings that represent complete cards, even when Discord wraps
            // each one in additional layout elements. Keep React's DOM order untouched.
            const known = new Map(byId);
            // An expired or historic card can still occupy a slot in Discord's grid.
            for (const q of this.modules.QuestsStore?.quests?.values() ?? []) {
                if (!known.has(String(q.id))) known.set(String(q.id),{id:q.id,_status:"history"});
            }
            const owners = new Map();
            const parentGroups = new Set();
            for (const node of scope.querySelectorAll('button,[role="button"],[data-quest-id],img[src*="/quests/"],a[href*="/quests/"]')) {
                if (node.closest('.aq-inline,.aq-page,[data-aq-hidden-quest],[role="dialog"],nav,aside,header,[role="navigation"]')) continue;
                const id = node.dataset.questId || (node.src || node.href || "").match(/\/quests\/(\d{10,})/)?.[1];
                const q = id ? known.get(id) : this._matchQuest(node,known,names);
                if (!q) continue;
                for(let el=node,i=0;el && el!==scope && i<12;el=el.parentElement,i++) {
                    if (el.matches('main,body,[role="main"]')) break;
                    if (owners.has(el)) {
                        if (owners.get(el) === q) break;
                        owners.set(el,null);
                        parentGroups.add(el);
                    } else owners.set(el,q);
                }
            }
            for(const parent of parentGroups) {
                if (parent.querySelector(".aq-page") || parent.matches('article,[data-quest-id],nav,aside,header')) continue;
                const children = [...parent.children];
                if (children.some(el=>!owners.get(el) && el.matches('header,h1,h2,h3,[role=heading],[role=tablist]'))) continue;
                const cards = children.filter(el=>owners.get(el));
                if (new Set(cards.map(el=>owners.get(el).id)).size < 2) continue;
                for (const el of cards) {
                    const priority = this._priority(owners.get(el));
                    if (priority) next.set(el,priority);
                }
            }
            this._applyOrder(next);
        }

        _stopActivityWatch() {
            if(this._activityListener){
                this.modules.QuestsStore?.removeChangeListener?.(this._activityListener);
                this._activityListener=null;
            }
            clearInterval(this._activityTimer);
            this._activityTimer=null;
        }

        _watchActivities() {
            if(!this._activityListener){
                this._activityListener=()=>{
                    if(!this._running)return;
                    const store=this.modules.QuestsStore?.quests;
                    if(!store)return;
                    let changed=false;
                    for(const [id,task] of this._tracking){
                        if(task!=="ACHIEVEMENT_IN_ACTIVITY")continue;
                        const q=store.get(id);
                        if(!q)continue;
                        const state=q.userStatus??q.user_status;
                        const done=state?.completedAt||state?.completed_at;
                        const claimed=this._hasClaim(q)||this._claimedLocal.has(id);
                        const end=q.config?.expiresAt??q.config?.expires_at;
                        if(!done&&!claimed&&!(end&&new Date(end).getTime()<=Date.now()))continue;
                        this._tracking.delete(id);
                        changed=true;
                        if(done&&!claimed)this._questDone(q);
                    }
                    if(![...this._tracking.values()].includes("ACHIEVEMENT_IN_ACTIVITY"))this._stopActivityWatch();
                    if(changed)this._refresh();
                };
                this.modules.QuestsStore?.addChangeListener?.(this._activityListener);
                this._activityTimer=setInterval(this._activityListener,15000);
                this._activityTimer.unref?.();
            }
            this._activityListener();
        }

        _styleActions(next) {
            for(const button of this._styledActions??[])if(!next.has(button))button.removeAttribute("data-aq-action");
            for(const button of next)if(!button.hasAttribute("data-aq-action"))button.setAttribute("data-aq-action","");
            this._styledActions=next;
        }

        _decorateCards() {
            if (!this._page?.isConnected) return;
            const root=this._page.closest("main,[role=main]")??document;
            const previous=this._manualChecks;
            this._scanManualTasks(root);
            if(previous.size!==this._manualChecks.size || [...previous].some(id=>!this._manualChecks.has(id)))this._refresh();
            const quests = this.getAllDisplayQuests(true);
            const byId = new Map(quests.map(q => [String(q.id),q]));
            const names = new Map(), chosen = new Map();
            for (const q of quests) {
                const msg = q.config.messages;
                const name = this._normalizeTitle(msg?.questName ?? msg?.quest_name ?? "");
                if (name) names.set(name, names.has(name) ? null : q);
            }
            const scope = this._page.closest('main,[role="main"]') ?? document;
            this._markQuestCards(scope,byId,names);
            this._sortPage(scope,byId,names);
            const styled=new Set();
            for(const button of scope.querySelectorAll('button,[role="button"],a[href]')){
                if(button.closest('.aq-inline,.aq-page,[data-aq-promo-hidden],[role="dialog"],nav,aside,[role="navigation"]'))continue;
                const text=(button.textContent.trim()||button.getAttribute("aria-label")||"")
                    .normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’ʼ]/g,"'").replace(/\s+/g," ").trim();
                const claim=/^(reclamer|recuperer|claim|collect)\b/.test(text);
                const accept=/^(accepter|accept|participer|rejoindre la quete|join quest)\b/.test(text);
                const start=/^(xbox|playstation|ps4|ps5|suivre|demarrer|jouer|lancer|commencer|regarder|continuer|reprendre|play|start|watch|continue|resume|launch)\b/.test(text);
                const promo=/^(s'inscrire|inscription|preinscription|se preinscrire|acheter|precommander|commander|obtenir|telecharger|installer|ajouter a|reserver|sign up|register|pre-register|buy|shop|purchase|pre-order|order|get|download|install|add to|book)\b/.test(text);
                const info=/^(en savoir plus|decouvrir|voir la bande-annonce|learn more|discover|view details)\b/.test(text);
                if(!claim&&!accept&&!start&&!promo&&!info)continue;
                if((promo||info)&&!button.closest('article,[role="article"],[id^="quest-tile-"],[data-quest-id],[class*="questCard_"]'))continue;
                const q=this._matchQuest(button,byId,names);
                if(!q||this._hideQuest(q)||["claimed","unsupported"].includes(q._status))continue;
                styled.add(button);
                if(info||(this._nativeClaim===q.id&&q._status==="claimable")||(claim&&q._status!=="claimable"))continue;
                const tracking=this._tracking.get(q.id)==="ACHIEVEMENT_IN_ACTIVITY"&&q._status!=="claimable";
                const priority=claim?4:start?3:accept?2:1;
                // Keep purchases and activity launches under the user's direct control.
                if((chosen.get(q.id)?.priority??0)<priority)chosen.set(q.id,{button,q,priority,keep:tracking||promo});
            }
            this._styleActions(styled);

            for (const [button,entry] of this._slots) {
                if (chosen.get(entry.id)?.button !== button || entry.node.parentElement !== button.parentElement) this._releaseSlot(button);
            }
            for (const {button,q,keep} of chosen.values()) {
                let entry = this._slots.get(button);
                if (!entry) {
                    const node = document.createElement("div");
                    node.className = "aq-inline";
                    node.addEventListener("click", e => e.stopPropagation());
                    button.before(node);
                    const dom = BdApi.ReactDOM;
                    const root = dom.createRoot ? dom.createRoot(node) : {
                        render: el => dom.render(el,node),
                        unmount: () => dom.unmountComponentAtNode(node)
                    };
                    entry = {root,node,id:q.id};
                    this._slots.set(button,entry);
                }
                entry.root.render(this._cardAction(BdApi.React.createElement,q));
                button.toggleAttribute("data-aq-replaced",!keep);
            }
        }



        _hasClaim(value) {
            const state = value?.user_status ?? value?.userStatus ?? value?.quest_user_status ?? value?.questUserStatus;
            return !!(value?.claimed_at || value?.claimedAt || state?.claimed_at || state?.claimedAt);
        }

        async _verifyClaim(id) {
            const local = () => this._hasClaim(this.modules.QuestsStore?.quests?.get(id));
            if (local()) return true;
            await this._sleep(800);
            if (!this._running || local()) return local();
            try {
                const { body } = await this._apiGet("/quests/@me");
                const quests = body?.quests ?? body;
                if (Array.isArray(quests) && quests.some(q => q.id === id && this._hasClaim(q))) return true;
            } catch {}
            return local();
        }

        async _requestClaim(id, platform) {
            const url = "/quests/" + id + "/claim-reward";
            const payload = { location: QUEST_LOCATION, platform: Number(platform) };
            const api = this._nativeRest();
            let response;
            try {
                response = api ? await api.post({url, body:payload, retries:0})
                    : await this._apiPost(url, payload, true);
            } catch (e) {
                if (!e?.status && !e?.body && !e?.response && await this._verifyClaim(id)) return;
                throw e;
            }
            const body = response?.body ?? response?.data ?? response;
            if (response?.status >= 400 || body?.captcha_key) throw {body, status:response?.status};
            if (this._hasClaim(body)) return;
            if (!await this._verifyClaim(id)) throw {body, status:response?.status};
        }

        _claimProblem(e) {
            const body = e?.body ?? e?.response?.body ?? e?.response?.data ?? e;
            const status = e?.status ?? e?.response?.status;
            const first = Array.isArray(body?.errors) ? body.errors[0] : Object.values(body?.errors ?? {})[0]?._errors?.[0];
            const code = first?.code ?? body?.code;
            const reason = first?.message ?? body?.message ?? e?.message;
            const wait = Number(body?.retry_after);
            console.warn("[AutoQuest] claim-reward", { status, code, error: e?.name });
            if (body?.captcha_key || body?.captcha_sitekey) return this.t("claimCaptcha");
            return [this.t("claimFailed"), status && "HTTP " + status, code,
                typeof reason === "string" && reason ? reason.slice(0,160) : this.t("claimUnknown"),
                wait > 0 && Math.ceil(wait) + " s"].filter(Boolean).join(" · ");
        }

        async _claimRewards(list, platform) {
            if (this._claiming.size) return;
            let count = 0;
            for (const item of list) {
                if (!this._running) break;
                const q = this.getAllDisplayQuests().find(x => x.id === item.id && x._status === "claimable");
                if (!q) continue;
                const platforms = this._platforms(q);
                if (platform == null && platforms.length > 1) continue;
                const choice = platform ?? platforms[0];
                if (!platforms.includes(choice)) continue;
                this._claiming.add(q.id);
                this._refresh?.();
                try {
                    await this._requestClaim(q.id, choice);
                    if (!this._nativeClaim) this._claimNotice = null;
                    this._claimedLocal.add(q.id);
                    count++;

                } catch (e) {
                    const message = this._claimProblem(e);
                    this._claimNotice = message;
                    this._nativeClaim = q.id;

                    BdApi.UI.showToast(message, { type: "error" });
                    break;
                } finally {
                    this._claiming.delete(q.id);
                    this._refresh?.();
                }
            }
            if (count) {
                BdApi.UI.showToast(this.t("claimAllDone").replace("{n}", count), { type: "success" });
            }
        }

        _platforms(q) {
            const rc = q.config.rewardsConfig ?? q.config.rewards_config;
            return rc?.platforms?.length ? rc.platforms : [0];
        }

        renderPage(container,compact=false) {
            const rootKey=compact?"_companionRoot":"_pageRoot";
            const refreshKey=compact?"_refreshCompanion":"_refreshPage";
            const React = BdApi.React;
            const self = this;


            const QuestBar = () => {
                const [allQuests, setAllQuests] = React.useState([]);


                const [, bump]                  = React.useReducer(x => x + 1, 0);

                if(!compact)self._forceUpdate = bump;

                React.useEffect(() => {
                    const refresh = () => {
                        setAllQuests(self._displayOrder());
                        if(!compact)self._syncCards?.();
                    };
                    refresh();

                    self._updateViews.add(bump);
                    self[refreshKey] = refresh;
                    const iv = setInterval(refresh, 5000);
                    self.modules.QuestsStore?.addChangeListener?.(refresh);
                    return () => {
                        clearInterval(iv);
                        self.modules.QuestsStore?.removeChangeListener?.(refresh);
                        self._updateViews.delete(bump);
                        self[refreshKey]=null;
                        if(!compact)self._forceUpdate=null;
                    };
                }, []);

                const quests = allQuests;
                const fr = self.getLocale().startsWith("fr");

                const ready = quests.filter(q => q._status === "claimable" && q.id !== self._nativeClaim && self._platforms(q).length === 1);
                const pending = quests.filter(q => ["available", "not_enrolled"].includes(q._status)
                    && !(q._status === "not_enrolled" && self._enrollUntil > Date.now())
                    && !self.activeJobs.has(q.id) && !self._queue.includes(q.id) && !self._tracking.has(q.id));

                const h = React.createElement;
                const active = self.activeJobs.size + quests.filter(q=>self._tracking.has(q.id) && !self.activeJobs.has(q.id) && ["available","not_enrolled"].includes(q._status)).length;
                const queued = self._queue.length;

                const count = pending.length > 9 ? "9+" : pending.length;
                const hint = fr ? "Réglages AutoQuest" : "AutoQuest settings";
                const label = fr ? "Réclamer les récompenses" : "Claim rewards";

                const icon=d=>h("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.7,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true},h("path",{d}));
                const metric=(title,n)=>h("div",null,h("span",null,title),h("b",null,String(n)));
                const claimable=quests.filter(q=>q._status==="claimable").length;
                return h("div",null,
                    h("div",{className:"aq-hero",role:"group","aria-label":"AutoQuest"},
                        h(Contours),
                        h("div",{className:"aq-main"},
                            h("div",{className:"aq-brand",role:"heading","aria-level":2,"aria-label":"AutoQuest"},
                                h("svg",{viewBox:"2 -687 4667 922","aria-hidden":true},h("path",{d:WORDMARK}))),
                            h("div",{className:"aq-actions"},
                                h("button",{className:"aq-run",disabled:!pending.length,onClick:()=>self._enqueue([...pending].sort((a,b)=>a._rank-b._rank))},
                                    icon("M6 4.8Q6 3.4 7.3 4L20 12 7.3 20Q6 20.6 6 19.2Z"),(fr?"Tout lancer":"Start all")+" ("+count+")"),
                                h("button",{disabled:!ready.length || !!self._claiming.size,title:self.t("claimAllRewards").replace("{n}",ready.length),onClick:()=>self._claimRewards(ready)},
                                    icon("M3 8h18v5H3zM5 13v8h14v-8M12 8v13M12 8C1 8 6 -4 12 8C18 -4 23 8 12 8"),self._claiming.size ? self.t("claiming") : label))),
                        h("div",{className:"aq-summary","aria-live":"polite"},
                            h("div",{className:"aq-tracker"},h("span",null,fr?"Suivi des quêtes":"Quest activity"),
                                self._updateButton(fr,icon),
                                h("button",{className:"aq-gear","aria-haspopup":"dialog",title:hint,"aria-label":hint,onClick:e=>self._showSettings(e.currentTarget)},
                                    icon("M9 3l.6-1h4.8l.6 2 2 1 2-.45 2.4 4.1-1.6 1.7v3.3l1.6 1.7-2.4 4.1-2-.45-2 1-.6 2H9.6L9 20l-2-1-2 .45-2.4-4.1 1.6-1.7v-3.3L2.6 8.65 5 4.55 7 5l2-1Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0"))),
                            metric(fr?"En cours":"Running",active),
                            metric(fr?"En attente":"Queued",queued),
                            metric(fr?"À réclamer":"Unclaimed",claimable))
                    ),
                    self._enrollUntil>Date.now() && h("span",{className:"aq-note"},self._pauseLabel()),
                    self._claimNotice && h("div",{role:"alert",className:"aq-note"},self._claimNotice," ",
                        h("button",{onClick:()=>{self._claimNotice=null;self._nativeClaim=null;self._refresh?.();}},"×"))
                );
            };

            try {
                if (BdApi.ReactDOM.createRoot) {
                    this[rootKey] = BdApi.ReactDOM.createRoot(container);
                    this[rootKey].render(React.createElement(QuestBar));
                } else {
                    BdApi.ReactDOM.render(React.createElement(QuestBar), container);
                    this[rootKey] = { unmount: () => BdApi.ReactDOM.unmountComponentAtNode(container) };
                }
            } catch (err) {
                console.error("[AutoQuest] QuestBar render error:", err);
            }
        }

        _cardAction(h, quest) {
            const tc = quest.config.taskConfig ?? quest.config.taskConfigV2 ?? quest.config.task_config ?? quest.config.task_config_v2;
            const tasks = this._tasks(quest);
            const taskName = this._tracking.get(quest.id) ?? this.activeJobs.get(quest.id)?.task ?? this._preferredTask(quest);
            const isSupported = !!taskName;
            const needed = isSupported ? (tasks[taskName]?.target || (taskName === "ACHIEVEMENT_IN_ACTIVITY" ? 1 : 0)) : 0;
            const done = Math.max(Number(quest.userStatus?.progress?.[taskName]?.value)||0,
                CONSOLE_TASKS.includes(taskName) ? this._consoleSeconds.get(quest.id)||0 : 0);
            const pct = core.percentage(done, needed);
            const isClaimed = quest._status === "claimed";
            const isClaimable = quest._status === "claimable";
            const isCompleted = isClaimed || isClaimable;
            const isNotEnrolled = quest._status === "not_enrolled";
            const job = this.activeJobs.get(quest.id);
            const isActive = this.activeJobs.has(quest.id);
            const displayPct = isCompleted ? 100 : Math.min(100, job?.progress ?? pct);
            const fr = this.getLocale().startsWith("fr");
            const pctLabel = Math.floor(displayPct) + " %";
            const busy = text => h("button", { className:"aq-tile-btn aq-btn-wait", disabled:true, "aria-busy":true,
                style:{"--aq-progress":pctLabel.replace(" ","")} }, text);
            let actionBtn;
            if (isClaimed || job?.status === "claimed") {
                actionBtn = h("button", { className: "aq-tile-btn aq-btn-ok", disabled: true, "data-testid": `aq-btn-${quest.id}` }, this.t("claimed"));
            } else if (isClaimable) {
                const platforms = this._platforms(quest);
                const labels = ["All", "Xbox", "PlayStation", "Switch", "PC"];
                actionBtn = h("div", { style: { display: "flex", flexWrap: "wrap", gap: 3 } },
                    platforms.map(p => h("button", { key: p, disabled: !!this._claiming.size,
                        className: "aq-tile-btn aq-btn-claim", style: { flex: 1 },
                        onClick: () => this._claimRewards([quest], p)
                    }, this._claiming.has(quest.id) ? this.t("claiming") :
                        this.t("claim") + (platforms.length > 1 ? " · " + (labels[p] ?? p) : ""))));
            } else if (isNotEnrolled && this._enrollUntil > Date.now() && !this._tracking.has(quest.id)) {
                actionBtn = h("button", { className: "aq-tile-btn aq-btn-wait", disabled: true }, this._pauseLabel());
            } else if (this._queue.includes(quest.id)) {
                actionBtn = h("button", { className: "aq-tile-btn aq-btn-wait", disabled: true }, this.t("queued"));
            } else if (this._tracking.has(quest.id)) {
                actionBtn = CONSOLE_TASKS.includes(taskName) ? this._consoleButton(h,quest,taskName,pctLabel,fr)
                    : h("span",{className:"aq-achievement",role:"status",title:this.t("achievementHint")},(fr?"Succès · ":"Achievement · ")+Math.min(done,needed)+"/"+needed);
            } else if (!isSupported) {
                actionBtn = h("button", { className: "aq-tile-btn aq-btn-disabled", disabled: true, "data-testid": `aq-btn-${quest.id}` }, this.t("unsupportedTask"));
            } else if (job?.status === "enrolling") {
                actionBtn = busy(fr ? "Inscription…" : "Enrolling…");
            } else if (job?.status === "completing" || isActive) {
                actionBtn = busy((fr ? "En cours · " : "Running · ") + pctLabel);
            } else {
                if (CONSOLE_TASKS.includes(taskName)) return this._consoleButton(h,quest,taskName,pctLabel,fr);
                const external = taskName === "ACHIEVEMENT_IN_ACTIVITY";
                const main = h("button", { className: "aq-tile-btn aq-btn-primary",
                    onClick: () => this._enqueue([quest]), "data-testid": "aq-btn-" + quest.id
                }, external ? (fr?"Suivre le succès":"Track achievement") : (fr ? "Compléter la quête" : "Complete quest"));
                actionBtn = main;
            }
            return actionBtn;
        }
        /* ================================================================
         *  QUEST DATA HELPERS
         * ================================================================ */
        getAllDisplayQuests(includeHidden = false, sortByRank = true) {
            try {
                const store = this.modules.QuestsStore;
                if (!store?.quests) {
                    return [];
                }

                const allQuests = [...store.quests.values()];
                if (allQuests.length === 0) {
                    return [];
                }

                const nonExpired = allQuests.map(q => ({...q, userStatus: q.userStatus ?? q.user_status})).filter(q => {
                    if (!includeHidden && this._hideQuest(q)) return false;
                    const rc = q.config?.rewardsConfig ?? q.config?.rewards_config;
                    const completed = this._confirmed.has(q.id) || q.userStatus?.completedAt || q.userStatus?.completed_at;
                    const expiresAt = (completed && (rc?.rewardsExpireAt ?? rc?.rewards_expire_at)) ||
                        q.config?.expiresAt || q.config?.expires_at;
                    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) return false;
                    return true;
                });

                const enriched = nonExpired.map(q => {
                    const tasks = this._tasks(q);
                    const hasSupported = tasks && SUPPORTED_TASKS.some(t => tasks[t] != null);

                    const user = q.userStatus;
                    const rank = core.classify(!!hasSupported, !!(user?.enrolledAt || user?.enrolled_at),
                        !!(this._confirmed.has(q.id) || user?.completedAt || user?.completed_at),
                        !!(this._claimedLocal.has(q.id) || user?.claimedAt || user?.claimed_at));
                    return { ...q, _status: STATES[rank], _rank: rank };
                });
                if (sortByRank) enriched.sort((a,b) => a._rank - b._rank);
                return enriched;
            } catch (err) {
                console.error("[AutoQuest] getAllDisplayQuests error:", err);
                return [];
            }
        }

        getCompletableQuests() {
            // Quest page and auto-completion list.
            // Includes both strictly gist-eligible (already enrolled, not completed,
            // not expired, supported task) AND not-yet-enrolled quests with a
            // supported task, so the plugin can auto-enroll before completing.
            return this.getAllDisplayQuests().filter(q =>
                q._status === "available" || q._status === "not_enrolled"
            );
        }

        /**
         * Strict gist-aligned eligibility predicate (aamiaa rev nov 2025):
         *   x.userStatus?.enrolledAt
         *   && !x.userStatus?.completedAt
         *   && new Date(x.config.expiresAt).getTime() > Date.now()
         *   && supportedTasks.some(t => Object.keys(taskConfig.tasks).includes(t))
         * Kept as a helper for callers that need the raw gist semantics
         * (i.e. quests already enrolled and ready to progress).
         */
        _isQuestEligibleGist(x) {
            try {
                const enrolledAt  = x?.userStatus?.enrolledAt  ?? x?.userStatus?.enrolled_at;
                const completedAt = x?.userStatus?.completedAt ?? x?.userStatus?.completed_at;
                const expiresAt   = x?.config?.expiresAt       ?? x?.config?.expires_at;
                const tc = x?.config?.taskConfig ?? x?.config?.taskConfigV2 ?? x?.config?.task_config ?? x?.config?.task_config_v2;
                if (!enrolledAt) return false;
                if (completedAt) return false;
                if (!expiresAt || new Date(expiresAt).getTime() <= Date.now()) return false;
                const taskKeys = Object.keys(tc?.tasks ?? {});
                return SUPPORTED_TASKS.some(t => taskKeys.includes(t));
            } catch { return false; }
        }

        /**
         * Returns quests strictly matching the gist filter — already enrolled
         * and ready to be progressed. Useful for callers that must not trigger
         * enrollment side effects.
         */
        getEligibleQuestsStrict() {
            const store = this.modules.QuestsStore;
            if (!store?.quests) return [];
            try {
                return [...store.quests.values()].filter(q => this._isQuestEligibleGist(q));
            } catch (e) {
                console.warn("[AutoQuest] getEligibleQuestsStrict failed:", e?.message || e);
                return [];
            }
        }

        _pauseLabel() {
            const seconds = Math.max(0, Math.ceil((this._enrollUntil - Date.now()) / 1000));
            return this.t("enrollPause") + " · " + Math.floor(seconds / 60) + " min " + String(seconds % 60).padStart(2, "0") + " s";
        }

        _wakeEnrollments() {
            clearTimeout(this._enrollTimer);
            if (!this._running || this._enrolling) return;
            const wait = Math.max(this._nextEnroll, this._enrollUntil) - Date.now();
            if (wait > 0) this._enrollTimer = setTimeout(() => this._pump(), Math.min(wait, 2147483647));
        }

        async enrollInQuest(questId) {
            if (this._enrolling || Date.now() < Math.max(this._enrollUntil, this._nextEnroll)) return false;
            this._enrolling = true;
            try {
                await this._apiPost("/quests/" + questId + "/enroll", { location: QUEST_LOCATION });
                this._enrollFailures = 0;
                return true;
            } catch (e) {
                const message = e?.body?.message || e?.message || "";
                const delay = Math.max(Number(e?.body?.retry_after) || 0, Number(e?.retryAfter) || 0);
                if (Number(e?.status) === 429 || delay > 0 || /nombre d.actions est limité|rate limit|too many requests/i.test(message)) {
                    this._enrollUntil = Date.now() + core.retry_ms(delay, this._enrollFailures++);
                    BdApi.Data?.save?.(META.name, "enrollUntil", this._enrollUntil);
                    console.info("[AutoQuest]", this._pauseLabel());
                    if (this._running) BdApi.UI.showToast(this._pauseLabel(), {type:"warning"});
                } else {
                    this._retryAfter.set(questId, Date.now() + 300000);
                    if (this._running) BdApi.UI.showToast(this.t("enrollFailed") + " · " + message, {type:"error"});
                }
                return false;
            } finally {
                this._enrolling = false;
                this._nextEnroll = Date.now() + 3000;
                this._wakeEnrollments();
            }
        }

        /* ================================================================
         *  QUEST COMPLETION LOGIC (using native fetch)
         * ================================================================ */
        async completeQuest(quest, job) {
            const onProgress = () => this._refresh?.();
            const taskName = job.task;
            if (!SUPPORTED_TASKS.includes(taskName) || this._tasks(quest)[taskName] == null) return;
            const cancelledNow = () => job.cancelled || !this._running;
            const { FluxDispatcher, RunningGameStore, ApplicationStreamingStore, ChannelStore, GuildChannelStore } = this.modules;

            if (!quest.userStatus?.enrolledAt && !quest.userStatus?.enrolled_at) {
                const enrolled = await this.enrollInQuest(quest.id);
                if (!enrolled || cancelledNow()) return;
                await this._sleep(2000);
                const freshQuest = this.modules.QuestsStore?.quests?.get(quest.id);
                if (cancelledNow()) return;
                if (freshQuest) quest = freshQuest;
            }

            const taskConfig = {tasks:this._tasks(quest)};
            if (cancelledNow()) return;
            job.status = "completing";
            if (taskName === "ACHIEVEMENT_IN_ACTIVITY" || CONSOLE_TASKS.includes(taskName)) {
                if (CONSOLE_TASKS.includes(taskName)) {
                    const body = await this._consoleRequest(quest.id,"start");
                    if (cancelledNow()) return;
                    const state = body?.quest_user_status ?? body?.questUserStatus ?? body?.user_status ?? body?.userStatus ?? body;
                    if (!body?.started && !(state?.completed_at || state?.completedAt || this._hasClaim(state))) throw {body};
                    this._tracking.set(quest.id,taskName);
                    this._consoleErrors.delete(quest.id);
                    this._retryAfter.delete(quest.id);
                    this._recordConsole(quest,state);
                    this._watchConsole();
                    return;
                } else if (!job.auto) {
                    BdApi.UI.showToast(this.t("achievementHint"), {type:"info"});
                }
                if (!cancelledNow()) {
                    this._tracking.set(quest.id, taskName);
                    this._watchActivities();
                }
                return;
            }
            if (!taskName) throw new Error(`No supported task found for quest ${quest.id}`);

            const needed     = taskConfig.tasks[taskName].target;
            let done         = quest.userStatus?.progress?.[taskName]?.value ?? 0;
            const taskData   = taskConfig.tasks[taskName] || {};
            // Gist-aligned application ID fallback:
            //   quest.config.application?.id ?? taskData.applications?.[0]?.id
            const appId      = quest.config.application?.id
                            ?? taskData.applications?.[0]?.id
                            ?? taskData.application?.id;
            const appName    = quest.config.application?.name
                            ?? taskData.applications?.[0]?.name
                            ?? "Unknown";
            const isDesktop  = typeof DiscordNative !== "undefined";

            // Normalize PLAY_ON_DESKTOP_V2 to PLAY_ON_DESKTOP behavior
            const effectiveTask = taskName === "PLAY_ON_DESKTOP_V2" ? "PLAY_ON_DESKTOP" : taskName;



            const getProgress = () => {
                try {
                    const cq = this.modules.QuestsStore?.quests?.get(quest.id);
                    if (!cq?.userStatus) return done;
                    if (cq.userStatus.completedAt || cq.userStatus.completed_at) return needed;
                    if (cq.config.configVersion === 1 || cq.config.config_version === 1) return cq.userStatus.streamProgressSeconds ?? cq.userStatus.stream_progress_seconds ?? 0;
                    return cq.userStatus.progress?.[taskName]?.value ?? cq.userStatus.progress?.[effectiveTask]?.value ?? done;
                } catch { return done; }
            };

            try {
                if (effectiveTask === "WATCH_VIDEO" || effectiveTask === "WATCH_VIDEO_ON_MOBILE") {
                        // Gist-aligned loop (aamiaa rev nov 2025): sleep FIRST for the
                        // `remaining` window, then POST timestamp matching real elapsed
                        // time since enrollment. Sending progress ahead of wall clock
                        // triggers Discord 400 "Bad Request".
                        const speed = 7;
                        let completed = false;
                        let consecutiveErrors = 0;
                        const MAX_CONSECUTIVE_ERRORS = 5;

                        while (!cancelledNow()) {
                            const remaining = Math.min(speed, needed - done);
                            if (remaining <= 0) break;
                            await this._sleep(remaining * 1000);
                            if (cancelledNow()) break;

                            const timestamp = done + speed;
                            try {
                                const body = { timestamp: Math.min(needed, timestamp + Math.random()) };
                                const res = await this._apiPost(`/quests/${quest.id}/video-progress`, body);
                                completed = !!(res?.body?.completed_at || res?.body?.completedAt);
                                done = Math.min(needed, timestamp);
                                job.progress = core.percentage(done, needed);
                                if (onProgress) onProgress(job.progress);
                                consecutiveErrors = 0;
                            } catch (e) {
                                consecutiveErrors++;
                                if (consecutiveErrors === 1) {
                                    console.warn(`[AutoQuest] Video progress error: ${e?.status || e?.message || "unknown"}`);
                                }
                                // 400/404 = definitively rejected by server. Give up
                                // on this quest so we don't hammer a bad payload.
                                if (e?.status === 400 || e?.status === 404) break;
                                if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
                                    console.error(`[AutoQuest] Too many consecutive errors, stopping video progress for quest ${quest.id}`);
                                    this._cleanFetch = null;
                                    if (this._fetchIframe) { try { this._fetchIframe.remove(); } catch {} this._fetchIframe = null; }
                                    break;
                                }
                            }
                            if (timestamp >= needed || completed) break;
                        }

                        // Final flush call — only if we didn't hit a 400/404 above and
                        // the last progress POST succeeded (done reached needed).
                        if (!completed && !cancelledNow() && done >= needed) {
                            try {
                                const { body } = await this._apiPost("/quests/" + quest.id + "/video-progress", { timestamp: needed });
                                completed = !!(body?.completed_at || body?.completedAt);
                            } catch {}
                        }

                        if (!cancelledNow() && completed) { this._confirmed.add(quest.id); this._questDone(quest); }

                } else if (effectiveTask === "PLAY_ON_DESKTOP") {
                        if (!isDesktop) {  BdApi.UI.showToast(this.t("desktopOnly"), { type: "warning" }); throw new Error("Desktop required"); }

                        const pid = Math.floor(Math.random() * 30000) + 1000;
                        let appData;
                        try { const appRes = await this._apiGet(`/applications/public?application_ids=${appId}`); appData = appRes.body?.[0]; } catch {}
                        if (!appData) appData = { name: appName, executables: [], id: appId };
                        if (cancelledNow()) return;
                        const exeName = appData.executables?.find(x => x.os === "win32")?.name?.replace(">", "") ?? appData.name.replace(/[\/\\:*?"<>|]/g, "");
                        const fakeGame = { cmdLine: `C:\\Program Files\\${appData.name}\\${exeName}`, exeName, exePath: `c:/program files/${appData.name.toLowerCase()}/${exeName}`, hidden: false, isLauncher: false, id: appId, name: appData.name, pid, pidPath: [pid], processName: appData.name, start: Date.now() };

                        const realGames = RunningGameStore?.getRunningGames?.() || [];
                        const origGetGames = RunningGameStore?.getRunningGames;
                        const origGetPID = RunningGameStore?.getGameForPID;
                        if (RunningGameStore) { RunningGameStore.getRunningGames = () => [fakeGame]; RunningGameStore.getGameForPID = p => [fakeGame].find(g => g.pid === p); }
                        if (FluxDispatcher) { try { FluxDispatcher.dispatch({ type: "RUNNING_GAMES_CHANGE", removed: realGames, added: [fakeGame], games: [fakeGame] }); } catch {} }

                        const cleanup = () => {
                            if (RunningGameStore) RunningGameStore.getRunningGames = origGetGames;
                            if (RunningGameStore) RunningGameStore.getGameForPID = origGetPID;
                            if (FluxDispatcher) { try { FluxDispatcher.dispatch({ type: "RUNNING_GAMES_CHANGE", removed: [fakeGame], added: realGames, games: realGames }); } catch {} }
                        };
                        job.cleanup = () => { job.cleanup = null; cleanup(); };

                        while (!cancelledNow()) {
                            const prog = getProgress(); done = Math.max(done, prog); job.progress = core.percentage(done, needed); if (onProgress) onProgress(job.progress);
                            if (done >= needed) break; await this._sleep(30_000);
                        }




                        if (!cancelledNow()) this._questDone(quest);

                } else if (effectiveTask === "STREAM_ON_DESKTOP") {
                        if (!isDesktop) {  BdApi.UI.showToast(this.t("desktopOnly"), { type: "warning" }); throw new Error("Desktop required"); }

                        const pid = Math.floor(Math.random() * 30000) + 1000;
                        const origFunc = ApplicationStreamingStore?.getStreamerActiveStreamMetadata;
                        if (ApplicationStreamingStore) ApplicationStreamingStore.getStreamerActiveStreamMetadata = () => ({ id: appId, pid, sourceName: null });

                        job.cleanup = () => {
                            job.cleanup = null;
                            if (ApplicationStreamingStore) ApplicationStreamingStore.getStreamerActiveStreamMetadata = origFunc;
                        };

                        while (!cancelledNow()) {
                            const prog = getProgress(); done = Math.max(done, prog); job.progress = core.percentage(done, needed); if (onProgress) onProgress(job.progress);
                            if (done >= needed) break; await this._sleep(30_000);
                        }




                        if (!cancelledNow()) this._questDone(quest);

                } else if (effectiveTask === "PLAY_ACTIVITY") {
                        let channelId;
                        try { channelId = ChannelStore?.getSortedPrivateChannels?.()?.[0]?.id; } catch {}
                        if (!channelId) { try { const guilds = GuildChannelStore?.getAllGuilds?.() || {}; for (const guild of Object.values(guilds)) { if (guild != null && guild?.VOCAL?.length > 0) { channelId = guild.VOCAL[0]?.channel?.id; if (channelId) break; } } } catch {} }
                        if (!channelId) {  BdApi.UI.showToast(this.t("noChannel"), { type: "warning" }); throw new Error("No channel"); }

                        const streamKey = `call:${channelId}:1`;
                        let consecutiveErrors = 0;
                        const MAX_CONSECUTIVE_ERRORS = 10;
                        while (!cancelledNow()) {
                            try {
                                const res = await this._apiPost(`/quests/${quest.id}/heartbeat`, { stream_key: streamKey, terminal: false });
                                const progress = res.body?.progress?.PLAY_ACTIVITY?.value || 0;
                                done = progress; job.progress = core.percentage(progress, needed); if (onProgress) onProgress(job.progress);
                                consecutiveErrors = 0;
                                if (res.body?.completed_at || res.body?.completedAt) this._confirmed.add(quest.id);
                                if (progress >= needed || this._confirmed.has(quest.id)) { try { await this._apiPost(`/quests/${quest.id}/heartbeat`, { stream_key: streamKey, terminal: true }); } catch {} break; }
                            } catch (e) {
                                consecutiveErrors++;
                                if (consecutiveErrors === 1) {
                                    console.warn(`[AutoQuest] PLAY_ACTIVITY heartbeat error:`, e?.status || e?.message || "unknown");
                                }
                                if (e?.status === 404) break;
                                if (e?.status === 400 && consecutiveErrors >= 3) break;
                                if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
                                    console.error(`[AutoQuest] Too many consecutive errors for PLAY_ACTIVITY quest ${quest.id}`);
                                    break;
                                }
                            }
                            await this._sleep(20_000);
                        }

                        if (!cancelledNow() && (done >= needed || this._confirmed.has(quest.id))) this._questDone(quest);

                } else {

                        throw new Error(`Unsupported task: ${taskName}`);
                }
            } catch (err) {

                console.error("[AutoQuest] completeQuest error:", err);
                throw err;
            }
        }

        _questDone(quest) {
            const name = quest.config?.messages?.questName || quest.config?.messages?.quest_name || "Quest";
            BdApi.UI.showToast(`${this.t("questDone")} --- ${name}`, { type: "success" });
            this._refresh?.();
        }

        _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

        /* ================================================================
         *  AUTO-COMPLETE
         * ================================================================ */

        _consoleHint(data) {
            const hints = data?.error_hints_v2 ?? data?.errorHintsV2;
            const hint = hints?.[0];
            return String(hint?.message || data?.error_hints?.[0] || data?.errorHints?.[0] ||
                data?.message || this.t("consoleHint")).slice(0,240);
        }

        async _consoleRequest(id, action) {
            const url = "/quests/" + id + "/console/" + action;
            const api = this._nativeRest();
            const res = api ? await api.post({url, body:{}, retries:0}) : await this._apiPost(url, {}, true);
            if (res?.status >= 400) throw res;
            return res?.body ?? res?.data ?? res;
        }

        _recordConsole(q, state) {
            const task = this._tracking.get(q.id);
            if (!CONSOLE_TASKS.includes(task)) return;
            const progress = state?.progress?.[task];
            const seconds = Number(progress?.value ?? progress);
            const prev = this._consoleSeconds.get(q.id) ?? 0;
            if (Number.isFinite(seconds) && seconds > prev) this._consoleSeconds.set(q.id, seconds);
            if (state?.completed_at || state?.completedAt || this._hasClaim(state)) {
                this._tracking.delete(q.id);
                this._confirmed.add(q.id);
                this._consoleErrors.delete(q.id);
                if (this._hasClaim(state)) this._claimedLocal.add(q.id);
                else if (this.settings.notifications) this._questDone(q);
            }
        }

        _watchConsole() {
            if (this._consoleTimer || !this._running) return;
            if (!this._onConsoleChange) {
                this._onConsoleChange = () => {
                    for (const [id,task] of this._tracking) {
                        if (!CONSOLE_TASKS.includes(task)) continue;
                        const q = this.modules.QuestsStore?.quests?.get(id);
                        if (q) this._recordConsole(q, q.userStatus ?? q.user_status);
                    }
                    if (![...this._tracking.values()].some(t=>CONSOLE_TASKS.includes(t))) this._clearConsoleWatch();
                    this._refresh();
                };
                this.modules.QuestsStore?.addChangeListener?.(this._onConsoleChange);
            }
            if (![...this._tracking.values()].some(t=>CONSOLE_TASKS.includes(t))) {
                this._clearConsoleWatch();
                return;
            }
            this._consoleTimer = setTimeout(()=>this._pollConsole(), this._consoleDelay || 45000);
            this._consoleTimer.unref?.();
        }

        _clearConsoleWatch() {
            clearTimeout(this._consoleTimer);
            this._consoleTimer = null;
            if (this._onConsoleChange) this.modules.QuestsStore?.removeChangeListener?.(this._onConsoleChange);
            this._onConsoleChange = null;
        }

        async _pollConsole() {
            const timer = this._consoleTimer;
            if (!this._running || !timer) return;
            try {
                const tracked = [...this._tracking].filter(([,task])=>CONSOLE_TASKS.includes(task));
                if (!tracked.length) return;
                const {body} = await this._apiGet("/quests/@me");
                if (!this._running || this._consoleTimer !== timer) return;
                const quests = body?.quests ?? body;
                if (!Array.isArray(quests)) throw new Error("Missing quests");
                this._consoleDelay = 45000;
                for (const [id,task] of tracked) {
                    if (this._tracking.get(id)!==task) continue;
                    const q = quests.find(x=>x.id===id);
                    if (q) this._recordConsole(q,q.user_status ?? q.userStatus);
                    else if (!this.getCompletableQuests().some(x=>x.id===id)) this._tracking.delete(id);
                }
                this._refresh();
            } catch (e) {
                this._consoleDelay = Math.max(90000, (Number(e?.body?.retry_after)||0)*1000+1000);
            } finally {
                if (timer === this._consoleTimer) {
                    this._consoleTimer = null;
                    this._watchConsole();
                }
            }
        }

        async _stopConsole(id) {
            if (this._stopping.has(id) || !this._tracking.has(id)) return;
            this._stopping.add(id);
            this._refresh();
            try {
                await this._consoleRequest(id,"stop");
                this._tracking.delete(id);
                this._consolePaused.add(id);
                this._consoleErrors.delete(id);
                if (![...this._tracking.values()].some(t=>CONSOLE_TASKS.includes(t))) this._clearConsoleWatch();
            } catch(e) {
                BdApi.UI.showToast(this._consoleHint(e?.body ?? e),{type:"error"});
            } finally {
                this._stopping.delete(id);
                this._refresh();
            }
        }

        _consoleButton(h,q,task,pct,fr) {
            const id=q.id, platform=task==="PLAY_ON_XBOX"?"Xbox":"PlayStation";
            const err=this._consoleErrors.get(id);
            const common={className:"aq-tile-btn aq-btn-primary"};
            if (this._tracking.get(id)===task) {
                const total=Number(this._tasks(q)[task]?.target);
                const elapsed=Math.max(this._consoleSeconds.get(id)||0,Number(q.userStatus?.progress?.[task]?.value)||0);
                const clock=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
                const detail=total>0 ? clock(elapsed)+" / "+clock(total) : pct;
                return h("div",{style:{display:"flex",gap:6,alignItems:"center"}},
                    h("button",{...common,disabled:true,style:{flex:1},title:detail},platform+" · "+pct+" · "+detail),
                    h("button",{...common,style:{width:"auto",padding:"6px 10px"},disabled:this._stopping.has(id),
                        onClick:()=>this._stopConsole(id)},fr?"Arrêter":"Stop"));
            }
            const start=h("button",{...common,title:this.t("consoleHint"),onClick:()=>this._enqueue([q],task)},
                (err ? (fr?"Réessayer":"Retry") : (fr?"Démarrer sur":"Start on"))+" "+platform);
            if (!err) return start;
            return h("div",null,start,h("div",{role:"status",style:{fontSize:12,lineHeight:"16px",paddingTop:5,overflowWrap:"anywhere",color:"var(--text-normal,#ddd)"}},err));
        }

        _tasks(q) {
            const c=q.config ?? {};
            return {...c.task_config?.tasks,...c.taskConfig?.tasks,...c.task_config_v2?.tasks,...c.taskConfigV2?.tasks};
        }

        _preferredTask(q) {
            const tasks = this._tasks(q);
            let mask = 0, started = 0;
            SUPPORTED_TASKS.forEach((name, i) => {
                if (tasks?.[name] != null) mask |= 1 << i;
                if ((q.userStatus??q.user_status)?.progress?.[name]?.value > 0) started |= 1 << i;
            });
            return SUPPORTED_TASKS[core.preferred(mask, started)];
        }

        _enqueue(quests, override, auto = false) {
            for (const q of quests) {
                if (this._queue.includes(q.id) || this.activeJobs.has(q.id) || this._tracking.has(q.id)) continue;
                if (auto && (this._consolePaused.has(q.id) || this._retryAfter.get(q.id) > Date.now())) continue;
                if (!auto) this._consolePaused.delete(q.id);
                if (q._status === "not_enrolled" && this._enrollUntil > Date.now()) continue;
                const task = override ?? this._preferredTask(q);
                if (!SUPPORTED_TASKS.includes(task) || this._tasks(q)[task] == null) continue;
                this._queue.push(q.id);
                this._plans.set(q.id, {task, auto});
            }
            this._pump();
        }

        _pump() {
            if (!this._running) return;
            this._wakeEnrollments();
            const available = new Map(this.getCompletableQuests().map(q => [q.id, q]));
            while (this.activeJobs.size < this.settings.maxConcurrent) {
                let busy = 0;
                for (const job of this.activeJobs.values()) busy |= job.lock;
                const index = this._queue.findIndex(id => core.can_start(
                    SUPPORTED_TASKS.indexOf(this._plans.get(id).task), busy,
                    available.get(id)?._status === "not_enrolled", this._enrolling,
                    Date.now(), this._nextEnroll, this._enrollUntil));
                if (index < 0) break;
                const [id] = this._queue.splice(index, 1);
                const plan = this._plans.get(id);
                this._plans.delete(id);
                const quest = available.get(id);
                if (!quest) continue;
                const job = { ...plan, lock: core.resource(SUPPORTED_TASKS.indexOf(plan.task)), status: "enrolling", cancelled: false,
                    cancel() { this.cancelled = true; this.cleanup?.(); } };
                this.activeJobs.set(id, job);
                this.completeQuest(quest, job).catch(err => {
                    if (job.cancelled) return;
                    if (CONSOLE_TASKS.includes(job.task)) {
                        const body=err?.body ?? err?.response?.body;
                        const message=this._consoleHint(body);
                        this._consoleErrors.set(id,message);
                        this._retryAfter.set(id, Date.now()+Math.max(300000,(Number(body?.retry_after)||0)*1000));
                        if (!job.auto) BdApi.UI.showToast(message,{type:"error"});
                    } else if (!job.auto) BdApi.UI.showToast(err.message,{type:"error"});
                }).finally(() => {
                    job.cleanup?.();
                    this.activeJobs.delete(id);
                    this._pump();
                });
            }
            this._refresh?.();
        }

        startAutoComplete() {
            if (this.autoInterval) return;
            const run = () => { if (this._running) this._enqueue(this.getCompletableQuests(), null, true); };
            this._initialRun = setTimeout(run, 3000);
            this.autoInterval = setInterval(run, 60000);
        }

        stopAutoComplete() {
            clearTimeout(this._initialRun);
            clearTimeout(this._enrollTimer);
            clearInterval(this.autoInterval);
            this.autoInterval = null;
            this._queue.length = 0;
            this._plans.clear();
            for (const job of this.activeJobs.values()) job.cancel();
            this._refresh?.();
        }

        /* ================================================================
         *  NEW QUEST DETECTION
         * ================================================================ */
        checkNewQuests() {
            try {
                const quests = this.getCompletableQuests();
                const isFirstRun = this.knownQuestIds.size === 0;
                for (const quest of quests) {
                    if (!this.knownQuestIds.has(quest.id)) {
                        this.knownQuestIds.add(quest.id);
                        const name = quest.config?.messages?.questName || quest.config?.messages?.quest_name || "Quest";
                        if (!isFirstRun && this.settings.notifications) {
                            BdApi.UI.showToast(`${this.t("newQuest")} --- ${name}`, { type: "info" });
                        }
                    }
                }

            } catch (err) { console.warn("[AutoQuest] checkNewQuests:", err); }
        }

        /* ================================================================
         *  AUTO-UPDATE
         * ================================================================ */
        _scheduleUpdates(delay=10_000) {
            clearTimeout(this._updateTimer);
            if (!this._running || !this.settings.autoUpdate) return;
            this._updateTimer=setTimeout(async()=>{
                await this.checkForUpdates();
                this._scheduleUpdates(6*60*60*1000);
            },delay);
        }

        _clearUpdate() {
            clearTimeout(this._updateTimer);
            this._updateEpoch++;
            this._updateTask=null;
            this._candidate=null;
            try { this._dismissUpdate?.(); } catch {}
            this._dismissUpdate=null;
        }

        _pluginVersion(source) {
            const header=source.slice(0,2048).match(/^\/\*\*[\s\S]*?\*\//)?.[0];
            if (!header || !/^\s*\*\s+@name\s+AutoQuest\s*$/m.test(header)) throw Error("Invalid AutoQuest header");
            const version=header.match(/^\s*\*\s+@version\s+(\d{1,8}\.\d{1,8}\.\d{1,8})\s*$/m)?.[1];
            if (!version) throw Error("Invalid version");
            return version;
        }

        async _updateFetch(url) {
            const res=await BdApi.Net.fetch(url,{headers:{"User-Agent":"AutoQuest/"+META.version,"Accept":"*/*"},timeout:15000,redirect:"follow"});
            if (!res.ok) throw Error("GitHub HTTP "+res.status);
            return res;
        }

        async _fetchCandidate() {
            const release=await (await this._updateFetch(META.updateCheckUrl)).json();
            const file="AutoQuest.plugin.js";
            const asset=release.assets?.find(a=>a.name===file);
            const url=META.github+"/releases/download/"+encodeURIComponent(release.tag_name)+"/"+file;
            if (release.draft || release.prerelease || !asset || asset.browser_download_url!==url ||
                !Number.isInteger(asset.size) || asset.size<100 || asset.size>5*1024*1024 ||
                !/^sha256:[a-f0-9]{64}$/.test(asset.digest)) throw Error("Invalid release asset");
            const data=await (await this._updateFetch(url)).arrayBuffer();
            if (data.byteLength!==asset.size) throw Error("Incomplete download");
            const hash=new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",data));
            const digest="sha256:"+Array.from(hash,x=>x.toString(16).padStart(2,"0")).join("");
            if (digest!==asset.digest) throw Error("SHA-256 mismatch");
            const code=new TextDecoder("utf-8",{fatal:true}).decode(data);
            const version=this._pluginVersion(code);
            const current=META.version.split(".").map(Number);
            const parts=version.split(".").map(Number);
            const i=parts.findIndex((n,k)=>n!==current[k]);
            return i!==-1 && parts[i]>current[i] ? {code,version} : null;
        }

        async checkForUpdates(manual=false) {
            const epoch=this._updateEpoch;
            const fr=this.getLocale().startsWith("fr");
            const valid=()=>epoch===this._updateEpoch && (manual || (this._running && this.settings.autoUpdate));
            if (!valid()) return;
            const task=this._updateTask ??= this._fetchCandidate();
            this._updateViews.forEach(refresh=>refresh());
            try {
                const next=await task;
                if (!valid()) return;
                const changed=this._candidate?.version!==next?.version;
                this._candidate=next;
                if (changed) {
                    try { this._dismissUpdate?.(); } catch {}
                    this._dismissUpdate=null;
                }
                if (!next) {
                    if (manual) BdApi.UI.showToast(fr?"AutoQuest est à jour.":"AutoQuest is up to date.",{type:"success"});
                    return;
                }
                if (changed || manual) {
                    const text="AutoQuest "+next.version+(fr?" est disponible.":" is available.");
                    if (typeof BdApi.UI.showNotice==="function") {
                        if (typeof this._dismissUpdate==="function") this._dismissUpdate();
                        this._dismissUpdate=BdApi.UI.showNotice(text,{type:"info",buttons:[{
                            label:fr?"Mettre à jour":"Update", onClick:()=>this._installUpdate(next)
                        }]});
                    } else BdApi.UI.showToast(text,{type:"info"});
                }
            } catch (e) {
                if (!valid()) return;
                console.warn("[AutoQuest] Update check:",e.message);
                if (manual) BdApi.UI.showToast(fr?"Vérification impossible. Réessaie plus tard.":"Check failed. Try again later.",{type:"error"});
            } finally {
                if (this._updateTask===task) this._updateTask=null;
                if (valid()) this._updateViews.forEach(refresh=>refresh());
            }
        }

        _installUpdate(next) {
            if (!next || next!==this._candidate || this._installing) return;
            const fr=this.getLocale().startsWith("fr");
            this._installing=true;
            try {
                const fs=require("fs"),path=require("path");
                const dest=path.join(BdApi.Plugins.folder,"AutoQuest.plugin.js");
                const old=fs.readFileSync(dest,"utf8");
                if (this._pluginVersion(old)!==META.version) throw Error("Local version changed");
                const temp=dest+"."+globalThis.crypto.randomUUID()+".tmp";
                let created=false;
                try {
                    fs.writeFileSync(temp,next.code,{encoding:"utf8",flag:"wx"});
                    created=true;
                    if (fs.readFileSync(temp,"utf8")!==next.code) throw Error("Write verification failed");
                    fs.writeFileSync(dest+".bak",old,"utf8");
                    if (fs.readFileSync(dest+".bak","utf8")!==old) throw Error("Backup failed");
                    fs.renameSync(temp,dest);
                    created=false;
                } finally {
                    if (created) try { fs.unlinkSync(temp); } catch {}
                }
                this._clearUpdate();
                this._updated=next.version;
                BdApi.UI.showToast("AutoQuest "+next.version+(fr?" installé. Recharge Discord si nécessaire.":" installed. Reload Discord if necessary."),{type:"success"});
            } catch (e) {
                console.warn("[AutoQuest] Update install:",e.message);
                BdApi.UI.showToast(fr?"Installation impossible. Télécharge le plugin depuis les releases Sparkle.":"Installation failed. Download the plugin from Sparkle releases.",{type:"error"});
            } finally {
                this._installing=false;
                this._updateViews.forEach(refresh=>refresh());
            }
        }
    };
})();
