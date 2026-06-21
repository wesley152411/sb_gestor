import * as db from './database.js';

// ================= ESTADO GLOBAL DO APP =================
let currentDecorator = null;
let currentView = 'dashboard';
let currentSubTab = 'acervo';
let currentCommTab = 'chat'; // 'chat' ou 'forum'
let activeChatContactId = null;
let selectedForumCategory = 'Todos';
let b2bCart = []; // [{ item, quantity }]
let systemNotifications = [];
let selectedPartyFormItems = []; // [{ item, quantity }] para o formulário de festas
let mypageCoverUrl = ''; // URL da foto de capa da Minha Página
let analyticsCharts = {}; // Instâncias dos gráficos Chart.js (para destruir antes de recriar)
let selectedItemForRent = null;

// ================= PRESETS DE IMAGEM FALLBACK =================
function getPlaceholderImage(name) {
  const cleanName = name.toLowerCase();
  if (cleanName.includes('cadeira') || cleanName.includes('poltrona') || cleanName.includes('sofá')) {
    return "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=400&q=80"; // Cadeira
  }
  if (cleanName.includes('mesa') || cleanName.includes('aparador') || cleanName.includes('banco')) {
    return "https://images.unsplash.com/photo-1530018607912-eff2df114fbe?w=400&q=80"; // Mesa
  }
  if (cleanName.includes('vaso') || cleanName.includes('murano') || cleanName.includes('arranjo')) {
    return "https://images.unsplash.com/photo-1578500494198-246f612d3b3d?w=400&q=80"; // Vaso
  }
  if (cleanName.includes('lustre') || cleanName.includes('luz') || cleanName.includes('iluminação')) {
    return "https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&q=80"; // Lustre
  }
  return "https://images.unsplash.com/photo-1513151233558-d860c5398176?w=400&q=80"; // Genérico (Decorativo)
}

// ================= INICIALIZAÇÃO =================
window.addEventListener('DOMContentLoaded', async () => {
  // Inicializar ícones Lucide se carregado (usando FontAwesome no HTML principal, mas mantendo suporte)
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Obter decoradora atual logada (Elite Decorations por padrão dec-1)
  const decorators = await db.getDecorators();
  currentDecorator = decorators.find(d => d.id === 'dec-1') || decorators[0];

  // Carregar credenciais salvas do Supabase se existirem
  const saved = db.getSavedCredentials();
  if (saved.url && saved.key) {
    db.initSupabase(saved.url, saved.key);
  }

  updateSupabaseStatusIndicator();

  // Carregar dados na interface
  updateProfileUI();
  setupEventListeners();
  loadNotifications();
  
  // Renderizar a tela ativa inicial (Analytics)
  switchView('analytics');
});

// ================= GERENCIAMENTO DE INTERFACE E EVENTOS =================
function setupEventListeners() {

  // --- acordeão DA SIDEBAR (DASHBOARD) ---
  const accordionTrigger = document.getElementById('accordion-trigger-dashboard');
  const accordionEl = document.getElementById('nav-accordion-dashboard');
  
  // Abrir acordeao por padrao
  accordionEl.classList.add('open');


  accordionTrigger.addEventListener('click', (e) => {
    e.preventDefault();
    accordionEl.classList.toggle('open');
  });

  // --- NAVEGAÇÃO DOS SUBITENS DO ACORDEÃO ---
  document.querySelectorAll('.nav-submenu-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const view = item.getAttribute('data-view');
      document.querySelectorAll('.nav-submenu-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      switchView(view);
    });
  });

  // --- NAVEGAÇÃO DA SIDEBAR (itens normais, excluindo o acordeão) ---
  document.querySelectorAll('.nav-menu > li.nav-item:not(.nav-accordion)').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const view = item.getAttribute('data-view');
      switchView(view);
    });
  });

  // --- BUSCA DINÂMICA ---
  document.getElementById('inventory-search').addEventListener('input', (e) => {
    renderInventory(e.target.value);
  });

  document.getElementById('market-search').addEventListener('input', (e) => {
    renderMarketplace(e.target.value);
  });

  // --- NAVEGAÇÃO COMUNICAÇÃO (CHAT vs FÓRUM) ---
  document.getElementById('comm-tab-chat-btn').addEventListener('click', () => {
    switchCommTab('chat');
  });
  document.getElementById('comm-tab-forum-btn').addEventListener('click', () => {
    switchCommTab('forum');
  });

  // --- SISTEMA DE MODAIS ---
  // Fechar modais genérico
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      closeAllModals();
    });
  });

  // Modal Inventário: Abrir Novo
  document.getElementById('btn-add-inventory-item').addEventListener('click', () => {
    openInventoryModal();
  });

  // Modal Insumo: Abrir Novo
  document.getElementById('btn-add-consumable').addEventListener('click', () => {
    openConsumableModal();
  });

  // BOTÃO visível na aba Inventário
  document.getElementById('btn-add-consumable-visible').addEventListener('click', () => {
    openConsumableModal();
  });

  // Modal Carrinho: Abrir
  document.getElementById('btn-open-cart').addEventListener('click', () => {
    openCartModal();
  });

  // Modal Fórum: Abrir Novo
  document.getElementById('btn-new-forum-post').addEventListener('click', () => {
    openForumPostModal();
  });

  // --- SUBMISSÃO DE FORMULÁRIOS ---
  // Perfil da Decoradora
  document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const updated = {
      id: currentDecorator.id,
      name: document.getElementById('sett-profile-name').value,
      location: document.getElementById('sett-profile-location').value,
      avatar_url: document.getElementById('sett-profile-avatar').value,
      membership_level: currentDecorator.membership_level
    };
    currentDecorator = await db.saveDecoratorProfile(updated);
    updateProfileUI();
    addSystemNotification("Perfil atualizado", "Suas informações de decoradora foram atualizadas com sucesso!");
    alert("Perfil atualizado com sucesso!");
  });

  // Conexão Supabase
  document.getElementById('btn-connect-supabase').addEventListener('click', () => {
    const url = document.getElementById('sett-supabase-url').value.trim();
    const key = document.getElementById('sett-supabase-key').value.trim();

    if (!url || !key) {
      alert("Por favor, preencha a URL e a ANON KEY para conectar.");
      return;
    }

    const success = db.initSupabase(url, key);
    if (success) {
      alert("Supabase conectado com sucesso! O sistema recarregará as informações.");
      updateSupabaseStatusIndicator();
      switchView('settings');
    } else {
      alert("Falha ao inicializar o Supabase. Verifique suas credenciais e console do navegador.");
    }
  });

  // Desconectar Supabase
  document.getElementById('btn-disconnect-supabase').addEventListener('click', () => {
    db.disconnectSupabase();
    document.getElementById('sett-supabase-url').value = '';
    document.getElementById('sett-supabase-key').value = '';
    updateSupabaseStatusIndicator();
    alert("Supabase desconectado! Voltando a operar no modo LocalStorage.");
    switchView('settings');
  });

  // Popular Supabase Mock
  document.getElementById('btn-seed-supabase').addEventListener('click', async () => {
    if (confirm("Deseja popular seu banco Supabase com dados simulados de teste? Isso ajudará você a visualizar o app em ação imediatamente.")) {
      const res = await db.seedSupabase();
      alert(res.message);
      if (res.success) {
        switchView('analytics');
      }
    }
  });

  // Formulário de Cadastro/Edição de Item
  document.getElementById('inventory-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('inv-form-id').value;
    const name = document.getElementById('inv-form-name').value;
    const description = document.getElementById('inv-form-desc').value;
    let image_url = document.getElementById('inv-form-image').value;
    const status = document.getElementById('inv-form-status').value;
    const stock_quantity = parseInt(document.getElementById('inv-form-qty').value) || 0;
    const rental_price = parseFloat(document.getElementById('inv-form-rental').value) || 0;
    const internal_cost = parseFloat(document.getElementById('inv-form-cost').value) || 0;

    if (!image_url) {
      image_url = getPlaceholderImage(name);
    }

    const itemData = {
      decorator_id: currentDecorator.id,
      name,
      description,
      image_url,
      status,
      stock_quantity,
      rental_price,
      internal_cost
    };

    if (id) itemData.id = id;

    await db.saveInventoryItem(itemData);
    closeAllModals();
    renderInventory();
    addSystemNotification(
      id ? "Item Atualizado" : "Novo Item Cadastrado", 
      `O item "${name}" foi salvo com sucesso no seu acervo.`
    );
  });

  // Formulário de Cadastro/Edição de Insumo (Consumable)
  document.getElementById('consumable-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('con-form-id').value;
    const name = document.getElementById('con-form-name').value;
    const category = document.getElementById('con-form-category').value;
    const current_quantity = parseInt(document.getElementById('con-form-qty').value) || 0;
    const min_quantity = parseInt(document.getElementById('con-form-min').value) || 0;
    const unit = document.getElementById('con-form-unit').value;

    const consumableData = {
      decorator_id: currentDecorator.id,
      name,
      category,
      current_quantity,
      min_quantity,
      unit
    };

    if (id) consumableData.id = id;

    await db.saveConsumable(consumableData);
    closeAllModals();
    renderInventory();
    
    // Verificar estoque baixo para Notificação
    if (current_quantity < min_quantity) {
      addSystemNotification(
        "Alerta de Estoque Baixo", 
        `O insumo "${name}" está operando com apenas ${current_quantity} ${unit} (mínimo: ${min_quantity} ${unit}).`, 
        true
      );
    }
  });

  // Formulário de Criação de Post no Fórum
  document.getElementById('forum-post-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('post-form-title').value;
    const category = document.getElementById('post-form-cat').value;
    const content = document.getElementById('post-form-content').value;

    const newPost = {
      author_id: currentDecorator.id,
      title,
      category,
      content
    };

    await db.saveForumPost(newPost);
    closeAllModals();
    renderForum();
    addSystemNotification("Discussão Publicada", `Seu tópico "${title}" foi adicionado ao fórum.`);
  });

  // Enviar Mensagem no Chat
  document.getElementById('chat-send-btn').addEventListener('click', () => {
    sendActiveChatMessage();
  });
  document.getElementById('chat-input-field').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendActiveChatMessage();
  });

  // Notificações Bell Toggle
  document.getElementById('bell-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    const dropdown = document.getElementById('notifications-dropdown');
    dropdown.style.display = dropdown.style.display === 'flex' ? 'none' : 'flex';
  });

  document.getElementById('clear-notifications').addEventListener('click', () => {
    systemNotifications = [];
    renderNotificationsDropdown();
  });

  // Clicar fora para fechar notificações
  document.addEventListener('click', () => {
    document.getElementById('notifications-dropdown').style.display = 'none';
  });

  document.getElementById('notifications-dropdown').addEventListener('click', (e) => {
    e.stopPropagation();
  });

  // Filtros de Categoria do Fórum
  document.querySelectorAll('[data-forum-cat]').forEach(item => {
    item.addEventListener('click', () => {
      document.querySelectorAll('[data-forum-cat]').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      selectedForumCategory = item.getAttribute('data-forum-cat');
      renderForum();
    });
  });

  // Finalizar Compra / Reserva no Carrinho B2B
  document.getElementById('btn-checkout-cart').addEventListener('click', () => {
    processCartCheckout();
  });

  // Modal: Alugar Peça Direto (Marketplace)
  document.getElementById('rent-item-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedItemForRent) return;

    const dateVal = document.getElementById('rent-item-date').value;
    const obsVal = document.getElementById('rent-item-obs').value;

    const orderData = {
      renter_id: currentDecorator.id,
      owner_id: selectedItemForRent.decorator_id,
      item_id: selectedItemForRent.id,
      event_date: dateVal,
      observation: obsVal,
      total_value: selectedItemForRent.rental_price,
      items: [{ item: selectedItemForRent, quantity: 1 }] // Mantido para compatibilidade com partes antigas do sistema
    };

    await db.saveRentalOrder(orderData);
    
    // Notificação do sistema simulando que chegou para o decorador dono da peça
    addSystemNotification(`Sua peça "${selectedItemForRent.name}" foi solicitada para aluguel por ${currentDecorator.name}.`);

    document.getElementById('modal-rent-item').classList.remove('active');
    selectedItemForRent = null;
    
    // Atualiza a visualização do acervo para exibir a borda nos itens alugados
    renderAcervoGrid();
  });

  // --- FASE 2: EVENTOS E CHECKLISTS ---
  // Limpar formulário de festa
  document.getElementById('btn-clear-partyform').addEventListener('click', () => {
    clearPartyForm();
  });

  // Alteração de data para re-checar conflitos
  document.getElementById('pf-event-date').addEventListener('change', () => {
    verifyAllPartyFormConflicts();
  });

  // SUBMISSÃO do formulário de festa
  document.getElementById('partyform-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await processPartyFormSubmit();
  });

  // --- BOTÃO DE ADIÇÃO (ABRE MODAL DE KIT DIRETAMENTE) ---
  document.getElementById('btn-add-dropdown-trigger').addEventListener('click', () => {
    openKitModal();
  });

  // --- BOTÃO + ADICIONAR MAIS ITENS (Formulário de Festas) ---
  document.getElementById('btn-add-more-items').addEventListener('click', () => {
    openItemSearchModal();
  });

  // Busca dinâmica no modal de busca rápida
  document.getElementById('item-search-query').addEventListener('input', (e) => {
    renderItemSearchResults(e.target.value);
  });

  // Busca dinâmica de itens dentro do modal de Kit
  document.getElementById('kit-item-search').addEventListener('input', (e) => {
    renderKitItemSearchResults(e.target.value);
  });

  // Formulário de Kit
  document.getElementById('kit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveKitFromForm();
  });

  // --- KIT MODAL: DRAG & DROP + FILE PICKER ---
  const dropzone   = document.getElementById('kit-media-dropzone');
  const fileInput  = document.getElementById('kit-form-file');
  const fileBtn    = document.getElementById('kit-file-btn');
  const urlInput   = document.getElementById('kit-form-image');
  const previewImg = document.getElementById('kit-media-preview');
  const dropInner  = document.getElementById('kit-dropzone-inner');

  function showKitPreview(src) {
    previewImg.src = src;
    previewImg.style.display = 'block';
    dropInner.style.display  = 'none';
  }

  // Click na zona = abre file picker
  dropzone.addEventListener('click', () => fileInput.click());

  // File selected via picker
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      urlInput.value = '';
      showKitPreview(ev.target.result);
      dropzone.dataset.localSrc = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  // File picker button
  fileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  // Drag over
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));

  // Drop
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      urlInput.value = '';
      showKitPreview(ev.target.result);
      dropzone.dataset.localSrc = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  // URL input: atualiza preview ao colar/digitar
  urlInput.addEventListener('input', () => {
    const v = urlInput.value.trim();
    if (v) {
      dropzone.dataset.localSrc = '';
      showKitPreview(v);
    } else {
      previewImg.style.display = 'none';
      dropInner.style.display  = 'flex';
    }
  });

  // --- SUBTABS DO INVENTÁRIO (2 abas: Acervo + Inventário) ---
  document.querySelectorAll('.subtab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.subtab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const tab = btn.getAttribute('data-tab');
      currentSubTab = tab;

      // Mostrar/ocultar conteúdo das 2 abas
      document.getElementById('tab-acervo-content').style.display  = tab === 'acervo'    ? 'block' : 'none';
      document.getElementById('tab-warehouse-content').style.display = tab === 'warehouse' ? 'block' : 'none';

      // BOTÃO ADICIONAR só aparece na aba Acervo
      document.getElementById('add-dropdown-wrapper').style.display = tab === 'acervo' ? '' : 'none';

      renderInventory();
    });
  });

  // --- MINHA PÁGINA DO MARKETPLACE ---

  // Botão "Minha Página" no header do marketplace
  document.getElementById('btn-minha-pagina').addEventListener('click', () => {
    switchView('mypage');
  });

  // Botão "Voltar ao Marketplace"
  document.getElementById('btn-back-to-marketplace').addEventListener('click', () => {
    switchView('marketplace');
  });

  // Botão "Editar Perfil" (abre o modal)
  document.getElementById('btn-open-edit-profile').addEventListener('click', () => {
    // Preenche o formulário com os dados atuais
    document.getElementById('mypage-edit-instagram').value = currentDecorator.instagram || '';
    document.getElementById('mypage-edit-whatsapp').value = currentDecorator.whatsapp || '';
    document.getElementById('mypage-edit-phone').value = currentDecorator.phone || '';
    document.getElementById('mypage-edit-location').value = currentDecorator.location || '';
    document.getElementById('mypage-edit-about').value = currentDecorator.about || '';
    
    document.getElementById('modal-edit-profile').classList.add('active');
  });

  // Botão "Importar Itens do Inventário" (items section)
  document.getElementById('btn-import-from-inventory-2').addEventListener('click', () => {
    openImportInventoryModal();
  });

  // Cover Photo: clique para upload
  document.getElementById('mypage-cover').addEventListener('click', () => {
    document.getElementById('mypage-cover-file').click();
  });

  // Cover Photo: processar arquivo selecionado
  document.getElementById('mypage-cover-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      mypageCoverUrl = ev.target.result;
      
      // Atualiza o objeto e salva no banco de dados
      currentDecorator = {
        ...currentDecorator,
        cover_url: mypageCoverUrl
      };
      await db.saveDecoratorProfile(currentDecorator);

      const img = document.getElementById('mypage-cover-img');
      img.src = mypageCoverUrl;
      img.style.display = 'block';
      addSystemNotification('Capa Atualizada', 'A foto de capa foi salva com sucesso!');
    };
    reader.readAsDataURL(file);
  });

  // Avatar Photo: clique para upload
  document.getElementById('mypage-avatar').addEventListener('click', () => {
    document.getElementById('mypage-avatar-file').click();
  });
  document.getElementById('current-user-avatar').addEventListener('click', () => {
    document.getElementById('mypage-avatar-file').click();
  });

  // Avatar Photo: processar arquivo selecionado
  document.getElementById('mypage-avatar-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const newAvatarUrl = ev.target.result;
      
      // Atualiza o objeto e salva no banco de dados
      currentDecorator = {
        ...currentDecorator,
        avatar_url: newAvatarUrl
      };
      await db.saveDecoratorProfile(currentDecorator);

      // Atualiza a imagem na página e na sidebar
      document.getElementById('mypage-avatar').src = newAvatarUrl;
      document.getElementById('current-user-avatar').src = newAvatarUrl;
      addSystemNotification('Foto de Perfil Atualizada', 'A foto de perfil foi salva com sucesso!');
    };
    reader.readAsDataURL(file);
  });


  // Busca dinâmica no modal de importação
  document.getElementById('import-inv-search').addEventListener('input', (e) => {
    renderImportInventoryResults(e.target.value);
  });

  // Botão "Salvar Alterações" no Perfil
  document.getElementById('btn-save-mypage-profile').addEventListener('click', async () => {
    const instagram = document.getElementById('mypage-edit-instagram').value;
    const whatsapp = document.getElementById('mypage-edit-whatsapp').value;
    const phone = document.getElementById('mypage-edit-phone').value;
    const location = document.getElementById('mypage-edit-location').value;
    const about = document.getElementById('mypage-edit-about').value;

    // Atualiza o objeto do decorador atual e salva no banco
    currentDecorator = {
      ...currentDecorator,
      instagram,
      whatsapp,
      phone,
      location,
      about
    };

    await db.saveDecoratorProfile(currentDecorator);
    
    // Fecha o modal e re-renderiza toda a página com os dados atualizados
    closeAllModals();
    await loadMyPage();
    updateProfileUI();
    addSystemNotification('Perfil Atualizado', 'Suas informações públicas foram salvas no banco de dados!');
  });
}

// Alternar visualização ativa (Roteador SPA)
async function switchView(viewName) {
  currentView = viewName;
  
  // Atualizar classe ativa na Sidebar (itens normais, fora do acordeão)
  document.querySelectorAll('.nav-menu > li.nav-item:not(.nav-accordion)').forEach(item => {
    item.classList.remove('active');
    if (item.getAttribute('data-view') === viewName) {
      item.classList.add('active');
    }
  });

  // Se a view for do grupo do acordeão, garante que está aberto e atualiza submenu ativo
  const dashboardViews = ['analytics', 'clientdb'];
  if (dashboardViews.includes(viewName)) {
    const accordionEl = document.getElementById('nav-accordion-dashboard');
    if (accordionEl) accordionEl.classList.add('open');
    document.querySelectorAll('.nav-submenu-item').forEach(item => {
      item.classList.remove('active');
      if (item.getAttribute('data-view') === viewName) {
        item.classList.add('active');
      }
    });
  } else {
    // Ao navegar para fora do grupo Dashboard, remove ativo dos subitens
    document.querySelectorAll('.nav-submenu-item').forEach(i => i.classList.remove('active'));
  }

  // Atualizar visibilidade das seções
  document.querySelectorAll('.view-section').forEach(section => {
    section.classList.remove('active');
  });
  
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add('active');

  // Ajustar títulos e botões de cabeçalho
  const viewTitle = document.getElementById('view-title');
  if (viewName === 'analytics') {
    viewTitle.textContent = "Analytics";
    await loadAnalytics();
  } else if (viewName === 'clientdb') {
    viewTitle.textContent = "Banco de Clientes";
    await renderClientsDashboardTable();
    // Ligar busca dinâmica se ainda não estiver
    const searchInput = document.getElementById('client-search');
    if (searchInput && !searchInput._listenerAttached) {
      searchInput.addEventListener('input', (e) => renderClientsDashboardTable(e.target.value));
      searchInput._listenerAttached = true;
    }
  } else if (viewName === 'inventory') {
    viewTitle.textContent = 'Inventário';
    // Reset para aba Acervo ao entrar na view
    currentSubTab = 'acervo';
    document.querySelectorAll('.subtab-btn').forEach(b => b.classList.remove('active'));
    const acervoBtn = document.querySelector('.subtab-btn[data-tab="acervo"]');
    if (acervoBtn) acervoBtn.classList.add('active');
    document.getElementById('tab-acervo-content').style.display  = 'block';
    document.getElementById('tab-warehouse-content').style.display = 'none';
    document.getElementById('add-dropdown-wrapper').style.display = '';
    renderInventory();
  } else if (viewName === 'marketplace') {
    viewTitle.textContent = "Marketplace B2B";
    await loadMarketplace();
  } else if (viewName === 'mypage') {
    viewTitle.textContent = "Minha Página";
    await loadMyPage();
  } else if (viewName === 'communication') {
    viewTitle.textContent = "Networking B2B";
    switchCommTab(currentCommTab);
  } else if (viewName === 'partyform') {
    viewTitle.textContent = "Checklist de Festas";
    renderPartyFormItems();
  } else if (viewName === 'settings') {
    viewTitle.textContent = "Configurações";
    loadSettingsFields();
  }
}

// Alternar abas do espaço de comunicação (Chat vs Fórum)
function switchCommTab(tabName) {
  currentCommTab = tabName;
  
  const chatBtn = document.getElementById('comm-tab-chat-btn');
  const forumBtn = document.getElementById('comm-tab-forum-btn');
  
  const chatContacts = document.getElementById('chat-contacts-list');
  const forumCategories = document.getElementById('forum-categories-list');
  
  const chatPanel = document.getElementById('chat-window-panel');
  const forumPanel = document.getElementById('forum-window-panel');

  if (tabName === 'chat') {
    chatBtn.classList.add('active');
    forumBtn.classList.remove('active');
    
    chatContacts.style.display = 'flex';
    forumCategories.style.display = 'none';
    
    chatPanel.style.display = 'flex';
    forumPanel.style.display = 'none';
    
    renderChatContacts();
  } else {
    chatBtn.classList.remove('active');
    forumBtn.classList.add('active');
    
    chatContacts.style.display = 'none';
    forumCategories.style.display = 'flex';
    
    chatPanel.style.display = 'none';
    forumPanel.style.display = 'flex';
    
    renderForum();
  }
}

// Fechar todos os modais ativos
function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.classList.remove('active');
  });
}

// ================= INVENTÁ RIO (ACERVO UNIFICADO + ALMOXARIFADO) =================
async function renderInventory(filterQuery = '') {
  const query = filterQuery.toLowerCase();

  if (currentSubTab === 'acervo') {
    await renderAcervoGrid(query);
    return;
  }

  if (currentSubTab === 'warehouse') {
    const consumables = await db.getConsumables(currentDecorator.id);
    const filtered = consumables.filter(c => c.name.toLowerCase().includes(query) || c.category.toLowerCase().includes(query));
    const container = document.getElementById('table-consumables');
    container.innerHTML = '';

    if (filtered.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: var(--text-light); padding: 30px;">
            Nenhum material de consumo cadastrado no almoxarifado.
          </td>
        </tr>
      `;
      return;
    }

    filtered.forEach(c => {
      const tr = document.createElement('tr');
      const isLow = c.current_quantity < c.min_quantity;
      if (isLow) tr.className = 'low-stock';

      tr.innerHTML = `
        <td>
          <div class="material-cell">
            <div class="material-icon"><i class="fa-solid fa-scissors"></i></div>
            <span>${c.name}</span>
          </div>
        </td>
        <td><span class="category-pill">${c.category}</span></td>
        <td>
          <span class="qty-val">
            ${isLow ? `<span class="low-stock-icon"><i class="fa-solid fa-triangle-exclamation"></i></span>` : ''}
            ${c.current_quantity} ${c.unit}
          </span>
        </td>
        <td><span style="color: var(--text-secondary); font-weight: 500;">${c.min_quantity} ${c.unit}</span></td>
        <td style="text-align: right;">
          <div style="display: inline-flex; gap: 8px;">
            <button class="card-btn-edit" style="padding: 6px 12px;" data-edit-con-id="${c.id}">Editar</button>
            <button class="card-btn-del" style="padding: 6px 10px;" data-del-con-id="${c.id}"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      `;

      tr.querySelector('[data-edit-con-id]').addEventListener('click', () => openConsumableModal(c));
      tr.querySelector('[data-del-con-id]').addEventListener('click', async () => {
        if (confirm(`Deseja excluir o material "${c.name}" do almoxarifado?`)) {
          await db.deleteConsumable(c.id);
          renderInventory();
          addSystemNotification('Material Removido', `O insumo "${c.name}" foi deletado do almoxarifado.`);
        }
      });

      container.appendChild(tr);
    });
  }
}

// Grid unificado: itens avulsos (público + privado) + kits de decoração
async function renderAcervoGrid(query = '') {
  const container = document.getElementById('grid-acervo-items');
  container.innerHTML = '';

  const [items, kits, events, orders] = await Promise.all([
    db.getInventoryItems(currentDecorator.id),
    db.getKits(currentDecorator.id),
    db.getPartyEvents(),
    db.getRentalOrders(currentDecorator.id)
  ]);

  // Calcular alocações confirmadas
  const alocated = {};
  events.filter(e => e.status === 'Confirmado').forEach(evt => {
    (evt.items || []).forEach(it => {
      alocated[it.id] = (alocated[it.id] || 0) + it.quantity;
    });
  });

  // Filtrar itens avulsos (todos: público + privado)
  const filteredItems = items.filter(item => {
    const matchesQuery = item.name.toLowerCase().includes(query) || (item.description || '').toLowerCase().includes(query);
    return matchesQuery;
  });

  // Filtrar kits
  const filteredKits = kits.filter(k =>
    k.name.toLowerCase().includes(query) || (k.description || '').toLowerCase().includes(query)
  );

  if (filteredItems.length === 0 && filteredKits.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: var(--text-light);">
        <i class="fa-solid fa-boxes-stacked" style="font-size:40px; opacity:0.3; display:block; margin-bottom:16px;"></i>
        Nenhum item ou kit cadastrado. Clique em <strong>ADICIONAR</strong> para começar.
      </div>
    `;
    return;
  }

  // --- Renderizar Kits primeiro ---
  filteredKits.forEach(kit => {
    const card = document.createElement('div');
    card.className = 'kit-card-in-acervo';
    const totalItems = (kit.items || []).reduce((s, i) => s + (i.quantity || 0), 0);
    const previewItems = (kit.items || []).slice(0, 3);
    const imgSrc = kit.image_url || 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=400&q=80';
    const valueLine = kit.value ? `<span style="font-size:15px; font-weight:800; color:var(--primary-color);">R$ ${parseFloat(kit.value).toFixed(2)}</span>` : '';

    card.innerHTML = `
      <div class="card-header-img" style="position:relative;">
        <img class="card-img" src="${imgSrc}" alt="${kit.name}">
        <span class="acervo-kit-badge"><i class="fa-solid fa-layer-group"></i> Kit</span>
      </div>
      <div class="card-body">
        <div>
          <h3 class="card-title">${kit.name}</h3>
          <p class="card-desc">${kit.description || ''}</p>
        </div>
        <div>
          <div class="card-stats">
            <div class="stat-group">
              <span class="stat-label">Total de peças</span>
              <span class="stat-val">${totalItems} un</span>
            </div>
            <div class="stat-group" style="text-align:right;">
              ${valueLine}
            </div>
          </div>
          <div style="font-size:11px; color:var(--text-secondary); margin-bottom:8px;">
            ${previewItems.map(it => `${it.name} x${it.quantity}`).join(' &bull; ')}
            ${(kit.items || []).length > 3 ? ` +${(kit.items || []).length - 3} mais` : ''}
          </div>
          <div class="card-actions" style="flex-direction: column; gap: 8px;">
            <button class="btn-primary" style="width:100%; justify-content:center; font-size:11px; padding:6px;" data-kit-pf="${kit.id}">
              <i class="fa-solid fa-file-circle-plus"></i> Adicionar ao Formulário
            </button>
            <div style="display:flex; gap:8px; width:100%;">
              <button class="card-btn-edit" style="flex:1;" data-kit-edit="${kit.id}">Editar</button>
              <button class="card-btn-del" data-kit-del="${kit.id}"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
        </div>
      </div>
    `;

    card.querySelector(`[data-kit-pf]`).addEventListener('click', () => addKitToPartyForm(kit));
    card.querySelector(`[data-kit-edit]`).addEventListener('click', () => openKitModal(kit));
    card.querySelector(`[data-kit-del]`).addEventListener('click', async () => {
      if (confirm(`Deseja remover o Kit "${kit.name}"?`)) {
        await db.deleteKit(kit.id);
        renderInventory();
        addSystemNotification('Kit Removido', `O kit "${kit.name}" foi deletado.`);
      }
    });

    container.appendChild(card);
  });

  // --- Renderizar Itens Avulsos ---
  filteredItems.forEach(item => {
    const availableStock = item.stock_quantity - (alocated[item.id] || 0);
    
    // Check if there are active rentals for this item where the decorator is either the owner or the renter
    // For simplicity, we just check if it's in the orders list
    const activeRentals = orders.filter(o => (o.item_id === item.id || (o.items && o.items.some(i => i.item.id === item.id))) && o.status !== 'Devolvido' && o.status !== 'Cancelado');
    const isRented = activeRentals.length > 0;
    
    const card = document.createElement('div');
    card.className = `inventory-card ${isRented ? 'rented-item-border' : ''}`;

    card.innerHTML = `
      ${isRented ? '<span class="rented-item-badge">Alugado</span>' : ''}
      <div class="card-header-img">
        <img class="card-img" src="${item.image_url}" alt="${item.name}">
        <span class="card-badge ${item.status === 'Público' ? 'public' : 'private'}">${item.status}</span>
      </div>
      <div class="card-body">
        <div>
          <h3 class="card-title">${item.name}</h3>
          <p class="card-desc">${item.description || 'Sem descrição.'}</p>
        </div>
        <div>
          <div class="card-stats">
            <div class="stat-group">
              <span class="stat-label">Estoque Livre</span>
              <span class="stat-val">${availableStock} un</span>
            </div>
            <div class="stat-group" style="text-align: right;">
              <span class="stat-label">${item.status === 'Público' ? 'Locação B2B' : 'Custo Unitário'}</span>
              <span class="stat-val">R$ ${(item.status === 'Público' ? item.rental_price : item.internal_cost).toFixed(2)}</span>
            </div>
          </div>
          <div class="card-actions" style="flex-direction: column; gap: 8px;">
            <div style="display: flex; gap: 8px; width: 100%;">
              <button class="card-btn-edit" style="flex: 1;" data-edit-item-id="${item.id}">Editar</button>
              <button class="card-btn-del" data-del-item-id="${item.id}"><i class="fa-solid fa-trash"></i></button>
            </div>
            <button class="btn-primary" style="width: 100%; justify-content: center; font-size: 11px; padding: 6px;" data-add-to-pf-id="${item.id}">
              <i class="fa-solid fa-file-circle-plus"></i> Adicionar ao Formulário
            </button>
          </div>
        </div>
      </div>
    `;

    card.querySelector('.card-btn-edit').addEventListener('click', () => openInventoryModal(item));
    card.querySelector('.card-btn-del').addEventListener('click', async () => {
      if (confirm(`Deseja realmente deletar o item "${item.name}" do seu acervo?`)) {
        await db.deleteInventoryItem(item.id);
        renderInventory();
        addSystemNotification('Item Removido', `O item "${item.name}" foi deletado do acervo.`);
      }
    });
    card.querySelector(`[data-add-to-pf-id]`).addEventListener('click', () => addItemToPartyForm(item));

    container.appendChild(card);
  });
}

// Abrir Modal de Inventário
function openInventoryModal(item = null) {
  const modal = document.getElementById('modal-inventory');
  const title = document.getElementById('inventory-modal-title');
  const form = document.getElementById('inventory-form');
  
  form.reset();
  
  if (item) {
    title.textContent = "Editar Item do Acervo";
    document.getElementById('inv-form-id').value = item.id;
    document.getElementById('inv-form-name').value = item.name;
    document.getElementById('inv-form-desc').value = item.description || '';
    document.getElementById('inv-form-image').value = item.image_url || '';
    document.getElementById('inv-form-status').value = item.status;
    document.getElementById('inv-form-qty').value = item.stock_quantity;
    document.getElementById('inv-form-rental').value = item.rental_price;
    document.getElementById('inv-form-cost').value = item.internal_cost;
  } else {
    title.textContent = "Novo Item no Acervo";
    document.getElementById('inv-form-id').value = '';
    // Status herda o tipo da aba ativa se for válido
    document.getElementById('inv-form-status').value = currentSubTab === 'private' ? 'Privado' : 'Público';
  }

  modal.classList.add('active');
}

// Abrir Modal de Consumíveis
function openConsumableModal(consumable = null) {
  const modal = document.getElementById('modal-consumable');
  const title = document.getElementById('consumable-modal-title');
  const form = document.getElementById('consumable-form');
  
  form.reset();

  if (consumable) {
    title.textContent = "Editar Insumo de Almoxarifado";
    document.getElementById('con-form-id').value = consumable.id;
    document.getElementById('con-form-name').value = consumable.name;
    document.getElementById('con-form-category').value = consumable.category;
    document.getElementById('con-form-qty').value = consumable.current_quantity;
    document.getElementById('con-form-min').value = consumable.min_quantity;
    document.getElementById('con-form-unit').value = consumable.unit;
  } else {
    title.textContent = "Novo Insumo no Almoxarifado";
    document.getElementById('con-form-id').value = '';
  }

  modal.classList.add('active');
}

// ================= MARKETPLACE B2B =================
let selectedPartnerId = 'Todos';

async function loadMarketplace() {
  const decorators = await db.getDecorators();
  const partners = decorators.filter(d => d.id !== currentDecorator.id);

  // Renderizar a lista de parceiras no filtro lateral
  const partnerList = document.getElementById('market-partner-list');
  partnerList.innerHTML = `
    <li class="partner-item ${selectedPartnerId === 'Todos' ? 'active' : ''}" data-partner-filter="Todos">
      <div class="logo-icon" style="width: 32px; height: 32px; font-size: 14px; border-radius: 50%;">T</div>
      <div class="user-info">
        <span class="partner-name">Todas as Lojas</span>
        <span class="partner-loc">Vitrine geral</span>
      </div>
    </li>
  `;

  partners.forEach(p => {
    const li = document.createElement('li');
    li.className = `partner-item ${selectedPartnerId === p.id ? 'active' : ''}`;
    li.setAttribute('data-partner-filter', p.id);
    li.innerHTML = `
      <img class="partner-avatar" src="${p.avatar_url}" alt="${p.name}">
      <div class="user-info">
        <span class="partner-name">${p.name}</span>
        <span class="partner-loc">${p.location}</span>
      </div>
    `;
    partnerList.appendChild(li);
  });

  // Evento de Filtro de Lojas
  document.querySelectorAll('[data-partner-filter]').forEach(li => {
    li.addEventListener('click', () => {
      document.querySelectorAll('[data-partner-filter]').forEach(i => i.classList.remove('active'));
      li.classList.add('active');
      selectedPartnerId = li.getAttribute('data-partner-filter');
      renderMarketplace();
    });
  });

  renderMarketplace();
  updateCartCounter();
}

async function renderMarketplace(searchQuery = "") {
  const items = await db.getInventoryItems();
  const decorators = await db.getDecorators();
  const query = searchQuery.toLowerCase();

  // Filtra itens: devem ser públicos E pertencer a OUTRA decoradora
  let filtered = items.filter(item => 
    item.status === 'Público' && 
    item.decorator_id !== currentDecorator.id &&
    (item.name.toLowerCase().includes(query) || item.description?.toLowerCase().includes(query))
  );

  // Filtra por decoradora parceira se selecionado
  if (selectedPartnerId !== 'Todos') {
    filtered = filtered.filter(item => item.decorator_id === selectedPartnerId);
  }

  const container = document.getElementById('grid-market-items');
  container.innerHTML = "";

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 60px; color: var(--text-light);">
        Nenhuma peça de Locação parceira encontrada para os filtros aplicados.
      </div>
    `;
    return;
  }

  filtered.forEach(item => {
    const owner = decorators.find(d => d.id === item.decorator_id) || { name: "Decoradora Parceira", avatar_url: "" };
    
    const card = document.createElement('div');
    card.className = 'inventory-card';
    card.innerHTML = `
      <div class="card-header-img">
        <img class="card-img" src="${item.image_url}" alt="${item.name}">
      </div>
      <div class="card-body">
        <div>
          <div class="card-owner-info">
            <img class="card-owner-avatar" src="${owner.avatar_url}" alt="${owner.name}">
            <span>${owner.name}</span>
          </div>
          <h3 class="card-title">${item.name}</h3>
          <p class="card-desc">${item.description || 'Sem descrição.'}</p>
        </div>
        <div>
          <div class="card-stats">
            <div class="stat-group">
              <span class="stat-label">Disponível</span>
              <span class="stat-val">${item.stock_quantity} un</span>
            </div>
            <div class="stat-group" style="text-align: right;">
              <span class="stat-label">Locação B2B</span>
              <span class="stat-val" style="color: var(--primary-color);">R$ ${item.rental_price.toFixed(2)}</span>
            </div>
          </div>
          <div class="market-card-actions">
            <button class="btn-add-cart" data-add-to-cart-id="${item.id}">
              <i class="fa-solid fa-cart-plus"></i> Alugar peça
            </button>
          </div>
        </div>
      </div>
    `;

    card.querySelector('[data-add-to-cart-id]').addEventListener('click', () => {
      selectedItemForRent = item;
      document.getElementById('rent-item-name-display').textContent = item.name;
      document.getElementById('rent-item-date').value = '';
      document.getElementById('rent-item-obs').value = '';
      document.getElementById('modal-rent-item').classList.add('active');
    });

    container.appendChild(card);
  });
}

// --- CONTROLE DE CARRINHO (iFood-Style) B2B ---
function addToCart(item) {
  const existing = b2bCart.find(cartItem => cartItem.item.id === item.id);
  
  if (existing) {
    if (existing.quantity >= item.stock_quantity) {
      alert(`Quantidade máxima excedida. A parceira possui apenas ${item.stock_quantity} unidades.`);
      return;
    }
    existing.quantity += 1;
  } else {
    b2bCart.push({ item, quantity: 1 });
  }

  updateCartCounter();
  addSystemNotification("Adicionado ao Carrinho", `1x "${item.name}" foi colocado no seu carrinho.`);
  
  // Feedback sutil no próprio BOTÃO ou aviso temporário
  const notifyBadge = document.getElementById('cart-counter');
  notifyBadge.style.transform = "scale(1.3)";
  setTimeout(() => notifyBadge.style.transform = "scale(1)", 200);
}

function updateCartCounter() {
  const totalItems = b2bCart.reduce((sum, item) => sum + item.quantity, 0);
  document.getElementById('cart-counter').textContent = totalItems;
}

// Abrir modal do carrinho
function openCartModal() {
  const modal = document.getElementById('modal-cart');
  const container = document.getElementById('cart-items-container');
  
  container.innerHTML = "";

  if (b2bCart.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 40px 0; color: var(--text-light);">
        Seu carrinho B2B está vazio.
      </div>
    `;
    document.getElementById('cart-total-price').textContent = "R$ 0,00";
    document.getElementById('btn-checkout-cart').style.display = 'none';
  } else {
    document.getElementById('btn-checkout-cart').style.display = 'block';
    let grandTotal = 0;

    b2bCart.forEach((cartItem, idx) => {
      const { item, quantity } = cartItem;
      const subtotal = item.rental_price * quantity;
      grandTotal += subtotal;

      const row = document.createElement('div');
      row.className = 'cart-item-row';
      row.innerHTML = `
        <img class="cart-item-img" src="${item.image_url}" alt="${item.name}">
        <div class="cart-item-details">
          <h4 class="cart-item-name">${item.name}</h4>
          <span class="cart-item-price">R$ ${item.rental_price.toFixed(2)} un &bull; Sub: R$ ${subtotal.toFixed(2)}</span>
        </div>
        <div class="cart-item-qty-control">
          <button class="cart-qty-btn minus" data-cart-idx="${idx}">-</button>
          <span class="cart-qty-val">${quantity}</span>
          <button class="cart-qty-btn plus" data-cart-idx="${idx}">+</button>
        </div>
        <button class="cart-btn-del" data-cart-del-idx="${idx}"><i class="fa-solid fa-trash-can"></i></button>
      `;

      // Evento de somar
      row.querySelector('.plus').addEventListener('click', () => {
        if (quantity >= item.stock_quantity) {
          alert("Limite de estoque da decoradora atingido.");
          return;
        }
        b2bCart[idx].quantity += 1;
        openCartModal();
        updateCartCounter();
      });

      // Evento de subtrair
      row.querySelector('.minus').addEventListener('click', () => {
        if (quantity <= 1) return;
        b2bCart[idx].quantity -= 1;
        openCartModal();
        updateCartCounter();
      });

      // Evento de deletar do carrinho
      row.querySelector('.cart-btn-del').addEventListener('click', () => {
        b2bCart.splice(idx, 1);
        openCartModal();
        updateCartCounter();
      });

      container.appendChild(row);
    });

    document.getElementById('cart-total-price').textContent = `R$ ${grandTotal.toFixed(2)}`;
  }

  modal.classList.add('active');
}

// Processar pedido de Locação (checkout)
async function processCartCheckout() {
  if (b2bCart.length === 0) return;

  // Como é iFood-style, no B2B agrupamos pedidos por proprietário da peça
  // (Caso tenham peças de donas diferentes, geraríamos pedidos diferentes)
  const ownerId = b2bCart[0].item.decorator_id;
  const isMultiOwner = b2bCart.some(c => c.item.decorator_id !== ownerId);

  if (isMultiOwner) {
    alert("Para fins desta simulação, faça pedidos com itens de apenas uma decoradora por vez.");
    return;
  }

  const grandTotal = b2bCart.reduce((sum, c) => sum + (c.item.rental_price * c.quantity), 0);
  
  const orderDetails = {
    renter_id: currentDecorator.id,
    owner_id: ownerId,
    total_value: grandTotal,
    items: b2bCart.map(c => ({ name: c.item.name, quantity: c.quantity, price: c.item.rental_price }))
  };

  // Salvar pedido
  const savedOrder = await db.saveRentalOrder(orderDetails);
  
  // Atualizar estoque localmente (simulação B2B de Locação)
  for (let cartItem of b2bCart) {
    const item = cartItem.item;
    item.stock_quantity = Math.max(0, item.stock_quantity - cartItem.quantity);
    await db.saveInventoryItem(item);
  }

  // Notificar
  const decorators = await db.getDecorators();
  const ownerDecorator = decorators.find(d => d.id === ownerId);
  
  addSystemNotification(
    "Reserva Concluída", 
    `Seu pedido de Locação de R$ ${grandTotal.toFixed(2)} foi enviado para ${ownerDecorator.name}!`,
    false
  );

  // Limpar carrinho
  b2bCart = [];
  updateCartCounter();
  closeAllModals();
  
  alert("Reserva gerada com sucesso! Você receberá uma confirmação de aceitação da parceira.");
  switchView('analytics');
}

// ================= COMUNICAÇÃO: CHAT EM TEMPO REAL SIMULADO =================
async function renderChatContacts() {
  const decorators = await db.getDecorators();
  const partners = decorators.filter(d => d.id !== currentDecorator.id);

  const container = document.getElementById('chat-contacts-list');
  container.innerHTML = "";

  if (partners.length === 0) {
    container.innerHTML = `<p style="text-align: center; color: var(--text-light); font-size: 12px; margin-top: 20px;">Nenhuma parceira disponível.</p>`;
    return;
  }

  for (let p of partners) {
    // Buscar última mensagem para a pré-visualização
    const messages = await db.getChatMessages(currentDecorator.id, p.id);
    const lastMsg = messages.length > 0 ? messages[messages.length - 1].message : "Nenhuma mensagem trocada";
    
    const card = document.createElement('div');
    card.className = `contact-card ${activeChatContactId === p.id ? 'active' : ''}`;
    card.innerHTML = `
      <div class="contact-avatar-wrapper">
        <img class="contact-avatar" src="${p.avatar_url}" alt="${p.name}">
        <span class="status-dot"></span>
      </div>
      <div class="contact-details">
        <div class="contact-header">
          <span class="contact-name">${p.name}</span>
        </div>
        <span class="contact-lastmsg">${lastMsg}</span>
      </div>
    `;

    card.addEventListener('click', () => {
      selectChatContact(p);
    });

    container.appendChild(card);
  }
}

async function selectChatContact(partner) {
  activeChatContactId = partner.id;
  
  // Atualizar lista visualmente
  document.querySelectorAll('.contact-card').forEach(card => card.classList.remove('active'));
  renderChatContacts(); // recarrega para marcar active correto

  // Habilitar painel
  document.getElementById('chat-active-avatar').src = partner.avatar_url;
  document.getElementById('chat-active-avatar').style.display = 'block';
  document.getElementById('chat-active-name').textContent = partner.name;
  document.getElementById('chat-active-status').style.display = 'inline-flex';
  
  document.getElementById('chat-input-container').style.display = 'flex';

  await loadChatMessages();
}

async function loadChatMessages() {
  if (!activeChatContactId) return;

  const messages = await db.getChatMessages(currentDecorator.id, activeChatContactId);
  const container = document.getElementById('chat-messages-container');
  container.innerHTML = "";

  if (messages.length === 0) {
    container.innerHTML = `<div style="margin: auto; text-align: center; color: var(--text-light); font-size: 13px;">Diga olá para sua parceira!</div>`;
    return;
  }

  messages.forEach(m => {
    const isSent = m.sender_id === currentDecorator.id;
    const time = new Date(m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const wrapper = document.createElement('div');
    wrapper.className = `message-bubble-wrapper ${isSent ? 'sent' : 'received'}`;
    wrapper.innerHTML = `
      <div class="message-bubble">${m.message}</div>
      <span class="message-time">${time}</span>
    `;
    container.appendChild(wrapper);
  });

  // Scroll para o fim
  container.scrollTop = container.scrollHeight;
}

async function sendActiveChatMessage() {
  const input = document.getElementById('chat-input-field');
  const text = input.value.trim();

  if (!text || !activeChatContactId) return;

  // Salvar mensagem enviada
  await db.sendChatMessage(currentDecorator.id, activeChatContactId, text);
  input.value = "";
  
  await loadChatMessages();
  renderChatContacts();

  // Simular Bot Response para demonstração B2B interativa!
  const currentTargetId = activeChatContactId;
  setTimeout(async () => {
    // Garante que o usuário ainda está na mesma conversa antes de printar a resposta
    if (activeChatContactId === currentTargetId) {
      const decorators = await db.getDecorators();
      const pName = decorators.find(d => d.id === currentTargetId)?.name || "Parceira";
      
      const responses = [
        "Perfeito! Deixei reservado no meu sistema. Qualquer dúvida me avise.",
        `Gostei muito da proposta! Posso te alugar as peças sim. O valor final fica fechado?`,
        "Olá, vou dar uma olhada no meu estoque agora mesmo e já te aviso!",
        "Excelente! Adiciona a quantidade no carrinho para a gente formalizar o pedido, ok?",
        "Tudo ótimo por aqui! Essa data está disponível para retirada sim."
      ];
      const randomReply = responses[Math.floor(Math.random() * responses.length)];

      await db.sendChatMessage(currentTargetId, currentDecorator.id, randomReply);
      await loadChatMessages();
      renderChatContacts();

      addSystemNotification("Nova mensagem", `Você recebeu uma mensagem de ${pName}.`);
    }
  }, 2000);
}

// ================= COMUNICAÇÃO: FÓRUM DE COMUNIDADE B2B =================
async function renderForum() {
  const posts = await db.getForumPosts();
  const decorators = await db.getDecorators();
  
  let filtered = posts;
  if (selectedForumCategory !== 'Todos') {
    filtered = posts.filter(p => p.category === selectedForumCategory);
  }

  const container = document.getElementById('forum-posts-container');
  container.innerHTML = "";

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 40px; color: var(--text-light); background: white; border-radius: var(--radius-lg);">
        Nenhum tópico encontrado nesta categoria.
      </div>
    `;
    return;
  }

  filtered.forEach(post => {
    const author = decorators.find(d => d.id === post.author_id) || { name: "Decoradora", avatar_url: "" };
    const date = new Date(post.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

    const card = document.createElement('div');
    card.className = 'forum-post';
    
    // Construir respostas
    let repliesHTML = "";
    if (post.replies && post.replies.length > 0) {
      repliesHTML = post.replies.map(r => {
        const rAuthor = decorators.find(d => d.id === r.author_id) || { name: "Parceira" };
        return `
          <div class="reply-item">
            <div class="reply-header">
              <span class="reply-author">${rAuthor.name}</span>
              <span class="post-time">${new Date(r.created_at).toLocaleDateString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <p class="reply-content">${r.content}</p>
          </div>
        `;
      }).join('');
    }

    card.innerHTML = `
      <div class="post-header">
        <img class="post-author-avatar" src="${author.avatar_url}" alt="${author.name}">
        <div class="post-meta">
          <span class="post-author-name">${author.name}</span>
          <span class="post-time">${date}</span>
        </div>
        <span class="post-category">${post.category}</span>
      </div>
      
      <h3 class="post-title">${post.title}</h3>
      <p class="post-content">${post.content}</p>
      
      <div class="post-actions">
        <button class="post-action-btn" id="like-btn-${post.id}"><i class="fa-regular fa-thumbs-up"></i> Curtir</button>
        <button class="post-action-btn" id="toggle-replies-${post.id}"><i class="fa-regular fa-comment"></i> Respostas (${post.replies ? post.replies.length : 0})</button>
      </div>

      <div class="replies-section" id="replies-sec-${post.id}" style="display: none;">
        <div id="replies-list-${post.id}">
          ${repliesHTML || '<p style="font-size: 11px; color: var(--text-light);">Seja a primeira a responder!</p>'}
        </div>
        <div class="reply-input-wrapper">
          <input type="text" class="reply-input" id="reply-input-${post.id}" placeholder="Escreva uma resposta...">
          <button class="btn-reply-send" data-send-reply-post-id="${post.id}">Responder</button>
        </div>
      </div>
    `;

    // Evento de Like
    const likeBtn = card.querySelector(`#like-btn-${post.id}`);
    likeBtn.addEventListener('click', () => {
      likeBtn.classList.toggle('active');
      if (likeBtn.classList.contains('active')) {
        likeBtn.style.color = "var(--primary-color)";
        likeBtn.innerHTML = `<i class="fa-solid fa-thumbs-up"></i> Curtido`;
      } else {
        likeBtn.style.color = "var(--text-secondary)";
        likeBtn.innerHTML = `<i class="fa-regular fa-thumbs-up"></i> Curtir`;
      }
    });

    // Evento de Toggle Comentários
    card.querySelector(`#toggle-replies-${post.id}`).addEventListener('click', () => {
      const sec = card.querySelector(`#replies-sec-${post.id}`);
      sec.style.display = sec.style.display === 'none' ? 'flex' : 'none';
    });

    // Evento de Enviar Comentário
    card.querySelector('[data-send-reply-post-id]').addEventListener('click', async () => {
      const input = card.querySelector(`#reply-input-${post.id}`);
      const text = input.value.trim();
      if (!text) return;

      const newReply = {
        author_id: currentDecorator.id,
        content: text
      };

      await db.saveForumReply(post.id, newReply);
      input.value = "";
      renderForum(); // recarrega posts
    });

    container.appendChild(card);
  });
}

function openForumPostModal() {
  const modal = document.getElementById('modal-forum-post');
  document.getElementById('forum-post-form').reset();
  modal.classList.add('active');
}

// ================= CONFIGURAÇÕES & SUPABASE HANDLERS =================
function loadSettingsFields() {
  document.getElementById('sett-profile-name').value = currentDecorator.name;
  document.getElementById('sett-profile-location').value = currentDecorator.location;
  document.getElementById('sett-profile-avatar').value = currentDecorator.avatar_url || '';
  document.getElementById('sett-profile-membership').value = currentDecorator.membership_level;

  const saved = db.getSavedCredentials();
  document.getElementById('sett-supabase-url').value = saved.url || '';
  document.getElementById('sett-supabase-key').value = saved.key || '';
}

function updateProfileUI() {
  if (!currentDecorator) return;
  
  // Elementos do Top Sidebar
  document.getElementById('current-user-name').textContent = currentDecorator.name;
  document.getElementById('current-user-avatar').src = currentDecorator.avatar_url;
  document.getElementById('current-user-badge').innerHTML = `<i class="fa-solid fa-crown"></i> ${currentDecorator.membership_level}`;
}

function updateSupabaseStatusIndicator() {
  const isConnected = db.isSupabaseConnected();
  const indicator = document.getElementById('supabase-status-indicator');
  const disconnectBtn = document.getElementById('btn-disconnect-supabase');
  const seedBtn = document.getElementById('btn-seed-supabase');

  if (isConnected) {
    indicator.className = "supabase-status connected";
    indicator.querySelector('span').textContent = "Supabase Conectado (Nuvem Ativa)";
    disconnectBtn.style.display = "inline-flex";
    seedBtn.style.display = "inline-flex";
  } else {
    indicator.className = "supabase-status disconnected";
    indicator.querySelector('span').textContent = "Supabase Desconectado (Operando Local)";
    disconnectBtn.style.display = "none";
    seedBtn.style.display = "none";
  }
}

// ================= DASHBOARD: KPIS MENSAIS + TABELAS DE APOIO =================
async function loadDashboard() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed

  // Nomes dos meses em PT-BR
  const monthNames = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const monthLabel = document.getElementById('dashboard-month-label');
  if (monthLabel) monthLabel.textContent = `Resumo operacional de ${monthNames[currentMonth]} de ${currentYear}.`;

  // Dados brutos
  const allEvents = await db.getPartyEvents();
  const items = await db.getInventoryItems();
  const consumables = await db.getConsumables(currentDecorator.id);
  const orders = await db.getRentalOrders(currentDecorator.id);
  const decorators = await db.getDecorators();

  // Eventos do mês vigente (não-finalizados)
  const monthEvents = allEvents.filter(e => {
    if (!e.event_date) return false;
    const d = new Date(e.event_date + 'T00:00:00');
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth && e.status !== 'Finalizado';
  });

  // --- KPI: Faturamento do Mês ---
  const faturamento = monthEvents.reduce((sum, e) => sum + (parseFloat(e.total_value) || 0), 0);

  // --- KPI: Custos Totais (soma dos custos dos itens alocados nos eventos do mês) ---
  let custos = 0;
  monthEvents.forEach(evt => {
    (evt.items || []).forEach(it => {
      const invItem = items.find(i => i.id === it.id);
      if (invItem) {
        custos += (parseFloat(invItem.internal_cost) || 0) * (it.quantity || 0);
      }
    });
  });

  const lucro = faturamento - custos;
  const qtdEventos = monthEvents.length;

  // Formatar moeda
  const fmt = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Atualizar KPIs
  document.getElementById('kpi-faturamento').textContent = fmt(faturamento);
  document.getElementById('kpi-custos').textContent = fmt(custos);
  document.getElementById('kpi-lucro').textContent = fmt(lucro);
  document.getElementById('kpi-eventos').textContent = qtdEventos;

  // Indicadores de margem
  const lucroTrend = document.getElementById('kpi-lucro-trend');
  if (lucro > 0) {
    const margem = faturamento > 0 ? ((lucro / faturamento) * 100).toFixed(1) : 0;
    lucroTrend.className = 'kpi-trend up';
    lucroTrend.innerHTML = `<i class="fa-solid fa-arrow-trend-up"></i> ${margem}% de margem`;
  } else if (lucro < 0) {
    lucroTrend.className = 'kpi-trend down';
    lucroTrend.innerHTML = `<i class="fa-solid fa-arrow-trend-down"></i> Prejuízo`;
  } else {
    lucroTrend.className = 'kpi-trend neutral';
    lucroTrend.textContent = 'Sem eventos no mês';
  }

  // ---- PRÓXIMAS FESTAS ----
  const today = now.toISOString().split('T')[0];
  const futureEvents = allEvents
    .filter(e => e.event_date >= today && e.status !== 'Finalizado')
    .sort((a, b) => a.event_date.localeCompare(b.event_date))
    .slice(0, 8);

  const proximasBody = document.getElementById('table-proximas-festas');
  const proximasCount = document.getElementById('proximas-count');
  proximasCount.textContent = futureEvents.length;

  if (futureEvents.length === 0) {
    proximasBody.innerHTML = `<tr><td colspan="5" class="empty-row">Nenhum evento futuro registrado.</td></tr>`;
  } else {
    proximasBody.innerHTML = '';
    futureEvents.forEach(evt => {
      const dateFormatted = new Date(evt.event_date + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      const statusClass = evt.status === 'Confirmado' ? 'confirmado' : 'pendente';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${dateFormatted}</strong></td>
        <td>${evt.client_name}</td>
        <td><span class="category-pill">${evt.theme}</span></td>
        <td>${evt.setup_time || '—'}</td>
        <td><span class="status-pill ${statusClass}">${evt.status}</span></td>
      `;
      proximasBody.appendChild(tr);
    });
  }

  // ---- RANKING DE PRODUTOS ----
  const itemCount = {};
  allEvents.filter(e => e.status !== 'Finalizado').forEach(evt => {
    (evt.items || []).forEach(it => {
      if (!itemCount[it.id]) itemCount[it.id] = { name: it.name, qty: 0 };
      itemCount[it.id].qty += (it.quantity || 0);
    });
  });

  const ranked = Object.values(itemCount).sort((a, b) => b.qty - a.qty).slice(0, 5);
  const maxQty = ranked.length > 0 ? ranked[0].qty : 1;
  const rankingContainer = document.getElementById('ranking-produtos-list');

  if (ranked.length === 0) {
    rankingContainer.innerHTML = `<div class="empty-row">Nenhuma peça alocada ainda.</div>`;
  } else {
    rankingContainer.innerHTML = '';
    ranked.forEach((r, idx) => {
      const posClass = idx === 0 ? 'pos-1' : idx === 1 ? 'pos-2' : idx === 2 ? 'pos-3' : 'other';
      const barWidth = Math.max(5, Math.round((r.qty / maxQty) * 100));
      const div = document.createElement('div');
      div.className = 'ranking-item';
      div.innerHTML = `
        <div class="ranking-pos ${posClass}">${idx + 1}</div>
        <div class="ranking-info">
          <div class="ranking-name" title="${r.name}">${r.name}</div>
          <div class="ranking-bar-wrap">
            <div class="ranking-bar" style="width: ${barWidth}%"></div>
          </div>
        </div>
        <div class="ranking-meta">
          <div class="ranking-qty">${r.qty}</div>
          <div class="ranking-unit">unidades</div>
        </div>
      `;
      rankingContainer.appendChild(div);
    });
  }

  // ---- ALERTAS DE INSUMOS ----
  const lowStockConsumables = consumables.filter(c => c.current_quantity < c.min_quantity);
  const warningContainer = document.getElementById('dashboard-stock-warnings');
  const badgeCount = document.getElementById('warning-badge-count');
  warningContainer.innerHTML = '';
  badgeCount.textContent = lowStockConsumables.length;

  if (lowStockConsumables.length === 0) {
    warningContainer.innerHTML = `
      <div style="text-align: center; color: var(--text-light); font-size: 13px; padding: 20px;">
        <i class="fa-solid fa-square-check" style="color: var(--success-color); font-size: 32px; margin-bottom: 8px;"></i>
        <p>Todos os insumos estão acima do estoque mínimo!</p>
      </div>
    `;
  } else {
    lowStockConsumables.forEach(c => {
      const item = document.createElement('div');
      item.className = 'warning-item';
      item.innerHTML = `
        <div class="warning-item-left">
          <span class="warning-item-name">${c.name}</span>
          <span class="warning-item-status">Estoque atual crítico: ${c.current_quantity} ${c.unit}</span>
        </div>
        <span style="font-weight: 700; font-size: 11px;">Mín: ${c.min_quantity}</span>
      `;
      warningContainer.appendChild(item);
    });
  }

  // ---- ATIVIDADES DO MARKETPLACE ----
  const feed = document.getElementById('activity-feed');
  feed.innerHTML = '';

  if (orders.length === 0) {
    feed.innerHTML = `
      <li style="text-align: center; color: var(--text-light); font-size: 13px; padding: 20px;">
        Nenhum aluguel ou atividade recente registrada.
      </li>
    `;
  } else {
    orders.forEach(order => {
      const isRenter = order.renter_id === currentDecorator.id;
      const counterPartyId = isRenter ? order.owner_id : order.renter_id;
      const counterParty = decorators.find(d => d.id === counterPartyId) || { name: 'Decoradora Parceira', avatar_url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&h=150&fit=crop&q=80' };

      const li = document.createElement('li');
      li.className = 'activity-item';
      const timeStr = new Date(order.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const descriptionHTML = isRenter
        ? `Você enviou solicitação de aluguel para <strong>${counterParty.name}</strong> no valor de R$ ${order.total_value.toFixed(2)}.`
        : `<strong>${counterParty.name}</strong> enviou solicitação de aluguel para o seu acervo no valor de R$ ${order.total_value.toFixed(2)}.`;

      li.innerHTML = `
        <img class="activity-avatar" src="${counterParty.avatar_url}" alt="Avatar">
        <div class="activity-desc">
          <p>${descriptionHTML}</p>
          <div class="activity-time">${timeStr} &bull; Status: <strong style="color: var(--primary-color);">${order.status}</strong></div>
        </div>
      `;
      feed.appendChild(li);
    });
  }
}

// ================= ANALYTICS: INTELIG\u00caNCIA DE NEG\u00d3CIOS =================
async function loadAnalytics() {
  const allEvents = await db.getPartyEvents();
  const allClients = await db.getClients();
  const allItems = await db.getInventoryItems();

  // --- KPIs de Analytics ---
  const totalClientes = allClients.length;
  document.getElementById('an-kpi-clientes').textContent = totalClientes;

  const totalFat = allEvents.reduce((s, e) => s + (parseFloat(e.total_value) || 0), 0);
  const ticketMedio = totalClientes > 0 ? totalFat / totalClientes : 0;
  document.getElementById('an-kpi-ticket').textContent = ticketMedio.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Tema mais frequente
  const themeCount = {};
  allEvents.forEach(e => { if (e.theme) themeCount[e.theme] = (themeCount[e.theme] || 0) + 1; });
  const topTema = Object.entries(themeCount).sort((a, b) => b[1] - a[1])[0];
  document.getElementById('an-kpi-tema').textContent = topTema ? topTema[0] : '\u2014';

  // Margem m\u00e9dia
  let totalCustos = 0;
  allEvents.filter(e => e.status !== 'Finalizado').forEach(evt => {
    (evt.items || []).forEach(it => {
      const inv = allItems.find(i => i.id === it.id);
      if (inv) totalCustos += (parseFloat(inv.internal_cost) || 0) * (it.quantity || 0);
    });
  });
  const lucroGeral = totalFat - totalCustos;
  const margemMedia = totalFat > 0 ? ((lucroGeral / totalFat) * 100).toFixed(1) : 0;
  document.getElementById('an-kpi-margem').textContent = `${margemMedia}%`;

  // --- Preparar dados dos \u00faltimos 6 meses ---
  const now = new Date();
  const months = [];
  const monthNames = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ year: d.getFullYear(), month: d.getMonth(), label: `${monthNames[d.getMonth()]}/${String(d.getFullYear()).slice(2)}` });
  }

  const fatByMonth = months.map(m =>
    allEvents.filter(e => {
      if (!e.event_date) return false;
      const d = new Date(e.event_date + 'T00:00:00');
      return d.getFullYear() === m.year && d.getMonth() === m.month;
    }).reduce((s, e) => s + (parseFloat(e.total_value) || 0), 0)
  );

  const costByMonth = months.map(m => {
    let c = 0;
    allEvents.filter(e => {
      if (!e.event_date) return false;
      const d = new Date(e.event_date + 'T00:00:00');
      return d.getFullYear() === m.year && d.getMonth() === m.month;
    }).forEach(evt => {
      (evt.items || []).forEach(it => {
        const inv = allItems.find(i => i.id === it.id);
        if (inv) c += (parseFloat(inv.internal_cost) || 0) * (it.quantity || 0);
      });
    });
    return c;
  });

  const volByMonth = months.map(m =>
    allEvents.filter(e => {
      if (!e.event_date) return false;
      const d = new Date(e.event_date + 'T00:00:00');
      return d.getFullYear() === m.year && d.getMonth() === m.month;
    }).length
  );

  const labels = months.map(m => m.label);

  // --- Destruir gr\u00e1ficos anteriores para evitar duplicatas ---
  Object.values(analyticsCharts).forEach(ch => { try { ch.destroy(); } catch(e) {} });
  analyticsCharts = {};

  // Paleta de cores consistente com o app
  const colorPrimary = 'rgba(79, 70, 229, 0.85)';
  const colorPrimaryLight = 'rgba(79, 70, 229, 0.15)';
  const colorDanger = 'rgba(239, 68, 68, 0.75)';
  const colorDangerLight = 'rgba(239, 68, 68, 0.12)';
  const colorSuccess = 'rgba(16, 185, 129, 0.85)';

  // Configura\u00e7\u00f5es padr\u00e3o do Chart.js
  Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";
  Chart.defaults.font.size = 12;

  // ---- GR\u00c1FICO 1: Sa\u00fade Financeira (barras agrupadas) ----
  const ctxFin = document.getElementById('chart-financeiro').getContext('2d');
  analyticsCharts.financeiro = new Chart(ctxFin, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Faturamento',
          data: fatByMonth,
          backgroundColor: colorPrimary,
          borderRadius: 6,
          borderSkipped: false
        },
        {
          label: 'Despesas',
          data: costByMonth,
          backgroundColor: colorDanger,
          borderRadius: 6,
          borderSkipped: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', labels: { usePointStyle: true, padding: 16 } },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
          }
        }
      },
      scales: {
        x: { grid: { display: false } },
        y: {
          grid: { color: 'rgba(0,0,0,0.04)' },
          ticks: {
            callback: v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
          }
        }
      }
    }
  });

  // ---- GR\u00c1FICO 2: Perfil de Eventos por Tema (Donut) ----
  const themeLabels = Object.keys(themeCount);
  const themeData = Object.values(themeCount);
  const donutColors = [
    '#4f46e5', '#818cf8', '#10b981', '#f59e0b', '#ef4444',
    '#06b6d4', '#8b5cf6', '#ec4899', '#84cc16', '#f97316'
  ];

  const ctxTemas = document.getElementById('chart-temas').getContext('2d');
  analyticsCharts.temas = new Chart(ctxTemas, {
    type: 'doughnut',
    data: {
      labels: themeLabels.length > 0 ? themeLabels : ['Sem dados'],
      datasets: [{
        data: themeData.length > 0 ? themeData : [1],
        backgroundColor: donutColors.slice(0, Math.max(themeLabels.length, 1)),
        borderWidth: 2,
        borderColor: '#fff',
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true, padding: 12, font: { size: 11 } } }
      }
    }
  });

  // ---- GR\u00c1FICO 3: Volume de Eventos por M\u00eas (linha) ----
  const ctxVol = document.getElementById('chart-volume').getContext('2d');
  analyticsCharts.volume = new Chart(ctxVol, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Eventos',
        data: volByMonth,
        borderColor: colorSuccess,
        backgroundColor: 'rgba(16, 185, 129, 0.08)',
        borderWidth: 2.5,
        pointBackgroundColor: colorSuccess,
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: true,
        tension: 0.4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: { grid: { display: false } },
        y: {
          grid: { color: 'rgba(0,0,0,0.04)' },
          ticks: { stepSize: 1, precision: 0 },
          beginAtZero: true
        }
      }
    }
  });
}

// ================= SISTEMA DE TOASTS E NOTIFICAÇÕES =================
function showToast(title, message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'fa-info-circle';
  if (type === 'success') icon = 'fa-check-circle';
  if (type === 'error') icon = 'fa-exclamation-circle';

  toast.innerHTML = `
    <div class="toast-icon"><i class="fa-solid ${icon}"></i></div>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      <div class="toast-message">${message}</div>
    </div>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('closing');
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 3000);
}

function addSystemNotification(title, message, isAlert = false) {
  const notif = {
    id: Date.now(),
    title,
    message,
    isAlert,
    unread: true,
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  };

  systemNotifications.unshift(notif);
  renderNotificationsDropdown();
  
  // Feedback visual imediato
  showToast(title, message, isAlert ? 'error' : 'success');
}

function loadNotifications() {
  // Notificações iniciais mockadas para a sessão começar interessante
  systemNotifications = [
    {
      id: 1,
      title: "Boas-vindas ao EventMaster",
      message: "Comece cadastrando suas peças e explorando o catálogo de parcerias B2B.",
      isAlert: false,
      unread: true,
      time: "Agora"
    },
    {
      id: 2,
      title: "Insumo crítico no Almoxarifado",
      message: "O material 'Abraçadeira Nylon Preta' está abaixo da quantidade mínima!",
      isAlert: true,
      unread: true,
      time: "1h atrás"
    }
  ];
  renderNotificationsDropdown();
}

function renderNotificationsDropdown() {
  const list = document.getElementById('notifications-list');
  const badge = document.getElementById('bell-badge');
  
  list.innerHTML = "";

  const unreadCount = systemNotifications.filter(n => n.unread).length;
  if (unreadCount > 0) {
    badge.textContent = unreadCount;
    badge.style.display = "flex";
  } else {
    badge.style.display = "none";
  }

  if (systemNotifications.length === 0) {
    list.innerHTML = `
      <div style="text-align: center; color: var(--text-light); padding: 24px; font-size: 13px;">
        Nenhuma Notificação disponível.
      </div>
    `;
    return;
  }

  systemNotifications.forEach((n, idx) => {
    const item = document.createElement('div');
    item.className = `notification-item ${n.unread ? 'unread' : ''}`;
    
    // Destacar alertas com cores vermelhas suaves
    if (n.isAlert) {
      item.style.borderLeft = "4px solid var(--danger-color)";
    }

    item.innerHTML = `
      <div style="font-weight: 700; font-size: 13px; display: flex; justify-content: space-between;">
        <span>${n.title}</span>
        ${n.isAlert ? '<span style="color: var(--danger-color);"><i class="fa-solid fa-triangle-exclamation"></i></span>' : ''}
      </div>
      <p style="font-size: 12px; color: var(--text-secondary); margin-top: 4px; line-height: 1.4;">${n.message}</p>
      <div class="time">${n.time}</div>
    `;

    item.addEventListener('click', () => {
      systemNotifications[idx].unread = false;
      renderNotificationsDropdown();
    });

    list.appendChild(item);
  });
}

// ================= FASE 2: MÉTODOS DO FORMULÁ RIO, CONFLITOS E CLIENTES =================

// Adicionar item ao carrinho do formulario de festas
function addItemToPartyForm(item, initialQty = 1) {
  const existing = selectedPartyFormItems.find(p => p.item.id === item.id);
  if (existing) {
    existing.quantity += initialQty;
  } else {
    selectedPartyFormItems.push({ item, quantity: initialQty });
  }
  renderPartyFormItems();
  addSystemNotification('Item Alocado', item.name + ' foi inserido na lista da festa.');
  
  // Redirecionar automaticamente para a aba do formulário
  switchView('partyform');
}


// Renderizar itens selecionados no formulário
function renderPartyFormItems() {
  const table = document.getElementById('pf-selected-items-table');
  const countBadge = document.getElementById('pf-items-count-badge');
  
  table.innerHTML = "";
  countBadge.textContent = `${selectedPartyFormItems.length} itens`;

  if (selectedPartyFormItems.length === 0) {
    table.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: center; color: var(--text-light); padding: 30px;">
          Nenhuma peça selecionada. Vá até o Inventário e adicione itens.
        </td>
      </tr>
    `;
    return;
  }

  let totalCost = 0;

  selectedPartyFormItems.forEach((pfItem, idx) => {
    const { item, quantity } = pfItem;
    // O valor do aluguel é cobrado com base no preço de Locação B2B definido
    const price = item.rental_price || 0;
    const subtotal = price * quantity;
    totalCost += subtotal;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <div style="display: flex; align-items: center; gap: 8px;">
          <img src="${item.image_url}" alt="${item.name}" style="width: 32px; height: 32px; border-radius: 4px; object-fit: cover;">
          <div>
            <div style="font-weight: 700;">${item.name}</div>
            <div style="font-size: 10px; color: var(--text-light);">Estoque Total: ${item.stock_quantity} un</div>
          </div>
        </div>
      </td>
      <td>
        <div style="display: flex; align-items: center; gap: 6px;">
          <button type="button" class="btn-qty-pf minus" data-pf-idx="${idx}">-</button>
          <span style="font-weight: 700; font-size: 13px; width: 24px; text-align: center;">${quantity}</span>
          <button type="button" class="btn-qty-pf plus" data-pf-idx="${idx}">+</button>
        </div>
      </td>
      <td style="text-align: right; font-weight: 700;">R$ ${subtotal.toFixed(2)}</td>
      <td style="text-align: center;">
        <button type="button" class="cart-btn-del" data-pf-del-idx="${idx}"><i class="fa-solid fa-trash-can"></i></button>
      </td>
    `;

    // Evento subtrair
    tr.querySelector('.minus').addEventListener('click', async () => {
      if (quantity <= 1) return;
      
      const date = document.getElementById('pf-event-date').value;
      const isAllowed = await checkStockConflicts(item.id, quantity - 1, date, item);
      if (isAllowed) {
        selectedPartyFormItems[idx].quantity -= 1;
        renderPartyFormItems();
      }
    });

    // Evento somar
    tr.querySelector('.plus').addEventListener('click', async () => {
      const date = document.getElementById('pf-event-date').value;
      const isAllowed = await checkStockConflicts(item.id, quantity + 1, date, item);
      if (isAllowed) {
        selectedPartyFormItems[idx].quantity += 1;
        renderPartyFormItems();
      }
    });

    // Evento deletar da lista do form
    tr.querySelector('.cart-btn-del').addEventListener('click', () => {
      selectedPartyFormItems.splice(idx, 1);
      renderPartyFormItems();
    });

    table.appendChild(tr);
  });

  // Atualizar campo de valor sugerido se estiver vazio ou sugerir no placeholder
  const totalValInput = document.getElementById('pf-total-value');
  if (!totalValInput.value) {
    totalValInput.placeholder = `Sugerido: R$ ${totalCost.toFixed(2)}`;
  }
}

// Limpar formulário de festas
function clearPartyForm() {
  document.getElementById('partyform-form').reset();
  selectedPartyFormItems = [];
  renderPartyFormItems();
}

// Re-checar conflitos para todos os itens se a data do evento mudar
async function verifyAllPartyFormConflicts() {
  const date = document.getElementById('pf-event-date').value;
  if (!date) return;

  for (let pfItem of selectedPartyFormItems) {
    const { item, quantity } = pfItem;
    // Dispara a checagem. Se houver Conflito Confirmado (retorna false), reajusta quantidade para o máximo disponível
    const isAllowed = await checkStockConflicts(item.id, quantity, date, item);
    if (!isAllowed) {
      // Conflito confirmado: ajusta estoque disponível na data
      const events = await db.getPartyEvents();
      let sumSigned = 0;
      events.filter(e => e.event_date === date && e.status === 'Confirmado').forEach(evt => {
        const matchingItem = evt.items.find(it => it.id === item.id);
        if (matchingItem) sumSigned += matchingItem.quantity;
      });
      const maxAvail = Math.max(0, item.stock_quantity - sumSigned);
      pfItem.quantity = maxAvail;
      renderPartyFormItems();
    }
  }
}

// Realiza a Detecção Dupla de Conflitos
async function checkStockConflicts(itemId, requestedQty, eventDate, itemObject) {
  if (!eventDate) return true; // Sem data, não é possível checar conflitos reais ainda

  const allEvents = await db.getPartyEvents();
  
  let sumSigned = 0;
  let sumPending = 0;
  let pendingCount = 0;

  allEvents.forEach(evt => {
    if (evt.event_date === eventDate) {
      const matchingItem = evt.items.find(it => it.id === itemId);
      if (matchingItem) {
        if (evt.status === 'Confirmado') {
          sumSigned += matchingItem.quantity;
        } else if (evt.status === 'Pendente') {
          sumPending += matchingItem.quantity;
          pendingCount++;
        }
      }
    }
  });

  const totalPhysicalStock = itemObject.stock_quantity;

  // 1. CONFLITO CONFIRMADO (Excede estoque físico contando contratos assinados)
  if (requestedQty + sumSigned > totalPhysicalStock) {
    const maxAvailable = Math.max(0, totalPhysicalStock - sumSigned);
    alert(`[CONFLITO CONFIRMADO - BLOQUEADO]
A peça "${itemObject.name}" não possui estoque livre suficiente para o dia ${eventDate}.
Estoque físico total: ${totalPhysicalStock} un.
Já reservados em contratos assinados: ${sumSigned} un.
Quantidade máxima disponível restante: ${maxAvailable} un.

Reserva cancelada automaticamente para evitar overbooking.`);
    return false;
  }

  // 2. CONFLITO POTENCIAL (Excede estoque físico ao somar orçamentos pendentes)
  if (requestedQty + sumSigned + sumPending > totalPhysicalStock) {
    const proceed = confirm(`[ALERTA DE CONFLITO POTENCIAL]
Você tem ${pendingCount} orçamento(s) pendente(s) disputando a peça "${itemObject.name}" para o dia ${eventDate}.
Estoque Físico Total: ${totalPhysicalStock} un.
Já assinado/reservado: ${sumSigned} un.
Sendo disputado por orçamentos: ${sumPending} un.

Mensagem: "Você tem ${pendingCount} orçamentos pendentes disputando este item para o dia ${eventDate}. Deseja priorizar algum?"
Clique em OK para continuar com esta reserva e ignorar o conflito potencial, ou CANCELAR para reajustar.`);
    
    return proceed;
  }

  return true;
}

// Processar a confirmação do formulário de festa
async function processPartyFormSubmit() {
  const clientName = document.getElementById('pf-client-name').value;
  const phone = document.getElementById('pf-client-phone').value;
  const address = document.getElementById('pf-client-address').value;
  const eventDate = document.getElementById('pf-event-date').value;
  const setupTime = document.getElementById('pf-setup-time').value;
  const startTime = document.getElementById('pf-start-time').value;
  const theme = document.getElementById('pf-event-theme').value;
  const totalValue = parseFloat(document.getElementById('pf-total-value').value) || 0;
  const status = document.getElementById('pf-event-status').value;

  if (selectedPartyFormItems.length === 0) {
    alert("Por favor, adicione pelo menos uma peça do acervo à festa.");
    return;
  }

  // Validar conflitos uma última vez antes de salvar
  for (let pfItem of selectedPartyFormItems) {
    const { item, quantity } = pfItem;
    const isAllowed = await checkStockConflicts(item.id, quantity, eventDate, item);
    if (!isAllowed) {
      alert(`O item "${item.name}" possui conflito confirmado de estoque. Por favor, reajuste a lista antes de salvar.`);
      return;
    }
  }

  // 1. Cadastrar cliente no Banco de Clientes
  const clientData = {
    name: clientName,
    phone: phone,
    address: address,
    theme: theme,
    total_value: totalValue,
    event_date: eventDate
  };
  await db.saveClient(clientData);

  // 2. Salvar evento no Banco de Eventos
  const eventData = {
    client_name: clientName,
    phone: phone,
    address: address,
    setup_time: setupTime,
    start_time: startTime,
    theme: theme,
    total_value: totalValue,
    event_date: eventDate,
    status: status,
    items: selectedPartyFormItems.map(p => ({
      id: p.item.id,
      name: p.item.name,
      quantity: p.quantity,
      price: p.item.rental_price
    }))
  };
  await db.savePartyEvent(eventData);

  // Notificar
  addSystemNotification(
    status === 'Confirmado' ? "Contrato Assinado" : "Novo Orçamento Gerado",
    `Festa de tema "${theme}" para o cliente ${clientName} em ${eventDate} foi registrada.`
  );

  // 3. Geração do PDF logístico Automática
  generateLogisticsPDF(eventData);

  // 4. Limpar e voltar para Dashboard
  clearPartyForm();
  alert("Contrato registrado com sucesso! O download do PDF logístico foi iniciado.");
  switchView('analytics');
}

// Renderiza a Planilha de Clientes no Dashboard com suporte a filtro
async function renderClientsDashboardTable(filterQuery = "") {
  const table = document.getElementById('table-clients-dashboard');
  if (!table) return;

  const clients = await db.getClients();
  const events = await db.getPartyEvents();
  const query = filterQuery.toLowerCase();

  const filtered = clients.filter(c => 
    c.name.toLowerCase().includes(query) ||
    c.phone.toLowerCase().includes(query) ||
    c.theme.toLowerCase().includes(query) ||
    c.address.toLowerCase().includes(query)
  );

  table.innerHTML = "";

  if (filtered.length === 0) {
    table.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--text-light); padding: 24px;">
          Nenhum cliente ou evento registrado com este filtro.
        </td>
      </tr>
    `;
    return;
  }

  filtered.forEach(client => {
    // Acha o evento correspondente para ver o status e detalhes logísticos
    const event = events.find(e => e.client_name === client.name && e.event_date === client.event_date) || {};
    const status = event.status || 'Pendente';
    const dateFormatted = new Date(client.event_date + "T00:00:00").toLocaleDateString('pt-BR');

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${client.name}</strong></td>
      <td>${client.phone}</td>
      <td><span style="font-size: 12px; color: var(--text-secondary); max-width: 250px; display: inline-block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${client.address}">${client.address}</span></td>
      <td>${dateFormatted}</td>
      <td><span class="category-pill">${client.theme}</span></td>
      <td><strong>R$ ${client.total_value.toFixed(2)}</strong></td>
      <td style="text-align: right;">
        <div style="display: inline-flex; gap: 8px;">
          ${event.id ? `
            <button class="card-btn-edit" style="padding: 6px 12px;" data-reprint-pdf-id="${event.id}">PDF</button>
            <button class="card-btn-del" style="padding: 6px 10px;" data-conclude-event-id="${event.id}" title="Concluir evento e liberar estoque"><i class="fa-solid fa-square-check"></i></button>
          ` : ''}
        </div>
      </td>
    `;

    // Evento de Reimprimir PDF
    if (event.id) {
      tr.querySelector(`[data-reprint-pdf-id="${event.id}"]`).addEventListener('click', () => {
        generateLogisticsPDF(event);
      });

      // Evento de Concluir Evento / Devolver Itens
      tr.querySelector(`[data-conclude-event-id="${event.id}"]`).addEventListener('click', async () => {
        if (confirm(`Deseja concluir o evento de "${client.name}" e devolver todas as peças ao estoque livre?`)) {
          // Para fins da simulação, alteramos o status do evento para 'Finalizado' para que pare de deduzir
          event.status = 'Finalizado';
          await db.savePartyEvent(event);
          await loadDashboard(); // Recarrega Dashboard e atualiza estoque
          addSystemNotification("Itens Devolvidos", `As peças alocadas na festa de tema "${client.theme}" foram devolvidas ao acervo.`);
          alert("Evento finalizado e estoque liberado com sucesso!");
        }
      });
    }

    table.appendChild(tr);
  });
}

// Gerador de PDF logístico
function generateLogisticsPDF(eventData) {
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Paleta de Cores do PDF
    const primaryColor = [79, 70, 229]; // Indigo
    const secondaryColor = [15, 23, 42]; // Slate
    const lightGray = [248, 250, 252];

    // cabeçalho da Empresa Decoradora
    doc.setFillColor(...primaryColor);
    doc.rect(0, 0, 210, 35, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("EventMaster - SaaS logístico B2B", 14, 22);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("CHECKLIST DE MONTAGEM E LOGÁ STICA PARA EQUIPE", 14, 29);

    // Corpo de Dados Gerais
    doc.setTextColor(...secondaryColor);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("1. INFORMAÇÕES GERAIS DO CONTRATO", 14, 48);

    doc.setDrawColor(226, 232, 240);
    doc.line(14, 52, 196, 52);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    let y = 58;

    const metadata = [
      ["Cliente:", eventData.client_name, "Telefone:", eventData.phone],
      ["Tema da Festa:", eventData.theme, "Valor do Evento:", `R$ ${parseFloat(eventData.total_value).toFixed(2)}`],
      ["Data do Evento:", new Date(eventData.event_date + "T00:00:00").toLocaleDateString('pt-BR'), "Status:", eventData.status],
      ["Hora da Montagem:", eventData.setup_time, "Hora do início:", eventData.start_time],
      ["Local de Entrega:", eventData.address, "", ""]
    ];

    metadata.forEach(row => {
      doc.setFont("helvetica", "bold");
      doc.text(row[0], 14, y);
      doc.setFont("helvetica", "normal");
      doc.text(row[1], 48, y);
      
      if (row[2]) {
        doc.setFont("helvetica", "bold");
        doc.text(row[2], 115, y);
        doc.setFont("helvetica", "normal");
        doc.text(row[3], 150, y);
      }
      y += 7;
    });

    y += 4;
    
    // Lista de Itens do Acervo Alocados
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("2. PEÇAS DO ACERVO A SEREM CARREGADAS", 14, y);
    y += 4;
    doc.line(14, y, 196, y);
    y += 8;

    doc.setFontSize(10);
    // Tabela simples com linhas e conferência
    doc.setFillColor(...lightGray);
    doc.rect(14, y - 5, 182, 7, 'F');
    doc.setFont("helvetica", "bold");
    doc.text("Qtd", 18, y);
    doc.text("peça / descrição da decoração", 36, y);
    doc.text("Status de Carregamento", 130, y);
    y += 7;

    doc.setFont("helvetica", "normal");
    eventData.items.forEach(item => {
      doc.line(14, y - 5, 196, y - 5);
      doc.text(`${item.quantity} un`, 18, y);
      doc.text(item.name, 36, y);
      doc.rect(130, y - 4, 4, 4); // caixa de conferência
      doc.setFontSize(8);
      doc.text("[  ] Carregado   [  ] Conferido", 138, y - 1);
      doc.setFontSize(10);
      y += 8;
    });
    
    doc.line(14, y - 5, 196, y - 5);
    y += 6;

    // Escopo logístico
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("3. ESCOPO LOGÁ STICO PARA A EQUIPE", 14, y);
    y += 4;
    doc.line(14, y, 196, y);
    y += 8;

    doc.setFontSize(9);
    // Etapa 1: Carregamento
    doc.setFont("helvetica", "bold");
    doc.text("Etapa A - Carregamento no Almoxarifado:", 14, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.text("- Conferir todas as quantidades de itens antes de embarcar no veículo de LOGÍSTICA.", 18, y);
    y += 5;
    doc.text("- Usar mantas de proteção de feltro ou plástico bolha para proteger os mobiliários rústicos.", 18, y);
    y += 8;

    // Etapa 2: Montagem
    doc.setFont("helvetica", "bold");
    doc.text(`Etapa B - Montagem no Local (Chegada às ${eventData.setup_time}):`, 14, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.text(`- Realizar a entrega no endereço: ${eventData.address}.`, 18, y);
    y += 5;
    doc.text(`- Montar todas as peças e garantir entrega completa até às ${eventData.start_time} (início da festa).`, 18, y);
    y += 8;

    // Etapa 3: Desmontagem
    doc.setFont("helvetica", "bold");
    doc.text("Etapa C - Desmontagem e Retorno (Final do Evento):", 14, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.text("- Contabilizar todas as peças na presença do responsável pelo espaço.", 18, y);
    y += 5;
    doc.text("- Registrar qualquer avaria no aplicativo EventMaster para controle do estoque.", 18, y);

    // Salvar PDF
    const filename = `LOGÍSTICA_Festa_${eventData.client_name.replace(/\s+/g, '_')}_${eventData.event_date}.pdf`;
    doc.save(filename);
  } catch (error) {
    console.error("Erro ao gerar o arquivo PDF:", error);
    alert("Erro interno ao gerar o PDF logístico. Mas suas informações foram salvas!");
  }
}


// ============================================================
// ========== SISTEMA DE KITS DE DECORACAO ====================
// ============================================================

// Estado temporario dos itens enquanto o modal de kit esta aberto
let kitModalItems = []; // [{id, name, quantity}]

// ---- ADICIONAR KIT AO FORMULARIO (BULK INSERT) ----
async function addKitToPartyForm(kit) {
  const allItems = await db.getInventoryItems();
  let count = 0;

  (kit.items || []).forEach(kitItem => {
    const invItem = allItems.find(i => i.id === kitItem.id);
    if (invItem) {
      addItemToPartyForm(invItem, kitItem.quantity || 1);
      count++;
    }
  });

  switchView('partyform');
  addSystemNotification(
    'Kit Carregado!',
    'Kit "' + kit.name + '" adicionado com ' + count + ' itens ao formulario de festa.'
  );
}

function openKitModal(kit = null) {
  const modal = document.getElementById('modal-kit');
  const title = document.getElementById('kit-modal-title');

  kitModalItems = kit ? JSON.parse(JSON.stringify(kit.items || [])) : [];

  document.getElementById('kit-form-id').value    = kit ? kit.id : '';
  document.getElementById('kit-form-name').value  = kit ? kit.name : '';
  document.getElementById('kit-form-desc').value  = kit ? (kit.description || '') : '';
  document.getElementById('kit-form-image').value = kit ? (kit.image_url || '') : '';
  document.getElementById('kit-form-value').value = kit ? (kit.value || '') : '';
  document.getElementById('kit-item-search').value = '';
  document.getElementById('kit-item-search-results').innerHTML = '';
  document.getElementById('kit-create-new-item-btn').style.display = 'none';

  // Reset preview
  const previewImg = document.getElementById('kit-media-preview');
  const dropInner  = document.getElementById('kit-dropzone-inner');
  const dropzone   = document.getElementById('kit-media-dropzone');
  dropzone.dataset.localSrc = '';
  if (kit && kit.image_url) {
    previewImg.src = kit.image_url;
    previewImg.style.display = 'block';
    dropInner.style.display  = 'none';
  } else {
    previewImg.src = '';
    previewImg.style.display = 'none';
    dropInner.style.display  = 'flex';
  }

  title.textContent = kit ? 'Editar Kit: ' + kit.name : 'Novo Kit de decoração';

  renderKitSelectedItems();
  modal.classList.add('active');
}

async function renderKitItemSearchResults(query) {
  const container = document.getElementById('kit-item-search-results');
  const newItemBtn = document.getElementById('kit-create-new-item-btn');
  const newItemLabel = document.getElementById('kit-new-item-label');
  const shortcut = document.getElementById('kit-new-item-shortcut');

  if (!query.trim()) {
    container.innerHTML = '';
    newItemBtn.style.display = 'none';
    return;
  }

  const q = query.toLowerCase();
  const items = await db.getInventoryItems(currentDecorator.id);
  const filtered = items.filter(i => i.name.toLowerCase().includes(q)).slice(0, 8);

  // Mostrar BOTÃO "Criar novo item" se nenhum resultado exato for encontrado
  const hasExactMatch = filtered.some(i => i.name.toLowerCase() === q);
  if (!hasExactMatch) {
    newItemLabel.textContent = `+ Criar novo item: "${query}"`;
    newItemBtn.style.display = 'block';

    // Remover listener anterior e adicionar novo
    const newShortcut = shortcut.cloneNode(true);
    shortcut.parentNode.replaceChild(newShortcut, shortcut);
    newShortcut.addEventListener('click', async () => {
      // Criar novo item avulso inline e adicioná-lo ao kit
      const newItem = {
        decorator_id: currentDecorator.id,
        name: query,
        description: `Item criado diretamente em Kit de decoração.`,
        image_url: getPlaceholderImage(query),
        status: 'Privado',
        stock_quantity: 1,
        rental_price: 0,
        internal_cost: 0
      };
      const saved = await db.saveInventoryItem(newItem);
      // Adicionar ao kit
      kitModalItems.push({ id: saved.id, name: saved.name, quantity: 1 });
      document.getElementById('kit-item-search').value = '';
      document.getElementById('kit-item-search-results').innerHTML = '';
      document.getElementById('kit-create-new-item-btn').style.display = 'none';
      renderKitSelectedItems();
      addSystemNotification('Item Criado', `"${saved.name}" foi adicionado ao Acervo e ao Kit.`);
    });
  } else {
    newItemBtn.style.display = 'none';
  }

  if (filtered.length === 0) {
    container.innerHTML = '<p style="padding:10px 14px; color:var(--text-light); font-size:13px;">Nenhum item encontrado. Use o BOTÃO acima para criar.</p>';
    return;
  }

  container.innerHTML = filtered.map(item => `
    <div class="search-result-item" data-kit-search-add="${item.id}" style="cursor:pointer;">
      <img class="search-result-img" src="${item.image_url || ''}" alt="${item.name}" onerror="this.style.display='none'">
      <div class="search-result-info">
        <div class="search-result-name">${item.name}</div>
        <div class="search-result-meta">Estoque: ${item.stock_quantity} un</div>
      </div>
      <button class="search-result-add" data-kit-search-add="${item.id}">+ Adicionar</button>
    </div>
  `).join('');

  container.querySelectorAll('[data-kit-search-add]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = el.getAttribute('data-kit-search-add');
      const item = filtered.find(i => i.id === id);
      if (!item) return;
      const existing = kitModalItems.find(k => k.id === id);
      if (existing) {
        existing.quantity += 1;
      } else {
        kitModalItems.push({ id: item.id, name: item.name, quantity: 1 });
      }
      document.getElementById('kit-item-search').value = '';
      document.getElementById('kit-item-search-results').innerHTML = '';
      document.getElementById('kit-create-new-item-btn').style.display = 'none';
      renderKitSelectedItems();
    });
  });
}

function renderKitSelectedItems() {
  const container = document.getElementById('kit-selected-items-list');
  if (kitModalItems.length === 0) {
    container.innerHTML = '<p style="color:var(--text-light); font-size:13px; text-align:center; padding:12px;">Nenhum item adicionado ainda.</p>';
    return;
  }

  container.innerHTML = `
    <div style="border:1px solid var(--border-color); border-radius:var(--radius-md); overflow:hidden;">
      ${kitModalItems.map((it, idx) => `
        <div class="kit-item-row">
          <span class="kit-item-name">${it.name}</span>
          <input type="number" class="kit-item-qty-input" value="${it.quantity}" min="1" data-kit-qty="${idx}">
          <button type="button" class="kit-item-remove" data-kit-remove="${idx}">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      `).join('')}
    </div>
  `;

  // Atualizar quantidade
  container.querySelectorAll('[data-kit-qty]').forEach(inp => {
    inp.addEventListener('change', () => {
      const idx = parseInt(inp.getAttribute('data-kit-qty'));
      kitModalItems[idx].quantity = Math.max(1, parseInt(inp.value) || 1);
    });
  });

  // Remover item
  container.querySelectorAll('[data-kit-remove]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-kit-remove'));
      kitModalItems.splice(idx, 1);
      renderKitSelectedItems();
    });
  });
}

async function saveKitFromForm() {
  const id          = document.getElementById('kit-form-id').value;
  const name        = document.getElementById('kit-form-name').value.trim();
  const description = document.getElementById('kit-form-desc').value.trim();
  const value       = document.getElementById('kit-form-value').value.trim();
  const dropzone    = document.getElementById('kit-media-dropzone');
  const urlInput    = document.getElementById('kit-form-image').value.trim();

  // Determinar image_url: preferir URL digitada, depois base64 local, depois manter existente
  let image_url = urlInput || dropzone.dataset.localSrc || '';

  if (!name) {
    alert('O nome do Kit é obrigatório.');
    return;
  }

  const kitData = {
    decorator_id: currentDecorator.id,
    name,
    description,
    image_url,
    value: value ? parseFloat(value) : null,
    items: kitModalItems
  };

  if (id) kitData.id = id;

  await db.saveKit(kitData);
  closeAllModals();
  renderInventory();
  addSystemNotification(
    id ? 'Kit Atualizado' : 'Kit Criado',
    `Kit "${name}" salvo com ${kitModalItems.length} peças.`
  );
}

// ---- MODAL DE BUSCA RAPIDA (+ Adicionar Mais Itens no Formulario) ----
async function openItemSearchModal() {
  const modal = document.getElementById('modal-item-search');
  document.getElementById('item-search-query').value = '';
  document.getElementById('quick-create-new-item-btn').style.display = 'none';
  document.getElementById('item-search-results').innerHTML = `
    <p style="color:var(--text-light); font-size:13px; text-align:center; padding:24px;">
      Digite o nome de uma peca para buscar no acervo.
    </p>
  `;
  modal.classList.add('active');
  setTimeout(() => document.getElementById('item-search-query').focus(), 100);
}

async function renderItemSearchResults(query) {
  const container = document.getElementById('item-search-results');
  const newItemBtn = document.getElementById('quick-create-new-item-btn');
  const newItemLabel = document.getElementById('quick-new-item-label');
  const shortcut = document.getElementById('quick-new-item-shortcut');

  if (!query.trim()) {
    container.innerHTML = '<p style="color:var(--text-light); font-size:13px; text-align:center; padding:24px;">Digite o nome de uma peca para buscar.</p>';
    newItemBtn.style.display = 'none';
    return;
  }

  const q = query.toLowerCase();
  const items = await db.getInventoryItems(currentDecorator.id);
  const filtered = items.filter(i => i.name.toLowerCase().includes(q) || (i.description || '').toLowerCase().includes(q));

  // Mostrar BOTÃO "Criar novo item" se nenhum resultado exato for encontrado
  const hasExactMatch = filtered.some(i => i.name.toLowerCase() === q);
  if (!hasExactMatch) {
    newItemLabel.textContent = `+ Criar novo item: "${query}"`;
    newItemBtn.style.display = 'block';

    // Remover listener anterior e adicionar novo
    const newShortcut = shortcut.cloneNode(true);
    shortcut.parentNode.replaceChild(newShortcut, shortcut);
    newShortcut.addEventListener('click', async () => {
      // Criar novo item avulso inline
      const newItem = {
        decorator_id: currentDecorator.id,
        name: query,
        description: `Item criado diretamente via Formulário de Festa.`,
        image_url: getPlaceholderImage(query),
        status: 'Privado',
        stock_quantity: 10,
        rental_price: 0,
        internal_cost: 0
      };
      const saved = await db.saveInventoryItem(newItem);
      
      // Adicionar ao Formulário
      addItemToPartyForm(saved, 1);
      
      // Limpar campos
      document.getElementById('item-search-query').value = '';
      container.innerHTML = '';
      newItemBtn.style.display = 'none';
      
      // Fechar modal de busca rápida
      document.getElementById('modal-item-search').classList.remove('active');
    });
  } else {
    newItemBtn.style.display = 'none';
  }

  if (filtered.length === 0) {
    container.innerHTML = '<p style="color:var(--text-light); font-size:13px; text-align:center; padding:24px;">Nenhum item encontrado. Use o BOTÃO acima para criar.</p>';
    return;
  }

  container.innerHTML = filtered.map(item => `
    <div class="search-result-item">
      <img class="search-result-img" src="${item.image_url || ''}" alt="${item.name}" onerror="this.style.display='none'">
      <div class="search-result-info">
        <div class="search-result-name">${item.name}</div>
        <div class="search-result-meta">Estoque: ${item.stock_quantity} un &bull; R$ ${(item.internal_cost || 0).toFixed(2)}</div>
      </div>
      <button class="search-result-add" data-quick-add="${item.id}">+ Adicionar</button>
    </div>
  `).join('');

  container.querySelectorAll('[data-quick-add]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-quick-add');
      const item = filtered.find(i => i.id === id);
      if (item) {
        addItemToPartyForm(item, 1);
        // Feedback visual no botao
        btn.textContent = 'Adicionado!';
        btn.style.background = 'var(--success-color)';
        btn.style.color = 'white';
        btn.style.border = 'none';
        setTimeout(() => {
          btn.textContent = '+ Adicionar';
          btn.style.background = '';
          btn.style.color = '';
          btn.style.border = '';
        }, 1500);
      }
    });
  });
}

// ============================================================
// ========== MINHA PÁGINA DO MARKETPLACE =====================
// ============================================================

async function loadMyPage() {
  // Carregar foto de capa do banco de dados
  if (currentDecorator.cover_url) {
    mypageCoverUrl = currentDecorator.cover_url;
    const img = document.getElementById('mypage-cover-img');
    img.src = mypageCoverUrl;
    img.style.display = 'block';
  } else {
    document.getElementById('mypage-cover-img').style.display = 'none';
  }

  // Preencher dados do perfil
  document.getElementById('mypage-name').textContent = currentDecorator.name;
  document.getElementById('mypage-avatar').src = currentDecorator.avatar_url;
  const locationSpan = document.getElementById('mypage-location').querySelector('span');
  locationSpan.textContent = currentDecorator.location;

  // Badge de nível
  const badge = document.getElementById('mypage-badge');
  badge.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${currentDecorator.membership_level}`;

  // Preencher dados de exibição do perfil
  document.getElementById('mypage-display-instagram').textContent = currentDecorator.instagram || 'Não informado';
  document.getElementById('mypage-display-whatsapp').textContent = currentDecorator.whatsapp || 'Não informado';
  document.getElementById('mypage-display-location').textContent = currentDecorator.location || 'Não informado';
  
  const aboutText = currentDecorator.about || 'Nenhuma informação sobre a empresa foi adicionada ainda. Clique no botão "Editar Perfil" para adicionar.';
  document.getElementById('mypage-display-about').textContent = aboutText;

  // Carregar itens públicos da decoradora (marketplace listings)
  const allItems = await db.getInventoryItems(currentDecorator.id);
  const publicItems = allItems.filter(i => i.status === 'Público');
  const orders = await db.getRentalOrders(currentDecorator.id);

  // Stats
  document.getElementById('mypage-stat-listings').textContent = publicItems.length;

  // Calcular alcance mensal simulado (baseado em quantidade de pedidos recentes)
  const recentOrders = orders.filter(o => {
    const d = new Date(o.created_at);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const reach = publicItems.length > 0 ? Math.max(50, publicItems.length * 48 + recentOrders.length * 120) : 0;
  document.getElementById('mypage-stat-reach').textContent = reach > 999 ? (reach / 1000).toFixed(1) + 'k' : reach.toString();

  // Taxa de contato
  const inquiryRate = publicItems.length > 0 ? ((recentOrders.length / Math.max(1, publicItems.length)) * 100).toFixed(1) : '0.0';
  document.getElementById('mypage-stat-inquiry').textContent = inquiryRate + '%';

  // Avaliações simuladas
  const reviewCount = Math.max(0, recentOrders.length * 3 + publicItems.length * 2);
  document.getElementById('mypage-stat-reviews').textContent = reviewCount;

  // Atualizar badge de contagem de itens
  document.getElementById('mypage-items-count').textContent = `${publicItems.length} visíveis`;

  // Renderizar itens no grid
  renderMyPageItems(publicItems);
}

function renderMyPageItems(items) {
  const container = document.getElementById('mypage-items-grid');
  container.innerHTML = '';

  if (items.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: var(--text-light);">
        <i class="fa-solid fa-store-slash" style="font-size:48px; opacity:0.3; display:block; margin-bottom:16px;"></i>
        <p style="font-size:16px; font-weight:600; margin-bottom:8px;">Nenhum item publicado no Marketplace</p>
        <p style="font-size:13px;">Clique em <strong>Importar Itens do Inventário</strong> ou <strong>Adicionar Item</strong> para publicar seus itens.</p>
      </div>
    `;
    return;
  }

  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'inventory-card';
    card.innerHTML = `
      <div class="card-header-img" style="position:relative;">
        <img class="card-img" src="${item.image_url}" alt="${item.name}">
        <span class="mypage-card-status confirmed">Confirmado</span>
      </div>
      <div class="card-body">
        <div>
          <h3 class="card-title">${item.name}</h3>
          <p class="card-desc">${item.description || 'Sem descrição.'}</p>
        </div>
        <div>
          <div class="card-stats">
            <div class="stat-group">
              <span class="stat-label">Estoque</span>
              <span class="stat-val">${item.stock_quantity} un</span>
            </div>
            <div class="stat-group" style="text-align: right;">
              <span class="stat-label">Locação B2B</span>
              <span class="stat-val" style="color: var(--primary-color);">R$ ${item.rental_price.toFixed(2)}</span>
            </div>
          </div>
          <div class="card-actions" style="margin-top:8px;">
            <button class="card-btn-edit" style="flex:1;" data-mypage-edit="${item.id}">Editar</button>
            <button class="card-btn-del" data-mypage-remove="${item.id}"><i class="fa-solid fa-eye-slash"></i></button>
          </div>
        </div>
      </div>
    `;

    // Editar item
    card.querySelector(`[data-mypage-edit]`).addEventListener('click', () => {
      openInventoryModal(item);
    });

    // Remover do marketplace (tornar privado)
    card.querySelector(`[data-mypage-remove]`).addEventListener('click', async () => {
      if (confirm(`Deseja remover "${item.name}" do Marketplace? O item continuará no seu inventário como Privado.`)) {
        item.status = 'Privado';
        await db.saveInventoryItem(item);
        await loadMyPage();
        addSystemNotification('Item Removido do Marketplace', `"${item.name}" agora está como Privado no seu inventário.`);
      }
    });

    container.appendChild(card);
  });
}

// ---- MODAL: IMPORTAR DO INVENTÁRIO ----
async function openImportInventoryModal() {
  const modal = document.getElementById('modal-import-inventory');
  document.getElementById('import-inv-search').value = '';
  await renderImportInventoryResults('');
  modal.classList.add('active');
  setTimeout(() => document.getElementById('import-inv-search').focus(), 100);
}

async function renderImportInventoryResults(query = '') {
  const container = document.getElementById('import-inv-results');
  const q = query.toLowerCase();

  const items = await db.getInventoryItems(currentDecorator.id);
  const filtered = items.filter(i =>
    i.name.toLowerCase().includes(q) ||
    (i.description || '').toLowerCase().includes(q)
  );

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding:40px; color:var(--text-light); font-size:13px;">
        <i class="fa-solid fa-box-open" style="font-size:32px; opacity:0.3; display:block; margin-bottom:12px;"></i>
        Nenhum item encontrado no seu inventário.
      </div>
    `;
    return;
  }

  container.innerHTML = '';

  filtered.forEach(item => {
    const isPublic = item.status === 'Público';
    const row = document.createElement('div');
    row.className = 'import-inv-item';

    row.innerHTML = `
      <img class="import-inv-img" src="${item.image_url || ''}" alt="${item.name}" onerror="this.style.display='none'">
      <div class="import-inv-info">
        <span class="import-inv-name">${item.name}</span>
        <span class="import-inv-meta">Estoque: ${item.stock_quantity} un • R$ ${(item.rental_price || 0).toFixed(2)}/locação</span>
        <span class="import-inv-status ${isPublic ? 'public' : 'private'}">
          <i class="fa-solid ${isPublic ? 'fa-eye' : 'fa-eye-slash'}"></i>
          ${isPublic ? 'Publicado' : 'Privado'}
        </span>
      </div>
      <button class="import-inv-btn ${isPublic ? 'unpublish' : 'publish'}" data-import-toggle="${item.id}">
        ${isPublic ? '<i class="fa-solid fa-eye-slash"></i> Despublicar' : '<i class="fa-solid fa-upload"></i> Publicar'}
      </button>
    `;

    const btn = row.querySelector('[data-import-toggle]');
    btn.addEventListener('click', async () => {
      item.status = isPublic ? 'Privado' : 'Público';

      // Se está publicando e o preço de locação é 0, pedir um preço
      if (item.status === 'Público' && (!item.rental_price || item.rental_price === 0)) {
        const price = prompt(`Defina o preço de locação B2B para "${item.name}" (R$):`, '50.00');
        if (price === null) {
          item.status = 'Privado';
          return;
        }
        item.rental_price = parseFloat(price) || 50;
      }

      await db.saveInventoryItem(item);

      const action = item.status === 'Público' ? 'publicado no' : 'removido do';
      addSystemNotification(
        item.status === 'Público' ? 'Item Publicado' : 'Item Removido',
        `"${item.name}" foi ${action} Marketplace.`
      );

      // Re-render the import modal
      await renderImportInventoryResults(document.getElementById('import-inv-search').value);
    });

    container.appendChild(row);
  });
}
