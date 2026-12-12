export type AppLanguage =
  | "es"
  | "en"
  | "pt-BR";

export const DEFAULT_LANGUAGE:
  AppLanguage = "es";

export const LANGUAGE_STORAGE_KEY =
  "mondria.language";

const MESSAGES = {
  es: {
    introStart: "Toca para comenzar",
    introHint: "Toca o haz clic para iniciar",
    introGamepadPress: "PRESIONA",
    introGamepadHint: "Mando Xbox conectado",
    versionClient: "Cliente",
    versionServer: "Servidor",
    versionConnecting: "conectando",
    virtualKeyboardTitle: "Teclado virtual",
    virtualKeyboardHint: "Stick derecho para moverte · A o RB para seleccionar · B o Guía para cerrar",
    virtualKeyboardClose: "Cerrar",
    virtualKeyboardSpace: "Espacio",
    virtualKeyboardEnter: "Enter",
    virtualKeyboardBackspace: "Borrar",
    virtualKeyboardSymbols: "Símbolos",
    virtualKeyboardLetters: "ABC",
    deviceLoginTitle: "Iniciar con Google usando el mando",
    deviceLoginInstruction: "En tu celular o computador, abre la dirección de abajo e ingresa el código.",
    deviceLoginWaiting: "Esperando autorización de Google...",
    deviceLoginTimeLeft: "Código válido por aproximadamente {minutes} min.",
    deviceLoginCancel: "Cancelar",
    deviceLoginStart: "Iniciar con Google usando el mando",
    loading: "Cargando",
    loginTitle: "Iniciar sesión",
    loginSubtitle:
      "Accede a tu cuenta para continuar tu aventura en Mondria Chronicles.",
    googleContinue: "Continuar con Google",
    loginSecure: "Inicio de sesión seguro",
    loginPasswordless: "Sin necesidad de contraseña",
    loginFast: "Acceso rápido y fácil",
    preparingLogin: "Preparando inicio de sesión...",
    readyLogin: "Listo para iniciar sesión.",
    connectingServer: "Conectando con el servidor...",
    retryingServer: "Reintentando automáticamente en {seconds} s...",
    waitingServer: "Esperando conexión con el servidor...",
    verifyingGoogle: "Verificando tu cuenta de Google...",
    configGoogle:
      "Configura VITE_GOOGLE_CLIENT_ID para habilitar Google OAuth.",
    googleCredentialError:
      "Google no devolvió una credencial válida.",
    googleLoadError:
      "No se pudo cargar Google OAuth.",
    loginTransportError:
      "No se pudo enviar el inicio de sesión. Comprueba la conexión con el servidor.",
    connectionLost:
      "Se perdió la conexión con el servidor.",
    connectionFailed:
      "No se pudo conectar con el servidor.",
    platformUnavailable: "Mondria Platform no está disponible. Revisa que esté en ejecución y vuelve a intentarlo.",
    platformGoogleRejected: "Google no pudo validar la cuenta. Comprueba que el cliente de Google esté autorizado para este sitio.",
    platformLocalRejected: "No se pudo acceder con esos datos. Revisa el usuario y la contraseña.",
    serverOffline:
      "El servidor no tiene disponible la configuración necesaria para Google/PostgreSQL. Revisa server/.env: GOOGLE_CLIENT_ID y DB_NAME=mondria_chronicles, y reinicia el servidor.",
    googleRejected:
      "El servidor rechazó Google OAuth. Verifica que GOOGLE_CLIENT_ID y VITE_GOOGLE_CLIENT_ID sean exactamente el mismo Web Client ID y revisa la terminal del servidor.",
    footerTagline:
      "Mondria Chronicles · Captura · Explora · Entrena · Descubre",
    languageAria: "Idioma",
    selectCharacter: "Selecciona tu personaje",
    selectCharacterSubtitle:
      "Elige con quién continuar tu aventura en Mondria.",
    level: "Nivel",
    world: "Mundo",
    noCompanion: "Sin compañero",
    enterWorld: "Entrar al mundo",
    entering: "Entrando...",
    maxCharacters:
      "Máximo de 5 personajes alcanzado",
    createNewCharacter:
      "＋ Crear nuevo personaje",
    deleteCharacter: "Eliminar",
    deleteCharacterTitle: "Eliminar personaje",
    deleteCharacterConfirm:
      "¿Seguro que quieres eliminar a {name}? Esta acción no se puede deshacer.",
    deleteCharacterYes: "Sí, eliminar",
    deleteCharacterNo: "No",
    deletingCharacter: "Eliminando...",
    createCharacter: "Crear personaje",
    creatingCharacter: "Creando...",
    createCharacterSubtitle:
      "Selecciona tu identidad y comienza tu aventura en Mondria.",
    characterName: "Nombre del personaje",
    characterNamePlaceholder:
      "Ingresa tu nombre...",
    chooseSprite: "Elige tu sprite",
    starterChoice:
      "Pokémon inicial · elección única",
    back: "‹ Volver",
    invalidCharacterName:
      "El nombre debe tener entre 3 y 12 caracteres.",
    typeGrass: "Planta",
    typeFire: "Fuego",
    typeWater: "Agua",
    typeElectric: "Eléctrico",
    party: "Equipo",
    panelFriends: "Amigos",
    panelProfile: "Perfil del entrenador",
    panelBadges: "Álbum de medallas",
    panelQuests: "Misiones",
    panelGroup: "Grupo (máx. 3)",
    toolbarProfile: "Perfil",
    toolbarBadges: "Medallas",
    toolbarQuests: "Misiones",
    toolbarGroup: "Grupo",
    toolbarNews: "Noticias",
    toolbarWiki: "Wiki Mondria",
    toolbarSettings: "Configuración",
    toolbarDuel: "Duelo PvP",
    toolbarArena: "Arena de combate",
    toolbarDungeon: "Mazmorras",
    panelNews: "Noticias y versiones",
    panelWiki: "Wiki Mondria · Pokédex",
    closeWindow: "Cerrar ventana",
    profileTrainer: "ENTRENADOR",
    profileMoney: "Dinero",
    minimap: "Minimapa",
    groupShared: "GRUPO COMPARTIDO",
    groupActive: "Equipo conectado",
    groupWaiting: "Esperando entrenadores",
    groupInviteGuide: "Invita a tu equipo",
    groupYou: "Tú",
    groupOnline: "Conectado",
    groupAvailable: "Espacio disponible",
    groupCoopNote: "El encuentro cooperativo se muestra en la escena de batalla.",
    groupLeave: "Abandonar grupo",
    groupTouchInvite: "Para invitar, toca a un entrenador cercano y selecciona «Invitar a grupo».",
    groupMouseInvite: "Para invitar, haz clic derecho sobre un entrenador cercano y selecciona «Invitar a grupo».",
    groupMaxPlayers: "Máximo 3 jugadores, incluido tú.",
    newsHeading: "MONDRIA CHRONICLES · NOTICIAS Y ACTUALIZACIONES",
    newsLatestVersion: "Última versión",
    newsUpdates: "Actualizaciones",
    newsLastPublication: "Última publicación",
    newsLoading: "Cargando novedades...",
    newsFailed: "No se pudieron cargar las noticias.",
    newsRetry: "Reintentar",
    newsFallbackEntry: "Actualización",
    friendsAccessible: "Amigos y mensajes privados",
    friendsContacts: "contactos",
    friendsAll: "Todos",
    friendsOnlyOnline: "Conectados",
    friendsConnected: "conectados",
    friendsRefresh: "Actualizar",
    friendsWantsAdd: "quiere agregarte.",
    friendsFind: "Buscar amigo...",
    friendsSearchAria: "Buscar amigos",
    friendsNoResults: "Sin resultados",
    friendsNoFriends: "Aún no tienes amigos",
    friendsTryAnother: "Prueba con otro nombre.",
    friendsAddHint: "Haz clic derecho sobre otro entrenador y selecciona «Agregar amigo».",
    friendsOnline: "Conectado",
    friendsOffline: "Desconectado",
    friendsRemove: "Eliminar amigo",
    friendsConfirmRemove: "Sí, eliminar",
    friendsCancelRemove: "Cancelar",
    friendsNoMessages: "Todavía no hay mensajes con este amigo.",
    friendsPrivateMessage: "Escribe un mensaje privado...",
    friendsNotOnline: "Amigo desconectado",
    friendsSend: "Enviar",
    friendsWelcome: "Conecta con otros entrenadores",
    friendsWelcomeInfo: "Tus conversaciones privadas aparecerán aquí cuando agregues un amigo.",
    friendsSpriteUnavailable: "Sprite no disponible",
    shopDetailTitle: "DETALLE",
    bag: "Mochila",
    map: "Mapa",
    trade: "Intercambio",
    logout: "Salir",
    empty: "Vacío",
    info: "Info",
    playerName: "Nombre del jugador",
    requestTrade: "Solicitar intercambio",
    global: "Global",
    whisper: "Privado",
    system: "Sistema",
    chatPlaceholder:
      "Chat global · /w nombre mensaje · /comando",
    send: "Enviar",
    position: "Posición",
    trainerLevel: "Entrenador Nv.",
    fishingLevel: "Pesca Nv.",
    moveHint:
      "Mover: WASD / Flechas / Stick izq. · Interactuar: Espacio / A · Cursor: Stick der. · Click izq.: RB · Click der.: RT · Teclado: Guía",
    battleChooseReplacement: "Elige un reemplazo",
    battleWhatDo: "¿Qué quieres hacer?",
    battleFight: "Luchar",
    battleRun: "Huir",
    battleBack: "Volver",
    battleContinue: "Continuar",
    battleNoItems: "No hay objetos en este bolsillo.",
    battleReadyItem: "Listo para usar en esta batalla.",
    battleCannotUseItem: "Este objeto no se puede usar ahora.",
    battlePocketEmpty: "Este bolsillo está vacío.",
    battleFinished: "Batalla terminada",
    battleDraw: "Empate",
    battleEnded: "La batalla terminó",
    battleEscaped: "Escapaste con éxito",
    battleCommandFailed: "Falló el comando de batalla.",
    battleRunSent: "Comando de huida enviado.",
    battleCaptured: "¡Pokémon capturado!",
    battleWaitingServer: "Esperando al servidor…",
    battleCapturedAdded: "fue añadido a tu colección.",
    tradeRequest: "Solicitud de intercambio",
    wantsTrade: "quiere intercambiar contigo.",
    accept: "Aceptar",
    decline: "Rechazar",
    noItemsPocket: "No hay objetos en este bolsillo.",
    choosePokemon: "Elige un Pokémon",
    learnMove: "Aprender movimiento",
    chooseMoveSlot: "Elige el movimiento que quieres reemplazar.",
    emptySlot: "Espacio vacío",
    forgetMoveConfirm: "¿Seguro que quieres olvidar {current} para aprender {next}?",
    moveRelearner: "Recordador de movimientos",
    moveTutor: "Tutor de movimientos",
    chooseYourPokemon: "Elige tu Pokémon.",
  },
  "pt-BR": {
    introStart: "Toque para começar",
    introHint: "Toque ou clique para iniciar",
    introGamepadPress: "PRESSIONE",
    introGamepadHint: "Controle Xbox conectado",
    versionClient: "Cliente",
    versionServer: "Servidor",
    versionConnecting: "conectando",
    virtualKeyboardTitle: "Teclado virtual",
    virtualKeyboardHint: "Analógico direito para mover · A ou RB para selecionar · B ou Guia para fechar",
    virtualKeyboardClose: "Fechar",
    virtualKeyboardSpace: "Espaço",
    virtualKeyboardEnter: "Enter",
    virtualKeyboardBackspace: "Apagar",
    virtualKeyboardSymbols: "Símbolos",
    virtualKeyboardLetters: "ABC",
    deviceLoginTitle: "Entrar com Google no controle",
    deviceLoginInstruction: "No celular ou computador, acesse o endereço abaixo e digite o código.",
    deviceLoginWaiting: "Aguardando autorização do Google...",
    deviceLoginTimeLeft: "Código válido por aproximadamente {minutes} min.",
    deviceLoginCancel: "Cancelar",
    deviceLoginStart: "Entrar com Google usando o controle",
    loading: "Carregando",
    loginTitle: "Entrar",
    loginSubtitle:
      "Acesse sua conta para continuar sua aventura em Mondria Chronicles.",
    googleContinue: "Continuar com o Google",
    loginSecure: "Login seguro",
    loginPasswordless: "Sem necessidade de senha",
    loginFast: "Acesso rápido e fácil",
    preparingLogin: "Preparando o login...",
    readyLogin: "Pronto para entrar.",
    connectingServer: "Conectando ao servidor...",
    retryingServer: "Nova tentativa automática em {seconds} s...",
    waitingServer: "Aguardando conexão com o servidor...",
    verifyingGoogle: "Verificando sua conta do Google...",
    configGoogle:
      "Configure VITE_GOOGLE_CLIENT_ID para habilitar o Google OAuth.",
    googleCredentialError:
      "O Google não retornou uma credencial válida.",
    googleLoadError:
      "Não foi possível carregar o Google OAuth.",
    loginTransportError:
      "Não foi possível enviar o login. Verifique a conexão com o servidor.",
    connectionLost:
      "A conexão com o servidor foi perdida.",
    connectionFailed:
      "Não foi possível conectar ao servidor.",
    platformUnavailable: "Mondria Platform está indisponível. Verifique se o serviço está em execução e tente novamente.",
    platformGoogleRejected: "O Google não pôde validar a conta. Verifique se o cliente Google está autorizado para este site.",
    platformLocalRejected: "Não foi possível acessar com esses dados. Verifique o usuário e a senha.",
    serverOffline:
      "O servidor não possui a configuração necessária do Google/PostgreSQL. Verifique server/.env: GOOGLE_CLIENT_ID e DB_NAME=mondria_chronicles e reinicie o servidor.",
    googleRejected:
      "O servidor rejeitou o Google OAuth. Verifique se GOOGLE_CLIENT_ID e VITE_GOOGLE_CLIENT_ID usam exatamente o mesmo Web Client ID e confira o terminal do servidor.",
    footerTagline:
      "Mondria Chronicles · Capture · Explore · Treine · Descubra",
    languageAria: "Idioma",
    selectCharacter: "Selecione seu personagem",
    selectCharacterSubtitle:
      "Escolha com quem continuar sua aventura em Mondria.",
    level: "Nível",
    world: "Mundo",
    noCompanion: "Sem companheiro",
    enterWorld: "Entrar no mundo",
    entering: "Entrando...",
    maxCharacters:
      "Máximo de 5 personagens atingido",
    createNewCharacter:
      "＋ Criar novo personagem",
    deleteCharacter: "Excluir",
    deleteCharacterTitle: "Excluir personagem",
    deleteCharacterConfirm:
      "Tem certeza de que deseja excluir {name}? Esta ação não pode ser desfeita.",
    deleteCharacterYes: "Sim, excluir",
    deleteCharacterNo: "Não",
    deletingCharacter: "Excluindo...",
    createCharacter: "Criar personagem",
    creatingCharacter: "Criando...",
    createCharacterSubtitle:
      "Escolha sua identidade e comece sua aventura em Mondria.",
    characterName: "Nome do personagem",
    characterNamePlaceholder:
      "Digite seu nome...",
    chooseSprite: "Escolha seu sprite",
    starterChoice:
      "Pokémon inicial · escolha única",
    back: "‹ Voltar",
    invalidCharacterName:
      "O nome deve ter entre 3 e 12 caracteres.",
    typeGrass: "Planta",
    typeFire: "Fogo",
    typeWater: "Água",
    typeElectric: "Elétrico",
    party: "Equipe",
    panelFriends: "Amigos",
    panelProfile: "Perfil do treinador",
    panelBadges: "Álbum de insígnias",
    panelQuests: "Missões",
    panelGroup: "Grupo (máx. 3)",
    toolbarProfile: "Perfil",
    toolbarBadges: "Insígnias",
    toolbarQuests: "Missões",
    toolbarGroup: "Grupo",
    toolbarNews: "Notícias",
    toolbarWiki: "Wiki Mondria",
    toolbarSettings: "Configurações",
    toolbarDuel: "Duelo PvP",
    toolbarArena: "Arena de batalha",
    toolbarDungeon: "Masmorras",
    panelNews: "Notícias e atualizações",
    panelWiki: "Wiki Mondria · Pokédex",
    closeWindow: "Fechar janela",
    profileTrainer: "TREINADOR",
    profileMoney: "Dinheiro",
    minimap: "Minimapa",
    groupShared: "GRUPO COMPARTILHADO",
    groupActive: "Equipe conectada",
    groupWaiting: "Aguardando treinadores",
    groupInviteGuide: "Convide sua equipe",
    groupYou: "Você",
    groupOnline: "Conectado",
    groupAvailable: "Vaga disponível",
    groupCoopNote: "O encontro cooperativo aparece na tela de batalha.",
    groupLeave: "Sair do grupo",
    groupTouchInvite: "Para convidar, toque em um treinador próximo e selecione «Convidar para o grupo».",
    groupMouseInvite: "Para convidar, clique com o botão direito em um treinador próximo e selecione «Convidar para o grupo».",
    groupMaxPlayers: "Máximo de 3 jogadores, incluindo você.",
    newsHeading: "MONDRIA CHRONICLES · NOTÍCIAS E ATUALIZAÇÕES",
    newsLatestVersion: "Última versão",
    newsUpdates: "Atualizações",
    newsLastPublication: "Última publicação",
    newsLoading: "Carregando notícias...",
    newsFailed: "Não foi possível carregar as notícias.",
    newsRetry: "Tentar novamente",
    newsFallbackEntry: "Atualização",
    friendsAccessible: "Amigos e mensagens privadas",
    friendsContacts: "contatos",
    friendsAll: "Todos",
    friendsOnlyOnline: "Conectados",
    friendsConnected: "conectados",
    friendsRefresh: "Atualizar",
    friendsWantsAdd: "quer adicionar você.",
    friendsFind: "Buscar amigo...",
    friendsSearchAria: "Buscar amigos",
    friendsNoResults: "Nenhum resultado",
    friendsNoFriends: "Você ainda não tem amigos",
    friendsTryAnother: "Tente outro nome.",
    friendsAddHint: "Clique com o botão direito em outro treinador e selecione «Adicionar amigo».",
    friendsOnline: "Conectado",
    friendsOffline: "Desconectado",
    friendsRemove: "Remover amigo",
    friendsConfirmRemove: "Sim, remover",
    friendsCancelRemove: "Cancelar",
    friendsNoMessages: "Ainda não há mensagens com este amigo.",
    friendsPrivateMessage: "Escreva uma mensagem privada...",
    friendsNotOnline: "Amigo desconectado",
    friendsSend: "Enviar",
    friendsWelcome: "Conecte-se com outros treinadores",
    friendsWelcomeInfo: "Suas conversas privadas aparecerão aqui quando você adicionar um amigo.",
    friendsSpriteUnavailable: "Sprite indisponível",
    shopDetailTitle: "DETALHES",
    bag: "Mochila",
    map: "Mapa",
    trade: "Troca",
    logout: "Sair",
    empty: "Vazio",
    info: "Info",
    playerName: "Nome do jogador",
    requestTrade: "Solicitar troca",
    global: "Global",
    whisper: "Privado",
    system: "Sistema",
    chatPlaceholder:
      "Chat global · /w nome mensagem · /comando",
    send: "Enviar",
    position: "Posição",
    trainerLevel: "Treinador Nv.",
    fishingLevel: "Pesca Nv.",
    moveHint:
      "Mover: WASD / Setas / Analógico esq. · Interagir: Espaço / A · Cursor: Analógico dir. · Clique esq.: RB · Clique dir.: RT · Teclado: Guia",
    battleChooseReplacement: "Escolha um substituto",
    battleWhatDo: "O que você quer fazer?",
    battleFight: "Lutar",
    battleRun: "Fugir",
    battleBack: "Voltar",
    battleContinue: "Continuar",
    battleNoItems: "Não há itens neste bolso.",
    battleReadyItem: "Pronto para usar nesta batalha.",
    battleCannotUseItem: "Este item não pode ser usado agora.",
    battlePocketEmpty: "Este bolso está vazio.",
    battleFinished: "Batalha encerrada",
    battleDraw: "Empate",
    battleEnded: "A batalha terminou",
    battleEscaped: "Você escapou com sucesso",
    battleCommandFailed: "Falha no comando de batalha.",
    battleRunSent: "Comando de fuga enviado.",
    battleCaptured: "Pokémon capturado!",
    battleWaitingServer: "Aguardando o servidor…",
    battleCapturedAdded: "foi adicionado à sua coleção.",
    tradeRequest: "Solicitação de troca",
    wantsTrade: "quer trocar com você.",
    accept: "Aceitar",
    decline: "Recusar",
    noItemsPocket: "Não há itens neste bolso.",
    choosePokemon: "Escolha um Pokémon",
    learnMove: "Aprender movimento",
    chooseMoveSlot: "Escolha o movimento que deseja substituir.",
    emptySlot: "Espaço vazio",
    forgetMoveConfirm: "Tem certeza de que deseja esquecer {current} para aprender {next}?",
    moveRelearner: "Lembrador de movimentos",
    moveTutor: "Tutor de movimentos",
    chooseYourPokemon: "Escolha seu Pokémon.",
  },
  en: {
    introStart: "Touch to Start",
    introHint: "Tap or click to begin",
    introGamepadPress: "PRESS",
    introGamepadHint: "Xbox controller connected",
    versionClient: "Client",
    versionServer: "Server",
    versionConnecting: "connecting",
    virtualKeyboardTitle: "Virtual keyboard",
    virtualKeyboardHint: "Right stick to move · A or RB to select · B or Guide to close",
    virtualKeyboardClose: "Close",
    virtualKeyboardSpace: "Space",
    virtualKeyboardEnter: "Enter",
    virtualKeyboardBackspace: "Backspace",
    virtualKeyboardSymbols: "Symbols",
    virtualKeyboardLetters: "ABC",
    deviceLoginTitle: "Sign in with Google using controller",
    deviceLoginInstruction: "On your phone or computer, open the address below and enter the code.",
    deviceLoginWaiting: "Waiting for Google authorization...",
    deviceLoginTimeLeft: "Code valid for approximately {minutes} min.",
    deviceLoginCancel: "Cancel",
    deviceLoginStart: "Sign in with Google using controller",
    loading: "Loading",
    loginTitle: "Sign in",
    loginSubtitle:
      "Sign in to continue your adventure in Mondria Chronicles.",
    googleContinue: "Continue with Google",
    loginSecure: "Secure sign-in",
    loginPasswordless: "No password required",
    loginFast: "Fast and easy access",
    preparingLogin: "Preparing sign-in...",
    readyLogin: "Ready to sign in.",
    connectingServer: "Connecting to server...",
    retryingServer: "Retrying automatically in {seconds} s...",
    waitingServer: "Waiting for server connection...",
    verifyingGoogle: "Verifying your Google account...",
    configGoogle:
      "Set VITE_GOOGLE_CLIENT_ID to enable Google OAuth.",
    googleCredentialError:
      "Google did not return a valid credential.",
    googleLoadError:
      "Google OAuth could not be loaded.",
    loginTransportError:
      "Could not send the sign-in request. Check the server connection.",
    connectionLost:
      "Connection to the server was lost.",
    connectionFailed:
      "Could not connect to the server.",
    platformUnavailable: "Mondria Platform is unavailable. Check that it is running and try again.",
    platformGoogleRejected: "Google could not validate the account. Check that the Google client is authorized for this site.",
    platformLocalRejected: "Could not sign in with those details. Check the username and password.",
    serverOffline:
      "The server is missing the Google/PostgreSQL configuration. Check server/.env: GOOGLE_CLIENT_ID and DB_NAME=mondria_chronicles, then restart the server.",
    googleRejected:
      "The server rejected Google OAuth. Verify that GOOGLE_CLIENT_ID and VITE_GOOGLE_CLIENT_ID use the exact same Web Client ID and check the server terminal.",
    footerTagline:
      "Mondria Chronicles · Capture · Explore · Train · Discover",
    languageAria: "Language",
    selectCharacter: "Select your character",
    selectCharacterSubtitle:
      "Choose who will continue your adventure in Mondria.",
    level: "Level",
    world: "World",
    noCompanion: "No companion",
    enterWorld: "Enter world",
    entering: "Entering...",
    maxCharacters:
      "Maximum of 5 characters reached",
    createNewCharacter:
      "＋ Create new character",
    deleteCharacter: "Delete",
    deleteCharacterTitle: "Delete character",
    deleteCharacterConfirm:
      "Are you sure you want to delete {name}? This action cannot be undone.",
    deleteCharacterYes: "Yes, delete",
    deleteCharacterNo: "No",
    deletingCharacter: "Deleting...",
    createCharacter: "Create character",
    creatingCharacter: "Creating...",
    createCharacterSubtitle:
      "Choose your identity and begin your adventure in Mondria.",
    characterName: "Character name",
    characterNamePlaceholder:
      "Enter your name...",
    chooseSprite: "Choose your sprite",
    starterChoice:
      "Starter Pokémon · one-time choice",
    back: "‹ Back",
    invalidCharacterName:
      "The name must be between 3 and 12 characters.",
    typeGrass: "Grass",
    typeFire: "Fire",
    typeWater: "Water",
    typeElectric: "Electric",
    party: "Party",
    panelFriends: "Friends",
    panelProfile: "Trainer Profile",
    panelBadges: "Badge Album",
    panelQuests: "Quests",
    panelGroup: "Group (max. 3)",
    toolbarProfile: "Profile",
    toolbarBadges: "Badges",
    toolbarQuests: "Quests",
    toolbarGroup: "Group",
    toolbarNews: "News",
    toolbarWiki: "Mondria Wiki",
    toolbarSettings: "Settings",
    toolbarDuel: "PvP Duel",
    toolbarArena: "Battle Arena",
    toolbarDungeon: "Mystery Dungeon",
    panelNews: "News and Updates",
    panelWiki: "Mondria Wiki · Pokédex",
    closeWindow: "Close window",
    profileTrainer: "TRAINER",
    profileMoney: "Money",
    minimap: "Minimap",
    groupShared: "SHARED GROUP",
    groupActive: "Team connected",
    groupWaiting: "Waiting for trainers",
    groupInviteGuide: "Invite your team",
    groupYou: "You",
    groupOnline: "Online",
    groupAvailable: "Available slot",
    groupCoopNote: "The cooperative encounter appears on the battle screen.",
    groupLeave: "Leave group",
    groupTouchInvite: "To invite someone, tap a nearby trainer and select «Invite to group».",
    groupMouseInvite: "To invite someone, right-click a nearby trainer and select «Invite to group».",
    groupMaxPlayers: "Maximum 3 players, including you.",
    newsHeading: "MONDRIA CHRONICLES · NEWS & UPDATES",
    newsLatestVersion: "Latest version",
    newsUpdates: "Updates",
    newsLastPublication: "Last published",
    newsLoading: "Loading news...",
    newsFailed: "Couldn't load the news.",
    newsRetry: "Try again",
    newsFallbackEntry: "Update",
    friendsAccessible: "Friends and private messages",
    friendsContacts: "contacts",
    friendsAll: "All",
    friendsOnlyOnline: "Online",
    friendsConnected: "online",
    friendsRefresh: "Refresh",
    friendsWantsAdd: "wants to add you.",
    friendsFind: "Search friends...",
    friendsSearchAria: "Search friends",
    friendsNoResults: "No results",
    friendsNoFriends: "You don't have any friends yet",
    friendsTryAnother: "Try a different name.",
    friendsAddHint: "Right-click another trainer and select «Add friend».",
    friendsOnline: "Online",
    friendsOffline: "Offline",
    friendsRemove: "Remove friend",
    friendsConfirmRemove: "Yes, remove",
    friendsCancelRemove: "Cancel",
    friendsNoMessages: "No messages with this friend yet.",
    friendsPrivateMessage: "Write a private message...",
    friendsNotOnline: "Friend is offline",
    friendsSend: "Send",
    friendsWelcome: "Connect with other trainers",
    friendsWelcomeInfo: "Your private conversations will appear here after you add a friend.",
    friendsSpriteUnavailable: "Sprite unavailable",
    shopDetailTitle: "DETAILS",
    bag: "Bag",
    map: "Map",
    trade: "Trade",
    logout: "Logout",
    empty: "Empty",
    info: "Info",
    playerName: "Player name",
    requestTrade: "Request Trade",
    global: "Global",
    whisper: "Whisper",
    system: "System",
    chatPlaceholder:
      "Global chat · /w name message · /command",
    send: "Send",
    position: "Position",
    trainerLevel: "Trainer Lv.",
    fishingLevel: "Fishing Lv.",
    moveHint:
      "Move: WASD / Arrow keys / Left stick · Interact: Space / A · Cursor: Right stick · Left click: RB · Right click: RT · Keyboard: Guide",
    battleChooseReplacement: "Choose a replacement",
    battleWhatDo: "What will you do?",
    battleFight: "Fight",
    battleRun: "Run",
    battleBack: "Back",
    battleContinue: "Continue",
    battleNoItems: "No items in this pocket.",
    battleReadyItem: "Ready to use in this battle.",
    battleCannotUseItem: "This item cannot be used right now.",
    battlePocketEmpty: "This pocket is empty.",
    battleFinished: "Battle finished",
    battleDraw: "Draw",
    battleEnded: "Battle ended",
    battleEscaped: "Got away safely",
    battleCommandFailed: "Battle command failed.",
    battleRunSent: "Run command sent.",
    battleCaptured: "Pokémon captured!",
    battleWaitingServer: "Waiting for server…",
    battleCapturedAdded: "was added to your collection.",
    tradeRequest: "Trade request",
    wantsTrade: "wants to trade with you.",
    accept: "Accept",
    decline: "Decline",
    noItemsPocket: "No items in this pocket.",
    choosePokemon: "Choose a Pokémon",
    learnMove: "Learn move",
    chooseMoveSlot: "Choose the move slot to replace.",
    emptySlot: "Empty slot",
    forgetMoveConfirm: "Are you sure you want to forget {current} to learn {next}?",
    moveRelearner: "Move Relearner",
    moveTutor: "Move Tutor",
    chooseYourPokemon: "Choose your Pokémon.",
  },
} as const;

export type TranslationKey =
  keyof typeof MESSAGES.es;

export function normalizeLanguage(
  value: string | null | undefined,
): AppLanguage {
  if (
    value === "pt-BR" ||
    value === "pt" ||
    value === "br"
  ) {
    return "pt-BR";
  }

  return value === "en"
    ? "en"
    : "es";
}

export function loadStoredLanguage(
  storage: Pick<Storage, "getItem">,
): AppLanguage {
  return normalizeLanguage(
    storage.getItem(
      LANGUAGE_STORAGE_KEY,
    ),
  );
}

export function saveLanguage(
  storage: Pick<Storage, "setItem">,
  language: AppLanguage,
): void {
  storage.setItem(
    LANGUAGE_STORAGE_KEY,
    language,
  );
}

export function t(
  language: AppLanguage,
  key: TranslationKey,
): string {
  return MESSAGES[language][key];
}

export function languageLabel(
  language: AppLanguage,
): string {
  switch (language) {
    case "en":
      return "ING";
    case "pt-BR":
      return "BR";
    default:
      return "ESP";
  }
}

export function legacyLanguageCode(
  language: AppLanguage,
): 0 | 1 | 5 {
  switch (language) {
    case "en":
      return 0;
    case "pt-BR":
      return 1;
    default:
      return 5;
  }
}

export function languageAssetFolder(
  language: AppLanguage,
): "spanish" | "english" | "portuguese" {
  switch (language) {
    case "en":
      return "english";
    case "pt-BR":
      return "portuguese";
    default:
      return "spanish";
  }
}
