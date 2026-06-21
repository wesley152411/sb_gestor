import { 
  initialDecorators, 
  initialInventory, 
  initialConsumables, 
  initialChatMessages, 
  initialForumPosts,
  initialRentalOrders,
  initialClients,
  initialPartyEvents,
  initialKits
} from './mockData.js';

let supabaseClient = null;

export function isSupabaseConnected() {
  return supabaseClient !== null;
}
const DEFAULT_SUPABASE_URL = 'https://urvbkfyyvbsahdnkkwed.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_jbYg-avuKnm6yIR1MB9lmQ_8JOa89gI';

export function getSavedCredentials() {
  return {
    url: localStorage.getItem('supabase_url') || DEFAULT_SUPABASE_URL,
    key: localStorage.getItem('supabase_key') || DEFAULT_SUPABASE_KEY
  };
}

export function initSupabase(url, key) {
  if (url && key && window.supabase) {
    try {
      supabaseClient = window.supabase.createClient(url, key);
      localStorage.setItem('supabase_url', url);
      localStorage.setItem('supabase_key', key);
      return true;
    } catch (e) {
      console.error("Erro ao inicializar cliente Supabase:", e);
      supabaseClient = null;
      return false;
    }
  }
  supabaseClient = null;
  return false;
}

export function disconnectSupabase() {
  supabaseClient = null;
  localStorage.removeItem('supabase_url');
  localStorage.removeItem('supabase_key');
}

// Carregar credenciais salvas ao carregar o módulo
const saved = getSavedCredentials();
if (saved.url && saved.key) {
  // Apenas tenta inicializar se o script do Supabase estiver no escopo global
  if (window.supabase) {
    initSupabase(saved.url, saved.key);
  } else {
    // Escuta pelo carregamento do script se ele for inserido assincronamente
    window.addEventListener('load', () => {
      if (window.supabase) initSupabase(saved.url, saved.key);
    });
  }
}

// --- HELPER LOCALSTORAGE ---
function getLocal(key, defaultData) {
  const data = localStorage.getItem(`eventmaster_${key}`);
  if (!data) {
    localStorage.setItem(`eventmaster_${key}`, JSON.stringify(defaultData));
    return defaultData;
  }
  return JSON.parse(data);
}

function setLocal(key, data) {
  localStorage.setItem(`eventmaster_${key}`, JSON.stringify(data));
}

// --- SEED DO BANCO SUPABASE ---
export async function seedSupabase() {
  if (!supabaseClient) return { success: false, message: "Supabase não conectado." };

  try {
    // 1. Inserir Decoradoras
    const { data: decs, error: e1 } = await supabaseClient.from('decorators').insert(initialDecorators).select();
    if (e1) throw e1;

    // 2. Inserir Inventário
    const { error: e2 } = await supabaseClient.from('inventory_items').insert(initialInventory);
    if (e2) throw e2;

    // 3. Inserir Consumíveis
    const { error: e3 } = await supabaseClient.from('consumables').insert(initialConsumables);
    if (e3) throw e3;

    // 4. Inserir Chats
    const { error: e4 } = await supabaseClient.from('chat_messages').insert(initialChatMessages);
    if (e4) throw e4;

    // 5. Inserir Fórum
    // Como a tabela no banco real pode ter uma modelagem um pouco mais simples para replies, 
    // inserimos as postagens. Os replies de mock inicial serão simplificados no insert ou ignorados para o demo.
    const cleanForum = initialForumPosts.map(p => ({
      id: p.id,
      author_id: p.author_id,
      title: p.title,
      content: p.content,
      category: p.category,
      created_at: p.created_at
    }));
    const { error: e5 } = await supabaseClient.from('forum_posts').insert(cleanForum);
    if (e5) throw e5;

    // 6. Inserir Pedidos
    const cleanOrders = initialRentalOrders.map(o => ({
      id: o.id,
      renter_id: o.renter_id,
      owner_id: o.owner_id,
      total_value: o.total_value,
      status: o.status,
      created_at: o.created_at
    }));
    const { error: e6 } = await supabaseClient.from('rental_orders').insert(cleanOrders);
    if (e6) throw e6;

    // 7. Inserir Clientes
    try {
      await supabaseClient.from('clients').insert(initialClients);
    } catch (e) {
      console.warn("Tabela 'clients' não encontrada no Supabase ao rodar o seed, pulando.");
    }

    // 8. Inserir Festas
    try {
      await supabaseClient.from('party_events').insert(initialPartyEvents);
    } catch (e) {
      console.warn("Tabela 'party_events' não encontrada no Supabase ao rodar o seed, pulando.");
    }

    return { success: true, message: "Banco de dados Supabase populado com sucesso!" };
  } catch (err) {
    console.error("Erro ao popular Supabase:", err);
    return { success: false, message: err.message || "Erro desconhecido ao popular banco." };
  }
}

// --- DECORADORAS ---
export async function getDecorators() {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('decorators').select('*');
      if (!error && data && data.length > 0) return data;
    } catch (e) {
      console.warn("Erro ao buscar decoradoras do Supabase, usando local.", e);
    }
  }
  return getLocal('decorators', initialDecorators);
}

export async function saveDecoratorProfile(profile) {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('decorators').upsert(profile).select();
      if (!error) return data[0];
    } catch (e) {
      console.error("Erro ao salvar perfil no Supabase:", e);
    }
  }
  const decorators = getLocal('decorators', initialDecorators);
  const idx = decorators.findIndex(d => d.id === profile.id);
  if (idx !== -1) {
    decorators[idx] = { ...decorators[idx], ...profile };
  } else {
    decorators.push(profile);
  }
  setLocal('decorators', decorators);
  return profile;
}

// --- INVENTÁRIO (ACERVO) ---
export async function getInventoryItems(decoratorId = null) {
  if (supabaseClient) {
    try {
      let query = supabaseClient.from('inventory_items').select('*');
      if (decoratorId) {
        query = query.eq('decorator_id', decoratorId);
      }
      const { data, error } = await query;
      if (!error) return data;
    } catch (e) {
      console.warn("Erro ao buscar inventário do Supabase, usando local.", e);
    }
  }
  const items = getLocal('inventory', initialInventory);
  if (decoratorId) {
    return items.filter(item => item.decorator_id === decoratorId);
  }
  return items;
}

export async function saveInventoryItem(item) {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('inventory_items').upsert(item).select();
      if (!error) return data[0];
      throw error;
    } catch (e) {
      console.error("Erro ao salvar item no Supabase:", e);
    }
  }
  const items = getLocal('inventory', initialInventory);
  if (!item.id) {
    item.id = 'inv-' + Date.now();
  }
  const idx = items.findIndex(i => i.id === item.id);
  if (idx !== -1) {
    items[idx] = { ...items[idx], ...item };
  } else {
    items.push(item);
  }
  setLocal('inventory', items);
  return item;
}

export async function deleteInventoryItem(itemId) {
  if (supabaseClient) {
    try {
      const { error } = await supabaseClient.from('inventory_items').delete().eq('id', itemId);
      if (!error) return true;
    } catch (e) {
      console.error("Erro ao deletar item no Supabase:", e);
    }
  }
  const items = getLocal('inventory', initialInventory);
  const filtered = items.filter(i => i.id !== itemId);
  setLocal('inventory', filtered);
  return true;
}

// --- ALMOXARIFADO (CONSUMÍVEIS) ---
export async function getConsumables(decoratorId) {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('consumables').select('*').eq('decorator_id', decoratorId);
      if (!error) return data;
    } catch (e) {
      console.warn("Erro ao buscar insumos do Supabase, usando local.", e);
    }
  }
  const consumables = getLocal('consumables', initialConsumables);
  return consumables.filter(c => c.decorator_id === decoratorId);
}

export async function saveConsumable(consumable) {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('consumables').upsert(consumable).select();
      if (!error) return data[0];
    } catch (e) {
      console.error("Erro ao salvar insumo no Supabase:", e);
    }
  }
  const consumables = getLocal('consumables', initialConsumables);
  if (!consumable.id) {
    consumable.id = 'con-' + Date.now();
  }
  const idx = consumables.findIndex(c => c.id === consumable.id);
  if (idx !== -1) {
    consumables[idx] = { ...consumables[idx], ...consumable };
  } else {
    consumables.push(consumable);
  }
  setLocal('consumables', consumables);
  return consumable;
}

export async function deleteConsumable(consumableId) {
  if (supabaseClient) {
    try {
      const { error } = await supabaseClient.from('consumables').delete().eq('id', consumableId);
      if (!error) return true;
    } catch (e) {
      console.error("Erro ao deletar insumo no Supabase:", e);
    }
  }
  const consumables = getLocal('consumables', initialConsumables);
  const filtered = consumables.filter(c => c.id !== consumableId);
  setLocal('consumables', filtered);
  return true;
}

// --- CHAT ---
export async function getChatMessages(decoratorA, decoratorB) {
  if (supabaseClient) {
    try {
      // Busca mensagens entre as duas partes
      const { data, error } = await supabaseClient
        .from('chat_messages')
        .select('*')
        .or(`and(sender_id.eq.${decoratorA},receiver_id.eq.${decoratorB}),and(sender_id.eq.${decoratorB},receiver_id.eq.${decoratorA})`)
        .order('created_at', { ascending: true });
      if (!error) return data;
    } catch (e) {
      console.warn("Erro ao buscar chats do Supabase, usando local.", e);
    }
  }
  const messages = getLocal('chats', initialChatMessages);
  return messages.filter(m => 
    (m.sender_id === decoratorA && m.receiver_id === decoratorB) ||
    (m.sender_id === decoratorB && m.receiver_id === decoratorA)
  ).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
}

export async function sendChatMessage(senderId, receiverId, messageText) {
  const newMsg = {
    sender_id: senderId,
    receiver_id: receiverId,
    message: messageText,
    created_at: new Date().toISOString()
  };

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('chat_messages').insert(newMsg).select();
      if (!error) return data[0];
    } catch (e) {
      console.error("Erro ao enviar mensagem no Supabase:", e);
    }
  }
  const messages = getLocal('chats', initialChatMessages);
  newMsg.id = 'msg-' + Date.now();
  messages.push(newMsg);
  setLocal('chats', messages);
  return newMsg;
}

// --- FÓRUM ---
export async function getForumPosts() {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from('forum_posts')
        .select('*')
        .order('created_at', { ascending: false });
      
      // O Supabase no modelo simples não traria as replies aninhadas diretamente
      // Carregaríamos os replies de outra tabela ou via joins.
      // Para simular perfeitamente, podemos estruturar uma tabela de comentários se necessário,
      // ou apenas mockar os comentários se não existirem no Supabase ainda.
      if (!error) {
        // Enriquecer posts com comentários (vamos buscar de local ou retornar array vazio se não houver tabela de comentários)
        const posts = data;
        const localPosts = getLocal('forum', initialForumPosts);
        return posts.map(p => {
          const matchingLocal = localPosts.find(lp => lp.id === p.id);
          return {
            ...p,
            replies: matchingLocal ? matchingLocal.replies : []
          };
        });
      }
    } catch (e) {
      console.warn("Erro ao buscar fórum do Supabase, usando local.", e);
    }
  }
  return getLocal('forum', initialForumPosts).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function saveForumPost(post) {
  const newPost = {
    author_id: post.author_id,
    title: post.title,
    content: post.content,
    category: post.category || 'Geral',
    created_at: new Date().toISOString()
  };

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('forum_posts').insert(newPost).select();
      if (!error) {
        const created = data[0];
        created.replies = [];
        return created;
      }
    } catch (e) {
      console.error("Erro ao postar no fórum do Supabase:", e);
    }
  }
  const posts = getLocal('forum', initialForumPosts);
  newPost.id = 'post-' + Date.now();
  newPost.replies = [];
  posts.unshift(newPost);
  setLocal('forum', posts);
  return newPost;
}

export async function saveForumReply(postId, reply) {
  const newReply = {
    id: 'rep-' + Date.now(),
    author_id: reply.author_id,
    content: reply.content,
    created_at: new Date().toISOString()
  };

  // Se estiver usando o Supabase, na prática salvaríamos em uma tabela `forum_replies` 
  // que faz referência a forum_posts. Para manter compatibilidade híbrida simples,
  // atualizamos o mock local e, se for Supabase, tentamos rodar o insert na tabela de replies (se existir)
  // ou apenas mantemos localmente como histórico rico da sessão.
  if (supabaseClient) {
    try {
      // Tentativa de salvar na tabela forum_replies se o usuário criou
      const { error } = await supabaseClient.from('forum_replies').insert({
        post_id: postId,
        author_id: reply.author_id,
        content: reply.content
      });
      if (error) console.warn("Tabela 'forum_replies' não encontrada ou erro no Supabase, armazenando resposta em cache local.", error);
    } catch (e) {
      console.warn("Erro ao salvar reply no Supabase, cache local ativo.", e);
    }
  }

  const posts = getLocal('forum', initialForumPosts);
  const post = posts.find(p => p.id === postId);
  if (post) {
    if (!post.replies) post.replies = [];
    post.replies.push(newReply);
    setLocal('forum', posts);
  }
  return newReply;
}

// --- PEDIDOS DE LOCAÇÃO ---
export async function getRentalOrders(decoratorId) {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from('rental_orders')
        .select('*')
        .or(`renter_id.eq.${decoratorId},owner_id.eq.${decoratorId}`)
        .order('created_at', { ascending: false });
      if (!error) return data;
    } catch (e) {
      console.warn("Erro ao buscar pedidos do Supabase, usando local.", e);
    }
  }
  const orders = getLocal('orders', initialRentalOrders);
  return orders.filter(o => o.renter_id === decoratorId || o.owner_id === decoratorId);
}

export async function saveRentalOrder(order) {
  const newOrder = {
    renter_id: order.renter_id,
    owner_id: order.owner_id,
    item_id: order.item_id,
    event_date: order.event_date,
    observation: order.observation,
    total_value: order.total_value,
    status: 'Pendente',
    created_at: new Date().toISOString()
  };

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('rental_orders').insert(newOrder).select();
      if (!error) return data[0];
    } catch (e) {
      console.error("Erro ao salvar pedido de aluguel no Supabase:", e);
    }
  }
  const orders = getLocal('orders', initialRentalOrders);
  newOrder.id = 'ord-' + Date.now();
  newOrder.items = order.items; // manter array local se existir
  orders.unshift(newOrder);
  setLocal('orders', orders);
  return newOrder;
}

// --- CLIENTES ---
export async function getClients() {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('clients').select('*').order('name', { ascending: true });
      if (!error && data) return data;
    } catch (e) {
      console.warn("Erro ao buscar clientes no Supabase, usando local.", e);
    }
  }
  return getLocal('clients', initialClients);
}

export async function saveClient(client) {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('clients').upsert(client).select();
      if (!error) return data[0];
    } catch (e) {
      console.error("Erro ao salvar cliente no Supabase:", e);
    }
  }
  const clients = getLocal('clients', initialClients);
  if (!client.id) {
    client.id = 'cli-' + Date.now();
  }
  const idx = clients.findIndex(c => c.id === client.id);
  if (idx !== -1) {
    clients[idx] = { ...clients[idx], ...client };
  } else {
    clients.push(client);
  }
  setLocal('clients', clients);
  return client;
}

// --- EVENTOS / FESTAS (CHECKLISTS) ---
export async function getPartyEvents() {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('party_events').select('*').order('event_date', { ascending: true });
      if (!error && data) return data;
    } catch (e) {
      console.warn("Erro ao buscar festas no Supabase, usando local.", e);
    }
  }
  return getLocal('party_events', initialPartyEvents);
}

export async function savePartyEvent(partyEvent) {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('party_events').upsert(partyEvent).select();
      if (!error) return data[0];
    } catch (e) {
      console.error("Erro ao salvar evento no Supabase:", e);
    }
  }
  const events = getLocal('party_events', initialPartyEvents);
  if (!partyEvent.id) {
    partyEvent.id = 'evt-' + Date.now();
  }
  const idx = events.findIndex(e => e.id === partyEvent.id);
  if (idx !== -1) {
    events[idx] = { ...events[idx], ...partyEvent };
  } else {
    events.push(partyEvent);
  }
  setLocal('party_events', events);
  return partyEvent;
}

// --- KITS DE DECORAÇÃO ---
export async function getKits(decoratorId = null) {
  if (supabaseClient) {
    try {
      let query = supabaseClient.from('kits').select('*');
      if (decoratorId) query = query.eq('decorator_id', decoratorId);
      const { data, error } = await query;
      if (!error && data) return data;
    } catch (e) {
      console.warn('Erro ao buscar kits do Supabase, usando local.', e);
    }
  }
  const kits = getLocal('kits', initialKits);
  if (decoratorId) return kits.filter(k => k.decorator_id === decoratorId);
  return kits;
}

export async function saveKit(kit) {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.from('kits').upsert(kit).select();
      if (!error) return data[0];
    } catch (e) {
      console.error('Erro ao salvar kit no Supabase:', e);
    }
  }
  const kits = getLocal('kits', initialKits);
  if (!kit.id) {
    kit.id = 'kit-' + Date.now();
    kit.created_at = new Date().toISOString();
  }
  const idx = kits.findIndex(k => k.id === kit.id);
  if (idx !== -1) {
    kits[idx] = { ...kits[idx], ...kit };
  } else {
    kits.push(kit);
  }
  setLocal('kits', kits);
  return kit;
}

export async function deleteKit(kitId) {
  if (supabaseClient) {
    try {
      const { error } = await supabaseClient.from('kits').delete().eq('id', kitId);
      if (!error) return true;
    } catch (e) {
      console.error('Erro ao deletar kit no Supabase:', e);
    }
  }
  const kits = getLocal('kits', initialKits);
  setLocal('kits', kits.filter(k => k.id !== kitId));
  return true;
}
