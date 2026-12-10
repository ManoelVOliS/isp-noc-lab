// Base de dados técnica do ISP NOC Lab

const NETWORK_NODES = [
  {
    id: 'cliente',
    title: 'Cliente / Roteador Wi-Fi',
    subtitle: 'Dispositivo final (PC, Celular)',
    badge: 'Acesso',
    tcpLayers: ['Aplicação (4)', 'Transporte (3)', 'Internet (2)'],
    summary: 'Onde o usuário acessa sites e aplicativos. Recebe IP privado via DHCP do roteador ou da ONT.',
    details: [
      'Usa DHCP para pegar IP, máscara, gateway e DNS automaticamente (ou IP fixo em servidores/câmeras).',
      'Comandos úteis no Linux do cliente: ip a, ip route, ping 8.8.8.8, ss -tuln.'
    ],
    ispTip: 'Se o cliente tem IP 169.254.x.x (APIPA) ou sem IP na interface, o problema geralmente é DHCP ou cabo/link.'
  },
  {
    id: 'onu-ont',
    title: 'ONU / ONT',
    subtitle: 'Equipamento na casa do cliente',
    badge: 'FTTH / GPON',
    tcpLayers: ['Acesso à Rede (1)', 'Internet (2)'],
    summary: 'Converte o sinal óptico (luz da fibra) em sinal elétrico (cabo Ethernet / Wi-Fi).',
    details: [
      'ONU (Optical Network Unit): geralmente opera em modo bridge (só converte fibra para cabo) e precisa de um roteador separado.',
      'ONT (Optical Network Terminal): equipamento completo que já faz roteamento, NAT, DHCP e Wi-Fi na casa do cliente.'
    ],
    ispTip: 'Sinal óptico (RX) ideal costuma ficar entre -15 dBm e -25 dBm. Abaixo de -28 dBm (sinal fraco) gera quedas e lentidão.'
  },
  {
    id: 'olt',
    title: 'OLT',
    subtitle: 'Optical Line Terminal (no provedor)',
    badge: 'Concentrador Óptico',
    tcpLayers: ['Acesso à Rede (1)'],
    summary: 'Equipamento central no POP/Datacenter do provedor que gerencia centenas ou milhares de ONUs/ONTs via fibra óptica (GPON/EPON).',
    details: [
      'Autoriza (provisiona) novas ONUs/ONTs, aplica perfis de velocidade e separa o tráfego usando VLANs.',
      'Integra-se com sistemas como SGP e IXC para provisionamento automático e consulta de sinal óptico.'
    ],
    ispTip: 'Se várias ONUs da mesma porta PON caem juntas, suspeite de rompimento de fibra (LOS) no ramal ou problema na porta da OLT.'
  },
  {
    id: 'core',
    title: 'Switch / Roteador Core',
    subtitle: 'VLANs + OSPF (Rede Interna)',
    badge: 'Backbone ISP',
    tcpLayers: ['Acesso à Rede (1)', 'Internet (2)'],
    summary: 'Interliga as OLTs, servidores (PPPoE/DHCP/DNS) e POPs internos do provedor.',
    details: [
      'VLAN: separa logicamente redes diferentes no mesmo cabo físico (ex.: VLAN 100 para clientes, VLAN 200 para gerência de OLTs).',
      'OSPF: protocolo de roteamento dinâmico interno (IGP) que descobre automaticamente as melhores rotas dentro do provedor.'
    ],
    ispTip: 'OSPF converge rápido quando um link interno cai, redirecionando o tráfego por outra rota automaticamente.'
  },
  {
    id: 'borda',
    title: 'Roteador de Borda',
    subtitle: 'BGP (Sistemas Autônomos)',
    badge: 'Edge / AS',
    tcpLayers: ['Internet (2)', 'Transporte (3) - TCP 179'],
    summary: 'Faz a fronteira entre a rede do provedor (seu ASN) e a Internet (operadoras de trânsito e PTT/IX.br).',
    details: [
      'Usa BGP (Border Gateway Protocol) para anunciar os blocos de IPs públicos do provedor e receber rotas da Internet.',
      'Permite políticas avançadas de engenharia de tráfego (escolher por qual operadora sair ou entrar).'
    ],
    ispTip: 'Enquanto o OSPF cuida das rotas DENTRO do provedor, o BGP cuida das rotas ENTRE provedores (Internet).'
  },
  {
    id: 'internet',
    title: 'Internet / IX.br',
    subtitle: 'Trânsito IP e CDNs (Google, Meta)',
    badge: 'Externo',
    tcpLayers: ['Aplicação (4)', 'Transporte (3)', 'Internet (2)'],
    summary: 'Conjunto global de Sistemas Autônomos (AS) interconectados via BGP.',
    details: [
      'Tráfego para Google, Netflix, Cloudflare e outros conteúdos chega mais rápido via PTT (IX.br) e CDNs.',
      'Ferramentas como traceroute/mtr mostram por quais saltos (roteadores) o pacote passa até o destino.'
    ],
    ispTip: 'Se o cliente navega em sites locais mas não abre sites internacionais, verifique as sessões BGP com os links de trânsito.'
  }
];

const TCP_IP_LAYERS = [
  {
    number: 4,
    name: 'Aplicação',
    protocols: 'HTTP/HTTPS, DNS, DHCP, SSH, BGP',
    description: 'Onde rodam os serviços e aplicativos que o usuário ou o técnico interage diretamente.',
    diagnostic: 'Testes: curl, dig/nslookup, acesso web, login SSH.'
  },
  {
    number: 3,
    name: 'Transporte',
    protocols: 'TCP (confiável, orientado a conexão) e UDP (rápido, sem conexão)',
    description: 'Garante a entrega dos dados entre portas de origem e destino (ex.: porta 80/443 web, 53 DNS, 179 BGP).',
    diagnostic: 'Testes: ss -tuln, nc -zv host porta, análise de portas bloqueadas.'
  },
  {
    number: 2,
    name: 'Internet (Rede)',
    protocols: 'IP (IPv4/IPv6), ICMP, OSPF',
    description: 'Endereçamento lógico (IP) e roteamento de pacotes entre redes diferentes.',
    diagnostic: 'Testes: ip a, ip route, ping, traceroute.'
  },
  {
    number: 1,
    name: 'Acesso à Rede (Enlace + Física)',
    protocols: 'Ethernet, Wi-Fi, GPON (Fibra), VLAN (802.1Q), ARP',
    description: 'Transmissão física (luz na fibra, pulso elétrico no cabo) e endereçamento MAC na rede local.',
    diagnostic: 'Testes: ip link, ethtool eth0, ip neigh (tabela ARP), nível de sinal óptico na OLT.'
  }
];

const TICKETS = [
  {
    id: 'IXC-4091',
    system: 'IXC Provedor',
    client: 'Padaria Pão Quente LTDA',
    plan: '500 Mega Empresarial',
    priority: 'Alta',
    symptom: 'Cliente relata que está sem acesso à internet no servidor Linux do caixa. Cabo conectado, mas não abre nenhum site.',
    hint: 'Siga o guia passo a passo abaixo para testar do físico (cabo) até a internet e descobrir onde o pacote trava.',
    pipelineStages: [
      { id: 'link', label: '1. Cabo / Link', layer: 'Camada 1' },
      { id: 'ip', label: '2. IP Local', layer: 'Camada 2' },
      { id: 'route', label: '3. Rota / Gateway', layer: 'Camada 2' },
      { id: 'olt', label: '4. Fibra / OLT', layer: 'Camada 1' },
      { id: 'net', label: '5. Internet', layer: 'Externo' }
    ],
    guidedSteps: [
      {
        cmd: 'ethtool eth0',
        stage: 'link',
        status: 'ok',
        title: 'Verificar cabo físico',
        why: 'Sempre começamos pela Camada 1: o cabo está realmente conectado e negociando velocidade?',
        meaning: 'TUDO OK no cabo! "Link detected: yes" e "1000Mb/s" provam que a placa de rede e o cabo estão funcionando perfeitamente.'
      },
      {
        cmd: 'ip a',
        stage: 'ip',
        status: 'ok',
        title: 'Verificar endereço IP',
        why: 'Com o cabo OK, checamos se a interface eth0 possui um endereço IP configurado.',
        meaning: 'TUDO OK no IP! A interface eth0 está UP e tem o IP fixo 192.168.10.50/24. Ou seja, o servidor tem identidade na rede local.'
      },
      {
        cmd: 'ip route',
        stage: 'route',
        status: 'error',
        title: 'Verificar tabela de rotas (Gateway)',
        why: 'Ter IP não basta: o Linux precisa saber para qual roteador (gateway) enviar pacotes que vão para fora da rede local.',
        meaning: 'FALHA ENCONTRADA AQUI! Só existe a rota local (192.168.10.0/24). FALTA a linha "default via 192.168.10.1" (rota padrão). Sem ela, o Linux não sabe por qual porta sair para a internet!'
      },
      {
        cmd: 'ping 8.8.8.8',
        stage: 'net',
        status: 'error',
        title: 'Testar saída para a Internet',
        why: 'Vamos confirmar o efeito prático da falta de rota padrão tentando alcançar o DNS do Google (8.8.8.8).',
        meaning: 'CONFIRMADO: "Network is unreachable" (Rede inalcançável). O pacote nem sai do Linux porque não há rota padrão indicando o caminho para fora.'
      },
      {
        cmd: 'olt-status',
        stage: 'olt',
        status: 'ok',
        title: 'Checar sinal na OLT (via IXC)',
        why: 'Só para descartar problema na fibra do provedor, consultamos a ONU na OLT.',
        meaning: 'FIBRA OK! A ONU está ONLINE com sinal -18.4 dBm (excelente). Isso prova 100% que o problema não é na fibra, e sim na falta de rota padrão no Linux do cliente.'
      }
    ],
    terminalContext: {
      hostname: 'caixa-padaria',
      commands: {
        'ip a': `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN
    inet 127.0.0.1/8 scope host lo
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP
    link/ether 52:54:00:1a:2b:3c brd ff:ff:ff:ff:ff:ff
    inet 192.168.10.50/24 brd 192.168.10.255 scope global eth0`,
        'ip addr': `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN
    inet 127.0.0.1/8 scope host lo
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP
    link/ether 52:54:00:1a:2b:3c brd ff:ff:ff:ff:ff:ff
    inet 192.168.10.50/24 brd 192.168.10.255 scope global eth0`,
        'ip link': `1: lo: <LOOPBACK,UP,LOWER_UP> state UNKNOWN
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> state UP`,
        'ip route': `192.168.10.0/24 dev eth0 proto kernel scope link src 192.168.10.50`,
        'ping 192.168.10.1': `PING 192.168.10.1 (192.168.10.1) 56(84) bytes of data.
64 bytes from 192.168.10.1: icmp_seq=1 ttl=64 time=0.82 ms
64 bytes from 192.168.10.1: icmp_seq=2 ttl=64 time=0.79 ms
--- 192.168.10.1 ping statistics ---
2 packets transmitted, 2 received, 0% packet loss`,
        'ping 8.8.8.8': `ping: connect: Network is unreachable`,
        'ethtool eth0': `Settings for eth0:
    Speed: 1000Mb/s
    Duplex: Full
    Link detected: yes`,
        'olt-status': `[IXC -> OLT-02 PON 0/1/4] ONU: HWTC-99A1 | Status: ONLINE | RX: -18.4 dBm (OK)`
      }
    },
    options: [
      { id: 'a', text: 'Falta de rota padrão (default gateway) na tabela de rotas do Linux (IP fixo incompleto).', correct: true },
      { id: 'b', text: 'Rompimento de fibra na ONU/OLT (sinal óptico em LOS).', correct: false },
      { id: 'c', text: 'Interface de rede eth0 está fisicamente desconectada (DOWN).', correct: false },
      { id: 'd', text: 'Queda de sessão BGP no roteador de borda do provedor.', correct: false }
    ],
    explanation: 'A interface eth0 está UP com IP fixo 192.168.10.50/24 e o cabo/fibra estão OK, mas "ip route" não tem a linha "default via 192.168.10.1". Sem rota padrão, o Linux só alcança a própria rede local e retorna "Network is unreachable" para qualquer IP da internet (como 8.8.8.8). Como corrigir no Linux: sudo ip route add default via 192.168.10.1.'
  },
  {
    id: 'SGP-8823',
    system: 'SGP',
    client: 'Maria Oliveira (Residencial)',
    plan: '300 Mega Fibra',
    priority: 'Média',
    symptom: 'Cliente reclama que o Wi-Fi conecta mas não navega. No SGP a autenticação PPPoE caiu há 15 minutos.',
    hint: 'Siga os passos abaixo para conferir se o problema é na rede do NOC ou na fibra óptica da cliente.',
    pipelineStages: [
      { id: 'noc', label: '1. Servidor NOC', layer: 'Interno' },
      { id: 'net', label: '2. Internet Provedor', layer: 'Borda' },
      { id: 'olt', label: '3. Fibra / OLT', layer: 'Camada 1' }
    ],
    guidedSteps: [
      {
        cmd: 'ip a',
        stage: 'noc',
        status: 'ok',
        title: 'Checar estação do NOC',
        why: 'Confirmar que o nosso servidor de gerência no NOC está conectado à rede interna.',
        meaning: 'NOC OK! Interface eth0 ativa com IP 10.200.0.15/24.'
      },
      {
        cmd: 'ping 8.8.8.8',
        stage: 'net',
        status: 'ok',
        title: 'Checar se o provedor tem Internet',
        why: 'Descartar uma queda geral do provedor (BGP/link de trânsito).',
        meaning: 'INTERNET DO PROVEDOR OK! Ping respondendo em 12.4 ms. O problema é isolado na cliente.'
      },
      {
        cmd: 'olt-status',
        stage: 'olt',
        status: 'error',
        title: 'Consultar sinal da ONU na OLT (via SGP)',
        why: 'Quando o PPPoE cai de repente, o primeiro lugar a olhar no SGP é o sinal óptico da ONU/ONT na OLT.',
        meaning: 'FALHA ENCONTRADA AQUI! Status: LOS (Loss of Signal) e RX: -40.0 dBm. Isso significa que NÃO está chegando luz da fibra na ONT da cliente (fibra rompida, dobrada ou conector solto).'
      }
    ],
    terminalContext: {
      hostname: 'noc-sgp',
      commands: {
        'olt-status': `[SGP -> OLT-CENTRO PON 0/2/1] ONU: ZTEG-44B2 | Status: LOS (Loss of Signal) | RX: -40.0 dBm | Última queda: há 15 min`,
        'ip a': `1: lo: <LOOPBACK,UP,LOWER_UP> inet 127.0.0.1/8
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> inet 10.200.0.15/24 (Servidor NOC)`,
        'ip route': `default via 10.200.0.1 dev eth0
10.200.0.0/24 dev eth0 proto kernel scope link src 10.200.0.15`,
        'ping 8.8.8.8': `64 bytes from 8.8.8.8: icmp_seq=1 ttl=57 time=12.4 ms (NOC com internet normal)`
      }
    },
    options: [
      { id: 'a', text: 'Problema de DNS no servidor do provedor.', correct: false },
      { id: 'b', text: 'Perda de sinal óptico (LOS) entre a OLT e a ONU/ONT — possível fibra rompida ou desconectada.', correct: true },
      { id: 'c', text: 'Erro de configuração de OSPF no Core.', correct: false },
      { id: 'd', text: 'Conflito de IP fixo na rede local da cliente.', correct: false }
    ],
    explanation: 'O comando "olt-status" mostrou Status: LOS (Loss of Signal) e RX em -40.0 dBm (o normal é entre -15 e -25 dBm). Isso é uma falha física (Camada 1): a luz não chega na ONT. Ação no SGP: abrir OS para técnico de campo verificar o cabo drop/conector.'
  },
  {
    id: 'IXC-4105',
    system: 'IXC Provedor',
    client: 'Clínica Saúde Total',
    plan: '600 Mega',
    priority: 'Alta',
    symptom: 'Computador da recepção (Linux) não pega rede após troca de cabo. Técnico quer saber se o DHCP está entregando IP.',
    hint: 'Use o guia passo a passo para separar o que é problema de cabo físico do que é problema de DHCP.',
    pipelineStages: [
      { id: 'link', label: '1. Cabo / Link', layer: 'Camada 1' },
      { id: 'ip', label: '2. IP via DHCP', layer: 'Camada 2/4' },
      { id: 'route', label: '3. Tabela de Rotas', layer: 'Camada 2' },
      { id: 'olt', label: '4. Fibra / OLT', layer: 'Camada 1' }
    ],
    guidedSteps: [
      {
        cmd: 'ethtool eth0',
        stage: 'link',
        status: 'ok',
        title: 'Testar o cabo recém-trocado',
        why: 'Como o cabo acabou de ser trocado, verificamos se ele fechou link físico corretamente.',
        meaning: 'CABO OK! "Link detected: yes" a 1000Mb/s. O cabo novo está perfeito.'
      },
      {
        cmd: 'ip a',
        stage: 'ip',
        status: 'error',
        title: 'Verificar se o DHCP entregou IP',
        why: 'Se o cabo está bom, a placa eth0 deveria ter recebido um endereço IPv4 ("inet") do servidor DHCP.',
        meaning: 'FALHA ENCONTRADA AQUI! A eth0 está UP, mas aparece "(sem endereço inet IPv4 atribuído)". O computador não recebeu IP — ou o DHCP está fora, ou a porta do switch está na VLAN errada.'
      },
      {
        cmd: 'ip route',
        stage: 'route',
        status: 'error',
        title: 'Conferir tabela de rotas',
        why: 'Sem IP via DHCP, o computador também não recebe o gateway padrão.',
        meaning: 'CONFIRMADO: tabela de rotas vazia. Sem IP e sem gateway, não há comunicação.'
      },
      {
        cmd: 'olt-status',
        stage: 'olt',
        status: 'ok',
        title: 'Checar ONT na OLT',
        why: 'Confirmar se a fibra da clínica está normal.',
        meaning: 'FIBRA OK! ONT ONLINE com sinal -19.2 dBm. O problema está na entrega de DHCP/VLAN dentro da rede local.'
      }
    ],
    terminalContext: {
      hostname: 'recepcao-clinica',
      commands: {
        'ip a': `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN
    inet 127.0.0.1/8 scope host lo
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP
    link/ether 08:00:27:88:11:aa brd ff:ff:ff:ff:ff:ff
    (sem endereço inet IPv4 atribuído)`,
        'ip addr': `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN
    inet 127.0.0.1/8 scope host lo
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP
    link/ether 08:00:27:88:11:aa brd ff:ff:ff:ff:ff:ff
    (sem endereço inet IPv4 atribuído)`,
        'ip link': `1: lo: <LOOPBACK,UP,LOWER_UP> state UNKNOWN
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> state UP`,
        'ethtool eth0': `Settings for eth0:
    Speed: 1000Mb/s
    Duplex: Full
    Link detected: yes`,
        'ip route': `(tabela de rotas vazia)`,
        'ping 8.8.8.8': `ping: connect: Network is unreachable`,
        'olt-status': `[IXC -> OLT-01 PON 0/1/2] ONT: FHTT-12C0 | Status: ONLINE | RX: -19.2 dBm (OK)`
      }
    },
    options: [
      { id: 'a', text: 'Cabo de rede está desconectado (Link detected: no).', correct: false },
      { id: 'b', text: 'Interface eth0 está UP com link físico OK, mas não recebeu IP via DHCP (servidor DHCP inativo ou VLAN errada na porta).', correct: true },
      { id: 'c', text: 'A ONT está sem sinal óptico na OLT.', correct: false },
      { id: 'd', text: 'Roteador de borda não está anunciando prefixo BGP.', correct: false }
    ],
    explanation: 'O link físico está ativo (1000Mb/s, Link detected: yes) e a ONT está ONLINE, mas a interface eth0 não tem nenhum endereço IPv4 ("inet"). Isso prova que o cabo funciona, mas o PC não recebeu IP do servidor DHCP (ou está plugado em uma porta com VLAN errada).'
  },
  {
    id: 'SGP-8904',
    system: 'SGP',
    client: 'Carlos Mendes (Residencial)',
    plan: '400 Mega Fibra',
    priority: 'Média',
    symptom: 'Cliente reclama que a internet está muito lenta, vídeos travam e jogos desconectam o tempo todo.',
    hint: 'A ONU está conectada, mas verifique o nível de sinal óptico (RX) na OLT e teste a perda de pacotes com ping.',
    pipelineStages: [
      { id: 'ip', label: '1. IP / Conexão', layer: 'Camada 2' },
      { id: 'olt', label: '2. Sinal Óptico', layer: 'Camada 1' },
      { id: 'net', label: '3. Estabilidade', layer: 'Camada 2' }
    ],
    guidedSteps: [
      {
        cmd: 'ip a',
        stage: 'ip',
        status: 'ok',
        title: 'Conferir se o cliente tem IP válido',
        why: 'Confirmar que o cliente está autenticado e com IP ativo na interface.',
        meaning: 'IP OK! Interface UP com IP 100.64.12.88/24 (CGNAT do provedor). O cliente está conectado.'
      },
      {
        cmd: 'olt-status',
        stage: 'olt',
        status: 'error',
        title: 'Medir sinal óptico na OLT (SGP)',
        why: 'Lentidão e quedas intermitentes em fibra quase sempre estão ligadas a sinal óptico atenuado (fraco).',
        meaning: 'FALHA ENCONTRADA! A ONU está ONLINE, mas o RX está em -29.8 dBm (o ideal é entre -15 e -25 dBm). Sinal muito fraco indica fibra dobrada, conector sujo ou fusão ruim.'
      },
      {
        cmd: 'ping 8.8.8.8',
        stage: 'net',
        status: 'error',
        title: 'Testar perda de pacotes',
        why: 'Confirmar o impacto do sinal óptico fraco na qualidade da navegação.',
        meaning: 'CONFIRMADO: 50% de perda de pacotes e latência alta (185 ms). Ação no SGP: enviar técnico para refazer conector/alinhar sinal óptico.'
      }
    ],
    terminalContext: {
      hostname: 'noc-sgp',
      commands: {
        'ip a': `1: lo: <LOOPBACK,UP,LOWER_UP> inet 127.0.0.1/8
2: ppp0: <POINTOPOINT,UP,LOWER_UP> inet 100.64.12.88/32 scope global ppp0`,
        'olt-status': `[SGP -> OLT-SUL PON 0/3/7] ONT: HWTC-55D9 | Status: ONLINE | RX: -29.8 dBm (CRÍTICO / ATENUADO) | TX: +2.1 dBm`,
        'ping 8.8.8.8': `PING 8.8.8.8: 4 packets transmitted, 2 received, 50% packet loss, rtt avg = 185.4 ms`
      }
    },
    options: [
      { id: 'a', text: 'Sinal óptico atenuado (-29.8 dBm) na ONT/OLT causando perda de pacotes e lentidão.', correct: true },
      { id: 'b', text: 'Falta de rota padrão no servidor do cliente.', correct: false },
      { id: 'c', text: 'Queda total do protocolo BGP na borda.', correct: false },
      { id: 'd', text: 'Servidor DHCP sem IPs disponíveis.', correct: false }
    ],
    explanation: 'Mesmo com a ONT ONLINE, um sinal RX de -29.8 dBm está muito fora da faixa saudável (-15 a -25 dBm), gerando perda de pacotes (50%) e lentidão. No SGP, abre-se OS de manutenção física (conector/fibra).'
  },
  {
    id: 'IXC-4210',
    system: 'IXC Provedor',
    client: 'Escritório Contábil Alfa',
    plan: '500 Mega',
    priority: 'Alta',
    symptom: 'Nenhum site abre pelo navegador (dá erro de endereço não encontrado), mas o WhatsApp no celular do escritório às vezes notifica.',
    hint: 'Teste primeiro o ping para um IP direto (8.8.8.8) e depois a resolução de nomes (dig google.com).',
    pipelineStages: [
      { id: 'ip', label: '1. IP e Rota', layer: 'Camada 2' },
      { id: 'net', label: '2. Ping por IP', layer: 'Camada 2' },
      { id: 'dns', label: '3. Resolução DNS', layer: 'Camada 4' }
    ],
    guidedSteps: [
      {
        cmd: 'ip route',
        stage: 'ip',
        status: 'ok',
        title: 'Conferir rota padrão',
        why: 'Garantir que o Linux tem saída para a internet via gateway.',
        meaning: 'ROTA OK! Existe "default via 192.168.1.1 dev eth0".'
      },
      {
        cmd: 'ping 8.8.8.8',
        stage: 'net',
        status: 'ok',
        title: 'Testar conectividade por IP (Camada Internet)',
        why: 'Se o ping para 8.8.8.8 funcionar, significa que a internet em si (fibra, IP, rotas, BGP) está funcionando!',
        meaning: 'INTERNET OK! 0% de perda de pacotes em 11 ms. O problema NÃO é falta de internet.'
      },
      {
        cmd: 'dig google.com',
        stage: 'dns',
        status: 'error',
        title: 'Testar resolução de nomes (DNS - Camada Aplicação)',
        why: 'Sites precisam do DNS para traduzir "google.com" em um endereço IP. Vamos testar se o DNS responde.',
        meaning: 'FALHA ENCONTRADA! "connection timed out; no servers could be reached". O servidor DNS configurado no cliente não responde. Por isso o IP (8.8.8.8) funciona mas nomes de sites não abrem!'
      }
    ],
    terminalContext: {
      hostname: 'pc-contabil',
      commands: {
        'ip route': `default via 192.168.1.1 dev eth0
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.25`,
        'ping 8.8.8.8': `PING 8.8.8.8: 3 packets transmitted, 3 received, 0% packet loss, time 11.2 ms`,
        'dig google.com': `;; connection timed out; no servers could be reached (DNS configurado: 192.168.1.250)`
      }
    },
    options: [
      { id: 'a', text: 'Rompimento de fibra na OLT.', correct: false },
      { id: 'b', text: 'Falha de DNS (Camada de Aplicação): a conectividade IP funciona (ping 8.8.8.8 OK), mas não resolve nomes de domínio.', correct: true },
      { id: 'c', text: 'Cabo de rede desconectado na placa eth0.', correct: false },
      { id: 'd', text: 'Falta de rota padrão no Linux.', correct: false }
    ],
    explanation: 'Esse é um clássico de entrevista! Se "ping 8.8.8.8" funciona mas sites não abrem, as Camadas 1 e 2 (fibra, cabo, IP, roteamento) estão OK. O problema está na Camada de Aplicação (DNS) — basta corrigir o servidor DNS (ex.: DNS do provedor ou 1.1.1.1 / 8.8.8.8).'
  },
  {
    id: 'SGP-9012',
    system: 'SGP',
    client: 'Hotel Vista Mar (Corporativo)',
    plan: '1 Giga Dedicado',
    priority: 'Alta',
    symptom: 'Link dedicado recém-ativado não fecha comunicação com o gateway corporativo, apesar da fibra estar com sinal ótimo.',
    hint: 'Verifique a fibra na OLT e depois confira em qual VLAN a porta do cliente foi provisionada.',
    pipelineStages: [
      { id: 'olt', label: '1. Fibra / OLT', layer: 'Camada 1' },
      { id: 'vlan', label: '2. VLAN (802.1Q)', layer: 'Camada 1/2' },
      { id: 'gw', label: '3. Gateway Corp', layer: 'Camada 2' }
    ],
    guidedSteps: [
      {
        cmd: 'olt-status',
        stage: 'olt',
        status: 'ok',
        title: 'Checar sinal da ONU na OLT',
        why: 'Confirmar que a fibra do link dedicado está ativa e sem atenuação.',
        meaning: 'FIBRA OK! ONU ONLINE com RX -17.1 dBm.'
      },
      {
        cmd: 'vlan-check',
        stage: 'vlan',
        status: 'error',
        title: 'Conferir VLAN configurada na porta',
        why: 'Em provedores, clientes residenciais e dedicados ficam em VLANs separadas. Se estiver na VLAN errada, os pacotes ficam isolados.',
        meaning: 'FALHA ENCONTRADA! A porta do cliente está na VLAN 100 (Residencial PPPoE), mas o link dedicado precisa da VLAN 300 (Corporativo). Por estar em outra rede lógica, ele não enxerga o gateway!'
      },
      {
        cmd: 'ping 172.16.30.1',
        stage: 'gw',
        status: 'error',
        title: 'Testar ping no gateway corporativo',
        why: 'Confirmar que o cliente não consegue alcançar o roteador da rede corporativa.',
        meaning: 'CONFIRMADO: 100% packet loss (Destination Host Unreachable). Corrigir a tag de VLAN para 300 na OLT/Switch resolve o problema.'
      }
    ],
    terminalContext: {
      hostname: 'noc-sgp',
      commands: {
        'olt-status': `[SGP -> OLT-CORP PON 0/1/1] ONU: HWTC-88F0 | Status: ONLINE | RX: -17.1 dBm (OK)`,
        'vlan-check': `Porta PON 0/1/1 ONU 14 -> VLAN atual: 100 (RESIDENCIAL)\nEsperado no contrato (SGP): VLAN 300 (LINK DEDICADO CORP)`,
        'ping 172.16.30.1': `PING 172.16.30.1: 3 packets transmitted, 0 received, 100% packet loss`
      }
    },
    options: [
      { id: 'a', text: 'Porta provisionada na VLAN incorreta (VLAN 100 residencial em vez de VLAN 300 corporativa), isolando o tráfego na Camada 2.', correct: true },
      { id: 'b', text: 'Sinal óptico em LOS na OLT.', correct: false },
      { id: 'c', text: 'Problema de DNS no navegador do cliente.', correct: false },
      { id: 'd', text: 'Queda de sessão BGP internacional.', correct: false }
    ],
    explanation: 'VLANs separam redes logicamente na Camada 2. Como a ONU foi colocada na VLAN 100 em vez da VLAN 300, o tráfego do cliente não chega ao roteador/gateway da rede corporativa.'
  },
  {
    id: 'IXC-4308',
    system: 'IXC Provedor',
    client: 'Monitoramento Interno (POP-B)',
    plan: 'Backbone Interno',
    priority: 'Alta',
    symptom: 'O link principal de fibra entre o POP-A e o POP-B rompeu. Os clientes continuaram navegando, mas o servidor de backup (rota estática) perdeu acesso.',
    hint: 'Compare o estado do OSPF (roteamento dinâmico) com a tabela de rotas do servidor de backup (roteamento estático).',
    pipelineStages: [
      { id: 'ospf', label: '1. OSPF (Core)', layer: 'Dinâmico' },
      { id: 'route', label: '2. Rota Servidor', layer: 'Estático' },
      { id: 'ping', label: '3. Acesso POP-B', layer: 'Camada 2' }
    ],
    guidedSteps: [
      {
        cmd: 'ospf-status',
        stage: 'ospf',
        status: 'ok',
        title: 'Verificar convergência do OSPF no Core',
        why: 'Ver se o protocolo dinâmico interno (OSPF) redirecionou o tráfego automaticamente pela rota reserva.',
        meaning: 'OSPF OK! O link principal (eth1) caiu, mas o OSPF recalculou automaticamente e desviou o tráfego pelo link backup (eth2). É por isso que os clientes não caíram!'
      },
      {
        cmd: 'ip route',
        stage: 'route',
        status: 'error',
        title: 'Verificar rota no servidor de backup',
        why: 'Entender por que só o servidor de backup ficou sem acesso ao POP-B.',
        meaning: 'FALHA ENCONTRADA! O servidor tem uma ROTA ESTÁTICA apontando manualmente para o link que caiu (10.10.1.1). Como rota estática NÃO muda sozinha, o tráfego ficou preso no link fora do ar.'
      },
      {
        cmd: 'ping 10.20.0.10',
        stage: 'ping',
        status: 'error',
        title: 'Testar acesso ao POP-B pelo servidor',
        why: 'Confirmar a indisponibilidade pela rota estática quebrada.',
        meaning: 'CONFIRMADO: 100% packet loss. Solução: apontar a rota para o roteador Core (que usa OSPF) em vez de fixar no link direto.'
      }
    ],
    terminalContext: {
      hostname: 'srv-backup',
      commands: {
        'ospf-status': `[CORE-POP-A] OSPF Neighbor 10.10.1.2 (Link Principal): DOWN\n[CORE-POP-A] OSPF Neighbor 10.10.2.2 (Link Reserva): FULL (Rota ativa recalculada automaticamente)`,
        'ip route': `default via 10.0.0.1 dev eth0
10.20.0.0/24 via 10.10.1.2 dev eth0 proto static (ROTA ESTÁTICA MANUAL NO LINK CAÍDO)`,
        'ping 10.20.0.10': `PING 10.20.0.10: 3 packets transmitted, 0 received, 100% packet loss`
      }
    },
    options: [
      { id: 'a', text: 'O OSPF falhou e derrubou todos os clientes do provedor.', correct: false },
      { id: 'b', text: 'O OSPF (dinâmico) desviou o tráfego automaticamente, mas o servidor usa rota estática apontada para o link que caiu.', correct: true },
      { id: 'c', text: 'A ONU do servidor está com sinal -40 dBm.', correct: false },
      { id: 'd', text: 'Falta de IP via DHCP no servidor.', correct: false }
    ],
    explanation: 'Essa é a diferença prática entre roteamento dinâmico (OSPF) e estático: o OSPF detectou a queda e recalculou o caminho pelo link reserva sozinho, mantendo os clientes online. Já a rota estática manual continuou enviando pacotes para o link morto.'
  },
  {
    id: 'SGP-9150',
    system: 'SGP',
    client: 'Alerta Geral — Borda do Provedor',
    plan: 'ASN 26xxxx (Borda)',
    priority: 'Crítica',
    symptom: 'Vários clientes ligando: conseguem acessar o site local do provedor (SGP/Central do Assinante), mas não abrem sites externos na Internet.',
    hint: 'Verifique se a rede interna (OSPF) está de pé e depois cheque o status das sessões BGP no roteador de borda.',
    pipelineStages: [
      { id: 'ospf', label: '1. Rede Interna (OSPF)', layer: 'IGP' },
      { id: 'bgp', label: '2. Borda (BGP)', layer: 'EGP / TCP 179' },
      { id: 'net', label: '3. Saída Internet', layer: 'Externo' }
    ],
    guidedSteps: [
      {
        cmd: 'ospf-status',
        stage: 'ospf',
        status: 'ok',
        title: 'Checar roteamento interno (OSPF)',
        why: 'Confirmar se o problema é dentro do provedor ou na saída para a Internet.',
        meaning: 'OSPF INTERNO OK! Todos os POPs e servidores internos estão comunicando normalmente (por isso a Central do Assinante abre).'
      },
      {
        cmd: 'bgp-status',
        stage: 'bgp',
        status: 'error',
        title: 'Checar sessões BGP na Borda',
        why: 'O BGP é quem troca rotas com as operadoras de trânsito e o IX.br. Sem sessão BGP "Established", o provedor fica isolado da Internet.',
        meaning: 'FALHA ENCONTRADA! A sessão BGP com a Operadora Trânsito-A (AS 6762) está em estado "Active" (tentando conectar, 0 prefixos recebidos) em vez de "Established"!'
      },
      {
        cmd: 'ping 8.8.8.8',
        stage: 'net',
        status: 'error',
        title: 'Testar saída externa para Internet',
        why: 'Confirmar que sem rotas BGP recebidas, não há caminho para IPs externos.',
        meaning: 'CONFIRMADO: sem rota externa. Ação: acionar a operadora de trânsito e verificar interface/sessão TCP 179 do BGP.'
      }
    ],
    terminalContext: {
      hostname: 'borda-bgp-01',
      commands: {
        'ospf-status': `[BORDA-01] OSPF Neighbors: CORE-01 (FULL), POP-SUL (FULL) — Rede interna 100% operacional`,
        'bgp-status': `Neighbor        AS     State        PrefixesRcvd
200.10.20.1     6762   Active       0   (SESSÃO BGP CAÍDA — Operadora Trânsito-A)`,
        'ping 8.8.8.8': `ping: connect: Network is unreachable (sem rotas externas recebidas via BGP)`
      }
    },
    options: [
      { id: 'a', text: 'Queda na sessão BGP com a operadora de trânsito (estado Active, 0 prefixos), isolando o provedor da Internet externa.', correct: true },
      { id: 'b', text: 'Problema no cabo de rede de um único cliente.', correct: false },
      { id: 'c', text: 'Erro de VLAN na ONU da casa do cliente.', correct: false },
      { id: 'd', text: 'Servidor DHCP sem energia.', correct: false }
    ],
    explanation: 'OSPF cuida da rede interna (que está OK, por isso o SGP local abre), enquanto o BGP cuida da troca de rotas com a Internet (outros Sistemas Autônomos). Com o BGP fora de "Established" (em "Active" e 0 prefixos), o provedor não tem rotas para alcançar a Internet.'
  }
];

const STUDY_TOPICS = [
  {
    category: 'linux',
    tag: 'Linux & Interfaces',
    title: 'Comandos Essenciais de Rede no Linux',
    content: [
      'ip a (ou ip addr) — mostra interfaces, endereços IPv4/IPv6 e MAC.',
      'ip link — mostra o estado físico/lógico das interfaces (UP/DOWN).',
      'ip route — exibe a tabela de roteamento (incluindo o default gateway).',
      'ethtool eth0 — verifica velocidade (100/1000Mb), duplex e se há link físico.',
      'ping <ip> — testa conectividade na Camada Internet (ICMP).',
      'traceroute <ip> — mostra o caminho (saltos/roteadores) até o destino.',
      'ss -tuln — lista portas TCP/UDP abertas escutando no servidor.'
    ]
  },
  {
    category: 'enderecamento',
    tag: 'Endereçamento',
    title: 'IP Fixo vs DHCP',
    comparison: {
      leftTitle: 'IP Fixo (Estático)',
      leftItems: [
        'Configurado manualmente no equipamento.',
        'Nunca muda, ideal para servidores, OLTs, roteadores, impressoras e câmeras.',
        'Exige atenção para não causar conflito de IP ou esquecer o gateway/DNS.'
      ],
      rightTitle: 'DHCP (Dinâmico)',
      rightItems: [
        'Um servidor DHCP entrega IP, máscara, gateway e DNS automaticamente.',
        'Ideal para celulares, notebooks e clientes residenciais.',
        'Evita trabalho manual e reduz erros de digitação na rede.'
      ]
    }
  },
  {
    category: 'roteamento',
    tag: 'Roteamento',
    title: 'Roteamento Estático vs Dinâmico',
    comparison: {
      leftTitle: 'Roteamento Estático',
      leftItems: [
        'Rotas cadastradas manualmente pelo administrador.',
        'Não consome CPU/memória trocando anúncios.',
        'Se um link cair, a rota NÃO muda sozinha (baixa escalabilidade).'
      ],
      rightTitle: 'Roteamento Dinâmico',
      rightItems: [
        'Roteadores trocam informações e aprendem rotas automaticamente (OSPF, BGP).',
        'Se um link cair, recalcula o melhor caminho sozinho.',
        'Essencial em provedores de internet (ISPs) com vários POPs e links.'
      ]
    }
  },
  {
    category: 'roteamento',
    tag: 'OSPF vs BGP',
    title: 'Diferença entre OSPF e BGP',
    comparison: {
      leftTitle: 'OSPF (IGP - Interno)',
      leftItems: [
        'Usado DENTRO do mesmo Sistema Autônomo (rede interna do provedor).',
        'Protocolo Link-State: escolhe o caminho mais rápido baseado em custo/banda.',
        'Convergência muito rápida para falhas internas.'
      ],
      rightTitle: 'BGP (EGP - Externo)',
      rightItems: [
        'Usado ENTRE Sistemas Autônomos (provedor ↔ operadoras / IX.br / Internet).',
        'Protocolo Path-Vector: escolhe rotas por políticas (AS-Path, Local-Pref, MED).',
        'Roda sobre TCP porta 179 e suporta toda a tabela de rotas da Internet.'
      ]
    }
  },
  {
    category: 'conceitos',
    tag: 'Camada 2',
    title: 'VLAN (Conceito)',
    content: [
      'VLAN (Virtual Local Area Network) permite dividir um único switch físico em várias redes lógicas isoladas.',
      'Funciona na Camada de Acesso à Rede (Enlace / Camada 2, padrão IEEE 802.1Q).',
      'No provedor: separa tráfego de clientes (ex.: VLAN 100), gerência de equipamentos (VLAN 200) e links corporativos, aumentando a segurança e reduzindo broadcast.'
    ]
  },
  {
    category: 'ftth',
    tag: 'Fibra Óptica (GPON)',
    title: 'ONU vs ONT vs OLT',
    content: [
      'OLT (Optical Line Terminal): fica no provedor/POP. É o "cérebro" da rede óptica que distribui o sinal para várias fibras e gerencia os clientes.',
      'ONU (Optical Network Unit): fica no cliente. Converte o sinal de fibra em Ethernet (normalmente em modo Bridge, precisando de roteador).',
      'ONT (Optical Network Terminal): fica no cliente. Além de converter a fibra, já faz papel de roteador, Wi-Fi, NAT e telefone (VoIP).'
    ]
  },
  {
    category: 'erp',
    tag: 'Sistemas de Provedor',
    title: 'SGP e IXC Provedor',
    content: [
      'SGP e IXC Soft são os principais sistemas ERP/CRM usados por provedores de internet (ISPs) no Brasil.',
      'Centralizam cadastro de clientes, financeiro (boletos/bloqueio automático), abertura de chamados e ordens de serviço (OS).',
      'Integram diretamente com RADIUS/PPPoE e OLTs para liberar acesso, consultar sinal óptico da ONU/ONT e provisionar clientes sem precisar acessar a OLT via linha de comando toda vez.'
    ]
  }
];

const QUIZ_QUESTIONS = [
  {
    question: 'Qual comando Linux mostra o endereço IP, máscara e status das interfaces de rede?',
    options: ['ip route', 'ip a', 'ethtool --route', 'traceroute'],
    answer: 1,
    explanation: '"ip a" (ou "ip addr") exibe todas as interfaces de rede, seus endereços IPv4/IPv6, máscaras e endereços MAC.'
  },
  {
    question: 'Qual a principal diferença entre OSPF e BGP em um provedor de internet?',
    options: [
      'OSPF é usado para roteamento interno (IGP) dentro do provedor; BGP é usado para trocar rotas externas (EGP) entre Sistemas Autônomos na Internet.',
      'OSPF funciona apenas em fibra óptica e BGP apenas em cabo de rede.',
      'BGP é usado para entregar IP via DHCP e OSPF para criar VLANs.',
      'Não há diferença, ambos servem apenas para roteamento estático.'
    ],
    answer: 0,
    explanation: 'OSPF é um protocolo IGP (interno) focado em rapidez e custo de link dentro da rede do provedor. BGP é um protocolo EGP (externo) baseado em políticas para conectar o provedor (ASN) à Internet.'
  },
  {
    question: 'Em uma rede FTTH (GPON), qual equipamento fica instalado no POP/Datacenter do provedor gerenciando as portas PON?',
    options: ['ONT', 'ONU', 'OLT', 'CPE Wi-Fi'],
    answer: 2,
    explanation: 'A OLT (Optical Line Terminal) fica no provedor e concentra/gerencia as ONUs e ONTs instaladas nas casas dos clientes.'
  },
  {
    question: 'Para que serve o conceito de VLAN em uma rede?',
    options: [
      'Aumentar a potência do sinal óptico na fibra.',
      'Segmentar logicamente uma rede física em redes isoladas na Camada 2, melhorando segurança e organização.',
      'Substituir o protocolo BGP na borda do provedor.',
      'Atribuir nomes de domínio (DNS) para endereços IP.'
    ],
    answer: 1,
    explanation: 'A VLAN (Virtual LAN) isola domínios de broadcast logicamente na Camada 2 (Ethernet), permitindo separar clientes, gerência e serviços no mesmo switch/cabo.'
  },
  {
    question: 'Um servidor Linux tem IP fixo configurado, pinga o gateway local, mas dá "Network is unreachable" ao pingar 8.8.8.8. Qual comando confirma se falta a rota padrão?',
    options: ['ip route', 'ls -la', 'cat /etc/hostname', 'uptime'],
    answer: 0,
    explanation: '"ip route" mostra a tabela de roteamento. Sem a linha "default via <gateway>", o Linux não sabe para onde enviar pacotes destinados a redes externas.'
  },
  {
    question: 'Qual o papel de sistemas como SGP e IXC em um provedor de internet?',
    options: [
      'São protocolos de roteamento dinâmico concorrentes do OSPF.',
      'São sistemas operacionais Linux para roteadores de borda.',
      'São plataformas ERP/CRM para gestão de clientes, financeiro, chamados, OS e integração com RADIUS/OLT.',
      'São tipos de conectores de fibra óptica.'
    ],
    answer: 2,
    explanation: 'SGP e IXC são os ERPs mais usados por ISPs no Brasil para gerenciar clientes, financeiro, suporte/OS e provisionamento integrado com a rede.'
  },
  {
    question: 'Em qual camada do modelo TCP/IP atuam os protocolos IP e ICMP (usado no ping)?',
    options: ['Camada de Aplicação', 'Camada de Transporte', 'Camada de Internet (Rede)', 'Camada de Acesso à Rede'],
    answer: 2,
    explanation: 'IP (IPv4/IPv6) e ICMP atuam na Camada de Internet (equivalente à Camada 3 do modelo OSI), responsável pelo endereçamento lógico e roteamento.'
  },
  {
    question: 'Quando é mais indicado usar IP Fixo em vez de DHCP?',
    options: [
      'Em celulares de visitantes conectados ao Wi-Fi.',
      'Em servidores, OLTs, switches de gerência e impressoras de rede que precisam ser encontrados sempre no mesmo endereço.',
      'Apenas quando o cabo de rede não funciona.',
      'Nunca, o DHCP substitui totalmente o IP fixo em qualquer equipamento.'
    ],
    answer: 1,
    explanation: 'Equipamentos de infraestrutura e servidores precisam de IP fixo para que o endereço não mude e os serviços/gerência permaneçam acessíveis.'
  }
];
