function translateLocaleDynamic(text, language, catalog) {
  const more = /^Show ([\d,]+) more(\.{3}|…)?$/i.exec(text);
  if (more) {
    const count = Number(more[1].replaceAll(',', '')).toLocaleString(language);
    const label = catalog['Show {count} more'];
    if (label) return label.replace('{count}', count);
    if (language === 'tr') return count + ' tane daha göster' + (more[2] ? '…' : '');
  }
  const languageIndex = ['tr', 'de', 'es', 'fr'].indexOf(language);
  const usesCatalog = languageIndex < 0;
  if (usesCatalog && !Object.hasOwn(catalog, 'Model for {mode}, currently {model}')) return text;
  const t = key => Object.hasOwn(catalog, key) ? catalog[key] : key;
  const google = /^Search Google for ["“](.*)["”]$/.exec(text);
  if (google) return t('Search Google for "{query}"').replace('{query}', () => google[1]);
  const plugin = /^Plugin: (.+)$/.exec(text);
  if (plugin) return t('Plugin: {name}').replace('{name}', () => plugin[1]);
  if (text.includes('›')) {
    const parts = text.split(/\s*›\s*/);
    if (parts.every(part => Object.hasOwn(catalog, part))) return parts.map(t).join(' › ');
  }
  const number = value => {
    const n = Number(value.replaceAll(',', ''));
    return Number.isFinite(n) ? n.toLocaleString(language) : value;
  };
  const token = value => number(value) + ' ' + (language === 'tr' ? 'token' : t('tokens'));
  const budgetCount = /^([\d,]+) (excluded|tools? excluded|demoted)$/.exec(text);
  if (budgetCount) {
    const label = budgetCount[2] === 'demoted' ? 'Path references: {count}' :
      budgetCount[2] === 'excluded' ? 'Excluded: {count}' : 'Tools excluded: {count}';
    if (language === 'tr') return number(budgetCount[1]) + (budgetCount[2] === 'demoted' ? ' kural dosya yoluyla gösteriliyor' :
      budgetCount[2] === 'excluded' ? ' öğe hariç tutuldu' : ' araç hariç tutuldu');
    return t(label).replace('{count}', number(budgetCount[1]));
  }
  const usage = /^\(([\d,]+) tokens?\)(?: ([\d.]+)%)?$/.exec(text);
  if (usage) return '(' + token(usage[1]) + ')' + (usage[2] ? ' ' +
    (Number(usage[2]) / 100).toLocaleString(language, {style:'percent', maximumFractionDigits:2}) : '');
  if (language === 'tr') {
    const ratio = /^([\d,]+) \/ ([\d,]+) tokens? \(([\d.]+)%\)$/.exec(text);
    if (ratio) return number(ratio[1]) + ' / ' + token(ratio[2]) + ' (%' + number(ratio[3]) + ')';
    const detail = /^Show (\d+) breakdowns?$/.exec(text);
    if (detail) return 'Ayrıntıları göster (' + detail[1] + ')';
  }
  if (text.includes('budget')) {
    const excluded = t('Excluded from context (token limit)');
    const item = /^(\d+) items? in (.+) exceeded the customization budget and (?:was|were) excluded from context\.$/.exec(text);
    if (item) {
      const section = t(item[2] === 'Mcp Tools' ? 'MCP Tools' : item[2]);
      return language === 'tr' ? section + ' bölümünde ' + item[1] + ' öğe token sınırını aştığı için bağlam dışında bırakıldı.' :
        section + ' · ' + t('Excluded: {count}').replace('{count}', item[1]) + ' — ' + excluded;
    }
    const tools = /^(All|\d+) tools? in this MCP server \(([\d,]+) tokens?\) exceeded the customization budget and (?:was|were) excluded from context\.$/.exec(text);
    if (tools) {
      const what = tools[1] === 'All' ? t('All MCP server tools') :
        language === 'tr' ? 'Bu MCP sunucusundaki ' + tools[1] + ' araç' : t('MCP server tools') + ': ' + tools[1];
      return what + ' (' + token(tools[2]) + ')' + (language === 'tr' ? ' özelleştirme sınırı aşıldığı için bağlam dışında bırakıldı.' : ' — ' + excluded);
    }
    const over = /^Exceeded the customization token budget \(([\d,]+) tokens?\) and was excluded from context\.$/.exec(text);
    if (over) return excluded + ' (' + token(over[1]) + ').';
    const rule = /^Exceeded the rules token budget\. Full rule content \(([\d,]+) tokens?\) was replaced with a lightweight file-path pointer in context\.$/.exec(text);
    const rules = /^(\d+) rules? exceeded the rules budget and (?:was|were) demoted from full inline content to a file-path pointer\.$/.exec(text);
    if (rule || rules) return t('Rules token budget exceeded. Large rules are demoted to path pointers.') + ' ' +
      (rule ? '(' + token(rule[1]) + ')' : t('Path references: {count}').replace('{count}', rules[1]));
  }
  const templateFor = (pattern, fallback) => usesCatalog ? catalog['@pattern:' + pattern.source] : fallback;
  // The desktop hub renders these messages with filenames, model names or counts.
  // Match complete UI phrases only. Never treat the substituted values as templates.
  const messagePatterns = translateLocaleDynamic.messagePatterns ||= [
    /^Telemetry is disabled for enterprise and Google Cloud plans\. (.+?) does not collect any of your prompts, content, or model responses, but still collects general usage patterns \(e\.g\., feature adoption, active user counts\)\.$/,
    /^Your quota for this model will reset on (.+?)\. Switch to another available model to continue\.$/,
    /^Your quota for (.+?) has been reached\. Switch to another available model to continue\.$/,
    /^Your quota for (.+?) will reset on (.+?)\. Switch to another available model to continue\.$/,
    /^Direct upload limits: up to (\d+) files? and (.+?) per message, or (\d+) files per folder\.$/,
    /^Server domain is not allowed for this plugin\. Allowed domains: (.+?)\.$/,
    /^Your 5-hour usage limit has been reached\. It will refresh on (.+?)\.$/,
    /^Hook will only trigger if the tool name matches (.+?) or (.+?)\.$/,
    /^Hook will only trigger if the tool name starts with (.+?)\.$/,
    /^(\d+) skills, MCP servers, and tools from selected apps$/,
    /^Hook will only trigger if the tool name matches (.+?)\.$/,
    /^Combined attachments can't exceed (.+?) per message\.$/,
    /^Are you sure you want to delete the workspace (.+?)\?$/,
    /^(\d+) chats were already imported and were skipped\.$/,
    /^This project was created for the (.+?) automation\.$/,
    /^The folder "(.+?)" exceeds the (\d+) file upload limit\.$/,
    /^Are you sure you want to delete the project (.+?)\?$/,
    /^(\d+) recent local sessions from the last 30 days$/,
    /^The folder "(.+?)" is nested deeper than (\d+) levels?\.$/,
    /^File name "(.+?)" cannot contain path separators$/,
    /^You can attach up to (\d+) files? per message\.$/,
    /^File name must be at most (\d+) characters$/,
    /^Your quota for this model resets at (.+?)\.$/,
    /^Your quota for this model resets on (.+?)\.$/,
    /^This file exceeds the (.+?) upload limit\.$/,
    /^"(.+?)" is corrupted or not a valid file$/,
    /^"(.+?)" exceeds the (\d+) MB file size limit$/,
    /^How do you want to use the (.+?) Agent\?$/,
    /^Expand final result screenshot of (.+?)$/,
    /^"(.+?)" must be a valid UTF-8 text file$/,
    /^Imported (\d+) items into Antigravity\.$/,
    /^Couldn't load saved credentials: (.+?)$/,
    /^Your quota for (.+?) has been reached\.$/,
    /^Plugins environment: (.+?) \(Offline\)$/,
    /^(\d+) rule items from selected apps$/,
    /^Final result screenshot of (.+?) — (.+?)$/,
    /^Runs a command in (.+?), always on\.$/,
    /^Could not load the app view: (.+?)$/,
    /^File name "(.+?)" is not allowed$/,
    /^Your quota for (.+?) resets at (.+?)\.$/,
    /^Your quota for (.+?) resets on (.+?)\.$/,
    /^Final result screenshot of (.+?)$/,
    /^(.+?), review agent invitations$/,
    /^(.+?) · (\d+) items ready to import$/,
    /^(.+?) · 1 item ready to import$/,
    /^Preparing tool calls \((\d+)\)$/,
    /^Plugins environment: (.+?)$/,
    /^Zoom final result of (.+?)$/,
    /^No bundle found for (.+?)\.$/,
    /^Collapse threads for (.+?)$/,
    /^No plugin found for (.+?)\.$/,
    /^Expand threads for (.+?)$/,
    /^(\d+) agent invitations$/,
    /^(.+?) is no longer open$/,
    /^No app found for (.+?)\.$/,
    /^Task completed in (.+?)$/,
    /^Unable to read "(.+?)"$/,
    /^Take control of (.+?)$/,
    /^Stopping (\d+) tasks$/,
    /^You are now on (.+?)$/,
    /^(\d+) tasks running$/,
    /^Couldn't open (.+?)$/,
    /^App view for (.+?)$/,
    /^Plugins · (.+?)$/,
  ];
  for (const pattern of messagePatterns) {
    const match = pattern.exec(text);
    if (!match) continue;
    const message = catalog['@pattern:' + pattern.source];
    if (message) return message.replace(/\$(\d+)/g, (_, index) => match[index]);
  }
  const quotaTime = /^(Out of quota · resets in|Resets in) (<1m|\d+d(?: \d+h)?|\d+h(?: \d+m)?|\d+m)$/.exec(text);
  if (quotaTime) {
    const units = { d: 'day', h: 'hour', m: 'minute' };
    const time = quotaTime[2].replace(/(\d+)([dhm])/g, (_, amount, unit) =>
      new Intl.NumberFormat(language, { style: 'unit', unit: units[unit], unitDisplay: 'short' }).format(Number(amount)));
    const prefixes = quotaTime[1] === 'Resets in'
      ? ['Yenilenmesine kalan süre:', 'Zurücksetzung in', 'Se restablece en', 'Réinitialisation dans']
      : ['Kota doldu · Yenilenmesine kalan süre:', 'Kontingent aufgebraucht · Zurücksetzung in', 'Cuota agotada · Se restablece en', 'Quota épuisé · Réinitialisation dans'];
    return usesCatalog
      ? catalog[quotaTime[1] + ' {duration}'].replace('{duration}', () => time)
      : prefixes[languageIndex] + ' ' + time;
  }
  const modelChange = /^Change (.+?) model, currently (.+?)(?:\. (Out of quota.*|Resets in .+|Your quota for this model .+))?$/.exec(text);
  if (modelChange) {
    const [, mode, model, notice] = modelChange;
    const labels = [
      mode + ' modunun modelini değiştir. Şu anki model: ' + model,
      'Modell für ' + mode + ' ändern. Aktuelles Modell: ' + model,
      'Cambiar el modelo de ' + mode + '. Modelo actual: ' + model,
      'Changer le modèle pour ' + mode + '. Modèle actuel : ' + model
    ];
    const label = usesCatalog
      ? catalog['Model for {mode}, currently {model}'].replace(/\{(mode|model)\}/g, (_, token) => token === 'mode' ? mode : model)
      : labels[languageIndex];
    return label + (notice ? '. ' + (catalog[notice] ?? translateLocaleDynamic(notice, language, catalog)) : '');
  }
  const browserRules = translateLocaleDynamic.browserRules ||= [
    [/^Pages load without iframe restrictions\. Take control at any time to pause the agent, or open a (.+) tab when a site needs your personal sign-in or security key\.$/,
      'Sayfalar iframe kısıtlamaları olmadan yüklenir. Ajanı duraklatmak için istediğiniz zaman kontrolü devralın. Bir site kişisel hesabınızla oturum açmanızı veya güvenlik anahtarınızı gerektiriyorsa $1 sekmesi açın.',
      'Seiten werden ohne iframe-Einschränkungen geladen. Übernehmen Sie jederzeit die Steuerung, um den Agenten anzuhalten. Öffnen Sie einen Tab in $1, wenn eine Website Ihre persönliche Anmeldung oder Ihren Sicherheitsschlüssel benötigt.',
      'Las páginas se cargan sin las restricciones de los iframes. Toma el control en cualquier momento para pausar al agente. Si un sitio requiere tu cuenta personal o tu llave de seguridad, abre una pestaña en $1.',
      'Les pages se chargent sans les restrictions des iframes. Reprenez la main à tout moment pour mettre l’agent en pause. Si un site exige votre compte personnel ou votre clé de sécurité, ouvrez un onglet dans $1.'],
    [/^Blocked or slow to embed\. Open it in (.+) instead\.$/,
      'Sayfa önizlemede engelleniyor veya yavaş yükleniyor. $1 içinde açın.',
      'Die eingebettete Seite ist blockiert oder lädt langsam. Öffnen Sie sie in $1.',
      'La página está bloqueada en la vista previa o tarda en cargar. Ábrela en $1.',
      'La page intégrée est bloquée ou se charge lentement. Ouvrez-la dans $1.'],
    [/^Open in (Workspace(?: Browser)?|Local Chrome|Chrome)$/, '$1 içinde aç', 'In $1 öffnen', 'Abrir en $1', 'Ouvrir dans $1']
  ];
  for (const [pattern, ...values] of browserRules) {
    const template = templateFor(pattern, values[languageIndex]);
    if (!template) continue;
    const match = pattern.exec(text);
    if (!match) continue;
    const destination = match[1];
    const name = /^(Workspace(?: Browser)?|Local Chrome)$/.test(destination) ? catalog[destination] ?? destination : destination;
    return template.replace('$1', () => name);
  }
  const desktopRules = translateLocaleDynamic.desktopRules ||= [
    [/^Scroll to Bottom \((\d+) unread\)$/, 'En alta git ($1 okunmamış)', 'Nach unten scrollen ($1 ungelesen)', 'Ir al final ($1 sin leer)', 'Aller en bas ($1 à lire)'],
    [/^Rewind to before (.+)$/, '“$1” öncesine dön', 'Bis vor „$1“ zurückspulen', 'Retroceder a antes de «$1»', 'Revenir juste avant « $1 »'],
    [/^Cancel sending message: (.+)$/, 'İleti gönderimini iptal et: $1', 'Senden der Nachricht abbrechen: $1', 'Cancelar el envío del mensaje: $1', 'Annuler l’envoi du message : $1'],
    [/^Moved queued message to position (\d+) of (\d+)$/, 'Kuyruktaki ileti $2 sıra içinde $1. sıraya taşındı', 'Nachricht in der Warteschlange an Position $1 von $2 verschoben', 'Se movió el mensaje en cola a la posición $1 de $2', 'Message en file d’attente déplacé à la position $1 sur $2'],
    [/^Choose model for (.+)$/, '$1 için model seç', 'Modell für $1 auswählen', 'Elegir un modelo para $1', 'Choisir un modèle pour $1'],
    [/^Thinking effort for (.+)$/, '$1 için akıl yürütme düzeyi', 'Denkaufwand für $1', 'Nivel de razonamiento para $1', 'Niveau de raisonnement pour $1'],
    [/^Accept invitation to (.+)$/, '“$1” davetini kabul et', 'Einladung zu „$1“ annehmen', 'Aceptar la invitación a «$1»', 'Accepter l’invitation à « $1 »'],
    [/^Decline invitation to (.+)$/, '“$1” davetini reddet', 'Einladung zu „$1“ ablehnen', 'Rechazar la invitación a «$1»', 'Refuser l’invitation à « $1 »'],
    [/^Invited by (@[^\s]+)$/, 'Davet eden: $1', 'Eingeladen von $1', 'Invitación de $1', 'Invitation de $1'],
    [/^(.+), review project invitations$/, '$1, proje davetlerini incele', '$1, Projekteinladungen prüfen', '$1, revisar las invitaciones a proyectos', '$1, examiner les invitations aux projets'],
    [/^Mode: (.+)$/, 'Mod: $1', 'Modus: $1', 'Modo: $1', 'Mode : $1'],
    [/^Models for (.+)$/, '$1 için modeller', 'Modelle für $1', 'Modelos para $1', 'Modèles pour $1'],
    [/^Back to modes, choose model for (.+)$/, 'Modlara dön ve $1 için model seç', 'Zurück zur Modusauswahl, Modell für $1 auswählen', 'Volver a los modos y elegir un modelo para $1', 'Revenir aux modes et choisir un modèle pour $1'],
    [/^Joined (.+)$/, '“$1” projesine katıldınız', '„$1“ beigetreten', 'Te uniste a «$1»', 'Vous avez rejoint « $1 »'],
    [/^Declined invite to (.+)$/, '“$1” proje daveti reddedildi', 'Einladung zu „$1“ abgelehnt', 'Rechazaste la invitación a «$1»', 'Invitation à « $1 » refusée'],
    [/^Topic: (.+)$/, 'Konu: $1', 'Thema: $1', 'Tema: $1', 'Sujet : $1'],
    [/^Reorder: (.+)$/, 'Yeniden sırala: $1', 'Neu anordnen: $1', 'Reordenar: $1', 'Réorganiser : $1']
  ];
  for (const [pattern, ...values] of desktopRules) {
    const template = templateFor(pattern, values[languageIndex]);
    if (template && pattern.test(text)) return text.replace(pattern, template);
  }
  const heliumEffort = /^(Gemini Helium)( \(| )(Low|Medium|High|XHigh)(\)?)$/.exec(text);
  if (heliumEffort) return heliumEffort[1] + heliumEffort[2] + t(heliumEffort[3]) + heliumEffort[4];
  if (languageIndex === 0) return text;
  const index = languageIndex - 1;
  const rules = translateLocaleDynamic.rules ||= [
    [/^Show (\d+) more(?:\.{3}|…)?$/i, '$1 weitere anzeigen', 'Mostrar $1 más', 'Afficher $1 de plus'],
    [/^Show in Sidebar \((\d+\/\d+)\)$/, 'In der Seitenleiste anzeigen ($1)', 'Mostrar en la barra lateral ($1)', 'Afficher dans la barre latérale ($1)'],
    [/^Available AI credits:\s*([\d.,]+(?:\s?[KMB])?)$/i, 'Verfügbare KI-Credits: $1', 'Créditos de IA disponibles: $1', 'Crédits IA disponibles : $1'],
    [/^([\d.,]+)\s*% used$/, '$1 % verwendet', '$1 % usado', '$1 % utilisé'],
    [/^([\d.,]+[KMB]?)\s+of\s+([\d.,]+[KMB]?) tokens?$/, '$1 von $2 Tokens', '$1 de $2 tokens', '$1 sur $2 jetons'],
    [/^([\d.,]+)% left$/, '$1 % verbleibend', 'Queda el $1 %', '$1 % restants'],
    [/^No settings match [“"]?(.+?)[”"]?$/, 'Keine Einstellungen für „$1“ gefunden', 'No hay ajustes para «$1»', 'Aucun paramètre ne correspond à « $1 »'],
    [/^No sites match “([^\r\n]*)”\.$/, 'Keine Website entspricht „$1“.', 'Ningún sitio coincide con «$1».', 'Aucun site ne correspond à « $1 ».'],
    [/^Import cookies from Chrome \(([^\r\n]+)\)$/, 'Cookies aus Chrome importieren ($1)', 'Importar cookies de Chrome ($1)', 'Importer les cookies de Chrome ($1)'],
    [/^Couldn't delete cookies for ([^\r\n]+)\. Try again\.$/, 'Cookies für $1 konnten nicht gelöscht werden. Versuchen Sie es erneut.', 'No se pudieron eliminar las cookies de $1. Inténtalo de nuevo.', 'Impossible de supprimer les cookies de $1. Réessayez.'],
    [/^((?:Ctrl|Cmd|Alt|Shift)\+Enter|Enter|⌘\+?Enter) Queues after the turn$/, '$1: Nach dem Zug einreihen', '$1: Pone en cola al terminar el turno', '$1 : Met en file d’attente à la fin du tour'],
    [/^((?:Ctrl|Cmd|Alt|Shift)\+Enter|Enter|⌘\+?Enter) Sends immediately$/, '$1: Sofort senden', '$1: Envía de inmediato', '$1 : Envoie immédiatement'],
    [/^Select Sidebar Item (\d+)$/, 'Seitenleistenelement $1 auswählen', 'Seleccionar el elemento $1 de la barra lateral', 'Sélectionner l’élément $1 de la barre latérale'],
    [/^No hosts in (.+) yet\. Type one above\.$/, 'Noch keine Hosts in $1. Geben Sie oben einen Host ein.', 'Todavía no hay hosts en $1. Escribe uno arriba.', 'Aucun hôte dans $1. Saisissez-en un ci-dessus.'],
    [/^Turn (\d+)$/, 'Zug $1', 'Turno $1', 'Tour $1'],
    [/^(\d+\/\d+) steps?$/, '$1 Schritte', '$1 pasos', '$1 étapes'],
    [/^Hey ([^\r\n]+), what should we build today\?$/, 'Hallo $1, was möchten Sie heute entwickeln?', 'Hola, $1. ¿Qué creamos hoy?', 'Bonjour $1, que développons-nous aujourd’hui ?'],
    [/^Hi ([^\r\n]+), what can we get done today\?$/, 'Hallo $1, was möchten Sie heute erledigen?', 'Hola, $1. ¿Qué hacemos hoy?', 'Bonjour $1, qu’allons-nous faire aujourd’hui ?'],
    [/^Welcome back, ([^\r\n]+)\. Where should we pick up\?$/, 'Willkommen zurück, $1. Wo machen wir weiter?', 'Hola de nuevo, $1. ¿Por dónde seguimos?', 'Bon retour, $1. Où reprenons-nous ?'],
    [/^Good to see you, ([^\r\n]+)\. What's next\?$/, 'Schön, Sie zu sehen, $1. Was steht als Nächstes an?', 'Qué bien verte, $1. ¿Qué hacemos ahora?', 'Ravi de vous revoir, $1. Quelle est la suite ?'],
    [/^Your plan: (Google AI (?:Pro|Ultra))$/, 'Ihr Tarif: $1', 'Tu plan: $1', 'Votre forfait : $1'],
    [/^Finding files in (.+)$/, 'Dateien in $1 suchen', 'Buscando archivos en $1', 'Recherche de fichiers dans $1'],
    [/^Searching the web for (".+")$/, 'Websuche nach $1', 'Buscando en la web: $1', 'Recherche sur le Web : $1'],
    [/^Searching (.+) for (".+")$/, 'Suche in $1 nach $2', 'Buscando $2 en $1', 'Recherche de $2 dans $1'],
    [/^Version (\d+\.\d+\.\d+)$/, 'Version $1', 'Versión $1', 'Version $1'],
    [/^Updated (\d{1,2}:\d{2})$/, 'Aktualisiert: $1', 'Actualizado: $1', 'Mis à jour : $1'],
    [/^Exited with code (-?\d+)(\.?)$/, 'Beendet mit Code $1$2', 'Finalizó con el código $1$2', 'Terminé avec le code $1$2'],
    [/^Thought for ([\d.]+)s$/, '$1 s nachgedacht', 'Razonó durante $1 s', 'A réfléchi pendant $1 s'],
    [/^Worked for (\d+)s$/, '$1 s gearbeitet', 'Trabajó durante $1 s', 'A travaillé pendant $1 s'],
    [/^Started (\d+) subagents?$/, '$1 Unteragenten gestartet', 'Inició $1 subagentes', 'A démarré $1 sous-agents'],
    [/^(\d+) files? changed$/, '$1 Dateien geändert', '$1 archivos modificados', '$1 fichiers modifiés'],
    [/^Send all \((\d+)\)$/, 'Alle senden ($1)', 'Enviar todo ($1)', 'Tout envoyer ($1)'],
    [/^(\d+) more$/, '$1 weitere', '$1 más', '$1 de plus'],
    [/^and (\d+) more$/, 'und $1 weitere', 'y $1 más', 'et $1 de plus'],
    [/^See all \((\d+)\)$/, 'Alle anzeigen ($1)', 'Ver todo ($1)', 'Tout afficher ($1)'],
    [/^(\+?\d+) more lines$/, '$1 weitere Zeilen', '$1 líneas más', '$1 lignes de plus'],
    [/^(\d+) tasks? running$/, '$1 laufende Aufgaben', '$1 tareas en ejecución', '$1 tâches en cours'],
    [/^Asked (\d+) questions?$/, '$1 Fragen gestellt', 'Hizo $1 preguntas', 'A posé $1 questions'],
    [/^Asking (\d+) questions?$/, 'Stellt $1 Fragen', 'Está haciendo $1 preguntas', 'Pose $1 questions'],
    [/^Running (\d+) commands?$/, '$1 Befehle werden ausgeführt', 'Ejecutando $1 comandos', 'Exécution de $1 commandes'],
    [/^Ran (\d+) commands?$/, '$1 Befehle ausgeführt', 'Ejecutó $1 comandos', 'A exécuté $1 commandes'],
    [/^(\d+) tools? enabled$/, '$1 Werkzeuge aktiviert', '$1 herramientas activadas', '$1 outils activés'],
    [/^(\d+) hidden hosts?$/, '$1 ausgeblendete Hosts', '$1 hosts ocultos', '$1 hôtes masqués'],
    [/^Model unavailable, retrying in (\d+)s \(attempt (\d+)\/(\d+)\)(\.{3}|…)$/, 'Modell nicht verfügbar. Erneuter Versuch in $1 s ($2/$3)$4', 'Modelo no disponible. Reintentando en $1 s (intento $2/$3)$4', 'Modèle indisponible. Nouvel essai dans $1 s (tentative $2/$3)$4'],
    [/^Models within this group: (.+)$/, 'Modelle in dieser Gruppe: $1', 'Modelos de este grupo: $1', 'Modèles de ce groupe : $1'],
    [/^Mark all (\d+) conversations as read$/, 'Alle $1 Unterhaltungen als gelesen markieren', 'Marcar las $1 conversaciones como leídas', 'Marquer les $1 conversations comme lues'],
    [/^Are you sure you want to delete (.+)\? This will remove it from your MCP configuration\.$/, 'Möchten Sie $1 wirklich löschen? Der Eintrag wird aus Ihrer MCP-Konfiguration entfernt.', '¿Quieres eliminar $1? Se quitará de tu configuración de MCP.', 'Voulez-vous supprimer $1 ? L’entrée sera retirée de votre configuration MCP.'],
    [/^Added (\d+) team agents? to sidebar$/, '$1 Teamagenten in der Seitenleiste angezeigt', 'Se añadieron $1 agentes del equipo a la barra lateral', '$1 agents d’équipe affichés dans la barre latérale'],
    [/^Hidden (\d+) team agents? from sidebar$/, '$1 Teamagenten in der Seitenleiste ausgeblendet', 'Se ocultaron $1 agentes del equipo de la barra lateral', '$1 agents d’équipe masqués dans la barre latérale'],
    [/^Show (\d+) breakdowns?$/, '$1 Aufschlüsselungen anzeigen', 'Mostrar $1 desgloses', 'Afficher $1 répartitions'],
    [/^Message from (.+)$/, 'Nachricht von $1', 'Mensaje de $1', 'Message de $1'],
    [/^Checked task (.+)$/, 'Aufgabe $1 geprüft', 'Se comprobó la tarea $1', 'Tâche $1 vérifiée'],
    [/^Killed task (.+)$/, 'Aufgabe $1 beendet', 'Se detuvo la tarea $1', 'Tâche $1 arrêtée'],
    [/^Analyzed (.+)$/, 'Analysiert: $1', 'Analizado: $1', 'Analysé : $1'],
    [/^Updated (\d{1,2} [\p{L}.]+, \d{1,2}:\d{2})$/u, 'Aktualisiert: $1', 'Actualizado: $1', 'Mis à jour : $1'],
    [/^Send feedback as (.+@[^ ]+)$/, 'Feedback senden als $1', 'Enviar comentarios como $1', 'Envoyer des commentaires en tant que $1'],
    [/^Use (Fola|Arlo|Cleo|Finn|Gero|Lora|Neno|Olin|Tari)$/, 'Stimme $1 verwenden', 'Usar la voz de $1', 'Utiliser la voix de $1'],
    [/^(\+\s*)?See (\d+) more$/, '$1$2 weitere anzeigen', '$1Ver $2 más', '$1Voir $2 de plus'],
    [/^(.+) \(all agent edits\)$/, '$1 (alle Agentenänderungen)', '$1 (todos los cambios del agente)', '$1 (toutes les modifications de l’agent)'],
    [/^\(Recommended\) (.+)$/, '(Empfohlen) $1', '(Recomendado) $1', '(Recommandé) $1'],
    [/^(\d+) on for this conversation$/, '$1 für diese Unterhaltung aktiviert', '$1 activos para esta conversación', '$1 activés pour cette conversation'],
    [/^(\d+) on$/, '$1 aktiviert', '$1 activos', '$1 activés'],
    [/^Explored (\d+) files?, ran (\d+) commands?$/, '$1 Dateien geprüft, $2 Befehle ausgeführt', 'Exploró $1 archivos y ejecutó $2 comandos', 'A inspecté $1 fichiers et exécuté $2 commandes'],
    [/^Explored (\d+) files?$/, '$1 Dateien geprüft', 'Exploró $1 archivos', 'A inspecté $1 fichiers'],
    [/^Edited (\d+) files?$/, '$1 Dateien bearbeitet', 'Editó $1 archivos', 'A modifié $1 fichiers'],
    [/^(?:Added|Created) (\d+) files?$/, '$1 Dateien hinzugefügt', 'Añadió $1 archivos', 'A ajouté $1 fichiers'],
    [/^(?:Removed|Deleted) (\d+) files?$/, '$1 Dateien entfernt', 'Eliminó $1 archivos', 'A supprimé $1 fichiers'],
    [/^Message queued\. Actions available: Send Now, Edit, Delete\.$/, 'Nachricht eingereiht. Aktionen: Jetzt senden, Bearbeiten, Löschen.', 'Mensaje en cola. Acciones: enviar ahora, editar, eliminar.', 'Message en file d’attente. Actions : envoyer maintenant, modifier, supprimer.'],
    [/^Message queued\. (\d+) messages in queue\. Actions available: Send Now, Edit, Delete\.$/, 'Nachricht eingereiht. $1 Nachrichten in der Warteschlange. Aktionen: Jetzt senden, Bearbeiten, Löschen.', 'Mensaje en cola. Hay $1 mensajes en la cola. Acciones: enviar ahora, editar, eliminar.', 'Message en file d’attente. $1 messages en attente. Actions : envoyer maintenant, modifier, supprimer.'],
    [/^([\d.,]+\s?[KMB]?) users?$/, '$1 Nutzer', '$1 usuarios', '$1 utilisateurs'],
    [/^(\d+) attachment\(s\)$/, '$1 Anhänge', '$1 archivos adjuntos', '$1 pièces jointes'],
    [/^([\d.,]+\s*\/\s*[\d.,]+) tokens (\([\d.,]+%\))$/, '$1 Tokens $2', '$1 tokens $2', '$1 jetons $2'],
    [/^(\(?[\d.,]+) tokens(\)?)$/, '$1 Tokens$2', '$1 tokens$2', '$1 jetons$2'],
    [/^Hi ([^\r\n]+)\.$|^Hello, ([^\r\n]+)\.$/, 'Hallo $1$2.', 'Hola, $1$2.', 'Bonjour $1$2.'],
    [/^Welcome back, ([^\r\n]+)\.$/, 'Willkommen zurück, $1.', 'Hola de nuevo, $1.', 'Bon retour, $1.'],
    [/^Good to see you, ([^\r\n]+)\.$/, 'Schön, Sie zu sehen, $1.', 'Qué bien verte, $1.', 'Ravi de vous revoir, $1.'],
    [/^Uri: ("[^"\r\n]+")[:] unknown uri scheme \(error ID: ([A-Za-z0-9-]+)\)$/, 'URI: $1: unbekanntes URI-Schema (Fehler-ID: $2)', 'URI: $1: esquema de URI desconocido (ID de error: $2)', 'URI : $1 : schéma d’URI inconnu (ID de l’erreur : $2)'],
    [/^Your plan's baseline quota will refresh on (.+?)\. You can upgrade to a Google AI Ultra plan to receive higher rate limits\.$/, 'Das Basiskontingent Ihres Tarifs wird am $1 erneuert. Wechseln Sie zu Google AI Ultra, um höhere Limits zu erhalten.', 'La cuota base de tu plan se renovará el $1. Puedes cambiar a Google AI Ultra para obtener límites más altos.', 'Le quota de base de votre forfait sera renouvelé le $1. Passez à Google AI Ultra pour bénéficier de limites plus élevées.'],
    [/^Your plan's baseline quota will refresh on (.+?)\. To continue using this model now, enable AI Credit overages\.$/, 'Das Basiskontingent Ihres Tarifs wird am $1 erneuert. Um dieses Modell jetzt weiter zu verwenden, aktivieren Sie die Nutzung von KI-Credits über das Kontingent hinaus.', 'La cuota base de tu plan se renovará el $1. Para seguir usando este modelo ahora, activa el uso de créditos de IA al superar la cuota.', 'Le quota de base de votre forfait sera renouvelé le $1. Pour continuer à utiliser ce modèle dès maintenant, activez le dépassement du quota avec des crédits IA.'],
    [/^Your plan's baseline quota will refresh on (.+?)\.$/, 'Das Basiskontingent Ihres Tarifs wird am $1 erneuert.', 'La cuota base de tu plan se renovará el $1.', 'Le quota de base de votre forfait sera renouvelé le $1.'],
    [/^Agent finished\. Queued messages send after background work finishes\.$/, 'Der Agent ist fertig. Nachrichten in der Warteschlange werden nach Abschluss der Hintergrundaufgaben gesendet.', 'El agente ha terminado. Los mensajes en cola se enviarán al terminar el trabajo en segundo plano.', 'L’agent a terminé. Les messages en attente seront envoyés à la fin des tâches en arrière-plan.']
  ];
  for (const [pattern, ...labels] of rules) {
    const template = templateFor(pattern, labels[index]);
    if (template && pattern.test(text)) return text.replace(pattern, template);
  }
  const effort = /^(Gemini [\d.]+ [\w-]+|Claude (?:Sonnet|Opus) [\d.]+|GPT-OSS \d+B)( \(| )(Low|Medium|High|XHigh|Extra High|Extra|Thinking)(\)?)$/.exec(text);
  if (effort) {
    const level = effort[3] === 'Extra' ? 'Extra High' : effort[3];
    return effort[1] + effort[2] + (catalog[level] ?? effort[3]) + effort[4];
  }
  const time = /^(\d+)\s*(s|m|h|d|seconds?|minutes?|hours?|days?) ago$/.exec(text);
  if (time) {
    const unit = {s: 'second', m: 'minute', h: 'hour', d: 'day'}[time[2][0]];
    return new Intl.RelativeTimeFormat(language).format(-Number(time[1]), unit);
  }
  const duration = /^(Resets in|Worked for) ((?:\d+\s*(?:days?|hours?|minutes?|seconds?|d|h|m|s)(?:,?\s*|$))+)$/i.exec(text);
  if (duration) {
    const units = {d: 'day', h: 'hour', m: 'minute', s: 'second'};
    const formatted = [...duration[2].matchAll(/(\d+)\s*([dhms])\w*/g)].map(([, quantity, unit]) =>
      new Intl.NumberFormat(language, {style: 'unit', unit: units[unit], unitDisplay: 'short'}).format(Number(quantity))).join(' ');
    const prefix = duration[1].startsWith('Resets') ? ['Zurücksetzung in', 'Se restablece en', 'Réinitialisation dans'] : ['Arbeitsdauer:', 'Tiempo de trabajo:', 'Durée du travail :'];
    return usesCatalog
      ? catalog[duration[1] + ' {duration}']?.replace('{duration}', () => formatted) ?? text
      : prefix[index] + ' ' + formatted;
  }
  const count = /^(\d+) (files?|results?|matches?|tabs?|windows?|conversations?|messages?|agents?|tasks?|changes?|comments?|members?|lines?|characters?|words?|projects?|items?|rows?|users?|questions?|attachments?|repl(?:y|ies))$/.exec(text);
  if (count) {
    const label = catalog[count[2]] || catalog[count[2][0].toUpperCase() + count[2].slice(1)];
    if (label) return count[1] + ' ' + label.toLocaleLowerCase(language === 'de' ? 'en' : language).replace(/^./, first =>
      language === 'de' ? first.toUpperCase() : first);
  }
  const action = /^(Ran|Run|Canceled) ((?:python|node|npm|git|powershell|pwsh|Get-ChildItem|Get-Content|Select-String) .+)$/.exec(text);
  if (action && Object.hasOwn(catalog, action[1])) return catalog[action[1]] + ' ' + action[2];
  const notification = /^(Agent finished|Run failed): (.+)$/.exec(text);
  if (notification && Object.hasOwn(catalog, notification[1])) return catalog[notification[1]] + ': ' + notification[2];
  if (/^(?:explored|ran|edited|exploring|running|editing)\b/i.test(text) && text.includes(', ')) {
    const parts = text.split(', ');
    const labels = parts.map(part => catalog[part] ?? catalog[part[0].toUpperCase() + part.slice(1)]);
    if (labels.every(Boolean)) return labels.join(', ');
  }
  return text;
}

module.exports = { translateLocaleDynamic };
