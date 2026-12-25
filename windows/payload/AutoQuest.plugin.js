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
            const data = Uint8Array.from(atob("AGFzbQEAAAABNAhgAAF/YAd/f39/fHx8AX9gAXwBf2AEf39/fwF/YAJ8fAF8YAJ/fwF/YAF/AX9gAnx/AXwDCgkAAQIDBAUGBwIFAwEAEQduCgZtZW1vcnkCAANhYmkAAAljYW5fc3RhcnQAAQhjYXBhY2l0eQACCGNsYXNzaWZ5AAMKcGVyY2VudGFnZQAECXByZWZlcnJlZAAFCHJlc291cmNlAAYIcmV0cnlfbXMABwp2YWxpZF9vcmJzAAgK3gQJBABBAQtrAQF/QQAhBwJAIABBf2oiAEEESw0AIAEgAC0AgIDAgABxQQBHIQcLIAJBAXMiAiAHQQFzcSEAAkAgAw0AIAINACAHDQAgBCAGIAUgBSAFYhsiBSAFIAYgBiAGYhsiBiAFIAZkG2YhAAsgAAs7AQF/AkAgAEQAAAAAAAAAAGQgAEQAAAAAAAAAAGNyQQFGDQBBAw8LIAD8AyIBQQogAUEKSRtBASABGwsWAEEEQQIgAUEBc0EDIAAbIAIbIAMbC6gBAgF8AX5EAAAAAAAAAAAhAgJAIAC9QgGGQv////////9vVg0AIAG9IgNCf3xC/v///////wdWIANC////////////AINCgICAgICAgHh8Qv/////////v/wBWIANCAFNycQ0ARAAAAAAAAFlARAAAAAAAAAAAIAAgAaNEAAAAAAAAWUCiIgAgAEQAAAAAAAAAAGMbIgAgAEQAAAAAAABZQGQbIQILIAILDwAgASAAcSIBIAAgARtoCyQBAX9BACEBAkAgAEF/aiIAQQRLDQAgAC0AiIDAgAAhAQsgAQuTAQIBfgF8AkAgAL0iAkJ/fEL/////////B1QgAkL///////////8Ag0KAgICAgICAeHxCgICAgICAgPD/AFQgAkJ/VXFyDQBBPCABQQQgAUEESRt0IgFBhAcgAUGEB0kbuCEACyAARAAAAAAAQI9AoiIA/Ae6IgNEAAAAAABIj0CgIABEAAAAAABAj0CgIAAgA2QbCyQAIABEAAAAAAAAAABmIABE////////P0NlcSAAIAD8B7phcQsLFgEAQYCAwAALDQEBAAACAAAAAQEAAAI="), ch => ch.charCodeAt(0));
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
    const palettes={
 lapis:["Lapis-lazuli","Lapis lazuli","#508eff","#1559e5e0","#1244b6dc","#05153e","#092870","#040d2b","#156be5","#203db9","#09276a","#061945","#041333","#80baff"],
 amethyst:["Améthyste","Amethyst","#9981ff","#7138daaa","#4643c4aa","#11113b","#1e1149","#130f32","#5865f2","#8353ee","#161454","#190d45","#100d2b","#b4adff"],
 scarlet:["Écarlate","Scarlet","#ff6255","#e42112aa","#be2112aa","#270909","#430909","#1b090b","#ec301c","#c81014","#490e0a","#2d0b0c","#210708","#ff8067"],
 obsidian:["Obsidienne","Obsidian","#9899a6","transparent","transparent","#101010","#101010","#101010","#242424","#242424","#191919","#191919","#151515","#525252"]
};
const companionColors={
 lapis:["#508eff","#071e54"],amethyst:["#ad96ff","#1b1245"],
 scarlet:["#ff6951","#400e0b"],obsidian:["#d0d0da","#19191c"]
};
function paletteVars(key){
 const [star,tile]=companionColors[key];
 const [,,,a,b,c,d,e,j,k,g,h,n,l]=palettes[key];
 return {
  bg:"radial-gradient(ellipse 52% 118% at 63% 113%,"+a+",transparent 83%),radial-gradient(ellipse 50% 130% at 10% -19%,"+b+",transparent 80%),linear-gradient(118deg,"+c+" 4%,"+d+" 56%,"+e+")",
  run:"linear-gradient(112deg,"+j+","+k+")",secondary:"linear-gradient(110deg,"+g+","+h+")",panel:n,line:l,accent:j,star,tile
 };
}
// Discord may replace the root style attribute. Keep the palette in the plugin stylesheet.
function paletteCSS(){
 const rules=[];
 for(const key of Object.keys(palettes)){
  for(const [attr,prefix] of [["theme","from"],["next","to"]]){
   const vars=Object.entries(paletteVars(key)).map(([prop,v])=>"--aq-"+prefix+"-"+prop+":"+v).join(";");
   rules.push("html[data-aq-"+attr+"="+key+"]{"+vars+"}");
  }
 }
 for(let a=0;a<360;a+=45)rules.push('html[data-aq-angle="'+a+'"]{--aq-angle:'+a+'deg}');
 return rules.join("\n");
}
function validFadeField(key,value){
 if(key==="direction")return Number.isInteger(value)&&value>=0&&value<360&&value%45===0;
 if(key==="duration")return Number.isInteger(value*2)&&typeof value==="number"&&value>=.5&&value<=6;
 return typeof value==="boolean";
}
function validColors(list){
 return [...new Set(Array.isArray(list)?list.filter(k=>typeof k==="string"&&Object.hasOwn(palettes,k)):[])];
}
function themePicker(h,fr,s,change){
 const text=(a,b)=>fr?a:b;
 const selected=s.colors,active=selected.length>1;
 const directions=fr?["Haut","Haut droite","Droite","Bas droite","Bas","Bas gauche","Gauche","Haut gauche"]:
 ["Up","Up right","Right","Down right","Down","Down left","Left","Up left"];
 function button(key,label,pressed,click,extra={}){
  return h("button",{key,type:"button","aria-pressed":pressed,onClick:click,...extra},label);
 }
 return h("details",{key:"theme",className:"aq-display aq-themes"},
  h("summary",null,h("span",null,text("Thèmes","Themes"),h("small",null,selected.map(k=>palettes[k][fr?0:1]).join(" · "))),
   h("span",{className:"aq-filter-count"},selected.length+" / 4")),
  h("div",{className:"aq-visibility aq-palette"},
   h("b",null,text("Couleurs","Colors")),
   h("div",{className:"aq-colors"},Object.entries(palettes).map(([id,p])=>{
    const checked=selected.includes(id);
    return button(id,p[fr?0:1],checked,()=>change("colors",checked?selected.filter(k=>k!==id):[...selected,id]),
     {"data-aq-color":id,style:{"--sw":p[2]},disabled:checked&&!active});
   })),
   h("label",null,h("span",null,text("Fondu","Fade"),!active&&h("small",null,text("Sélectionne au moins deux couleurs.","Select at least two colors."))),
    h("input",{type:"checkbox",role:"switch","data-aq-field":"fade",checked:active&&s.fade,disabled:!active,onChange:e=>change("fade",e.currentTarget.checked)})),
   active&&s.fade&&h("div",null,
    h("label",null,h("span",null,text("Animer le fondu","Animate fade"),
     h("small",null,text("Désactive pour garder un dégradé fixe.","Turn off for a static gradient."))),
     h("input",{type:"checkbox",role:"switch","data-aq-field":"animateFade",checked:s.animateFade,onChange:e=>change("animateFade",e.currentTarget.checked)})),
    s.animateFade&&h("div",{className:"aq-modes"},[text("Uniforme","Uniform"),text("Directionnel","Directional")].map((name,i)=>
     button(name,name,s.directional===!!i,()=>change("directional",!!i)))),
    (!s.animateFade||s.directional)&&h("div",null,
     h("div",{className:"aq-legend"},"Direction",h("span",null,directions[s.direction/45])),
     h("div",{className:"aq-arrows"},directions.map((label,i)=>button(i,
      h("svg",{viewBox:"0 0 24 24",style:{transform:"rotate("+i*45+"deg)"},"aria-hidden":true},h("path",{d:"M12 20V4m-7 7 7-7 7 7",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"})),
      s.direction===i*45,()=>change("direction",i*45),{title:label,"aria-label":label})))),
    s.animateFade&&h("div",{className:"aq-legend"},text("Durée","Duration"),h("span",null,s.duration.toLocaleString(fr?"fr":"en")+" s")),
    s.animateFade&&h("input",{type:"range","aria-label":text("Durée du fondu","Fade duration"),min:.5,max:6,step:.5,style:{"--aq-level":((s.duration-.5)/5.5*100)+"%"},value:s.duration,onChange:e=>change("duration",Number(e.currentTarget.value))}))));
}

// Project each surface onto the same axis so the wave reaches the buttons at the right time.
function projectFade(root,angle){
 const rad=angle*Math.PI/180,x=Math.sin(rad),y=-Math.cos(rad);
 function bounds(el){
  const r=el.getBoundingClientRect();
  const length=Math.abs(x)*r.width+Math.abs(y)*r.height;
  return {start:x*(r.left+r.width/2)+y*(r.top+r.height/2)-length/2,length:Math.max(1,length)};
 }
 const box=bounds(root);
 const children=root.id==="aq-companion"?[]:root.querySelectorAll("button:not([data-aq-color]),.aq-summary,.aq-fields,.aq-visibility,.aq-display,input,select,.aq-legend span,.aq-filter-count");
 return [root,...children].filter(el=>el.getClientRects().length).map(el=>{
  const b=bounds(el);
  const travel=el.type==="range"?x*Math.max(0,el.getBoundingClientRect().width-16)/b.length:0;
  let thumb;
  if(el.matches(".aq-fields,#aq-companion")&&el.scrollHeight>el.clientHeight){
   const r=el.getBoundingClientRect(),side=getComputedStyle(el).direction==="rtl"?-1:1;
   const ratio=(el.scrollTop+el.clientHeight/2)/el.scrollHeight;
   thumb=50+100*(x*side*(r.width/2-5)+y*(ratio-.5)*r.height)/b.length;
  }
  return {el,thumb,offset:(b.start-box.start)/b.length,scale:box.length/b.length,travel};
 });
}
// A fixed gradient is entirely CSS driven, with no background timer.
function fixedTheme({colors,direction},html){
 const stops=colors.map(paletteVars);
 const gradient=values=>"linear-gradient("+direction+"deg,"+values.join(",")+")";
 const blend=values=>values.reduce((a,b,i)=>"color-mix(in srgb,"+a+"," + b+" "+100/(i+1)+"%)");
 const joined=key=>gradient(stops.map(p=>p[key]));
 const defs={
  bg:gradient(colors.map(k=>palettes[k][6])),run:joined("accent"),secondary:joined("tile"),
  ...Object.fromEntries(["star","tile","line","panel","accent"].map(key=>[key,blend(stops.map(p=>p[key]))]))
 };
 const style=document.createElement("style");
 style.textContent='html[data-aq-fade="fixed"][data-aq-next]{'+
  Object.entries(defs).map(([key,v])=>"--aq-from-"+key+":"+v).join(";")+
  ";--aq-static-panel:"+joined("panel")+";--aq-static-line:"+joined("star")+"}";
 document.head.append(style);
 html.dataset.aqStops=colors.join(" ");
 html.dataset.aqAngle=String(direction);
 html.dataset.aqNext=colors[colors.length-1];
 html.dataset.aqFade="fixed";
 return ()=>{
  style.remove();
  for(const key of ["aqStops","aqAngle","aqNext","aqFade"])delete html.dataset[key];
 };
}
function cycleThemes(settings,html){
 if(!settings.animateFade)return fixedTheme(settings,html);
 const {colors,directional,direction}=settings;
 let period=settings.duration*1000+1000,epoch=performance.now();
 let timer,frame,parts=[],last=0;
 function clear(){
  for(const {el} of parts)for(const prop of ["--aq-front","--aq-back","--aq-blend","--aq-scroll"])el.style.removeProperty(prop);
  parts=[];last=0;
 }
 function paint(){
  const now=performance.now(),time=now-epoch,cycle=Math.floor(time/period),index=cycle%colors.length;
  let phase=time%period;
  // Preserve the current palette pair and interpolation when dragging the speed control.
  const nextPeriod=settings.duration*1000+1000;
  if(period!==nextPeriod){
   if(phase>1000)phase=1000+(phase-1000)*(nextPeriod-1000)/(period-1000);
   period=nextPeriod;
   epoch=now-cycle*period-phase;
  }
  const from=colors[index],to=colors[(index+1)%colors.length];
  if(html.dataset.aqTheme!==from)html.dataset.aqTheme=from;
  if(html.dataset.aqNext!==to){
   clear();
   html.dataset.aqNext=to;
  }
  if(phase<1000){
   timer=setTimeout(paint,1001-phase);
   return;
  }
  if(!last||time-last>200){
   clear();last=time;
   for(const root of document.querySelectorAll("#aq-companion,.aq-hero,.aq-options,a[data-aq-nav],button.aq-companion-toggle,.aq-inline :is(.aq-btn-primary,.aq-btn-claim,.aq-btn-wait)"))
    if(root.getClientRects().length)parts.push(...projectFade(root,direction));
  }
  const u=(1-Math.cos(Math.PI*(phase-1000)/(period-1000)))/2;
  for(const {el,offset,scale,travel,thumb} of parts){
   const end=directional?(u*155*scale-offset*100):u*100;
   // Mask stops can extend beyond the element. Color weights must stay within 0–100%.
   const center=50+travel*100*((settings.duration-.5)/5.5-.5);
   const blend=directional?(end-center)*100/(55*scale):end;
   el.style.setProperty("--aq-blend",Math.min(100,Math.max(0,blend)).toFixed(2)+"%");
   if(thumb!==undefined){
    const value=directional?(end-thumb)*100/(55*scale):end;
    el.style.setProperty("--aq-scroll",Math.max(0,Math.min(100,value)).toFixed(2)+"%");
   }
   contourFades.get(el)?.(from,to,u,directional?direction:null,now);
   el.style.setProperty("--aq-front",end.toFixed(2)+"%");
   el.style.setProperty("--aq-back",(end-55*scale).toFixed(2)+"%");
  }
  frame=window.requestAnimationFrame(paint);
 }
 function invalidate(){last=0}
 function visibility(){
  clearTimeout(timer);window.cancelAnimationFrame(frame);
  if(!document.hidden)paint();
 }
 html.dataset.aqAngle=String(direction);
 html.dataset.aqFade=directional?"directional":"uniform";
 document.addEventListener("visibilitychange",visibility);
 document.addEventListener("scroll",invalidate,true);
 paint();
 return ()=>{
  document.removeEventListener("visibilitychange",visibility);
  document.removeEventListener("scroll",invalidate,true);
  clearTimeout(timer);window.cancelAnimationFrame(frame);clear();
  delete html.dataset.aqFade;delete html.dataset.aqNext;
  delete html.dataset.aqAngle;
 };
}
const contourFades=new WeakMap();
function mountContours(canvas){
 if(typeof ResizeObserver==="undefined"||typeof matchMedia==="undefined")return;
 const host=canvas.parentElement,ctx=canvas.getContext("2d");
 if(!ctx)return;
 let disposed=false,visible=true;
 const compact=host.hasAttribute("data-aq-nav");
 const events=new AbortController();
 const listen=(target,type,fn)=>target.addEventListener(type,fn,{passive:true,signal:events.signal});
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const hues={lapis:[123,184,255],scarlet:[255,148,121],amethyst:[193,166,255],obsidian:[255,255,255]};
 let wave=null,lastTint=0;
 function colorLines(){
  const {aqTheme,aqFade}=document.documentElement.dataset;
  const from=hues[aqTheme]||hues.obsidian;
  const next=aqFade&&wave?.from===aqTheme?wave:null;
  let ink="rgb("+from+")";
  if(aqFade==="fixed"){
   const {aqAngle,aqStops}=document.documentElement.dataset;
   const colors=aqStops.split(" ").map(k=>hues[k]||from);
   const rad=Number(aqAngle)*Math.PI/180,x=Math.sin(rad),y=-Math.cos(rad);
   const span=(Math.abs(x)*w+Math.abs(y)*h)/2;
   ink=ctx.createLinearGradient(w/2-x*span,h/2-y*span,w/2+x*span,h/2+y*span);
   colors.forEach((v,i)=>ink.addColorStop(i/(colors.length-1),"rgb("+v+")"));
  }else if(next){
   const to=hues[next.to]||from;
   if(next.angle===null)ink="rgb("+from.map((v,i)=>Math.round(v+(to[i]-v)*next.u))+")";
   else{
    const rad=next.angle*Math.PI/180,x=Math.sin(rad),y=-Math.cos(rad);
    const span=Math.abs(x)*w+Math.abs(y)*h;
    const edge=(1.55*next.u-.5)*span,tail=edge-.55*span;
    ink=ctx.createLinearGradient(w/2+x*tail,h/2+y*tail,w/2+x*edge,h/2+y*edge);
    ink.addColorStop(0,"rgb("+to+")");ink.addColorStop(1,"rgb("+from+")");
   }
  }
  ctx.globalCompositeOperation="source-in";ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation="source-over";
 }
 contourFades.set(host,(from,to,u,angle,now)=>{
  wave={from,to,u,angle};
  if(!frame&&visible&&w&&h&&!disposed&&now-lastTint>=33){lastTint=now;draw(0)}
 });
 let cursor=false,animated=false,tint="255,255,255";
 function preferences(){
  const {aqCursor,aqAnimated,aqTheme,aqFade}=document.documentElement.dataset;
  wave=null;
  cursor=aqCursor===undefined?!reduced.matches:aqCursor==="true";
  animated=aqAnimated===undefined?!reduced.matches:aqAnimated==="true";
  tint=aqFade?"210,220,255":aqTheme==="lapis"?"93,164,255":aqTheme==="amethyst"?"192,160,255":aqTheme==="scarlet"?"255,115,82":"255,255,255";
  if(!cursor){mouse.inside=false;mouse.amount=0;rings.length=0;}
  restart();
 }
 const mouse={x:0,y:0,tx:0,ty:0,amount:0,inside:false};
 const rings=[];
 let w,h,points=[],last=0,time=0,frame=0;
 function resize(){
  w=host.clientWidth;h=host.clientHeight;
  if(!w||!h){cancelAnimationFrame(frame);frame=0;return}
  const ratio=Math.min(2,devicePixelRatio);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.lineWidth=compact?1:.9;ctx.lineJoin="round";
  points=[];
  // Keep the original contours, with enough vertices for smooth local bends.
  for(const [x,y,a,b,phase] of [[-.04,.08,.56,.63,1],[1.04,.97,.65,.66,3.8],[.97,-.21,.38,.49,2],[.07,1.15,.42,.48,5]]){
   const levels=compact?11:38;
   for(let i=1;i<=levels;i++){
    const u=i/levels,n=Math.ceil(2*Math.PI*Math.max(a*w,b*h)*u/6)+60;
    let start=true;
    for(let j=0;j<=n;j++){
     const t=j*2*Math.PI/n;
     const m=u*(1+.085*Math.sin(3*t+phase+u*2)+.08*Math.sin(5*t-phase+u)+.035*Math.cos(8*t+phase-u*3));
     const px=w*(x+a*m*Math.cos(t)),py=h*(y+b*m*Math.sin(t));
     if(px< -110||px>w+110||py< -110||py>h+110){start=true;continue}
     points.push({px,py,start,s:px*.009+py*.005,v:py*.013-px*.003});
     start=false;
    }
   }
  }
  rings.length=0;restart();
 }
 function draw(dt){
  time+=dt;
  const ease=1-Math.exp(-dt*11);
  mouse.x+=(mouse.tx-mouse.x)*ease;mouse.y+=(mouse.ty-mouse.y)*ease;
  mouse.amount+=(Number(mouse.inside)-mouse.amount)*(1-Math.exp(-dt*7));
  while(rings.length && time-rings[0].at>1.35)rings.shift();
  const t=animated?time*1.65:0,active=cursor&&mouse.amount>.002;
  const radius=compact?70:Math.min(220,Math.max(112,w*.32));
  ctx.clearRect(0,0,w,h);
  if(active){
   const halo=ctx.createRadialGradient(mouse.x,mouse.y,0,mouse.x,mouse.y,radius);
   halo.addColorStop(0,"rgba("+tint+","+(.18*mouse.amount)+")");
   halo.addColorStop(1,"rgba("+tint+",0)");
   ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);
  }
  ctx.beginPath();
  for(const p of points){
   let x=p.px+15*Math.sin(p.v*.7+t*.46)+7*Math.cos(p.s-t*.31);
   let y=p.py+13*Math.cos(p.s*.8+t*.4)+9*Math.sin(p.v-t*.33);
   if(!compact){
    x+=7*Math.sin(p.py*.018+t*.82);
    y+=6*Math.sin(p.px*.016-t*.71);
   }
   if(compact){y=p.py+(y-p.py)*.22;x=p.px+(x-p.px)*.44}
   if(active){
    const dx=x-mouse.x,dy=y-mouse.y,q=1-(dx*dx+dy*dy)/(radius*radius);
    if(q>0){const push=q*q*q*.96*mouse.amount;x+=dx*push;y+=dy*push}
   }
   for(const ring of rings){
    const age=time-ring.at,dx=x-ring.x,dy=y-ring.y,d=Math.sqrt(dx*dx+dy*dy);
    const k=(d-age*335)/58;
    if(d>0&&Math.abs(k)<1){
     const f=compact?5*(1-age/1.35)*(1-k*k)**2/Math.max(18,d):19*(1-age/1.35)*(1-k*k)**2/Math.max(32,d);
     x+=dx*f;y+=dy*f;
    }
   }
   if(p.start)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.strokeStyle="rgba(255,255,255,.135)";
  if(active){
   const g=ctx.createRadialGradient(mouse.x,mouse.y,0,mouse.x,mouse.y,radius);
   g.addColorStop(0,"rgba(255,255,255,"+(.135+.49*mouse.amount)+")");
   g.addColorStop(.42,"rgba(255,255,255,"+(.135+.23*mouse.amount)+")");
   g.addColorStop(1,"rgba(255,255,255,.135)");ctx.strokeStyle=g;
  }
  ctx.stroke();colorLines();
 }
 function schedule(){
  const moving=mouse.inside
   ? mouse.amount<.999 || Math.abs(mouse.tx-mouse.x)+Math.abs(mouse.ty-mouse.y)>.05
   : mouse.amount>.002;
  if(!frame&&!disposed&&visible&&!document.hidden&&w&&h&&(animated||(cursor&&(moving||rings.length))))
   frame=requestAnimationFrame(tick);
 }
 function tick(now){
  frame=0;
  const delta=now-last;
  if(delta>=(mouse.inside||rings.length?15:compact?65:33)){draw(Math.min(.06,delta/1000));last=now}
  schedule();
 }
 function restart(){
  cancelAnimationFrame(frame);frame=0;last=performance.now();
  if(disposed||document.hidden||!visible||!w||!h)return;
  draw(0);schedule();
 }
 function follow(e){
  if(!cursor)return;
  const rect=canvas.getBoundingClientRect();
  if(!w||!h||!rect.width||!rect.height||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
  mouse.tx=(e.clientX-rect.left)*w/rect.width;mouse.ty=(e.clientY-rect.top)*h/rect.height;
  if(mouse.amount<.01){mouse.x=mouse.tx;mouse.y=mouse.ty}
  mouse.inside=true;schedule();
 }
 function leave(){mouse.inside=false;schedule()}
 listen(host,"pointerenter",follow);
 listen(host,"pointermove",e=>{
  if(!cursor)return;
  follow(e);
  const btn=e.target.closest?.("button");
  if(btn&&host.contains(btn)){
   const box=btn.getBoundingClientRect();
   btn.style.setProperty("--aq-x",e.clientX-box.left+"px");
   btn.style.setProperty("--aq-y",e.clientY-box.top+"px");
  }
 });
 listen(host,"pointerdown",e=>{
  if(!cursor||e.button!==0)return;
  follow(e);if(rings.length>=3)rings.shift();
  rings.push({x:mouse.tx,y:mouse.ty,at:time});schedule();
 });
 listen(host,"pointerup",e=>{if(e.pointerType!=="mouse")leave()});
 listen(host,"pointerleave",leave);
 listen(window,"blur",leave);
 listen(document,"visibilitychange",()=>{leave();restart()});
 listen(reduced,"change",preferences);
 const prefs=new MutationObserver(preferences);
 prefs.observe(document.documentElement,{attributes:true,attributeFilter:["data-aq-cursor","data-aq-animated","data-aq-theme","data-aq-fade"]});
 preferences();
 const size=new ResizeObserver(()=>{if(!disposed)resize()});
 size.observe(host);
 const visibility=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(!visible)leave();
  restart();
 });
 visibility.observe(host);
 return ()=>{
  disposed=true;contourFades.delete(host);prefs.disconnect();events.abort();size.disconnect();visibility.disconnect();cancelAnimationFrame(frame);frame=0;
 };
}

function Contours(){
 const React=BdApi.React,ref=React.useRef(null);
 React.useEffect(()=>mountContours(ref.current),[]);
 return React.createElement("canvas",{className:"aq-contours",ref,"aria-hidden":true});
}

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
@font-face{font-family:AQInstrument;src:url(data:font/woff2;base64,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) format("woff2");font-weight:400 700;font-display:swap}
.aq-hero,.aq-options{
 position:relative;isolation:isolate;overflow:clip;box-sizing:border-box;
 font:500 16px/1.35 AQInstrument,"Segoe UI",sans-serif;color:#eee;
 background:#101010;border:1px solid #343434;border-radius:20px;color-scheme:dark;
}
.aq-hero *,.aq-options *{box-sizing:border-box}
canvas.aq-contours{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;mask-image:radial-gradient(ellipse 66% 64%,#0007 18%,#000 85%)}
.aq-hero{display:flex;align-items:center;justify-content:space-between;gap:3cqw;padding:24px 4cqw;min-height:clamp(272px,34cqw,362px)}
.aq-main{display:flex;flex-direction:column;align-items:flex-start;gap:26px;min-width:0}
.aq-brand{width:min(46cqw,430px);color:#f4f4f4}
.aq-brand svg{display:block;width:100%;height:auto;fill:currentColor}
.aq-actions{display:flex;flex-wrap:wrap;gap:10px;max-width:100%}
.aq-hero button,.aq-options button,.aq-options select,.aq-note button{
 position:relative;display:inline-flex;align-items:center;justify-content:center;gap:9px;
 font:550 15px/1.25 AQInstrument,"Segoe UI",sans-serif;letter-spacing:-.015em;cursor:pointer;
 color:#ddd;background:#191919;border:1px solid #393939;border-radius:10px;padding:0 16px;min-height:47px;
 transition:background .18s,border-color .18s,color .18s;
}
.aq-actions .aq-run{background:#242424;color:#fff;border-color:#525252}
.aq-hero button:enabled:hover,.aq-options button:hover,.aq-options select:hover{border-color:#777;color:white;background-color:#272727}
[data-aq-cursor=true] :is(.aq-hero button:enabled:hover,.aq-options button:hover):not(.aq-actions button,.aq-options footer .aq-update,.aq-palette button){background-image:radial-gradient(120px circle at var(--aq-x,50%) var(--aq-y,50%),#ffffff17,transparent)}
.aq-hero button:disabled{opacity:.59;cursor:default}
.aq-hero button:focus-visible,.aq-options :focus-visible{outline:2px solid #fff;outline-offset:3px}
.aq-hero button svg,.aq-options button svg{width:18px;height:18px;flex:none}
.aq-summary{width:clamp(228px,28cqw,320px);flex:none;border:1px solid #ffffff20;background:#151515e8;border-radius:16px;padding:12px 19px}
.aq-summary>div,.aq-options header,.aq-options label{display:flex;align-items:center;justify-content:space-between;gap:10px}
.aq-summary>div{min-height:47px;color:#bdbdbd;font-size:15px}
.aq-summary>div+div{border-top:1px solid #ffffff12}
.aq-summary b{font-size:21px;font-weight:600;font-variant-numeric:tabular-nums;color:#eee}
.aq-summary .aq-tracker{font-size:16px;color:#eee;font-weight:600;padding-bottom:9px}
.aq-summary .aq-tracker{gap:6px}
.aq-tracker span{margin-right:auto;line-height:1.15}
.aq-hero .aq-update.aq-ready{background:#1d3025;color:#b1ebc4;border-color:#487859}
@keyframes aq-checking{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:no-preference){.aq-update[aria-busy=true] svg{animation:aq-checking 1s linear infinite}}
.aq-tracker span:before{content:"";display:inline-block;width:6px;height:6px;margin:0 9px 3px 0;border-radius:50%;background:#a5d6b3;box-shadow:0 0 9px #a5d6b350}
.aq-hero .aq-update,.aq-hero .aq-gear,.aq-options header button{flex:none;padding:0;width:37px;height:37px;min-height:0}
.aq-note{position:absolute;z-index:6;left:4%;right:4%;bottom:3%;font-size:14px;color:#eee;background:#191919fa;display:flex;align-items:center;justify-content:space-between;padding:8px 14px;border:1px solid #444;border-radius:10px;max-height:24%;overflow:auto;overflow-wrap:anywhere}
.aq-note button{min-height:28px;padding:0 8px}
@container(max-width:770px){.aq-actions{flex-direction:column}.aq-main{gap:16px}.aq-actions button{justify-content:flex-start}}
@container(max-width:590px){
 .aq-hero{flex-direction:column;justify-content:center;align-items:stretch;gap:20px;padding:22px 5cqw}
 .aq-brand{width:min(62cqw,252px,calc(90cqw - 90px));min-height:37px;display:grid;align-items:center}.aq-main{align-items:stretch;gap:17px}
 .aq-actions button{min-height:39px;font-size:14px;justify-content:center}
 .aq-summary{display:flex;align-items:stretch;width:100%;padding:10px 0}
 .aq-summary>div:not(.aq-tracker){flex:1;flex-direction:column-reverse;gap:1px;text-align:center;justify-content:center;font-size:clamp(11px,3.4cqw,14px)}
 .aq-summary>div+div{border:0}.aq-summary>div+div+div{border-left:1px solid #333}
 .aq-summary .aq-tracker{position:absolute;right:5cqw;top:20px;min-height:0;padding:0}
 .aq-tracker span{display:none}
}
dialog.aq-shade{position:fixed;inset:0;box-sizing:border-box;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;overflow:hidden;-webkit-app-region:no-drag;z-index:10020}
dialog.aq-shade[open]{display:grid;place-items:center}
dialog.aq-shade::backdrop{background:#0007;backdrop-filter:blur(8px)}
.aq-options{width:min(640px,calc(100vw - 32px));max-height:calc(100dvh - 32px);display:flex;flex-direction:column;padding:0 clamp(14px,3vw,30px);box-shadow:0 14px 58px #0005;container-type:inline-size}
.aq-options canvas{opacity:.85;mask-image:linear-gradient(#000,#000a 32%,#000a 72%,#000)}
.aq-options header{flex:none;min-height:clamp(68px,13dvh,100px)}
.aq-options header>div{display:flex;align-items:center;gap:12px}
.aq-options header svg.aq-star{width:31px;height:38px;fill:currentColor}
.aq-options strong{display:block;font:650 28px/1.1 AQInstrument,sans-serif;letter-spacing:-.05em}
.aq-options small{display:block;color:#aaa;font:400 13px/1.3 AQInstrument,sans-serif;margin-top:3px}
.aq-options header small{font-size:14px}
.aq-fields{border-radius:14px;border:1px solid #303030;padding:8px clamp(14px,4cqi,24px);scroll-padding-block:12px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#555 transparent}
.aq-options label{min-height:clamp(58px,9dvh,72px);padding:11px 0;font-weight:550;letter-spacing:-.012em;cursor:pointer;overflow-wrap:anywhere}
.aq-options label+label{border-top:1px solid #2d2d2d}
.aq-options label small{letter-spacing:normal}
.aq-options input[type=checkbox]{appearance:none;position:relative;flex:none;cursor:pointer;margin:0;width:42px;height:24px;padding:0;border:0;border-radius:30px;background:#474747;transition:background .15s}
.aq-options input[type=checkbox]:checked{background:#eee}
.aq-options input[type=checkbox]::before{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#ddd;transition:transform .15s}
.aq-options input[type=checkbox]:checked::before{transform:translateX(18px);background:#171717}
.aq-options select{appearance:auto;display:block;flex:none;width:auto;max-width:50%;min-width:76px;font-size:14px;min-height:36px;border-radius:8px;padding:0 10px;background:#202020;color:#eee}
.aq-options select option{background:#202020;color:#eee}
.aq-options footer{display:grid;place-items:center;min-height:clamp(40px,8dvh,60px);flex:none;font-size:13px;color:#aaa}
.aq-options.aq-bd{width:100%;max-height:none;padding:0 18px;box-shadow:none}
.aq-bd header{min-height:69px}.aq-bd strong{font-size:22px}.aq-bd label{min-height:62px}.aq-bd footer{min-height:44px}
@container(max-width:450px){.aq-options label{font-size:14px}.aq-options label:has(select){flex-wrap:wrap}.aq-options select{max-width:100%}.aq-fields{padding:6px 12px}.aq-options strong{font-size:23px}}
@media(prefers-reduced-motion:reduce){.aq-options *,.aq-hero *{transition:none!important}}
[data-aq-action]:not([data-aq-replaced]),.aq-inline .aq-tile-btn,.aq-inline .aq-achievement{
 font:550 14px/1.3 AQInstrument,"Segoe UI",sans-serif!important;box-sizing:border-box;
 border-radius:9px!important;min-height:36px;border:1px solid #444!important;
 background:#202020!important;color:#ededed!important;transition:border-color .15s,background-color .15s
}
[data-aq-action]:not([data-aq-replaced]):hover,.aq-inline .aq-tile-btn:enabled:hover{border-color:#858585!important;background:#2c2c2c!important}
.aq-inline .aq-btn-primary,.aq-inline .aq-btn-claim{background:#eee!important;color:#191919!important;border-color:#eee!important}
.aq-inline .aq-btn-primary:enabled:hover,.aq-inline .aq-btn-claim:enabled:hover{color:white!important}
.aq-inline .aq-achievement{display:flex;align-items:center;justify-content:center;padding:5px 9px;text-align:center}
.aq-inline .aq-btn-wait{background:linear-gradient(90deg,#494949 var(--aq-progress,0%),#222 var(--aq-progress,0%))!important}
[data-aq-action]:focus-visible,.aq-inline button:focus-visible{outline:2px solid #aaa;outline-offset:2px}

a[data-aq-nav]{
 position:relative!important;isolation:isolate;overflow:clip!important;border-radius:9px!important;
 background:#101010!important;box-shadow:inset 0 0 0 1px #ffffff1f;color:transparent!important;
 transition:box-shadow .18s,background-color .18s;
}
a[data-aq-nav]>:not(.aq-contours,.aq-nav-logo){opacity:0!important}
a[data-aq-nav]>.aq-contours{z-index:0;pointer-events:none;mask-image:linear-gradient(90deg,black,#0005 35%,#0005 65%,black);filter:brightness(1.3)}
a[data-aq-nav]>.aq-nav-logo{position:absolute!important;inset:0!important;margin:auto!important;display:block;width:min(60%,117px)!important;height:64%!important;fill:#ededed!important;z-index:1;pointer-events:none}
a[data-aq-nav][data-aq-current]{box-shadow:inset 0 0 0 1px #ffffff50;background:#191919!important}
a[data-aq-nav]:is(:hover,:focus-visible){box-shadow:inset 0 0 0 1px #ffffff90;background:#222!important}
a[data-aq-nav]:focus-visible{outline:2px solid #fff;outline-offset:1px}
.aq-options footer{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:6px 0;position:relative}
.aq-options footer .aq-update{min-height:32px;padding:5px 12px;font-size:13px;border-radius:8px}
.aq-options footer .aq-update:disabled{opacity:.7;cursor:default}

.aq-display,.aq-display+label{border-top:1px solid #2d2d2d}
.aq-display summary{list-style:none;display:flex;align-items:center;gap:12px;padding:14px 0;font-weight:550;cursor:pointer}
.aq-display summary::-webkit-details-marker{display:none}
.aq-display summary::after{content:"";flex:none;width:7px;height:7px;margin:0 6px 3px 0;border:solid #ccc;border-width:0 1.6px 1.6px 0;transform:rotate(45deg)}
.aq-display[open] summary::after{transform:rotate(225deg);margin:4px 6px 0 0}
.aq-filter-count{margin-left:auto;font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap;color:#ddd;padding:3px 9px;background:#282828;border-radius:20px}
.aq-visibility{background:#101010;border:1px solid #303030;border-radius:12px;margin-bottom:14px;padding:0 14px}
.aq-visibility label{min-height:58px;font-size:15px;gap:12px}

#aq-companion{position:fixed;z-index:10010;container-type:inline-size;width:min(370px,calc(100vw - 16px));max-height:calc(100dvh - 16px);overflow:auto;border-radius:20px;box-shadow:0 12px 48px #0009;outline:none;scrollbar-width:thin;-webkit-app-region:no-drag}
#aq-companion>div{position:relative}
button.aq-companion-toggle{display:inline-grid;place-items:center;cursor:pointer;background:transparent;color:var(--interactive-normal,#d0d0da);border:0;flex:none;width:32px;height:32px;padding:0;border-radius:9px;margin:0 4px;position:relative;-webkit-app-region:no-drag}
button.aq-companion-toggle:hover,button.aq-companion-toggle[aria-expanded=true]{background:#ffffff1a;color:white}
button.aq-companion-toggle:focus-visible{outline:2px solid #9faaff}
button.aq-companion-toggle.aq-floating{position:fixed;bottom:22px;right:20px;z-index:10009;background:#19191c;color:white;border:1px solid #ffffff36;box-shadow:0 5px 16px #0005;width:40px;height:40px;border-radius:50%}
button.aq-companion-toggle svg{pointer-events:none}

html[data-aq-theme="amethyst"] {
.aq-hero,.aq-options{
 background:radial-gradient(ellipse 52% 118% at 63% 113%,#7138daaa,transparent 83%),radial-gradient(ellipse 50% 130% at 10% -19%,#4643c4aa,transparent 80%),linear-gradient(118deg,#11113b 4%,#1e1149 56%,#130f32);
 border-color:#9885ff60;box-shadow:inset 0 1px #ffffff12;
}
.aq-hero .aq-contours,.aq-options .aq-contours{opacity:.92;filter:drop-shadow(0 0 6px #956fff55)}
.aq-brand{color:white;filter:drop-shadow(0 2px 17px #956bff33)}
.aq-actions button{background:linear-gradient(110deg,#161454,#190d45);border:1.5px solid #e6deffa8;color:#fff;border-radius:999px;padding:0 20px;font-weight:600;min-height:48px}
.aq-actions .aq-run,.aq-options footer .aq-update{background:linear-gradient(112deg,#5865f2,#8353ee);border-color:#b4adff;color:white;box-shadow:0 4px 22px #5236e94d}
.aq-summary{background:#100d2bca;border:1px solid #bbabff4a;box-shadow:inset 0 1px #ffffff0f,0 12px 30px #12062940}
.aq-summary>div{color:#d4ccfa}.aq-summary b,.aq-summary .aq-tracker{color:#fff}
.aq-summary>div+div{border-color:#c5bfff26}
.aq-tracker span:before{background:#c2a4ff;box-shadow:0 0 11px #a177ff}
.aq-hero .aq-gear,.aq-hero .aq-update,.aq-options header button{background:#9984ff17;border-color:#bbaaff45;color:#e3ddff;border-radius:50%}
.aq-options{background:radial-gradient(ellipse at 11% -19%,#5440ba 0%,transparent 42%),radial-gradient(ellipse at 92% 112%,#462495,transparent 44%),#151131}
.aq-options .aq-star{color:#d7caff;filter:drop-shadow(0 0 10px #9f82ff)}
.aq-options strong,.aq-fields,.aq-options header{color:#f9f8ff}
.aq-options small,.aq-options footer{color:#bdb7db}
.aq-fields{border-color:#b5a3ff3b;scrollbar-color:#625497 transparent}
.aq-display,.aq-display+label,.aq-options label+label{border-color:#b8acff22}
.aq-options select,.aq-filter-count{background:#292251;border-color:#6654aa;color:#e0d9ff}
.aq-options input[type=checkbox]{background:#423b61}
.aq-options input[type=checkbox]:checked{background:linear-gradient(115deg,#5865f2,#9460ff)}
.aq-options input[type=checkbox]:checked::before,.aq-options input[type=checkbox]::before{background:#fff}
.aq-visibility{background:#231b43;border-color:#51417e}
.aq-options footer .aq-update{border-radius:24px;padding:7px 16px}
.aq-options footer{min-height:60px}
.aq-display summary::after{border-color:#c7bbff}
@container(max-width:590px){.aq-actions button{min-height:42px}}

 button.aq-companion-toggle{color:#ad96ff}
 button.aq-companion-toggle.aq-floating,button.aq-companion-toggle[aria-expanded=true]{background:#1b1245;box-shadow:inset 0 0 0 1px #ad96ff66}
 a[data-aq-nav],a[data-aq-nav][data-aq-current]{background:linear-gradient(110deg,#1b1245,#7052edaa)!important}
 .aq-inline .aq-btn-primary,.aq-inline .aq-btn-claim{background:#7052ed!important;color:white!important;border-color:#ad96ff!important}
 .aq-inline .aq-btn-wait{background:linear-gradient(90deg,#7052ed var(--aq-progress,0%),#1b1245 var(--aq-progress,0%))!important}
}
html[data-aq-theme="scarlet"] {
.aq-hero,.aq-options{
 background:radial-gradient(ellipse 52% 118% at 63% 113%,#e42112aa,transparent 83%),radial-gradient(ellipse 50% 130% at 10% -19%,#be2112aa,transparent 80%),linear-gradient(118deg,#270909 4%,#430909 56%,#1b090b);
 border-color:#ff856860;box-shadow:inset 0 1px #ffffff12;
}
.aq-hero .aq-contours,.aq-options .aq-contours{opacity:.92;filter:drop-shadow(0 0 6px #ff533555)}
.aq-brand{color:white;filter:drop-shadow(0 2px 17px #ff502833)}
.aq-actions button{background:linear-gradient(110deg,#490e0a,#2d0b0c);border:1.5px solid #ffbba9a8;color:#fff;border-radius:999px;padding:0 20px;font-weight:600;min-height:48px}
.aq-actions .aq-run,.aq-options footer .aq-update{background:linear-gradient(112deg,#ec301c,#c81014);border-color:#ff8067;color:white;box-shadow:0 4px 22px #fc28124d}
.aq-summary{background:#210708ca;border:1px solid #ff93804a;box-shadow:inset 0 1px #ffffff0f,0 12px 30px #21030440}
.aq-summary>div{color:#ffd6ca}.aq-summary b,.aq-summary .aq-tracker{color:#fff}
.aq-summary>div+div{border-color:#ffb6a426}
.aq-tracker span:before{background:#ff5742;box-shadow:0 0 11px #ff2b0d}
.aq-hero .aq-gear,.aq-hero .aq-update,.aq-options header button{background:#ff675517;border-color:#ffb39e45;color:#ffe4da;border-radius:50%}
.aq-options{background:radial-gradient(ellipse at 11% -19%,#b72513 0%,transparent 42%),radial-gradient(ellipse at 92% 112%,#94150e,transparent 44%),#24090b}
.aq-options .aq-star{color:#ffdfce;filter:drop-shadow(0 0 10px #ff5f31)}
.aq-options strong,.aq-fields,.aq-options header{color:#fff9f6}
.aq-options small,.aq-options footer{color:#d7bcb8}
.aq-fields{border-color:#ff99823b;scrollbar-color:#9d443e transparent}
.aq-display,.aq-display+label,.aq-options label+label{border-color:#ffc0b222}
.aq-options select,.aq-filter-count{background:#431c1a;border-color:#93483a;color:#ffe6df}
.aq-options input[type=checkbox]{background:#593b3a}
.aq-options input[type=checkbox]:checked{background:linear-gradient(115deg,#ec301c,#ff4c29)}
.aq-options input[type=checkbox]:checked::before,.aq-options input[type=checkbox]::before{background:#fff}
.aq-visibility{background:#311415;border-color:#70332d}
.aq-options footer .aq-update{border-radius:24px;padding:7px 16px}
.aq-options footer{min-height:60px}
.aq-display summary::after{border-color:#ffc3ad}
@container(max-width:590px){.aq-actions button{min-height:42px}}

 button.aq-companion-toggle{color:#ff6951}
 button.aq-companion-toggle.aq-floating,button.aq-companion-toggle[aria-expanded=true]{background:#400e0b;box-shadow:inset 0 0 0 1px #ff695166}
 a[data-aq-nav],a[data-aq-nav][data-aq-current]{background:linear-gradient(110deg,#400e0b,#df2418aa)!important}
 .aq-inline .aq-btn-primary,.aq-inline .aq-btn-claim{background:#df2418!important;color:white!important;border-color:#ff6951!important}
 .aq-inline .aq-btn-wait{background:linear-gradient(90deg,#df2418 var(--aq-progress,0%),#400e0b var(--aq-progress,0%))!important}
}
html[data-aq-theme="lapis"] {
.aq-hero,.aq-options{
 background:radial-gradient(ellipse 52% 118% at 63% 113%,#1559e5e0,transparent 83%),radial-gradient(ellipse 50% 130% at 10% -19%,#1244b6dc,transparent 80%),linear-gradient(118deg,#05153e 4%,#092870 56%,#040d2b);
 border-color:#689ffe88;box-shadow:inset 0 1px #ffffff12;
}
.aq-hero .aq-contours,.aq-options .aq-contours{opacity:.92;filter:drop-shadow(0 0 6px #488dff55)}
.aq-brand{color:white;filter:drop-shadow(0 2px 17px #508eff33)}
.aq-actions button{background:linear-gradient(110deg,#09276a,#061945);border:1.5px solid #9bc6ffb5;color:#fff;border-radius:999px;padding:0 20px;font-weight:600;min-height:48px}
.aq-actions .aq-run,.aq-options footer .aq-update{background:linear-gradient(112deg,#156be5,#203db9);border-color:#80baff;color:white;box-shadow:0 4px 22px #1451ff55}
.aq-summary{background:#041333d9;border:1px solid #8dbbff52;box-shadow:inset 0 1px #ffffff0f,0 12px 30px #030f3240}
.aq-summary>div{color:#cfe5ff}.aq-summary b,.aq-summary .aq-tracker{color:#fff}
.aq-summary>div+div{border-color:#a2ceff26}
.aq-tracker span:before{background:#80baff;box-shadow:0 0 11px #458fff}
.aq-hero .aq-gear,.aq-hero .aq-update,.aq-options header button{background:#568aff17;border-color:#97caff45;color:#dcecff;border-radius:50%}
.aq-options{background:radial-gradient(ellipse at 11% -19%,#1648b5 0%,transparent 42%),radial-gradient(ellipse at 92% 112%,#0d389a,transparent 44%),#05153e}
.aq-options .aq-star{color:#dcecff;filter:drop-shadow(0 0 10px #5093ff)}
.aq-options strong,.aq-fields,.aq-options header{color:#fff9f6}
.aq-options small,.aq-options footer{color:#b4c9f1}
.aq-fields{border-color:#7fb1ff3b;scrollbar-color:#416baa transparent}
.aq-display,.aq-display+label,.aq-options label+label{border-color:#89bcff22}
.aq-options select,.aq-filter-count{background:#0c2565;border-color:#3668b2;color:#e0eeff}
.aq-options input[type=checkbox]{background:#2c4779}
.aq-options input[type=checkbox]:checked{background:linear-gradient(115deg,#156be5,#378aff)}
.aq-options input[type=checkbox]:checked::before,.aq-options input[type=checkbox]::before{background:#fff}
.aq-visibility{background:#061d4a;border-color:#28519c}
.aq-options footer .aq-update{border-radius:24px;padding:7px 16px}
.aq-options footer{min-height:60px}
.aq-display summary::after{border-color:#c3daff}
@container(max-width:590px){.aq-actions button{min-height:42px}}

 button.aq-companion-toggle{color:#508eff}
 button.aq-companion-toggle.aq-floating,button.aq-companion-toggle[aria-expanded=true]{background:#071e54;box-shadow:inset 0 0 0 1px #508eff66}
 a[data-aq-nav],a[data-aq-nav][data-aq-current]{background:linear-gradient(110deg,#071e54,#1559e5aa)!important}
 .aq-inline .aq-btn-primary,.aq-inline .aq-btn-claim{background:#1559e5!important;color:white!important;border-color:#508eff!important}
 .aq-inline .aq-btn-wait{background:linear-gradient(90deg,#1559e5 var(--aq-progress,0%),#071e54 var(--aq-progress,0%))!important}
}

/* Palette controls */
.aq-options .aq-palette{padding:14px}
.aq-palette :is(.aq-colors,.aq-modes,.aq-arrows){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0 15px}
.aq-options .aq-palette button{--sw:#9981ff;background:#ffffff09;color:#ddd;border:1px solid #ffffff20;border-radius:10px;padding:7px 10px;min-height:36px;font-size:14px}
.aq-options .aq-palette button[aria-pressed=true]{border-color:var(--sw);background:color-mix(in srgb,var(--sw) 18%,#101019);color:#fff}
.aq-options .aq-palette button:hover{border-color:var(--sw)}
.aq-options .aq-palette button:disabled{opacity:1;cursor:default}
.aq-options .aq-colors button{justify-content:flex-start}
.aq-colors button::before{content:"";flex:none;width:10px;height:10px;border-radius:50%;background:var(--sw)}
.aq-colors button[aria-pressed=true]::after{content:"✓";margin-left:auto}
.aq-options .aq-palette label{border-top:1px solid #ffffff18;min-height:48px}
.aq-palette .aq-arrows{grid-template-columns:repeat(8,minmax(0,1fr));gap:4px}
.aq-options .aq-arrows button{padding:0}
.aq-legend{display:flex;justify-content:space-between;font-size:14px}
.aq-legend span{color:#d2d5ff}
.aq-palette input[type=range]{width:100%;margin:12px 0 0;accent-color:#bebaff;cursor:pointer}
@container(max-width:405px){.aq-palette .aq-arrows{grid-template-columns:repeat(4,1fr)}.aq-options .aq-colors button{gap:5px;font-size:13px;padding:6px}}
@container(max-width:345px){.aq-palette :is(.aq-colors,.aq-modes){grid-template-columns:1fr}}

/* The incoming layer shares the same geometry as the live controls. */
html[data-aq-fade][data-aq-next]{
 :is(.aq-hero,.aq-options,a[data-aq-nav]){--aq-base:var(--aq-from-bg);--aq-in:var(--aq-to-bg);--aq-front:0%;--aq-blend:0%;--aq-back:-55%;background:var(--aq-base,#101018)!important;box-shadow:inset 0 1px #ffffff12}
 .aq-hero,.aq-options{border:1px solid color-mix(in srgb,var(--aq-to-line) var(--aq-blend),var(--aq-from-line));border-color:color-mix(in srgb,color-mix(in srgb,var(--aq-to-line) var(--aq-blend),var(--aq-from-line)) 44%,transparent)}
 .aq-brand,.aq-options .aq-star{filter:none;color:white}
 .aq-summary{box-shadow:inset 0 1px #ffffff0f,0 12px 30px #0002}
 .aq-actions button{min-height:48px;padding:0 20px}
 .aq-actions button,.aq-options footer .aq-update{isolation:isolate;position:relative;--aq-in:var(--aq-to-secondary);background:var(--aq-from-secondary,#151525)!important;border-radius:999px;border:1px solid #ffffff8c;box-shadow:none;color:white;font-weight:600;transition:none}
 .aq-actions .aq-run,.aq-options footer .aq-update{--aq-in:var(--aq-to-run);background:var(--aq-from-run,#242438)!important;border-color:color-mix(in srgb,var(--aq-to-line) var(--aq-blend),var(--aq-from-line))}
 .aq-actions button:enabled:hover,.aq-options footer .aq-update:enabled:hover{filter:brightness(1.13)}
 :is(.aq-hero,.aq-options,a[data-aq-nav],.aq-actions button,.aq-options footer .aq-update)::before{
  content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1;background:var(--aq-in);opacity:var(--aq-front)
 }
 a[data-aq-nav]::before{z-index:0}
 .aq-summary{background:color-mix(in srgb,var(--aq-to-panel) var(--aq-blend),var(--aq-from-panel))}
 .aq-summary,.aq-fields{border-color:#ffffff30}
 .aq-summary>div,.aq-summary b{color:#fff}
 .aq-tracker span:before{background:color-mix(in srgb,var(--aq-to-line) var(--aq-blend),var(--aq-from-line));box-shadow:none}
 .aq-hero .aq-gear,.aq-hero .aq-update,.aq-options header button{border-radius:50%;background:#ffffff09;color:white;border-color:#ffffff30}
 .aq-options .aq-visibility,.aq-options select,.aq-filter-count{background:#ffffff09;border-color:#ffffff28;color:white}
 .aq-options input[type=checkbox]{background:#ffffff35}
 .aq-options input[type=checkbox]:checked{background:color-mix(in srgb,var(--aq-to-accent) var(--aq-blend),var(--aq-from-accent))}
 .aq-options input[type=checkbox]:checked::before{background:white}
 .aq-options footer{min-height:60px}
 .aq-options footer .aq-update{min-height:36px}
 .aq-options footer .aq-update{padding:7px 16px}
 .aq-hero .aq-contours,.aq-options .aq-contours{opacity:.92;filter:none}
 @container(max-width:590px){.aq-actions button{min-height:42px}}
}
html[data-aq-fade="directional"][data-aq-next]{
 :is(.aq-hero,.aq-options,a[data-aq-nav],.aq-actions button,.aq-options footer .aq-update)::before{
  opacity:1;mask-image:linear-gradient(var(--aq-angle),black var(--aq-back),transparent var(--aq-front))
 }
 .aq-summary{background:linear-gradient(var(--aq-angle),var(--aq-to-panel) var(--aq-back),var(--aq-from-panel) var(--aq-front))}
}

/* The two star layers share one hit target and the card's transition clock. */
button.aq-companion-toggle>svg{grid-area:1/1}
button.aq-companion-toggle>.aq-star-incoming{display:none}
html[data-aq-fade][data-aq-next] button.aq-companion-toggle{
 --aq-front:0%;--aq-back:-55%;--aq-blend:0%;
 --aq-star-color:color-mix(in srgb,var(--aq-to-star) var(--aq-blend),var(--aq-from-star));
 color:var(--aq-star-color);
}
html[data-aq-fade][data-aq-next] button.aq-companion-toggle:is(.aq-floating,[aria-expanded=true]){
 background:color-mix(in srgb,var(--aq-to-tile) var(--aq-blend),var(--aq-from-tile));
 box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--aq-star-color) 40%,transparent);
}
html[data-aq-fade="directional"][data-aq-next] button.aq-companion-toggle{
 color:var(--aq-from-star);
}
html[data-aq-fade="directional"][data-aq-next] button.aq-companion-toggle>.aq-star-incoming{
 display:block;color:var(--aq-to-star);
 mask-image:linear-gradient(var(--aq-angle),black var(--aq-back),transparent var(--aq-front));
}

/* Keep the palette swatches identifiable while the other controls follow the wave. */
.aq-options .aq-palette :is(.aq-modes,.aq-arrows) button{--sw:var(--aq-from-star,#bebaff)}
.aq-palette input[type=range]{
 appearance:none;height:20px;margin:6px 0 0;background:transparent;
 --aq-track:var(--aq-from-star,#bebaff);
}
.aq-palette input[type=range]::-webkit-slider-runnable-track{
 height:6px;border-radius:6px;background:linear-gradient(to right,transparent var(--aq-level),#373742 var(--aq-level)),var(--aq-track)
}
.aq-palette input[type=range]::-webkit-slider-thumb{
 appearance:none;width:16px;height:16px;margin-top:-5px;border-radius:50%;
 background:var(--aq-control,var(--aq-from-star,#bebaff));border:2px solid white;box-shadow:0 1px 5px #0007
}
html[data-aq-fade][data-aq-next]{
 :is(.aq-hero,.aq-options,.aq-inline) :is(button,input,select,.aq-legend span,.aq-filter-count,.aq-tile-btn){
  --aq-control:color-mix(in srgb,var(--aq-to-star) var(--aq-blend,0%),var(--aq-from-star));
  --aq-button:color-mix(in srgb,var(--aq-to-accent) var(--aq-blend,0%),var(--aq-from-accent));
  --aq-tile:color-mix(in srgb,var(--aq-to-tile) var(--aq-blend,0%),var(--aq-from-tile));
  transition:none
 }
 .aq-options .aq-palette :is(.aq-modes,.aq-arrows) button{--sw:var(--aq-control)}
 .aq-options :is(.aq-legend span,.aq-filter-count){color:color-mix(in srgb,var(--aq-control) 60%,white)}
 .aq-options :is(select,.aq-filter-count),.aq-hero :is(.aq-gear,.aq-update),.aq-options header button{
  background-color:color-mix(in srgb,var(--aq-tile) 65%,#12121c);
  border-color:color-mix(in srgb,var(--aq-control) 56%,transparent)
 }
 .aq-hero :is(.aq-gear,.aq-update):hover,.aq-options header button:hover,.aq-options select:hover{border-color:var(--aq-control);filter:brightness(1.2)}
 .aq-options input[type=checkbox]{background:color-mix(in srgb,var(--aq-control) 14%,#393940)}
 .aq-options input[type=checkbox]:checked{background:var(--aq-control)}
 .aq-options input[type=checkbox]:checked::before{background:var(--aq-tile)}
 .aq-palette input[type=range]{--aq-track:var(--aq-control)}
 .aq-inline :is(.aq-btn-primary,.aq-btn-claim){background:var(--aq-button)!important;color:white!important;border-color:var(--aq-control)!important}
 .aq-inline .aq-btn-wait{background:linear-gradient(90deg,var(--aq-button) var(--aq-progress,0%),var(--aq-tile) var(--aq-progress,0%))!important}
 .aq-inline :is(.aq-btn-primary,.aq-btn-claim):enabled:hover{filter:brightness(1.15)}
}
html[data-aq-fade=directional][data-aq-next] .aq-palette input[type=range]{
 --aq-track:linear-gradient(var(--aq-angle),var(--aq-to-star) var(--aq-back),var(--aq-from-star) var(--aq-front))
}

/* Scroll thumb and navigation use the same timeline as the surrounding panel. */
html[data-aq-theme] :is(.aq-options .aq-fields,#aq-companion){
 scrollbar-color:var(--aq-from-star,#aaa) transparent;
 scrollbar-width:thin
}
html[data-aq-fade][data-aq-next]{
 :is(.aq-options .aq-fields,#aq-companion){
  scrollbar-color:color-mix(in srgb,var(--aq-to-star) var(--aq-scroll,var(--aq-blend,0%)),var(--aq-from-star)) transparent
 }
 :is(.aq-summary,.aq-fields,.aq-options .aq-visibility,.aq-options .aq-display,.aq-actions button,.aq-options footer .aq-update,a[data-aq-nav],#aq-companion){
  --aq-edge:color-mix(in srgb,var(--aq-to-star) var(--aq-blend,0%),var(--aq-from-star))
 }
 .aq-summary,.aq-fields,.aq-options .aq-visibility,.aq-options .aq-display,.aq-summary>div+div,.aq-options label+label{
  border-color:color-mix(in srgb,var(--aq-edge) 36%,transparent)
 }
 .aq-actions button,.aq-options footer .aq-update{border-color:color-mix(in srgb,var(--aq-edge) 78%,white)}
 a[data-aq-nav],a[data-aq-nav][data-aq-current]{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--aq-edge) 64%,transparent);transition:none}
 a[data-aq-nav]:is(:hover,:focus-visible){box-shadow:inset 0 0 0 1px var(--aq-edge)}
 a[data-aq-nav]>.aq-nav-logo{fill:color-mix(in srgb,var(--aq-edge) 33%,white)!important}
}
html:is([data-aq-fade="directional"],[data-aq-fade="fixed"])[data-aq-next] :is(.aq-hero,.aq-options,.aq-actions button,.aq-options footer .aq-update,a[data-aq-nav])::after{
 content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;padding:1px;
 background:var(--aq-static-line,linear-gradient(var(--aq-angle),var(--aq-to-star) var(--aq-back),var(--aq-from-star) var(--aq-front)));
 mask:linear-gradient(black 0 0) content-box,linear-gradient(black 0 0);mask-composite:exclude;
 opacity:.54
}
html[data-aq-fade="fixed"][data-aq-next]{
 .aq-summary{background:var(--aq-static-panel)}
 .aq-options input[type=checkbox]:checked{background:var(--aq-static-line)}
 .aq-inline :is(.aq-btn-primary,.aq-btn-claim){background:var(--aq-from-run)!important}
}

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

/* Instrument Sans
Copyright 2022 The Instrument Sans Project Authors (https://github.com/Instrument/instrument-sans) InstrumentSans-Italic[wdth,wght].ttf: Copyright 2022 The Instrument Sans Project Authors (https://github.com/Instrument/instrument-sans)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.

*/
