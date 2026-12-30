// Переводы интерфейса. Ключ — русская фраза; порядок столбцов: en | es | de | fr | pt | zh. {} — подставляемое значение.
(() => {
const T = `
Отпустите файл .dem, чтобы открыть|Drop a .dem file to open|Suelta un archivo .dem para abrirlo|.dem-Datei zum Öffnen ablegen|Déposez un fichier .dem pour l’ouvrir|Solte um arquivo .dem para abrir|松开 .dem 文件即可打开
К списку матчей|Back to matches|A la lista de partidas|Zur Matchliste|Liste des matchs|Lista de partidas|比赛列表
← К списку матчей|← Back to matches|← A la lista de partidas|← Zur Matchliste|← Liste des matchs|← Lista de partidas|← 比赛列表
Вход не выполнен|Not signed in|Sesión no iniciada|Nicht angemeldet|Non connecté|Não conectado|未登录
Версия {} · {}|Version {} · {}|Versión {} · {}|Version {} · {}|Version {} · {}|Versão {} · {}|版本 {} · {}
Вы|You|Tú|Du|Vous|Você|你
Друзья и отправка моментов|Friends and clip sharing|Amigos y envío de clips|Freunde und Clips senden|Amis et envoi de clips|Amigos e envio de clipes|好友与分享
Друзья|Friends|Amigos|Freunde|Amis|Amigos|好友
Горячие клавиши и окно|Hotkeys and window|Atajos y ventana|Tastenkürzel und Fenster|Raccourcis et fenêtre|Atalhos e janela|快捷键与窗口
Клавиши|Keys|Teclas|Tasten|Touches|Teclas|按键
Свернуть|Minimize|Minimizar|Minimieren|Réduire|Minimizar|最小化
Развернуть|Maximize|Maximizar|Maximieren|Agrandir|Maximizar|最大化
Закрыть|Close|Cerrar|Schließen|Fermer|Fechar|关闭
📊 Профиль и статистика|📊 Profile and stats|📊 Perfil y estadísticas|📊 Profil und Statistik|📊 Profil et statistiques|📊 Perfil e estatísticas|📊 个人资料与数据
👥 Друзья и чат|👥 Friends and chat|👥 Amigos y chat|👥 Freunde und Chat|👥 Amis et chat|👥 Amigos e chat|👥 好友与聊天
🎬 Моменты друзей|🎬 Friends’ clips|🎬 Clips de amigos|🎬 Clips von Freunden|🎬 Clips des amis|🎬 Clipes de amigos|🎬 好友片段
📁 Мои клипы|📁 My clips|📁 Mis clips|📁 Meine Clips|📁 Mes clips|📁 Meus clipes|📁 我的片段
⚙ Настройки|⚙ Settings|⚙ Ajustes|⚙ Einstellungen|⚙ Paramètres|⚙ Configurações|⚙ 设置
⟳ Проверить обновления|⟳ Check for updates|⟳ Buscar actualizaciones|⟳ Nach Updates suchen|⟳ Rechercher des mises à jour|⟳ Verificar atualizações|⟳ 检查更新
⏏ Выйти из аккаунта|⏏ Sign out|⏏ Cerrar sesión|⏏ Abmelden|⏏ Se déconnecter|⏏ Sair da conta|⏏ 退出登录
Обновить|Update|Actualizar|Aktualisieren|Mettre à jour|Atualizar|更新
Позже|Later|Más tarde|Später|Plus tard|Depois|稍后
Ваши матчи|Your matches|Tus partidas|Deine Matches|Vos matchs|Suas partidas|你的比赛
Выйти|Sign out|Salir|Abmelden|Déconnexion|Sair|退出
Войдите в Steam, и здесь появится история ваших матчей CS2. Демки скачиваются без запуска игры.|Sign in to Steam to see your CS2 match history. Demos download without starting the game.|Inicia sesión en Steam para ver tu historial de CS2. Las demos se descargan sin abrir el juego.|Melde dich bei Steam an, um deine CS2-Matches zu sehen. Demos werden ohne Spielstart geladen.|Connectez-vous à Steam pour voir vos matchs CS2. Les démos se téléchargent sans lancer le jeu.|Entre na Steam para ver seu histórico do CS2. As demos são baixadas sem abrir o jogo.|登录 Steam 查看 CS2 比赛记录，无需启动游戏即可下载录像。
Войти через QR-код|Sign in with QR code|Entrar con código QR|Mit QR-Code anmelden|Connexion par QR code|Entrar com QR code|扫码登录
Нет нужного матча? Откройте демку с компьютера или перетащите файл в окно.|Match missing? Open a demo from your computer or drag it into the window.|¿Falta una partida? Abre una demo de tu equipo o arrástrala a la ventana.|Match fehlt? Öffne eine Demo vom PC oder ziehe sie ins Fenster.|Match manquant ? Ouvrez une démo ou glissez-la dans la fenêtre.|Falta uma partida? Abra uma demo do computador ou arraste para a janela.|找不到比赛？从电脑打开录像或拖入窗口。
Открыть файл .dem…|Open .dem file…|Abrir archivo .dem…|.dem-Datei öffnen…|Ouvrir un fichier .dem…|Abrir arquivo .dem…|打开 .dem 文件…
Чьи моменты вырезать?|Whose moments to cut?|¿De quién cortar momentos?|Wessen Momente schneiden?|Les moments de qui ?|Cortar momentos de quem?|剪辑谁的精彩时刻？
← К выбору игрока|← Back to players|← Elegir jugador|← Spielerauswahl|← Choix du joueur|← Escolher jogador|← 选择玩家
Выбрать все|Select all|Seleccionar todo|Alle auswählen|Tout sélectionner|Selecionar tudo|全选
Снять выбор|Clear selection|Quitar selección|Auswahl aufheben|Désélectionner|Limpar seleção|取消选择
Запустить игру|Launch game|Abrir juego|Spiel starten|Lancer le jeu|Abrir jogo|启动游戏
Начать запись|Start recording|Grabar|Aufnahme starten|Enregistrer|Gravar|开始录制
↻ Перезапустить демо|↻ Restart demo|↻ Reiniciar demo|↻ Demo neu starten|↻ Relancer la démo|↻ Reiniciar demo|↻ 重新载入录像
▶ Предпросмотр выбранного|▶ Preview selected|▶ Previsualizar selección|▶ Auswahl ansehen|▶ Aperçu de la sélection|▶ Pré-visualizar seleção|▶ 预览所选
Открыть папку с клипами|Open clips folder|Abrir carpeta de clips|Clip-Ordner öffnen|Ouvrir le dossier des clips|Abrir pasta de clipes|打开片段文件夹
Видео|Video|Vídeo|Video|Vidéo|Vídeo|视频
Режим игры|Game mode|Modo de pantalla|Spielmodus|Mode d’affichage|Modo de tela|显示模式
Полный экран без рамок|Borderless fullscreen|Pantalla completa sin bordes|Randloser Vollbildmodus|Plein écran sans bordure|Tela cheia sem bordas|无边框全屏
Окно выбранного размера|Window of chosen size|Ventana del tamaño elegido|Fenster in gewählter Größe|Fenêtre à la taille choisie|Janela no tamanho escolhido|指定大小窗口
Формат экрана|Aspect ratio|Formato de pantalla|Seitenverhältnis|Format d’écran|Proporção|屏幕比例
Разрешение игры и видео|Game and video resolution|Resolución de juego y vídeo|Spiel- und Videoauflösung|Résolution jeu et vidéo|Resolução do jogo e vídeo|游戏与视频分辨率
Разрешение видео (игра на весь экран)|Video resolution (fullscreen game)|Resolución de vídeo (pantalla completa)|Videoauflösung (Vollbild)|Résolution vidéo (plein écran)|Resolução do vídeo (tela cheia)|视频分辨率（全屏）
например 1920×1080|e.g. 1920×1080|p. ej. 1920×1080|z. B. 1920×1080|ex. 1920×1080|ex. 1920×1080|例如 1920×1080
Выходное разрешение видео|Output video resolution|Resolución de salida|Ausgabeauflösung|Résolution de sortie|Resolução de saída|输出分辨率
Частота кадров|Frame rate|Fotogramas por segundo|Bildrate|Images par seconde|Taxa de quadros|帧率
Качество видео|Video quality|Calidad de vídeo|Videoqualität|Qualité vidéo|Qualidade do vídeo|画质
Низкое|Low|Baja|Niedrig|Basse|Baixa|低
Среднее|Medium|Media|Mittel|Moyenne|Média|中
Высокое|High|Alta|Hoch|Élevée|Alta|高
Очень высокое|Very high|Muy alta|Sehr hoch|Très élevée|Muito alta|很高
Максимальное|Maximum|Máxima|Maximal|Maximale|Máxima|最高
Кодек|Codec|Códec|Codec|Codec|Codec|编码
H.264 (открывается везде)|H.264 (plays everywhere)|H.264 (se abre en todo)|H.264 (überall abspielbar)|H.264 (lisible partout)|H.264 (abre em tudo)|H.264（通用）
HEVC (лучше картинка, не везде открывается)|HEVC (better picture, less compatible)|HEVC (mejor imagen, menos compatible)|HEVC (besseres Bild, weniger kompatibel)|HEVC (meilleure image, moins compatible)|HEVC (imagem melhor, menos compatível)|HEVC（画质更好，兼容性较低）
Моменты|Moments|Momentos|Momente|Moments|Momentos|片段
До события|Before event|Antes del evento|Vor dem Ereignis|Avant l’action|Antes do evento|事件前
После события|After event|Después del evento|Nach dem Ereignis|Après l’action|Depois do evento|事件后
Склеивать близкие моменты|Merge close moments|Unir momentos cercanos|Nahe Momente verbinden|Fusionner les moments proches|Unir momentos próximos|合并相近片段
Один клип из всех выбранных|One clip from all selected|Un clip con todo lo elegido|Ein Clip aus der Auswahl|Un seul clip de la sélection|Um clipe com tudo|所选合成一个片段
Вырезать паузы между убийствами|Cut gaps between kills|Cortar pausas entre bajas|Pausen zwischen Kills schneiden|Couper les temps morts|Cortar pausas entre abates|剪掉击杀间隔
Пауза считается от|A gap starts at|Pausa a partir de|Pause ab|Temps mort à partir de|Pausa a partir de|间隔起算
Звук и игра|Sound and game|Sonido y juego|Ton und Spiel|Son et jeu|Som e jogo|声音与游戏
Записывать звук только игры|Record game audio only|Grabar solo el audio del juego|Nur Spielton aufnehmen|Enregistrer le son du jeu seul|Gravar só o áudio do jogo|仅录制游戏声音
Сдвиг звука|Audio offset|Desfase de audio|Tonversatz|Décalage audio|Ajuste de áudio|音频偏移
Скрыть интерфейс игры|Hide game HUD|Ocultar interfaz|Spiel-HUD ausblenden|Masquer l’interface|Ocultar interface|隐藏游戏界面
Обводка игроков в игре|Player outlines in game|Contorno de jugadores|Spielerumrisse|Contour des joueurs|Contorno dos jogadores|玩家轮廓
← Назад|← Back|← Atrás|← Zurück|← Retour|← Voltar|← 返回
Настройки|Settings|Ajustes|Einstellungen|Paramètres|Configurações|设置
Язык|Language|Idioma|Sprache|Langue|Idioma|语言
Сворачивать в трей при закрытии|Minimize to tray on close|Minimizar a la bandeja al cerrar|Beim Schließen in den Infobereich|Réduire dans la zone de notification|Minimizar para a bandeja ao fechar|关闭时最小化到托盘
Уведомления о сообщениях и моментах|Notify about messages and clips|Avisos de mensajes y clips|Benachrichtigungen zu Nachrichten und Clips|Notifications de messages et clips|Notificar mensagens e clipes|消息与片段通知
Скачивать и разбирать новые матчи автоматически|Download and analyze new matches automatically|Descargar y analizar partidas nuevas|Neue Matches automatisch laden und auswerten|Télécharger et analyser les nouveaux matchs|Baixar e analisar novas partidas|自动下载并分析新比赛
Папка для клипов|Clips folder|Carpeta de clips|Clip-Ordner|Dossier des clips|Pasta de clipes|片段文件夹
Выбрать папку…|Choose folder…|Elegir carpeta…|Ordner wählen…|Choisir un dossier…|Escolher pasta…|选择文件夹…
По умолчанию|Default|Predeterminada|Standard|Par défaut|Padrão|默认
Удалять разобранные демки старше|Delete analyzed demos older than|Borrar demos analizadas de más de|Ausgewertete Demos löschen, älter als|Supprimer les démos analysées de plus de|Apagar demos analisadas com mais de|删除已分析且早于以下时间的录像
Не удалять|Never|No borrar|Nie|Jamais|Nunca|不删除
7 дней|7 days|7 días|7 Tage|7 jours|7 dias|7 天
14 дней|14 days|14 días|14 Tage|14 jours|14 dias|14 天
30 дней|30 days|30 días|30 Tage|30 jours|30 dias|30 天
90 дней|90 days|90 días|90 Tage|90 jours|90 dias|90 天
Лимит места для клипов|Clip storage limit|Límite de espacio para clips|Speicherlimit für Clips|Limite d’espace des clips|Limite de espaço dos clipes|片段空间上限
Без лимита|No limit|Sin límite|Kein Limit|Sans limite|Sem limite|无限制
5 ГБ|5 GB|5 GB|5 GB|5 Go|5 GB|5 GB
10 ГБ|10 GB|10 GB|10 GB|10 Go|10 GB|10 GB
20 ГБ|20 GB|20 GB|20 GB|20 Go|20 GB|20 GB
50 ГБ|50 GB|50 GB|50 GB|50 Go|50 GB|50 GB
Сверх лимита самые старые клипы переносятся в корзину. Демки удаляются насовсем, статистика по ним остаётся.|Over the limit, the oldest clips go to the Recycle Bin. Demos are deleted permanently; their stats stay.|Al superar el límite, los clips más antiguos van a la papelera. Las demos se borran; sus estadísticas se conservan.|Über dem Limit wandern die ältesten Clips in den Papierkorb. Demos werden endgültig gelöscht, die Statistik bleibt.|Au-delà de la limite, les plus vieux clips vont à la corbeille. Les démos sont supprimées, leurs statistiques restent.|Acima do limite, os clipes mais antigos vão para a lixeira. As demos são apagadas; as estatísticas ficam.|超出上限时，最旧的片段移入回收站。录像会被永久删除，统计数据保留。
Окно программы поверх всех окон, пока открыта игра|Keep app on top while the game is open|Ventana siempre visible con el juego abierto|App im Vordergrund, solange das Spiel läuft|Garder l’app au premier plan pendant le jeu|Manter o app no topo com o jogo aberto|游戏运行时置顶
Показать или скрыть окно|Show or hide window|Mostrar u ocultar ventana|Fenster ein-/ausblenden|Afficher ou masquer la fenêtre|Mostrar ou ocultar janela|显示或隐藏窗口
Остановить запись или предпросмотр|Stop recording or preview|Detener grabación o vista previa|Aufnahme oder Vorschau stoppen|Arrêter l’enregistrement ou l’aperçu|Parar gravação ou prévia|停止录制或预览
нажмите сочетание|press a shortcut|pulsa un atajo|Tastenkombination drücken|appuyez sur un raccourci|pressione um atalho|按下组合键
Щёлкните по полю и нажмите новое сочетание: минимум два из Ctrl, Alt, Shift и клавиша (буква, цифра, F1–F24). Так оно не пересекается ни с игрой, ни с Windows. Окно сворачивается само на время записи и предпросмотра.|Click a field and press a new shortcut: at least two of Ctrl, Alt, Shift plus a key (letter, digit, F1–F24). The window minimizes itself during recording and preview.|Haz clic y pulsa un atajo: al menos dos de Ctrl, Alt, Shift y una tecla. La ventana se minimiza al grabar y previsualizar.|Feld anklicken und Kombination drücken: mindestens zwei von Strg, Alt, Shift plus Taste. Das Fenster minimiert sich bei Aufnahme und Vorschau.|Cliquez puis tapez un raccourci : au moins deux parmi Ctrl, Alt, Maj et une touche. La fenêtre se réduit pendant l’enregistrement et l’aperçu.|Clique no campo e pressione um atalho: ao menos dois de Ctrl, Alt, Shift e uma tecla. A janela se minimiza ao gravar e pré-visualizar.|点击输入框并按下组合键：Ctrl、Alt、Shift 中至少两个加一个按键。录制和预览时窗口自动最小化。
Переподключить|Reconnect|Reconectar|Neu verbinden|Reconnecter|Reconectar|重新连接
Журнал|Log|Registro|Protokoll|Journal|Registro|日志
Загружать моменты автоматически|Download clips automatically|Descargar clips automáticamente|Clips automatisch laden|Télécharger les clips automatiquement|Baixar clipes automaticamente|自动下载片段
Качество принятых|Received quality|Calidad recibida|Empfangsqualität|Qualité reçue|Qualidade recebida|接收画质
Оригинал|Original|Original|Original|Original|Original|原画
1080p, 60 к/с (до 15 МБ за 10 с)|1080p, 60 fps (up to 15 MB per 10 s)|1080p, 60 fps (hasta 15 MB por 10 s)|1080p, 60 fps (bis 15 MB je 10 s)|1080p, 60 i/s (max 15 Mo / 10 s)|1080p, 60 fps (até 15 MB por 10 s)|1080p 60帧（每10秒最多15MB）
720p, 60 к/с (до 8 МБ за 10 с)|720p, 60 fps (up to 8 MB per 10 s)|720p, 60 fps (hasta 8 MB por 10 s)|720p, 60 fps (bis 8 MB je 10 s)|720p, 60 i/s (max 8 Mo / 10 s)|720p, 60 fps (até 8 MB por 10 s)|720p 60帧（每10秒最多8MB）
480p, 30 к/с (до 3 МБ за 10 с)|480p, 30 fps (up to 3 MB per 10 s)|480p, 30 fps (hasta 3 MB por 10 s)|480p, 30 fps (bis 3 MB je 10 s)|480p, 30 i/s (max 3 Mo / 10 s)|480p, 30 fps (até 3 MB por 10 s)|480p 30帧（每10秒最多3MB）
Поиск друга|Search friends|Buscar amigo|Freund suchen|Chercher un ami|Buscar amigo|搜索好友
Выберите друга слева|Pick a friend on the left|Elige un amigo a la izquierda|Wähle links einen Freund|Choisissez un ami à gauche|Escolha um amigo à esquerda|从左侧选择好友
🎬 Момент|🎬 Clip|🎬 Clip|🎬 Clip|🎬 Clip|🎬 Clipe|🎬 片段
Сообщение|Message|Mensaje|Nachricht|Message|Mensagem|消息
Отправить|Send|Enviar|Senden|Envoyer|Enviar|发送
Отправляю…|Sending…|Enviando…|Wird gesendet…|Envoi…|Enviando…|发送中…
Профиль|Profile|Perfil|Profil|Profil|Perfil|个人资料
Последние 5|Last 5|Últimas 5|Letzte 5|5 derniers|Últimas 5|最近5场
Последние 10|Last 10|Últimas 10|Letzte 10|10 derniers|Últimas 10|最近10场
Последние 20|Last 20|Últimas 20|Letzte 20|20 derniers|Últimas 20|最近20场
Последние 30|Last 30|Últimas 30|Letzte 30|30 derniers|Últimas 30|最近30场
Все матчи|All matches|Todas las partidas|Alle Matches|Tous les matchs|Todas as partidas|全部比赛
Подробно по демкам|Detailed (demos)|Detalle (demos)|Details (Demos)|Détails (démos)|Detalhes (demos)|详细（录像）
Общая статистика|Overall stats|Estadísticas generales|Gesamtstatistik|Statistiques globales|Estatísticas gerais|总体数据
Все карты|All maps|Todos los mapas|Alle Karten|Toutes les cartes|Todos os mapas|全部地图
Моменты друзей|Friends’ clips|Clips de amigos|Clips von Freunden|Clips des amis|Clipes de amigos|好友片段
Мои клипы|My clips|Mis clips|Meine Clips|Mes clips|Meus clipes|我的片段
От друзей|From friends|De amigos|Von Freunden|Des amis|De amigos|来自好友
Мои|Mine|Míos|Meine|Les miens|Meus|我的
Убийство|Kill|Baja|Kill|Élimination|Abate|击杀
Смерть|Death|Muerte|Tod|Mort|Morte|死亡
Граната|Grenade|Granada|Granate|Grenade|Granada|投掷物
Хайлайт|Highlight|Destacado|Highlight|Action d’éclat|Destaque|精彩
Ошибка|Mistake|Error|Fehler|Erreur|Erro|失误
Все|All|Todo|Alle|Tout|Tudo|全部
Убийства|Kills|Bajas|Kills|Éliminations|Abates|击杀
Смерти|Deaths|Muertes|Tode|Morts|Mortes|死亡
Гранаты|Grenades|Granadas|Granaten|Grenades|Granadas|投掷物
Хайлайты|Highlights|Destacados|Highlights|Actions d’éclat|Destaques|精彩时刻
Ошибки|Mistakes|Errores|Fehler|Erreurs|Erros|失误
Ваша команда|Your team|Tu equipo|Dein Team|Votre équipe|Seu time|你的队伍
Соперники|Opponents|Rivales|Gegner|Adversaires|Adversários|对手
Начинали за T|Started as T|Empezaron como T|Als T gestartet|Ont débuté en T|Começaram de TR|先手T
Начинали за CT|Started as CT|Empezaron como CT|Als CT gestartet|Ont débuté en CT|Começaram de CT|先手CT
Карта неизвестна|Unknown map|Mapa desconocido|Unbekannte Karte|Carte inconnue|Mapa desconhecido|未知地图
ПОБЕДА|WIN|VICTORIA|SIEG|VICTOIRE|VITÓRIA|胜利
ПОРАЖЕНИЕ|LOSS|DERROTA|NIEDERLAGE|DÉFAITE|DERROTA|失败
НИЧЬЯ|DRAW|EMPATE|UNENTSCHIEDEN|ÉGALITÉ|EMPATE|平局
1-я половина|1st half|1.ª mitad|1. Halbzeit|1re mi-temps|1º tempo|上半场
2-я половина|2nd half|2.ª mitad|2. Halbzeit|2e mi-temps|2º tempo|下半场
2-я половина и овертайм|2nd half and overtime|2.ª mitad y prórroga|2. Halbzeit und Verlängerung|2e mi-temps et prolongation|2º tempo e prorrogação|下半场与加时
(вы за {})|(you: {})|(tú: {})|(du: {})|(vous : {})|(você: {})|（你方：{}）
слева начинали за T|left side started as T|a la izquierda, inicio T|links als T gestartet|à gauche, départ en T|à esquerda começaram de TR|左侧先手T
Читаем демку… Обычно это занимает до минуты.|Reading demo… usually under a minute.|Leyendo la demo… suele tardar menos de un minuto.|Demo wird gelesen… meist unter einer Minute.|Lecture de la démo… moins d’une minute.|Lendo a demo… menos de um minuto.|正在读取录像…通常不到一分钟。
Не удалось прочитать файл: {}|Could not read the file: {}|No se pudo leer el archivo: {}|Datei nicht lesbar: {}|Fichier illisible : {}|Não foi possível ler o arquivo: {}|无法读取文件：{}
Загружаем профили Steam…|Loading Steam profiles…|Cargando perfiles de Steam…|Steam-Profile werden geladen…|Chargement des profils Steam…|Carregando perfis da Steam…|正在加载 Steam 资料…
Профили Steam: {} из {} загружены|Steam profiles loaded: {} of {}|Perfiles de Steam: {} de {}|Steam-Profile: {} von {}|Profils Steam : {} sur {}|Perfis da Steam: {} de {}|已加载 Steam 资料：{}/{}
Раунд {}|Round {}|Ronda {}|Runde {}|Manche {}|Rodada {}|第{}回合
раунд {}|round {}|ronda {}|Runde {}|manche {}|rodada {}|第{}回合
▶ Просмотр|▶ View|▶ Ver|▶ Ansehen|▶ Voir|▶ Ver|▶ 查看
Показать момент в игре|Show moment in game|Ver en el juego|Im Spiel zeigen|Voir en jeu|Ver no jogo|在游戏中查看
■ Остановить предпросмотр|■ Stop preview|■ Detener vista previa|■ Vorschau stoppen|■ Arrêter l’aperçu|■ Parar prévia|■ 停止预览
Для предпросмотра сначала нажмите «Запустить игру» и дождитесь загрузки демки.|To preview, first press “Launch game” and wait for the demo.|Para previsualizar, abre el juego y espera la demo.|Für die Vorschau zuerst „Spiel starten“ und auf die Demo warten.|Pour l’aperçu, lancez le jeu et attendez la démo.|Para pré-visualizar, abra o jogo e aguarde a demo.|预览前请先启动游戏并等待录像载入。
Идёт запись: предпросмотр недоступен.|Recording: preview unavailable.|Grabando: vista previa no disponible.|Aufnahme läuft: keine Vorschau.|Enregistrement : aperçu indisponible.|Gravando: prévia indisponível.|录制中，无法预览。
Отметьте хотя бы одно событие.|Select at least one event.|Marca al menos un evento.|Wähle mindestens ein Ereignis.|Cochez au moins une action.|Marque ao menos um evento.|请至少选择一个事件。
{} с|{} s|{} s|{} s|{} s|{} s|{}秒
{} мс|{} ms|{} ms|{} ms|{} ms|{} ms|{}毫秒
{} к/с|{} fps|{} fps|{} fps|{} i/s|{} fps|{}帧
{} с до|{} s before|{} s antes|{} s davor|{} s avant|{} s antes|前{}秒
{} с после|{} s after|{} s después|{} s danach|{} s après|{} s depois|后{}秒
один клип|one clip|un clip|ein Clip|un clip|um clipe|单个片段
звук игры|game audio|audio del juego|Spielton|son du jeu|áudio do jogo|游戏声音
без звука|no audio|sin audio|ohne Ton|sans son|sem áudio|无声音
Выбрано: {}|Selected: {}|Seleccionados: {}|Ausgewählt: {}|Sélection : {}|Selecionados: {}|已选：{}
Клипов:|Clips:|Clips:|Clips:|Clips :|Clipes:|片段数：
Длина:|Length:|Duración:|Länge:|Durée :|Duração:|时长：
Запись займёт:|Recording takes:|La grabación tarda:|Aufnahmedauer:|Enregistrement :|A gravação leva:|录制耗时：
≈ {} мин|≈ {} min|≈ {} min|≈ {} Min.|≈ {} min|≈ {} min|≈ {}分钟
(в реальном времени)|(real time)|(en tiempo real)|(in Echtzeit)|(en temps réel)|(em tempo real)|（实时）
Размер:|Size:|Tamaño:|Größe:|Taille :|Tamanho:|大小：
≈ {} МБ|≈ {} MB|≈ {} MB|≈ {} MB|≈ {} Mo|≈ {} MB|≈ {} MB
{} МБ|{} MB|{} MB|{} MB|{} Mo|{} MB|{} MB
{} мин|{} min|{} min|{} Min.|{} min|{} min|{}分钟
Выход:|Output:|Salida:|Ausgabe:|Sortie :|Saída:|输出：
, обработка после записи|, processed after recording|, se procesa al terminar|, Verarbeitung danach|, traité après l’enregistrement|, processado depois|，录制后处理
Запускаю CS2…|Starting CS2…|Abriendo CS2…|CS2 startet…|Lancement de CS2…|Abrindo CS2…|正在启动 CS2…
Закрыть игру|Close game|Cerrar juego|Spiel beenden|Fermer le jeu|Fechar jogo|关闭游戏
Запускаю игру и демку. Первый запуск может занять пару минут.|Starting the game and demo. The first launch may take a couple of minutes.|Abriendo juego y demo. La primera vez puede tardar.|Spiel und Demo starten. Beim ersten Mal dauert es etwas.|Lancement du jeu et de la démo. La première fois peut être longue.|Abrindo jogo e demo. A primeira vez pode demorar.|正在启动游戏和录像，首次可能需要几分钟。
Дождитесь, пока в игре загрузится демка и появится картинка, затем нажмите «Начать запись». Во время записи не трогайте мышь и клавиатуру.|Wait until the demo is on screen, then press “Start recording”. Don’t touch mouse or keyboard while recording.|Espera a ver la demo y pulsa “Grabar”. No toques ratón ni teclado.|Warte auf die Demo und drücke „Aufnahme starten“. Maus und Tastatur nicht anfassen.|Attendez l’image puis « Enregistrer ». Ne touchez ni souris ni clavier.|Aguarde a demo aparecer e clique em “Gravar”. Não toque no mouse nem no teclado.|等录像画面出现后点击“开始录制”，录制时请勿操作键鼠。
Закрываю игру…|Closing the game…|Cerrando el juego…|Spiel wird beendet…|Fermeture du jeu…|Fechando o jogo…|正在关闭游戏…
Игра закрыта.|Game closed.|Juego cerrado.|Spiel beendet.|Jeu fermé.|Jogo fechado.|游戏已关闭。
Остановить|Stop|Detener|Stopp|Arrêter|Parar|停止
Ошибка: {}|Error: {}|Error: {}|Fehler: {}|Erreur : {}|Erro: {}|错误：{}
Готово. Записано клипов: {}|Done. Clips recorded: {}|Listo. Clips grabados: {}|Fertig. Clips: {}|Terminé. Clips : {}|Pronto. Clipes: {}|完成，已录制片段：{}
Остановлено. Записано клипов: {}|Stopped. Clips recorded: {}|Detenido. Clips: {}|Gestoppt. Clips: {}|Arrêté. Clips : {}|Parado. Clipes: {}|已停止，片段：{}
Как в игре|Same as game|Como en el juego|Wie im Spiel|Comme en jeu|Igual ao jogo|与游戏一致
выше исходного|upscaled|superior al original|hochskaliert|agrandi|acima do original|高于原始
Своё разрешение|Custom|Personalizada|Eigene|Personnalisée|Personalizada|自定义
Вход выполнен: {}|Signed in: {}|Sesión: {}|Angemeldet: {}|Connecté : {}|Conectado: {}|已登录：{}
Обновляю историю… Если CS2 запущена на этом аккаунте, закройте её.|Updating history… Close CS2 if it is running on this account.|Actualizando… Cierra CS2 si está abierto en esta cuenta.|Verlauf wird geladen… CS2 auf diesem Konto bitte schließen.|Mise à jour… Fermez CS2 s’il tourne sur ce compte.|Atualizando… Feche o CS2 se estiver aberto nesta conta.|正在更新记录…如此账号正在运行 CS2 请关闭。
В истории нет матчей.|No matches in history.|No hay partidas.|Keine Matches.|Aucun match.|Sem partidas.|没有比赛记录。
Готовлю QR-код…|Preparing QR code…|Preparando código QR…|QR-Code wird erstellt…|Préparation du QR code…|Preparando QR code…|正在生成二维码…
Откройте мобильное приложение Steam, найдите сканер QR-кода (раздел Steam Guard) и наведите его на код. Потом подтвердите вход.|Open the Steam mobile app, find the QR scanner (Steam Guard), scan the code and confirm.|Abre la app de Steam, usa el escáner QR (Steam Guard) y confirma.|Steam-App öffnen, QR-Scanner (Steam Guard) nutzen und bestätigen.|Ouvrez l’appli Steam, scannez avec Steam Guard puis confirmez.|Abra o app Steam, use o leitor QR (Steam Guard) e confirme.|打开 Steam 手机应用，用 Steam 令牌扫码并确认。
Код отсканирован. Подтвердите вход в приложении Steam.|Code scanned. Confirm in the Steam app.|Código escaneado. Confirma en la app.|Code gescannt. In der App bestätigen.|Code scanné. Confirmez dans l’appli.|Código lido. Confirme no app.|已扫码，请在应用中确认。
К/С/П|K/D/A|B/M/A|K/T/A|É/M/A|A/M/A|杀/死/助
Открыть|Open|Abrir|Öffnen|Ouvrir|Abrir|打开
Скачать и открыть|Download and open|Descargar y abrir|Laden und öffnen|Télécharger et ouvrir|Baixar e abrir|下载并打开
Недоступна|Unavailable|No disponible|Nicht verfügbar|Indisponible|Indisponível|不可用
Скачиваю…|Downloading…|Descargando…|Lädt…|Téléchargement…|Baixando…|下载中…
Скачиваю {}%|Downloading {}%|Descargando {}%|Lädt {}%|Téléchargement {}%|Baixando {}%|下载中 {}%
Скачано {} МБ|Downloaded {} MB|Descargados {} MB|{} MB geladen|{} Mo téléchargés|{} MB baixados|已下载 {} MB
Сначала остановите запись.|Stop recording first.|Detén la grabación primero.|Erst Aufnahme stoppen.|Arrêtez d’abord l’enregistrement.|Pare a gravação primeiro.|请先停止录制。
Перезапускаю демку… Это может занять до минуты.|Restarting demo… up to a minute.|Reiniciando demo… hasta un minuto.|Demo startet neu… bis zu einer Minute.|Relance de la démo… jusqu’à une minute.|Reiniciando demo… até um minuto.|正在重新载入录像…
Демка перезапущена. Можно продолжать.|Demo restarted.|Demo reiniciada.|Demo neu gestartet.|Démo relancée.|Demo reiniciada.|录像已重新载入。
Друзей пока нет в списке.|No friends in the list yet.|Aún no hay amigos.|Noch keine Freunde.|Aucun ami pour l’instant.|Nenhum amigo ainda.|列表中暂无好友。
в сети|online|en línea|online|en ligne|online|在线
не в сети|offline|desconectado|offline|hors ligne|offline|离线
Показать в папке|Show in folder|Ver en carpeta|Im Ordner zeigen|Voir dans le dossier|Mostrar na pasta|在文件夹中显示
Файл удалён с компьютера.|File deleted from this computer.|Archivo borrado del equipo.|Datei wurde gelöscht.|Fichier supprimé.|Arquivo apagado.|文件已从电脑删除。
Попробую ещё раз автоматически.|Will retry automatically.|Se reintentará solo.|Neuer Versuch folgt.|Nouvel essai automatique.|Vou tentar de novo.|将自动重试。
В очереди на загрузку…|Queued…|En cola…|In Warteschlange…|En file d’attente…|Na fila…|排队中…
Загрузить сейчас|Download now|Descargar ahora|Jetzt laden|Télécharger maintenant|Baixar agora|立即下载
Повторить|Retry|Reintentar|Erneut|Réessayer|Tentar de novo|重试
Загрузить и смотреть|Download and watch|Descargar y ver|Laden und ansehen|Télécharger et regarder|Baixar e assistir|下载观看
♥ Понравилось|♥ Liked|♥ Le gustó|♥ Gefällt|♥ Aimé|♥ Curtiu|♥ 已点赞
Нравится|Like|Me gusta|Gefällt mir|J’aime|Curtir|点赞
✓ Отправлено|✓ Sent|✓ Enviado|✓ Gesendet|✓ Envoyé|✓ Enviado|✓ 已发送
✓✓ Загружено|✓✓ Downloaded|✓✓ Descargado|✓✓ Geladen|✓✓ Téléchargé|✓✓ Baixado|✓✓ 已下载
✓✓ Прочитано|✓✓ Read|✓✓ Leído|✓✓ Gelesen|✓✓ Lu|✓✓ Lido|✓✓ 已读
✓✓ Просмотрено|✓✓ Watched|✓✓ Visto|✓✓ Angesehen|✓✓ Regardé|✓✓ Assistido|✓✓ 已观看
Сообщений пока нет. Напишите или отправьте момент.|No messages yet. Write or send a clip.|Sin mensajes. Escribe o envía un clip.|Noch keine Nachrichten.|Aucun message pour l’instant.|Sem mensagens ainda.|还没有消息。
Загружаю переписку…|Loading chat…|Cargando chat…|Chat wird geladen…|Chargement du chat…|Carregando conversa…|正在加载聊天…
Файл|File|Archivo|Datei|Fichier|Arquivo|文件
Пока нет записанных клипов.|No recorded clips yet.|Aún no hay clips.|Noch keine Clips.|Aucun clip enregistré.|Nenhum clipe ainda.|暂无录制片段。
Здесь появятся моменты, которые вам прислали друзья.|Clips sent by friends will appear here.|Aquí aparecerán los clips de tus amigos.|Hier erscheinen Clips von Freunden.|Les clips reçus apparaîtront ici.|Os clipes dos amigos aparecerão aqui.|好友发来的片段会显示在这里。
Связываюсь с программой друга… (она должна быть запущена)|Contacting your friend’s app… (it must be running)|Contactando la app de tu amigo…|Verbinde mit der App des Freundes…|Contact de l’appli de votre ami…|Contatando o app do amigo…|正在连接好友的程序…
Друг сжимает клип под ваше качество…|Friend is compressing the clip…|Tu amigo comprime el clip…|Clip wird komprimiert…|Compression du clip…|Comprimindo o clipe…|好友正在压缩片段…
Загружаю {}%|Loading {}%|Cargando {}%|Lädt {}%|Chargement {}%|Carregando {}%|加载 {}%
Устанавливаю прямое соединение…|Establishing direct connection…|Estableciendo conexión directa…|Direktverbindung wird aufgebaut…|Connexion directe…|Conectando direto…|正在建立直连…
Войдите в Steam, чтобы видеть друзей.|Sign in to Steam to see friends.|Inicia sesión en Steam para ver amigos.|Bei Steam anmelden, um Freunde zu sehen.|Connectez-vous à Steam pour voir vos amis.|Entre na Steam para ver amigos.|登录 Steam 查看好友。
Подключаюсь к Steam…|Connecting to Steam…|Conectando a Steam…|Verbinde mit Steam…|Connexion à Steam…|Conectando à Steam…|正在连接 Steam…
● связь есть|● connected|● conectado|● verbunden|● connecté|● conectado|● 已连接
○ нет связи|○ offline|○ sin conexión|○ keine Verbindung|○ hors ligne|○ sem conexão|○ 未连接
Обзор|Overview|Resumen|Übersicht|Aperçu|Resumo|总览
Оружие|Weapons|Armas|Waffen|Armes|Armas|武器
Карты|Maps|Mapas|Karten|Cartes|Mapas|地图
Клатчи|Clutches|Clutches|Clutches|Clutchs|Clutches|残局
Матчи|Matches|Partidas|Matches|Matchs|Partidas|比赛
Напарники|Teammates|Compañeros|Mitspieler|Coéquipiers|Parceiros|队友
Голова|Head|Cabeza|Kopf|Tête|Cabeça|头
Грудь|Chest|Pecho|Brust|Torse|Peito|胸
Живот|Stomach|Vientre|Bauch|Ventre|Barriga|腹
Руки|Arms|Brazos|Arme|Bras|Braços|手臂
Ноги|Legs|Piernas|Beine|Jambes|Pernas|腿
Бой|Combat|Combate|Kampf|Combat|Combate|战斗
Рейтинг (приблизительный)|Rating (approx.)|Rating (aprox.)|Rating (ungefähr)|Note (approx.)|Rating (aprox.)|评分（近似）
Убийства в голову|Headshot kills|Bajas a la cabeza|Kopfschuss-Kills|Éliminations à la tête|Abates na cabeça|爆头击杀
Точность|Accuracy|Precisión|Genauigkeit|Précision|Precisão|命中率
У / С / П|K / D / A|B / M / A|K / T / A|É / M / A|A / M / A|杀 / 死 / 助
Убийств за раунд|Kills per round|Bajas por ronda|Kills pro Runde|Éliminations par manche|Abates por rodada|每回合击杀
Первые контакты и размены|Openings and trades|Duelos iniciales e intercambios|Erstduelle und Trades|Ouvertures et trades|Primeiros duelos e trocas|首杀与补枪
Первых убийств в раунде|Opening kills|Primeras bajas|Erste Kills|Premiers sangs|Primeiros abates|首杀
Умирал первым|Opening deaths|Primer muerto|Als Erster gestorben|Mort en premier|Morreu primeiro|首死
Выиграно открывающих дуэлей|Opening duels won|Duelos iniciales ganados|Erstduelle gewonnen|Duels d’ouverture gagnés|Duelos iniciais vencidos|首杀对决胜率
Разменял тиммейта|Trade kills|Intercambios hechos|Trade-Kills|Trades réussis|Trocas feitas|补枪击杀
Вас разменяли|You were traded|Te intercambiaron|Du wurdest getradet|Vous avez été tradé|Você foi trocado|被队友补枪
Особые убийства|Special kills|Bajas especiales|Besondere Kills|Éliminations spéciales|Abates especiais|特殊击杀
Сквозь стену|Wallbangs|A través de pared|Durch Wände|À travers un mur|Através da parede|穿墙
Сквозь смок|Through smoke|A través de humo|Durch Rauch|À travers la fumée|Através da fumaça|穿烟
Без прицела|No-scope|Sin mira|Ohne Zielfernrohr|Sans lunette|Sem mira|盲狙
В прыжке|Airborne|En el aire|Im Sprung|En sautant|Pulando|跳杀
Ослеплённым|While blinded|Cegado|Geblendet|Aveuglé|Cego|被闪时
Серии за раунд|Multi-kills|Multibajas|Mehrfachkills|Multi-éliminations|Múltiplos abates|多杀
По {} убийства|{}-kill rounds|Rondas de {} bajas|{}-Kill-Runden|Manches à {} éliminations|Rodadas com {} abates|{}杀回合
Эйсы|Aces|Aces|Aces|Aces|Aces|五杀
Куда попадаете|Where you hit|Dónde impactas|Trefferzonen|Zones touchées|Onde acerta|命中部位
Стороны|Sides|Bandos|Seiten|Camps|Lados|阵营
Сторона|Side|Bando|Seite|Camp|Lado|阵营
Раунды|Rounds|Rondas|Runden|Manches|Rodadas|回合
Выиграно|Won|Ganadas|Gewonnen|Gagnées|Vencidas|胜
В голову|Headshot|Cabeza|Kopfschuss|Tête|Na cabeça|爆头
Выстрелы|Shots|Disparos|Schüsse|Tirs|Tiros|射击
Урон|Damage|Daño|Schaden|Dégâts|Dano|伤害
Карта|Map|Mapa|Karte|Carte|Mapa|地图
П / Пр / Н|W / L / D|V / D / E|S / N / U|V / D / N|V / D / E|胜 / 负 / 平
Победы|Win rate|Victorias|Siegquote|Victoires|Vitórias|胜率
Рейтинг|Rating|Rating|Rating|Note|Rating|评分
рейтинг|rating|rating|Rating|note|rating|评分
матчей|matches|partidas|Matches|matchs|partidas|场比赛
Выиграно клатчей|Clutches won|Clutches ganados|Gewonnene Clutches|Clutchs gagnés|Clutches vencidos|残局胜场
Успех|Success|Éxito|Erfolg|Réussite|Sucesso|成功率
{} из {}|{} of {}|{} de {}|{} von {}|{} sur {}|{} de {}|{}/{}
1 против {}|1 vs {}|1 contra {}|1 gegen {}|1 contre {}|1 contra {}|1打{}
Брошено за матч в среднем|Thrown per match (avg)|Lanzadas por partida|Würfe pro Match|Lancers par match|Arremessos por partida|场均投掷
Дымовых|Smokes|Humos|Rauch|Fumigènes|Fumaças|烟雾弹
Световых|Flashes|Cegadoras|Blendgranaten|Flashs|Flashes|闪光弹
Осколочных|HE grenades|Explosivas|HE-Granaten|Grenades HE|HE|手雷
Зажигательных|Fire grenades|Incendiarias|Brandgranaten|Incendiaires|Incendiárias|燃烧弹
Результат|Impact|Impacto|Wirkung|Impact|Impacto|效果
Урон гранатами|Utility damage|Daño de utilidad|Granatenschaden|Dégâts d’utilitaires|Dano de granadas|道具伤害
Урона гранатами за раунд|Utility damage per round|Daño de utilidad por ronda|Granatenschaden pro Runde|Dégâts d’utilitaires par manche|Dano de granadas por rodada|每回合道具伤害
Ослеплено врагов|Enemies flashed|Enemigos cegados|Gegner geblendet|Ennemis aveuglés|Inimigos cegados|闪白敌人
Врагов на одну флешку|Enemies per flash|Enemigos por cegadora|Gegner pro Blendgranate|Ennemis par flash|Inimigos por flash|每颗闪光
Убийств по вашим флешкам|Flash assists|Asistencias de cegadora|Flash-Assists|Assistances flash|Assistências de flash|闪光助攻
Ослеплено своих|Teammates flashed|Compañeros cegados|Teamkollegen geblendet|Alliés aveuglés|Aliados cegados|闪白队友
Самофлешей|Self-flashes|Autocegadas|Selbstblendungen|Auto-flashs|Autoflashes|自闪
Урон по своим|Team damage|Daño a compañeros|Teamschaden|Dégâts alliés|Dano em aliados|队友伤害
Урон по своим: {}|Team damage: {}|Daño a compañeros: {}|Teamschaden: {}|Dégâts alliés : {}|Dano em aliados: {}|队友伤害：{}
Убийств своих|Team kills|Compañeros abatidos|Teamkills|Alliés tués|Aliados abatidos|误杀队友
Дата|Date|Fecha|Datum|Date|Data|日期
Итог|Result|Resultado|Ergebnis|Issue|Resultado|结果
Счёт|Score|Marcador|Stand|Score|Placar|比分
Напарник|Teammate|Compañero|Mitspieler|Coéquipier|Parceiro|队友
Матчей вместе|Matches together|Partidas juntos|Gemeinsame Matches|Matchs ensemble|Partidas juntos|同场次数
Побед|Wins|Victorias|Siege|Victoires|Vitórias|胜场
Доля побед|Win rate|% de victorias|Siegquote|Taux de victoire|Taxa de vitória|胜率
Здесь появятся игроки, с которыми вы сыграли хотя бы два разобранных матча.|Players you shared at least two analyzed matches with appear here.|Aquí verás jugadores con al menos dos partidas juntos.|Hier erscheinen Spieler mit mindestens zwei gemeinsamen Matches.|Les joueurs avec au moins deux matchs communs apparaîtront ici.|Aparecem jogadores com ao menos duas partidas juntos.|至少同场两次的玩家会显示在这里。
Итого|Totals|Totales|Gesamt|Total|Totais|合计
Убийств за матч|Kills per match|Bajas por partida|Kills pro Match|Éliminations par match|Abates por partida|场均击杀
Всего накоплено матчей: {}. Steam отдаёт только последние матчи, поэтому история растёт с этой версии.|Matches collected: {}. Steam only returns recent ones, so history grows from this version on.|Partidas guardadas: {}. Steam solo da las recientes; el historial crece desde esta versión.|Gespeicherte Matches: {}. Steam liefert nur die letzten; der Verlauf wächst ab dieser Version.|Matchs conservés : {}. Steam ne renvoie que les récents ; l’historique grandit à partir de cette version.|Partidas salvas: {}. A Steam só envia as recentes; o histórico cresce a partir desta versão.|已累积比赛：{}。Steam 只提供最近的比赛，记录从此版本开始累积。
Матчей пока нет. Войдите в Steam и обновите список матчей.|No matches yet. Sign in and refresh the list.|Sin partidas. Inicia sesión y actualiza.|Noch keine Matches. Anmelden und Liste aktualisieren.|Aucun match. Connectez-vous et actualisez.|Sem partidas. Entre e atualize a lista.|暂无比赛，请登录并刷新列表。
Статистика считается по демкам, разобранным на этом компьютере: {}.|Stats from demos analyzed on this computer: {}.|Datos de demos analizadas en este equipo: {}.|Statistik aus ausgewerteten Demos: {}.|Statistiques des démos analysées : {}.|Dados das demos analisadas: {}.|本机已分析录像：{}。
Статистики пока нет. Скачайте и откройте матч из списка или нажмите «Разобрать».|No stats yet. Open a match or press the analyze button.|Sin datos. Abre una partida o pulsa analizar.|Noch keine Statistik. Match öffnen oder auswerten.|Pas encore de statistiques. Ouvrez un match ou analysez.|Sem dados. Abra uma partida ou analise.|暂无数据，请打开比赛或点击分析。
Войдите в Steam через QR-код, чтобы видеть свою статистику.|Sign in with QR code to see your stats.|Inicia sesión con QR para ver tus datos.|Per QR anmelden, um die Statistik zu sehen.|Connectez-vous par QR pour voir vos statistiques.|Entre com QR para ver seus dados.|扫码登录后查看数据。
Разобрать скачанные демки ({})|Analyze downloaded demos ({})|Analizar demos descargadas ({})|Geladene Demos auswerten ({})|Analyser les démos ({})|Analisar demos baixadas ({})|分析已下载录像（{}）
Разбираю {} из {}…|Analyzing {} of {}…|Analizando {} de {}…|Werte aus: {} von {}…|Analyse {} sur {}…|Analisando {} de {}…|正在分析 {}/{}…
Доступна новая версия {}|New version {} available|Nueva versión {} disponible|Neue Version {} verfügbar|Nouvelle version {} disponible|Nova versão {} disponível|发现新版本 {}
Скачиваю версию {}: {}%|Downloading version {}: {}%|Descargando versión {}: {}%|Lade Version {}: {}%|Téléchargement {} : {}%|Baixando versão {}: {}%|正在下载版本 {}：{}%
Версия {} скачана. Программа перезапустится.|Version {} downloaded. The app will restart.|Versión {} descargada. La app se reiniciará.|Version {} geladen. Neustart folgt.|Version {} téléchargée. Redémarrage.|Versão {} baixada. O app vai reiniciar.|版本 {} 已下载，程序将重启。
У вас последняя версия.|You have the latest version.|Tienes la última versión.|Du hast die neueste Version.|Vous êtes à jour.|Você está atualizado.|已是最新版本。
Обновления работают в программе, установленной через setup.exe.|Updates work in the app installed with setup.exe.|Las actualizaciones funcionan con setup.exe.|Updates nur bei Installation über setup.exe.|Mises à jour via l’installation setup.exe.|Atualizações só na versão do setup.exe.|仅 setup.exe 安装版支持更新。
Не удалось проверить или скачать обновление: {}|Update check or download failed: {}|Falló la actualización: {}|Update fehlgeschlagen: {}|Échec de la mise à jour : {}|Falha na atualização: {}|更新失败：{}
Установить|Install|Instalar|Installieren|Installer|Instalar|安装
Проверить обновления|Check for updates|Buscar actualizaciones|Nach Updates suchen|Rechercher des mises à jour|Verificar atualizações|检查更新
Дождитесь окончания записи.|Wait for recording to finish.|Espera a que termine la grabación.|Warte auf das Ende der Aufnahme.|Attendez la fin de l’enregistrement.|Aguarde o fim da gravação.|请等待录制结束。
Сначала закройте игру кнопкой в программе.|Close the game from the app first.|Cierra el juego desde la app primero.|Spiel zuerst in der App beenden.|Fermez d’abord le jeu depuis l’appli.|Feche o jogo pelo app primeiro.|请先在程序中关闭游戏。
Убийство тиммейта|Team kill|Compañero abatido|Teamkill|Allié tué|Aliado abatido|误杀队友
в голову|headshot|a la cabeza|Kopfschuss|à la tête|na cabeça|爆头
ноускоп|no-scope|sin mira|No-Scope|no-scope|sem mira|盲狙
сквозь смок|through smoke|tras humo|durch Rauch|à travers la fumée|pela fumaça|穿烟
в прыжке|airborne|en el aire|im Sprung|en sautant|pulando|跳杀
вслепую|blind|cegado|geblendet|aveuglé|cego|盲杀
Смерть без урона|Died without damage|Muerte sin daño|Tod ohne Schaden|Mort sans dégâts|Morte sem dano|零伤害阵亡
не нанёс урона до смерти|no damage dealt before dying|sin daño antes de morir|kein Schaden vor dem Tod|aucun dégât avant la mort|sem dano antes de morrer|死前未造成伤害
Тройное убийство|Triple kill|Triple baja|Dreifachkill|Triplé|Triple kill|三杀
Четверное убийство|Quad kill|Cuádruple baja|Vierfachkill|Quadruplé|Quadra kill|四杀
Эйс|Ace|Ace|Ace|Ace|Ace|五杀
{} убийств за раунд|{} kills in a round|{} bajas en la ronda|{} Kills in einer Runde|{} éliminations en une manche|{} abates na rodada|一回合{}杀
Самофлеш|Self-flash|Autocegada|Selbstblendung|Auto-flash|Autoflash|自闪
Ослеп на {} с|Blind for {} s|Ciego {} s|{} s geblendet|Aveuglé {} s|Cego por {} s|致盲{}秒
Флешка по своим|Flashed teammates|Compañeros cegados|Team geblendet|Alliés aveuglés|Aliados cegados|闪到队友
Осколочная|HE grenade|Explosiva|HE-Granate|Grenade HE|HE|手雷
Флешка|Flashbang|Cegadora|Blendgranate|Flash|Flash|闪光弹
Дымовая|Smoke|Humo|Rauchgranate|Fumigène|Fumaça|烟雾弹
Молотов|Molotov|Molotov|Molotow|Molotov|Molotov|燃烧瓶
Открыть|Open|Abrir|Öffnen|Ouvrir|Abrir|打开
Выход|Quit|Salir|Beenden|Quitter|Sair|退出
Прислал(а) момент|Sent a clip|Envió un clip|Hat einen Clip gesendet|A envoyé un clip|Enviou um clipe|发来片段
Новый матч разобран|New match analyzed|Partida analizada|Neues Match ausgewertet|Nouveau match analysé|Partida analisada|新比赛已分析
`;
const COL = { en: 1, es: 2, de: 3, fr: 4, pt: 5, zh: 6 };
const LOCALES = { ru: 'ru-RU', en: 'en-GB', es: 'es-ES', de: 'de-DE', fr: 'fr-FR', pt: 'pt-BR', zh: 'zh-CN' };
const exact = new Map(), tpl = [];
for (const line of T.trim().split('\n')) {
  const c = line.split('|');
  if (c[0].includes('{}')) tpl.push([new RegExp('^' + c[0].split('{}').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'), c]);
  else exact.set(c[0], c);
}
tpl.sort((a, b) => b[0].source.length - a[0].source.length); // сначала самые точные шаблоны
function translate(text, lang, depth = 0) {
  const i = COL[lang];
  if (!i || depth > 3 || !/[А-Яа-яЁё]/.test(text)) return text;
  const [, pre, s, post] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  let out = exact.has(s) ? exact.get(s)[i] : null;
  if (out == null) for (const [re, c] of tpl) {
    const m = re.exec(s);
    if (m) { let k = 1; out = c[i].replace(/\{\}/g, () => translate(m[k++] || '', lang, depth + 1)); break; }
  }
  if (out == null) for (const sep of [' · ', ', ']) if (s.includes(sep)) { out = s.split(sep).map(x => translate(x, lang, depth + 1)).join(sep); break; }
  return out == null ? text : pre + out + post;
}
if (typeof module !== 'undefined' && module.exports) { module.exports = { translate }; return; }

// ===== В окне: переводим всё, что появляется на странице, кроме переписки и имён =====
let lang = localStorage.getItem('dc-lang') || 'ru';
window.LOC = () => LOCALES[lang] || 'ru-RU';
const SKIP = '.bubble > span, .pl .nm, #pname, #pname2, .phead > div:first-of-type b, .tbl td:first-child, script, style';
const ATTR = ['title', 'placeholder'];
function text(n) {
  const p = n.parentElement;
  if (!p || p.closest(SKIP)) return;
  const v = translate(n.nodeValue, lang);
  if (v !== n.nodeValue) n.nodeValue = v;
}
function walk(root) {
  if (root.nodeType === 3) return text(root);
  if (root.nodeType !== 1) return;
  for (const el of [root, ...root.querySelectorAll('[title],[placeholder]')]) for (const a of ATTR) if (el.hasAttribute(a)) { const v = translate(el.getAttribute(a), lang); if (v !== el.getAttribute(a)) el.setAttribute(a, v); }
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = it.nextNode(); n; n = it.nextNode()) text(n);
}
let observer = null;
window.setLang = l => {
  const changed = l !== lang;
  lang = l; localStorage.setItem('dc-lang', l);
  if (changed) return location.reload();
};
addEventListener('DOMContentLoaded', () => {
  if (lang === 'ru') return;
  document.documentElement.lang = lang;
  walk(document.body);
  observer = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') text(m.target);
      else walk(m.target);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
});
})();
