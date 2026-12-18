// Only recognized UI sentences are transformed; arbitrary numbers and content are untouched.
function translateDynamic(text) {
  const queuedShortcut = /^((?:Ctrl|Cmd|Alt|Shift)\+Enter|Enter|⌘\+?Enter) Queues after the turn$/.exec(text);
  if (queuedShortcut) return queuedShortcut[1] + ': Tur bitince kuyruğa ekler';
  const sidebarVisibility = /^Show in Sidebar \((\d+\/\d+)\)$/.exec(text);
  if (sidebarVisibility) return 'Kenar çubuğunda göster (' + sidebarVisibility[1] + ')';
  const agentVisibility = /^(Added|Hidden) (\d+) team agents? (?:to|from) sidebar$/.exec(text);
  if (agentVisibility) return agentVisibility[2] + ' ekip ajanı kenar çubuğunda ' + (agentVisibility[1] === 'Added' ? 'gösterildi' : 'gizlendi');
  const tokenUsage = /^([\d.,]+)\s*% used$/.exec(text);
  if (tokenUsage) return '%' + tokenUsage[1] + ' kullanıldı';
  const tokenRatio = /^([\d.,]+[KMB]?)\s+of\s+([\d.,]+[KMB]?) tokens?$/.exec(text);
  if (tokenRatio) return tokenRatio[1] + ' / ' + tokenRatio[2] + ' token';
  const settingsEmpty = /^No settings match “([^\r\n]*)”$/.exec(text);
  if (settingsEmpty) return '“' + settingsEmpty[1] + '” ile eşleşen ayar yok.';
  const cookieImport = /^Import cookies from Chrome \(([^\r\n]+)\)$/.exec(text);
  if (cookieImport) return 'Chrome’dan çerezleri içe aktar (' + cookieImport[1] + ')';
  const cookieDeleteError = /^Couldn't delete cookies for ([^\r\n]+)\. Try again\.$/.exec(text);
  if (cookieDeleteError) return cookieDeleteError[1] + ' için çerezler silinemedi. Yeniden deneyin.';
  const siteSearchEmpty = /^No sites match “([^\r\n]*)”\.$/.exec(text);
  if (siteSearchEmpty) return '“' + siteSearchEmpty[1] + '” ile eşleşen site bulunamadı.';
  const marketplaceUsers = /^([\d.,]+\s?[KMB]?) users?$/.exec(text);
  if (marketplaceUsers) return marketplaceUsers[1] + ' kullanıcı';
  const sidebarItem = /^Select Sidebar Item ([1-9])$/.exec(text);
  if (sidebarItem) return 'Kenar çubuğundaki ' + sidebarItem[1] + '. öğeyi seç';
  const sshNoHosts = /^No hosts in (.+) yet\. Type one above\.$/.exec(text);
  if (sshNoHosts) return sshNoHosts[1] + ' dosyasında henüz sunucu yok. Yukarıya bir sunucu adresi girin.';
  const sshHiddenHosts = /^(\d+) hidden hosts?$/.exec(text);
  if (sshHiddenHosts) return sshHiddenHosts[1] + ' gizli sunucu';
  const modelPlainEffort = /^(Gemini 4 (?:Neon|Carbon|Hydrogen|Argon)|Gemini 3\.8 Flash|Claude (?:Opus|Sonnet) 5\.5) (Low|Medium|High|XHigh|Extra High)$/.exec(text);
  if (modelPlainEffort) {
    const levels = { Low: 'Düşük', Medium: 'Orta', High: 'Yüksek', XHigh: 'Çok yüksek', 'Extra High': 'Çok yüksek' };
    return modelPlainEffort[1] + ' ' + levels[modelPlainEffort[2]];
  }
  const modelEffort = /^(Gemini 4 (?:Neon|Carbon|Hydrogen|Argon)|Gemini 3\.8 Flash) \((Low|Medium|High|XHigh|Extra|Extra High)\)$/.exec(text);
  if (modelEffort) {
    const levels = { Low: 'Düşük', Medium: 'Orta', High: 'Yüksek', XHigh: 'Çok yüksek', Extra: 'Çok yüksek', 'Extra High': 'Çok yüksek' };
    return modelEffort[1] + ' (' + levels[modelEffort[2]] + ')';
  }
  const activeConversations = /^(\d+) active conversations?(?: and (\d+) archived conversations?)?$/.exec(text);
  if (activeConversations) {
    return activeConversations[1] + ' etkin konuşma' +
      (activeConversations[2] ? ' ve ' + activeConversations[2] + ' arşivlenmiş konuşma' : '');
  }
  const conversationTurn = /^Turn (\d+)$/.exec(text);
  if (conversationTurn) return conversationTurn[1] + '. tur';
  const conversationTurnCount = /^(\d+) turns?$/.exec(text);
  if (conversationTurnCount) return conversationTurnCount[1] + ' tur';
  const stepProgress = /^(\d+\/\d+) steps?$/.exec(text);
  if (stepProgress) return stepProgress[1] + ' adım';
  const showMore = /^Show (\d+) more(\.\.\.|…)?$/i.exec(text);
  if (showMore) return showMore[1] + ' öğe daha göster' + (showMore[2] ? '…' : '');
  const accountPlan = /^Your plan: (Google AI (?:Pro|Ultra))$/.exec(text);
  if (accountPlan) return 'Planınız: ' + accountPlan[1];
  const buildGreeting = /^Hey ([^\r\n]+), what should we build today\?$/.exec(text);
  if (buildGreeting) return 'Merhaba ' + buildGreeting[1] + ', bugün ne geliştirelim?';
  const resumeGreeting = /^Welcome back, ([^\r\n]+)\. Where should we pick up\?$/.exec(text);
  if (resumeGreeting) return 'Tekrar hoş geldiniz, ' + resumeGreeting[1] + '. Nereden devam edelim?';
  const nextGreeting = /^Good to see you, ([^\r\n]+)\. What's next\?$/.exec(text);
  if (nextGreeting) return 'Sizi görmek güzel, ' + nextGreeting[1] + '. Sırada ne var?';
  const modelGroup = /^Models within this group: (.+)$/.exec(text);
  if (modelGroup) return 'Bu gruptaki modeller: ' + modelGroup[1];
  const shortGreeting = /^(Hi |Hello, |Welcome back, |Good to see you, )([^\r\n]+)\.$/.exec(text);
  if (shortGreeting) return ({'Hi ':'Merhaba ', 'Hello, ':'Merhaba ', 'Welcome back, ':'Tekrar hoş geldiniz, ', 'Good to see you, ':'Sizi görmek güzel, '}[shortGreeting[1]]) + shortGreeting[2] + '.';
  const useVoice = /^Use (Fola|Arlo|Cleo|Finn|Gero|Lora|Neno|Olin|Tari)$/.exec(text);
  if (useVoice) return useVoice[1] + ' Sesini Kullan';
  const greeting = /^Hi ([^\r\n]+), what can we get done today\?$/.exec(text);
  if (greeting) return 'Merhaba ' + greeting[1] + ', bugün neler yapalım?';
  const connectorCount = /^(\d+) on( for this conversation)?$/.exec(text);
  if (connectorCount) return connectorCount[2] ? 'Bu konuşmada ' + connectorCount[1] + ' etkin' : connectorCount[1] + ' etkin';
  const toolCount = /^(\d+) tools?$/.exec(text);
  if (toolCount) return toolCount[1] + ' araç';
  const deleteMcp = /^Are you sure you want to delete (.+)\? This will remove it from your MCP configuration\.$/.exec(text);
  if (deleteMcp) return deleteMcp[1] + ' adlı sunucuyu silmek istediğinizden emin misiniz? Bu işlem sunucuyu MCP yapılandırmanızdan kaldırır.';
  const uriError = /^Uri: ("[^"\r\n]+")[:] unknown uri scheme \(error ID: ([A-Za-z0-9-]+)\)$/.exec(text);
  if (uriError) return 'URI: ' + uriError[1] + ': bilinmeyen URI şeması (hata kimliği: ' + uriError[2] + ')';
  const projectCount = /^(\d+) projects?$/.exec(text);
  if (projectCount) return projectCount[1] + ' proje';
  const remaining = /^(\d+(?:[.,]\d+)?)% left$/.exec(text);
  if (remaining) return '%' + remaining[1] + ' kaldı';
  // Translate known tool status templates, preserving their paths and queries verbatim.
  const toolLabels = { 'Running command': 'Komut çalıştırılıyor', 'Searching': 'Aranıyor', 'Generating image': 'Görsel oluşturuluyor' };
  if (Object.prototype.hasOwnProperty.call(toolLabels, text)) return toolLabels[text];
  let toolStatus = /^Finding files in (.+)$/.exec(text);
  if (toolStatus) return 'Dosyalar aranıyor: ' + toolStatus[1];
  toolStatus = /^Searching the web for ("(?:[^"\\]|\\.)*")$/.exec(text);
  if (toolStatus) return 'Web’de aranıyor: ' + toolStatus[1];
  toolStatus = /^Searching (.+) for ("(?:[^"\\]|\\.)*")$/.exec(text);
  if (toolStatus) return toolStatus[1] + ' içinde aranıyor: ' + toolStatus[2];
  const versionLabel = /^Version (\d+\.\d+\.\d+)$/.exec(text);
  if (versionLabel) return 'Sürüm ' + versionLabel[1];
  const ultraQuota = /^Your plan's baseline quota will refresh on (.+?)\. You can upgrade to a Google AI Ultra plan to receive higher rate limits\.(?: See plans\.)?$/.exec(text);
  if (ultraQuota) return 'Planınızın temel kotası ' + ultraQuota[1] + ' tarihinde yenilenecek. Daha yüksek kullanım limitleri için Google AI Ultra planına geçebilirsiniz.' + (text.endsWith('See plans.') ? ' Planları Görüntüle.' : '');
  const feedbackAccount = /^Send feedback as (.+@[^ ]+)$/.exec(text);
  if (feedbackAccount) return feedbackAccount[1] + ' Hesabıyla Geri Bildirim Gönder';
  const enabledTools = /^(\d+) tools? enabled$/.exec(text);
  if (enabledTools) return enabledTools[1] + ' Araç Etkin';
  const seeMore = /^(\+\s*)?See (\d+) more$/.exec(text);
  if (seeMore) return (seeMore[1] || '') + seeMore[2] + ' Tane Daha Göster';
  const workedDuration = /^Worked for (\d+h(?: \d+m)?|\d+m(?: \d+s)?)$/.exec(text);
  if (workedDuration) return workedDuration[1].replace(/[hms]/g, unit => ({h:' saat',m:' dakika',s:' saniye'}[unit])) + ' çalıştı';
  const ago = /^(\d+)(s|m|h|d) ago$/.exec(text);
  if (ago) return ago[1] + ' ' + ({s:'Saniye',m:'Dakika',h:'Saat',d:'Gün'}[ago[2]]) + ' Önce';
  const seeAll = /^See all \((\d+)\)$/.exec(text);
  if (seeAll) return 'Tümünü Gör (' + seeAll[1] + ')';
  const moreLines = /^(\+?\d+) more lines$/.exec(text);
  if (moreLines) return moreLines[1] + ' Satır Daha';
  const agentEdits = /^(.+) \(all agent edits\)$/.exec(text);
  if (agentEdits) return agentEdits[1] + ' (Tüm Ajan Düzenlemeleri)';
  const runningTasks = /^(\d+) tasks? running$/.exec(text);
  if (runningTasks) return runningTasks[1] + ' Görev Çalışıyor';
  const completedTask = /^(.+) finished$/.exec(text);
  if (completedTask) return completedTask[1] + ' Tamamlandı';
  const questionCount = /^(\d+) questions?$/.exec(text);
  if (questionCount) return questionCount[1] + ' Soru';
  const asked = /^Asked (\d+) questions?$/.exec(text);
  if (asked) return asked[1] + ' Soru Soruldu';
  const asking = /^Asking (\d+) questions?$/.exec(text);
  if (asking) return asking[1] + ' Soru Soruluyor';
  if (text.startsWith('(Recommended) ')) return '(Önerilen) ' + text.slice('(Recommended) '.length);
  const worked = /^Worked for (\d+)s$/.exec(text);
  if (worked) return worked[1] + ' saniye çalıştı';
  const toolExit = /^Exited with code (-?\d+)(\.)?$/.exec(text);
  if (toolExit) return 'Çıkış kodu: ' + toolExit[1] + (toolExit[2] || '');
  const startedSubagents = /^Started (\d+) subagents?$/.exec(text);
  if (startedSubagents) return startedSubagents[1] + ' alt ajan başlatıldı';
  const toolActivities = {
    'explored': 'İnceleme yapıldı',
    'explored file': 'Dosya incelendi',
    'explored files': 'Dosyalar incelendi',
    'explored artifact': 'Çıktı incelendi',
    'explored artifacts': 'Çıktılar incelendi',
    'ran command': 'Komut çalıştırıldı',
    'ran commands': 'Komutlar çalıştırıldı',
    'edited file': 'Dosya düzenlendi',
    'edited files': 'Dosyalar düzenlendi',
    'edited artifact': 'Çıktı düzenlendi',
    'edited artifacts': 'Çıktılar düzenlendi'
  };
  const completedParts = text.toLowerCase().split(', ');
  if (completedParts.every(part => Object.prototype.hasOwnProperty.call(toolActivities, part))) {
    return completedParts.map((part, index) => {
      const label = toolActivities[part];
      return index === 0 ? label : label[0].toLocaleLowerCase('tr') + label.slice(1);
    }).join(', ');
  }
  const activityParts = text.split(', ');
  const activities = { 'Exploring file': 'Dosya inceleniyor', 'Exploring files': 'Dosyalar inceleniyor', 'running commands': 'komutlar çalıştırılıyor', 'editing file': 'dosya düzenleniyor', 'editing files': 'dosyalar düzenleniyor' };
  if (activityParts.length && activityParts.every(part => Object.prototype.hasOwnProperty.call(activities, part))) return activityParts.map(part => activities[part]).join(', ');
  const explored = /^Explored (\d+ files?(?:, \d+ tasks?)?)(?:, ran (\d+) commands?)?$/.exec(text);
  if (explored) return explored[1].replace(/files?/g, 'dosya').replace(/tasks?/g, 'görev') + ' incelendi' + (explored[2] ? ', ' + explored[2] + ' komut çalıştırıldı' : '');
  const runningCommands = /^Running (\d+) commands?$/.exec(text);
  if (runningCommands) return runningCommands[1] + ' komut çalıştırılıyor';
  const ranCommands = /^Ran (\d+) commands?$/.exec(text);
  if (ranCommands) return ranCommands[1] + ' komut çalıştırıldı';
  const commandAction = /^(Ran|Run|Canceled) ((?:python|node|npm|git|powershell|pwsh|Get-ChildItem|Get-Content|Select-String) .+)$/.exec(text);
  if (commandAction) return ({ Ran: 'Çalıştırıldı: ', Run: 'Çalıştır: ', Canceled: 'İptal edildi: ' }[commandAction[1]]) + commandAction[2];
  const taskAction = /^(Checked|Killed) task (.+)$/.exec(text);
  if (taskAction) return (taskAction[1] === 'Checked' ? 'Görev kontrol edildi: ' : 'Görev sonlandırıldı: ') + taskAction[2];
  const analyzed = /^Analyzed (.+)$/.exec(text);
  if (analyzed) return 'İncelendi: ' + analyzed[1];
  const retry = /^Model unavailable, retrying in (\d+)s \(attempt (\d+)\/(\d+)\)(\.\.\.|…)$/.exec(text);
  if (retry) return 'Model kullanılamıyor; ' + retry[1] + ' saniye sonra yeniden denenecek (deneme ' + retry[2] + '/' + retry[3] + ')' + retry[4];
  const thought = /^Thought for (\d+(?:\.\d+)?)s$/.exec(text);
  if (thought) return thought[1] + ' saniye düşündü';
  const updatedTime = /^Updated (\d{1,2}:\d{2})$/.exec(text);
  if (updatedTime) return 'Güncellendi: ' + updatedTime[1];
  const consentPrefix = /^Yes, I agree to help improve Antigravity by allowing Google to collect and use my\s+Interactions data, subject to the(?=\s|$)/;
  if (consentPrefix.test(text)) return text.replace(consentPrefix, 'Evet, Google’ın etkileşim verilerimi aşağıdaki koşullara tabi olarak toplamasına ve kullanmasına izin vererek Antigravity’nin geliştirilmesine katkıda bulunmayı kabul ediyorum:');

  const updated = /^Updated (\d{1,2} [A-Za-zÇçĞğİıÖöŞşÜü.]+, \d{1,2}:\d{2})$/.exec(text);
  if (updated) return 'Güncellendi: ' + updated[1];
  const baselineQuota = /^Your plan's baseline quota will refresh on (.+?)\.(?: To continue using this model now, enable AI Credit overages\.)?$/.exec(text);
  if (baselineQuota) return 'Planınızın temel kotası ' + baselineQuota[1] + ' tarihinde yenilenecek.' + (text.endsWith('enable AI Credit overages.') ? ' Bu modeli şimdi kullanmaya devam etmek için AI kredisiyle kota aşımını etkinleştirin.' : '');
  if (text === 'tokens (') return 'token (';
  const breakdown = /^Show (\d+) breakdowns?$/.exec(text);
  if (breakdown) return breakdown[1] + ' Ayrıntıyı Göster';
  const tokenBudget = /^([\d.,]+\s*\/\s*[\d.,]+) tokens (\([\d.,]+%\))$/.exec(text);
  if (tokenBudget) return tokenBudget[1] + ' token ' + tokenBudget[2];
  const changedFiles = /^(\d+) files? changed$/.exec(text);
  if (changedFiles) return changedFiles[1] + ' Dosya Değiştirildi';
  const readAll = /^Mark all (\d+) conversations as read$/.exec(text);
  if (readAll) return readAll[1] + ' Konuşmanın Tümünü Okundu Olarak İşaretle';
  const credits = /^Available AI credits:\s*([\d.,]+(?:\s?[KMB])?)$/i.exec(text);
  if (credits) return 'Kullanılabilir AI kredisi: ' + credits[1];
  if (text === 'tokens)') return 'token)';
  function duration(value) {
    if (!/^(?:\d+\s*(?:days?|hours?|minutes?|seconds?|d|h|m|s)(?:,?\s*|$))+$/.test(value)) return null;
    return value.replace(/(\d+)\s*(days?|hours?|minutes?|seconds?|d|h|m|s)\b/g,
      (_, n, unit) => n + ' ' + ({ d: 'gün', h: 'saat', m: 'dakika', s: 'saniye' }[unit[0]]));
  }
  let match = /^Resets in (.+)$/.exec(text);
  if (match) { const time = duration(match[1]); return time ? time + ' sonra yenilenir' : text; }
  match = /^You have hit your weekly limit, the 5-hour limit does not currently apply\. Your weekly limit will fully refresh in (.+)\.$/.exec(text);
  if (match) { const time = duration(match[1]); return time ? 'Haftalık limitinize ulaştınız; beş saatlik limit şu anda geçerli değil. Haftalık limitiniz ' + time + ' sonra tamamen yenilenir.' : text; }
  match = /^(Claude (?:Sonnet|Opus) [\d.]+|GPT-OSS \d+B) \((Thinking|Medium|High|Low)\)$/.exec(text);
  if (match) return match[1] + ' (' + ({ Thinking: 'Düşünme', Medium: 'Orta', High: 'Yüksek', Low: 'Düşük' }[match[2]]) + ')';
  match = /^You have used some of your (weekly|5-hour) limit, it will fully refresh in (.+)\.$/.exec(text);
  if (match) {
    const time = duration(match[2]);
    return time ? (match[1] === 'weekly' ? 'Haftalık' : 'Beş saatlik') + ' limitinizin bir kısmını kullandınız. Limit ' + time + ' sonra tamamen yenilenir.' : text;
  }
  match = /^You have hit your 5-hour limit, so the weekly limit does not currently apply\. Your 5-hour limit will refresh in (.+)\.$/.exec(text);
  if (match) { const time = duration(match[1]); return time ? 'Beş saatlik limitinize ulaştınız; haftalık limit şu anda geçerli değil. Beş saatlik limitiniz ' + time + ' sonra yenilenir.' : text; }
  match = /^You have hit your (weekly|5-hour) limit, it (?:will refresh|refreshes) in (.+)\. If on a supported paid plan, you can use AI credits in the interim( or upgrade to a higher tier)?\.$/.exec(text);
  if (match) {
    const time = duration(match[2]);
    return time ? (match[1] === 'weekly' ? 'Haftalık' : 'Beş saatlik') + ' limitinize ulaştınız. Limit ' + time + ' sonra yenilenir. Desteklenen ücretli bir plandaysanız bu sırada AI kredilerini kullanabilirsiniz' + (match[3] ? ' veya daha yüksek bir plana geçebilirsiniz.' : '.') : text;
  }
  match = /^(\(?[\d.,]+) tokens(\)?)$/.exec(text);
  if (match) return match[1] + ' token' + match[2];
  const queuedMessages = /^Message queued\.(?: (\d+) messages in queue\.)? Actions available: Send Now, Edit, Delete\.$/.exec(text);
  if (queuedMessages) return 'Mesaj kuyruğa alındı.' + (queuedMessages[1] ? ' Kuyrukta ' + queuedMessages[1] + ' mesaj var.' : '') + ' Kullanılabilir eylemler: Şimdi Gönder, Düzenle, Sil.';
  if (text === 'Agent finished. Queued messages send after background work finishes.') return 'Ajan tamamladı. Kuyruktaki mesajlar arka plan çalışması bittikten sonra gönderilir.';
  const attachmentCount = /^(\d+) attachment\(s\)$/.exec(text);
  if (attachmentCount) return attachmentCount[1] + ' ek';
  const attachments = /^(\d+) attachments?$/.exec(text);
  if (attachments) return attachments[1] + ' ek';
  const replies = /^(\d+) repl(?:y|ies)$/.exec(text);
  if (replies) return replies[1] + ' yanıt';
  const sendAll = /^Send all \((\d+)\)$/.exec(text);
  if (sendAll) return 'Tümünü gönder (' + sendAll[1] + ')';
  if (text === 'Thinking...' || text === 'Thinking…') return 'Düşünüyor...';
  const moreCount = /^(\d+) more$/.exec(text);
  if (moreCount) return moreCount[1] + ' tane daha';
  const andMore = /^and (\d+) more$/.exec(text);
  if (andMore) return 've ' + andMore[1] + ' tane daha';
  const fileAction = /^(Edited|Created|Deleted|Added|Removed) (\d+) files?$/.exec(text);
  if (fileAction) return fileAction[2] + ' dosya ' + ({ Edited: 'düzenlendi', Created: 'oluşturuldu', Deleted: 'silindi', Added: 'eklendi', Removed: 'kaldırıldı' }[fileAction[1]]);
  const countable = /^(\d+) (files?|results?|matches?|tabs?|windows?|conversations?|messages?|agents?|tasks?|changes?|comments?|members?|lines?|characters?|words?|projects?|items?|rows?|selected|results? found)$/.exec(text);
  if (countable) {
    const unit = {
      'file': 'dosya', 'files': 'dosya', 'result': 'sonuç', 'results': 'sonuç', 'match': 'eşleşme', 'matches': 'eşleşme',
      'tab': 'sekme', 'tabs': 'sekme', 'window': 'pencere', 'windows': 'pencere', 'conversation': 'konuşma', 'conversations': 'konuşma',
      'message': 'mesaj', 'messages': 'mesaj', 'agent': 'ajan', 'agents': 'ajan', 'task': 'görev', 'tasks': 'görev',
      'change': 'değişiklik', 'changes': 'değişiklik', 'comment': 'yorum', 'comments': 'yorum', 'member': 'üye', 'members': 'üye',
      'line': 'satır', 'lines': 'satır', 'character': 'karakter', 'characters': 'karakter', 'word': 'sözcük', 'words': 'sözcük',
      'project': 'proje', 'projects': 'proje', 'item': 'öğe', 'items': 'öğe', 'row': 'satır', 'rows': 'satır',
      'selected': 'seçildi', 'result found': 'sonuç bulundu', 'results found': 'sonuç bulundu'
    }[countable[2]];
    if (unit) return countable[1] + ' ' + unit;
  }
  const longAgo = /^(\d+) (seconds?|minutes?|hours?|days?) ago$/.exec(text);
  if (longAgo) return longAgo[1] + ' ' + ({ second: 'saniye', seconds: 'saniye', minute: 'dakika', minutes: 'dakika', hour: 'saat', hours: 'saat', day: 'gün', days: 'gün' }[longAgo[2]]) + ' önce';
  return text;
}
module.exports = { translateDynamic };
