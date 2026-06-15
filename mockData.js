// Dados fictícios iniciais para alimentar o sistema no modo LocalStorage
export const initialDecorators = [
  {
    id: "dec-1",
    name: "Elite Decorations",
    avatar_url: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&h=150&fit=crop&q=80",
    membership_level: "Pro Member",
    location: "São Paulo - Zona Sul, SP"
  },
  {
    id: "dec-2",
    name: "Bella Festa Co.",
    avatar_url: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&h=150&fit=crop&q=80",
    membership_level: "Membro Premium",
    location: "Campinas, SP"
  },
  {
    id: "dec-3",
    name: "Luxo & Brilho Decor",
    avatar_url: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&h=150&fit=crop&q=80",
    membership_level: "Membro Standard",
    location: "Santo André, SP"
  }
];

export const initialInventory = [
  // Itens da Elite Decorations (dec-1)
  {
    id: "inv-1",
    decorator_id: "dec-1",
    name: "Cadeira Dior Dourada Resina",
    description: "Cadeira elegante estilo Dior em resina dourada de alta resistência. Ideal para casamentos e jantares de gala.",
    image_url: "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=400&q=80",
    status: "Público",
    stock_quantity: 240,
    rental_price: 15.00,
    internal_cost: 85.00
  },
  {
    id: "inv-2",
    decorator_id: "dec-1",
    name: "Mesa Rústica Família 3m",
    description: "Mesa retangular em madeira maciça de demolição com 3 metros. Perfeita para mesa de doces ou banquetes.",
    image_url: "https://images.unsplash.com/photo-1530018607912-eff2df114fbe?w=400&q=80",
    status: "Privado",
    stock_quantity: 12,
    rental_price: 180.00,
    internal_cost: 1200.00
  },
  {
    id: "inv-3",
    decorator_id: "dec-1",
    name: "Vaso Murano Prata 40cm",
    description: "Vaso decorativo em vidro murano trabalhado com pó de prata. Lindo para arranjos florais de alto padrão.",
    image_url: "https://images.unsplash.com/photo-1578500494198-246f612d3b3d?w=400&q=80",
    status: "Público",
    stock_quantity: 48,
    rental_price: 35.00,
    internal_cost: 210.00
  },
  {
    id: "inv-4",
    decorator_id: "dec-1",
    name: "Painel Redondo Dourado Metálico",
    description: "Estrutura desmontável de painel redondo com acabamento em pintura eletrostática dourada, 2m de diâmetro.",
    image_url: "https://images.unsplash.com/photo-1513151233558-d860c5398176?w=400&q=80",
    status: "Privado",
    stock_quantity: 5,
    rental_price: 90.00,
    internal_cost: 350.00
  },

  // Itens de Bella Festa Co. (dec-2)
  {
    id: "inv-5",
    decorator_id: "dec-2",
    name: "Sofá Chesterfield Couro Caramelo",
    description: "Sofá clássico Chesterfield em couro legítimo caramelo, 3 lugares. Excelente para lounges de casamento.",
    image_url: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=400&q=80",
    status: "Público",
    stock_quantity: 3,
    rental_price: 450.00,
    internal_cost: 3200.00
  },
  {
    id: "inv-6",
    decorator_id: "dec-2",
    name: "Lustre de Cristal Imperial 12 Braços",
    description: "Lustre clássico de cristal K9, com 12 braços e lâmpadas vela LED inclusas. Acompanha corrente de 1.5m.",
    image_url: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&q=80",
    status: "Público",
    stock_quantity: 8,
    rental_price: 250.00,
    internal_cost: 1500.00
  },
  {
    id: "inv-7",
    decorator_id: "dec-2",
    name: "Mesa Lateral Provençal Off-White",
    description: "Mesa lateral com acabamento provençal desgastado em laca off-white e pernas esculpidas.",
    image_url: "https://images.unsplash.com/photo-1532372320978-9b4d8a3a0245?w=400&q=80",
    status: "Público",
    stock_quantity: 15,
    rental_price: 40.00,
    internal_cost: 180.00
  },

  // Itens de Luxo & Brilho Decor (dec-3)
  {
    id: "inv-8",
    decorator_id: "dec-3",
    name: "Arco de Flores Boho Chic",
    description: "Arco hexagonal de madeira decorado com flores desidratadas e capim dos pampas, estilo boho moderno.",
    image_url: "https://images.unsplash.com/photo-1525310072745-f49212b5ac6d?w=400&q=80",
    status: "Público",
    stock_quantity: 2,
    rental_price: 380.00,
    internal_cost: 1900.00
  },
  {
    id: "inv-9",
    decorator_id: "dec-3",
    name: "Tapete Persa Vintage 3x4m",
    description: "Tapete persa autêntico com estampa clássica desgastada em tons de terracota e azul escuro.",
    image_url: "https://images.unsplash.com/photo-1576016770956-debb63d900ee?w=400&q=80",
    status: "Público",
    stock_quantity: 4,
    rental_price: 220.00,
    internal_cost: 1800.00
  }
];

export const initialConsumables = [
  {
    id: "con-1",
    decorator_id: "dec-1",
    name: "Fita Floral Verde 12mm",
    category: "Fitas e Fios",
    current_quantity: 45,
    min_quantity: 20,
    unit: "un"
  },
  {
    id: "con-2",
    decorator_id: "dec-1",
    name: "Abraçadeira Nylon Preta 20cm",
    category: "Fixação",
    current_quantity: 2,
    min_quantity: 10,
    unit: "pct" // Alerta de baixo estoque!
  },
  {
    id: "con-3",
    decorator_id: "dec-1",
    name: "Fita Dupla Face Fixa Forte",
    category: "Adesivos",
    current_quantity: 4,
    min_quantity: 15,
    unit: "rl" // Alerta de baixo estoque!
  },
  {
    id: "con-4",
    decorator_id: "dec-1",
    name: "Espuma Floral Oasis Tijolo",
    category: "Bases",
    current_quantity: 120,
    min_quantity: 50,
    unit: "cx"
  },
  {
    id: "con-5",
    decorator_id: "dec-1",
    name: "Fio de Nylon de Pesca 0.50mm",
    category: "Fitas e Fios",
    current_quantity: 8,
    min_quantity: 5,
    unit: "rl"
  },
  {
    id: "con-6",
    decorator_id: "dec-1",
    name: "Fita Dupla Face Crepe 24mm",
    category: "Adesivos",
    current_quantity: 18,
    min_quantity: 10,
    unit: "rl"
  }
];

export const initialChatMessages = [
  {
    id: "msg-1",
    sender_id: "dec-2", // Bella Festa Co.
    receiver_id: "dec-1", // Elite Decorations
    message: "Olá! Tudo bem? Vi que vocês têm 240 Cadeiras Dior Douradas no acervo parceiro. Vocês teriam 80 unidades disponíveis para o dia 14/06?",
    created_at: "2026-06-03T14:32:00Z"
  },
  {
    id: "msg-2",
    sender_id: "dec-1",
    receiver_id: "dec-2",
    message: "Olá, Bella! Tudo ótimo por aqui. Sim, temos sim! Essa data está livre para esse lote. Deseja realizar a reserva por aqui?",
    created_at: "2026-06-03T14:40:00Z"
  },
  {
    id: "msg-3",
    sender_id: "dec-2",
    receiver_id: "dec-1",
    message: "Excelente! Vou confirmar com a noiva hoje à noite e já adiciono no meu carrinho para gerar o pedido. Muito obrigada!",
    created_at: "2026-06-03T15:01:00Z"
  },
  {
    id: "msg-4",
    sender_id: "dec-3", // Luxo & Brilho
    receiver_id: "dec-1",
    message: "Olá Elite! Vocês alugam o Painel Redondo Dourado Metálico? Não o encontrei na aba de locação parceira.",
    created_at: "2026-06-02T10:15:00Z"
  },
  {
    id: "msg-5",
    sender_id: "dec-1",
    receiver_id: "dec-3",
    message: "Olá! Aquele painel nós deixamos para controle interno e projetos próprios, por isso está no privado. Mas dependendo da data, podemos abrir uma exceção! Qual seria o dia?",
    created_at: "2026-06-02T10:30:00Z"
  }
];

export const initialForumPosts = [
  {
    id: "post-1",
    author_id: "dec-2",
    title: "Indicação de Fornecedor de Balões Biodegradáveis em SP",
    content: "Meninas, estou com uma decoração corporativa enorme focada em sustentabilidade e o cliente exigiu balões 100% biodegradáveis e com selo ecológico. Alguém tem algum contato de confiança que atenda o estado de São Paulo?",
    category: "Fornecedores",
    created_at: "2026-06-03T10:00:00Z",
    replies: [
      {
        id: "rep-1",
        author_id: "dec-1",
        content: "Nós usamos muito os balões da linha Eco da Sempertex! Eles têm excelente durabilidade para arcos desconstruídos e são biodegradáveis. Compramos direto com a distribuidora Balões e Festas SP, vale super a pena.",
        created_at: "2026-06-03T11:15:00Z"
      },
      {
        id: "rep-2",
        author_id: "dec-3",
        content: "Assino embaixo! Os da Sempertex são maravilhosos. Outra opção é a Happy Day Balões, que também tem uma linha ecológica muito bacana e cores bem vivas.",
        created_at: "2026-06-03T12:05:00Z"
      }
    ]
  },
  {
    id: "post-2",
    author_id: "dec-3",
    title: "Parceria de Locação: Vasos Murano e Mobiliário Gold",
    content: "Estou fechando um casamento clássico com paleta branca e dourada, e vou precisar de pelo menos 30 vasos Murano e suportes de flores altos dourados para o dia 27/06. Quem tiver no acervo público e quiser fechar parceria, me manda mensagem no chat!",
    category: "Parcerias",
    created_at: "2026-06-02T16:45:00Z",
    replies: [
      {
        id: "rep-3",
        author_id: "dec-1",
        content: "Temos 48 Vasos Murano de Prata 40cm cadastrados! Eles combinam super bem com suportes dourados. Se quiser, dá uma olhada na nossa página no Marketplace e me chama!",
        created_at: "2026-06-02T17:02:00Z"
      }
    ]
  }
];

export const initialRentalOrders = [
  {
    id: "ord-1",
    renter_id: "dec-2", // Bella Festa Co.
    owner_id: "dec-1", // Elite Decorations
    total_value: 1200.00,
    status: "Confirmado",
    created_at: "2026-06-01T11:00:00Z",
    items: [
      { name: "Cadeira Dior Dourada Resina", quantity: 80, price: 15.00 }
    ]
  }
];

export const initialClients = [
  {
    id: "cli-1",
    name: "Mariana Silva",
    phone: "11988887777",
    address: "Av. Paulista, 1000 - São Paulo, SP",
    theme: "Casamento Clássico",
    total_value: 4500.00,
    event_date: "2026-06-15"
  },
  {
    id: "cli-2",
    name: "Juliana Souza",
    phone: "11977776666",
    address: "Rua Augusta, 500 - São Paulo, SP",
    theme: "Festa Infantil Bosque",
    total_value: 2800.00,
    event_date: "2026-06-15"
  }
];

export const initialPartyEvents = [
  {
    id: "evt-1",
    client_name: "Mariana Silva",
    phone: "11988887777",
    address: "Av. Paulista, 1000 - São Paulo, SP",
    setup_time: "08:00",
    start_time: "12:00",
    theme: "Casamento Clássico",
    total_value: 4500.00,
    event_date: "2026-06-15",
    status: "Confirmado",
    items: [
      { id: "inv-1", name: "Cadeira Dior Dourada Resina", quantity: 180, price: 15.00 }
    ]
  },
  {
    id: "evt-2",
    client_name: "Juliana Souza",
    phone: "11977776666",
    address: "Rua Augusta, 500 - São Paulo, SP",
    setup_time: "10:00",
    start_time: "15:00",
    theme: "Festa Infantil Bosque",
    total_value: 2800.00,
    event_date: "2026-06-15",
    status: "Pendente",
    items: [
      { id: "inv-1", name: "Cadeira Dior Dourada Resina", quantity: 100, price: 15.00 }
    ]
  }
];


export const initialKits = [
  {
    id: "kit-1",
    decorator_id: "dec-1",
    name: "Kit Seleção Brasileira",
    description: "Decoração completa com tema futebol Brasil. Painéis, mesas cilíndricas, letreiros e balões nas cores verde, amarelo e azul.",
    theme_color: "#1a7f2e",
    image_url: "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=600&q=80",
    items: [
      { id: "inv-1", name: "Cadeira Dior Dourada Resina", quantity: 50 },
      { id: "inv-2", name: "Mesa Rustica Familia 3m", quantity: 5 },
      { id: "inv-3", name: "Vaso Murano Prata 40cm", quantity: 10 },
      { id: "inv-4", name: "Painel Redondo Dourado Metalico", quantity: 2 }
    ],
    created_at: "2026-05-10T09:00:00Z"
  },
  {
    id: "kit-2",
    decorator_id: "dec-1",
    name: "Kit Princesa Encantada",
    description: "Decoracao magica para festas infantis. Cadeiras, vasos florais e painel em tons rose e dourado.",
    theme_color: "#c2185b",
    image_url: "https://images.unsplash.com/photo-1519741497674-611481863552?w=600&q=80",
    items: [
      { id: "inv-1", name: "Cadeira Dior Dourada Resina", quantity: 30 },
      { id: "inv-3", name: "Vaso Murano Prata 40cm", quantity: 8 },
      { id: "inv-4", name: "Painel Redondo Dourado Metalico", quantity: 1 }
    ],
    created_at: "2026-05-15T10:00:00Z"
  }
];
