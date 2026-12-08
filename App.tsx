import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine, ArrowRight, ArrowUpRight, Bell, Bookmark, Check, ChevronDown,
  Compass, ExternalLink, Globe2, Heart, Layers3, LogOut, Menu, Plus, Search,
  ShieldAlert, Sparkles, Star, Store, Users, X, Zap
} from 'lucide-react';
import { api, post } from './api';
import type { CollabInvitation, Comment, Company, Product, TeamInvitation, User } from './types';

const CATEGORIES = ['Todos', 'Aplicativos', 'Jogos', 'Notícias', 'Comunidades', 'Wikis', 'Ferramentas', 'Sites de fãs', 'Histórias', 'Outros'];

type ModalName = 'login' | 'register' | 'company' | 'product' | 'collab' | null;
type Section = 'home' | 'explore' | 'companies' | 'collabs' | 'account';
type ProductDetail = { product: Product; comments: Comment[]; userState: { favorite: boolean; rating: number | null } };

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'M';
}

function domainOf(value?: string | null) {
  if (!value) return '';
  try { return new URL(value).hostname; } catch { return value; }
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [section, setSection] = useState<Section>('home');
  const [modal, setModal] = useState<ModalName>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [myCompanies, setMyCompanies] = useState<Company[]>([]);
  const [companyDetail, setCompanyDetail] = useState<{ company: Company; products: Product[] } | null>(null);
  const [teamInvites, setTeamInvites] = useState<TeamInvitation[]>([]);
  const [collabInvites, setCollabInvites] = useState<CollabInvitation[]>([]);
  const [collabs, setCollabs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<ProductDetail | null>(null);
  const [pendingExternal, setPendingExternal] = useState<{ url: string; purpose: string } | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  async function refreshPublic() {
    const [productData, companyData, collabData] = await Promise.all([
      api<{ products: Product[] }>('/products'),
      api<{ companies: Company[] }>('/companies'),
      api<{ collaborations: any[] }>('/collabs')
    ]);
    setProducts(productData.products);
    setCompanies(companyData.companies);
    setCollabs(collabData.collaborations);
  }

  async function refreshPrivate(currentUser = user) {
    if (!currentUser) {
      setMyCompanies([]); setTeamInvites([]); setCollabInvites([]); return;
    }
    const [companyData, teamData, collabData] = await Promise.all([
      api<{ companies: Company[] }>('/companies/mine/list'),
      api<{ invitations: TeamInvitation[] }>('/invitations/mine'),
      api<{ invitations: CollabInvitation[] }>('/collabs/mine')
    ]);
    setMyCompanies(companyData.companies);
    setTeamInvites(teamData.invitations);
    setCollabInvites(collabData.invitations);
  }

  useEffect(() => {
    Promise.all([api<{ user: User | null }>('/auth/me'), refreshPublic()])
      .then(async ([auth]) => {
        setUser(auth.user);
        if (auth.user) await refreshPrivate(auth.user);
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const data = await api<{ products: Product[] }>(`/products?search=${encodeURIComponent(search)}&category=${encodeURIComponent(category === 'Todos' ? '' : category)}`);
        setProducts(data.products);
      } catch (err) { setError((err as Error).message); }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [search, category]);

  async function perform<T>(work: () => Promise<T>, success?: (value: T) => void, message?: string) {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await work();
      success?.(result);
      if (message) setNotice(message);
      return result;
    } catch (err) {
      setError((err as Error).message || 'Algo deu errado.');
      return null;
    } finally { setBusy(false); }
  }

  function openAuth(which: 'login' | 'register') {
    setModal(which); setError(''); setNotice('');
  }

  async function finishAuth(data: { username: string; password: string; nickname?: string }, mode: 'login' | 'register') {
    const result = await perform(() => post(`/auth/${mode}`, data) as Promise<{ user: User }>, async (payload) => {
      setUser(payload.user); setModal(null); setSection('home'); await refreshPrivate(payload.user);
    }, mode === 'login' ? 'Você entrou na sua conta!' : 'Conta criada com sucesso!');
    return result;
  }

  async function logout() {
    await perform(() => post('/auth/logout'), () => {
      setUser(null); setSection('home'); setMyCompanies([]); setTeamInvites([]); setCollabInvites([]); setNotice('Você saiu da sua conta.');
    });
  }

  async function openCompany(slug: string) {
    setError('');
    const result = await perform(() => api<{ company: Company; products: Product[] }>(`/companies/${slug}`));
    if (result) { setCompanyDetail(result); setSection('companies'); }
  }

  async function openProduct(id: string) {
    setError('');
    const result = await perform(() => api<ProductDetail>(`/products/${id}`));
    if (result) setDetail(result);
  }

  async function toggleFavorite() {
    if (!user) { setDetail(null); return openAuth('login'); }
    if (!detail) return;
    const result = await perform(() => post(`/products/${detail.product.id}/favorite`)) as { favorite: boolean } | null;
    if (result) setDetail({ ...detail, userState: { ...detail.userState, favorite: result.favorite } });
  }

  async function rateProduct(rating: number) {
    if (!user) { setDetail(null); return openAuth('login'); }
    if (!detail) return;
    await perform(() => post(`/products/${detail.product.id}/rating`, { rating }), () => {
      setDetail((current) => current ? { ...current, userState: { ...current.userState, rating } } : current);
      refreshPublic();
    }, 'Sua avaliação foi salva.');
  }

  async function addComment(body: string) {
    if (!user) { setDetail(null); return openAuth('login'); }
    if (!detail) return;
    const result = await perform(() => post(`/products/${detail.product.id}/comments`, { body }) as Promise<{ comment: Comment }>);
    if (result) setDetail({ ...detail, comments: [result.comment, ...detail.comments] });
  }

  async function respondTeam(id: string, status: 'accepted' | 'declined') {
    await perform(() => post(`/invitations/${id}/respond`, { status }), async () => {
      await refreshPrivate();
      setNotice(status === 'accepted' ? 'Você entrou para a equipe!' : 'Convite recusado.');
    });
  }

  async function respondCollab(id: string, status: 'accepted' | 'declined') {
    await perform(() => post(`/collabs/invitations/${id}/respond`, { status }), async () => {
      await refreshPrivate();
      setNotice(status === 'accepted' ? 'Convite aceito! A propriedade do projeto continua com a empresa principal.' : 'Convite recusado.');
    });
  }

  const visibleProducts = useMemo(() => products, [products]);
  const featured = visibleProducts.slice(0, 3);

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => { setSection('home'); setMobileMenu(false); }} aria-label="Ir para início">
          <span className="brand-symbol"><Sparkles size={19} /></span>
          <span>Mirapp<span className="brand-apostrophe">'s</span></span>
        </button>
        <div className="desktop-nav">
          <NavButton icon={<Compass size={17}/>} label="Explorar" active={section === 'explore'} onClick={() => setSection('explore')} />
          <NavButton icon={<Store size={17}/>} label="Empresas" active={section === 'companies'} onClick={() => setSection('companies')} />
          <NavButton icon={<Users size={17}/>} label="COLLABS" active={section === 'collabs'} onClick={() => setSection('collabs')} />
        </div>
        <div className="top-actions">
          {user ? <>
            <button className="icon-button notification-button" onClick={() => setSection('account')} aria-label="Notificações"><Bell size={18}/>{(teamInvites.length + collabInvites.length) > 0 && <i/>}</button>
            <button className="profile-pill" onClick={() => setSection('account')}><span className="avatar tiny">{initials(user.nickname)}</span><span>{user.nickname}</span><ChevronDown size={14}/></button>
          </> : <>
            <button className="text-button" onClick={() => openAuth('login')}>Entrar</button>
            <button className="primary-button small" onClick={() => openAuth('register')}>Criar conta</button>
          </>}
          <button className="icon-button mobile-menu-button" onClick={() => setMobileMenu((value) => !value)} aria-label="Menu"><Menu size={20}/></button>
        </div>
      </header>
      {mobileMenu && <div className="mobile-nav"><NavButton label="Início" active={section === 'home'} onClick={() => {setSection('home');setMobileMenu(false);}}/><NavButton label="Explorar" active={section === 'explore'} onClick={() => {setSection('explore');setMobileMenu(false);}}/><NavButton label="Empresas" active={section === 'companies'} onClick={() => {setSection('companies');setMobileMenu(false);}}/><NavButton label="COLLABS" active={section === 'collabs'} onClick={() => {setSection('collabs');setMobileMenu(false);}}/></div>}

      <main className="main-content">
        {notice && <div className="toast success-toast"><Check size={16}/>{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}
        {error && <div className="toast error-toast"><ShieldAlert size={16}/>{error}<button onClick={() => setError('')}><X size={15}/></button></div>}

        {section === 'home' && <>
          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot"/> UM UNIVERSO DE IDEIAS MIRACULOUS</div>
              <h1>Ideias Miraculous<br/><span>ganham vida aqui.</span></h1>
              <p>Descubra miniempresas, aplicativos, jogos e sites criados por fãs. Encontre projetos incríveis ou apresente o seu para a comunidade.</p>
              <div className="hero-actions">
                <button className="primary-button" onClick={() => setSection('explore')}>Explorar projetos <ArrowRight size={17}/></button>
                <button className="secondary-button" onClick={() => user ? setModal('company') : openAuth('register')}>Criar minha empresa <Plus size={16}/></button>
              </div>
              <div className="hero-note"><ShieldAlert size={14}/> Projetos independentes feitos pela comunidade — não oficial.</div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
              <div className="hero-glow"/>
              <div className="hero-card card-one"><Layers3 size={18}/><span>Ideias criativas</span><b>∞</b></div>
              <div className="hero-emblem"><Sparkles size={56}/><span>M</span></div>
              <div className="hero-card card-two"><Zap size={17}/><span>Feito por fãs</span><b>✦</b></div>
              <div className="floating-dot dot-one"/><div className="floating-dot dot-two"/><div className="floating-dot dot-three"/>
            </div>
          </section>
          <section className="stats-strip">
            <Stat icon={<Store size={18}/>} value={String(companies.length)} label="miniempresas"/>
            <Stat icon={<Layers3 size={18}/>} value={String(products.length)} label="projetos publicados"/>
            <Stat icon={<Users size={18}/>} value={String(collabs.length)} label="COLLABs abertos"/>
            <Stat icon={<Globe2 size={18}/>} value="100%" label="feito pela comunidade"/>
          </section>
          <section className="section-block">
            <SectionHeading kicker="VITRINE DA COMUNIDADE" title="Projetos em destaque" subtitle="Novas ideias e criações para conhecer." action="Ver todos" onAction={() => setSection('explore')}/>
            {featured.length ? <div className="product-grid">{featured.map((product) => <ProductCard key={product.id} product={product} onOpen={() => openProduct(product.id)}/>)}</div> : <EmptyState icon={<Sparkles size={22}/>} title="A vitrine está esperando as primeiras ideias" text="Crie sua empresa e publique o primeiro projeto Miraculous." action="Começar agora" onAction={() => user ? setModal('company') : openAuth('register')}/ >}
          </section>
          <section className="join-banner">
            <div className="join-icon"><Sparkles size={25}/></div><div><h3>Sua ideia também pode estar aqui.</h3><p>Crie uma miniempresa, reúna pessoas e publique seu site ou aplicativo.</p></div>
            <button className="light-button" onClick={() => user ? setModal('company') : openAuth('register')}>Começar gratuitamente <ArrowRight size={16}/></button>
          </section>
        </>}

        {section === 'explore' && <>
          <PageIntro eyebrow="CATÁLOGO MIRAPP'S" title="Explore projetos" subtitle="Encontre sites, aplicativos, jogos e outras criações da comunidade."/>
          <div className="search-row"><div className="search-box"><Search size={18}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar projetos..."/><kbd>⌕</kbd></div><span className="result-count">{visibleProducts.length} projetos</span></div>
          <div className="category-pills">{CATEGORIES.map((item) => <button key={item} className={category === item ? 'category-pill selected' : 'category-pill'} onClick={() => setCategory(item)}>{item}</button>)}</div>
          {visibleProducts.length ? <div className="product-grid">{visibleProducts.map((product) => <ProductCard key={product.id} product={product} onOpen={() => openProduct(product.id)}/>)}</div> : <EmptyState icon={<Search size={22}/>} title="Nenhum projeto encontrado" text="Tente outro termo ou escolha uma categoria diferente." action="Limpar filtros" onAction={() => {setSearch('');setCategory('Todos');}}/>}
        </>}

        {section === 'companies' && <>
          {companyDetail ? <>
            <PageIntro eyebrow="PERFIL PÚBLICO DA EMPRESA" title={companyDetail.company.name} subtitle={`@${companyDetail.company.slug} · ${companyDetail.company.category} · fundada por @${companyDetail.company.founder_username || 'criador'}`} action={<button className="outline-button" onClick={() => setCompanyDetail(null)}>Todas as empresas</button>}/>
            <div className="company-public-panel">
              <div className="company-public-banner" style={companyDetail.company.banner_url ? {backgroundImage: `linear-gradient(90deg, rgba(27,20,54,.7), rgba(27,20,54,.12)), url(${companyDetail.company.banner_url})`} : undefined}>
                <div className="company-avatar public-avatar">{companyDetail.company.logo_url ? <img src={companyDetail.company.logo_url} alt=""/> : initials(companyDetail.company.name)}</div>
              </div>
              <div className="company-public-copy"><div><h2>{companyDetail.company.name}</h2><p>{companyDetail.company.description || 'Uma miniempresa independente da comunidade Miraculous.'}</p></div><div className="company-stats"><span><Users size={14}/>{companyDetail.company.member_count || 1} membros</span><span><Layers3 size={14}/>{companyDetail.company.product_count || 0} projetos</span></div></div>
            </div>
            <section className="section-block company-products"><SectionHeading kicker="PUBLICAÇÕES DA EMPRESA" title="Projetos"/><div className="product-grid">{companyDetail.products.map((product) => <ProductCard key={product.id} product={product} onOpen={() => openProduct(product.id)}/>)}</div>{companyDetail.products.length === 0 && <p className="muted-text">Esta empresa ainda não publicou projetos.</p>}</section>
          </> : <>
            <PageIntro eyebrow="QUEM CRIA" title="Miniempresas" subtitle="Conheça os estúdios, equipes e criadores por trás dos projetos." action={user ? <button className="primary-button" onClick={() => setModal('company')}><Plus size={17}/> Criar empresa</button> : <button className="primary-button" onClick={() => openAuth('register')}><Plus size={17}/> Criar empresa</button>}/>
            {companies.length ? <div className="company-grid">{companies.map((company) => <CompanyCard key={company.id} company={company} onClick={() => openCompany(company.slug)}/>)}</div> : <EmptyState icon={<Store size={22}/>} title="Nenhuma empresa criada ainda" text="A primeira miniempresa do Mirapp's pode ser a sua." action="Criar empresa" onAction={() => user ? setModal('company') : openAuth('register')}/ >}
          </>}
        </>}

        {section === 'collabs' && <>
          <PageIntro eyebrow="JUNTOS, MAIS LONGE" title="COLLABS" subtitle="Projetos construídos por empresas e criadores em parceria." action={user ? <button className="primary-button" onClick={() => setModal('collab')}><Plus size={17}/> Novo COLLAB</button> : <button className="primary-button" onClick={() => openAuth('register')}>Participar</button>}/>
          {user && collabInvites.length > 0 && <div className="invite-panel"><h3>Convites para colaborar</h3>{collabInvites.map((invite) => <div className="invite-row" key={invite.invitation_id}><div><b>{invite.collaboration_name}</b><span>{invite.main_company_name} convidou {invite.invite_type === 'company' ? 'sua empresa' : 'você'}.</span></div><div className="invite-actions"><button className="outline-button small" disabled={busy} onClick={() => respondCollab(invite.invitation_id, 'declined')}>Recusar</button><button className="primary-button small" disabled={busy} onClick={() => respondCollab(invite.invitation_id, 'accepted')}>Aceitar</button></div></div>)}</div>}
          {collabs.length ? <div className="collab-grid">{collabs.map((collab) => <div className="collab-card" key={collab.id}><div className="collab-card-top"><span className="tag purple-tag">COLLAB aberto</span><span className="collab-symbol"><Users size={20}/></span></div><h3>{collab.name}</h3><p>{collab.description || 'Uma nova parceria da comunidade Mirapp\'s.'}</p><div className="collab-meta"><span><Store size={14}/>{collab.main_company_name}</span><span><Users size={14}/>{collab.partner_count} parceiros</span></div><span className="ownership-note"><ShieldAlert size={13}/> Empresa principal mantém a propriedade do projeto</span></div>)}</div> : <EmptyState icon={<Users size={22}/>} title="Ainda não há COLLABs públicos" text="Convide um criador ou outra empresa para construir algo em conjunto." action={user ? 'Criar COLLAB' : 'Criar conta'} onAction={() => user ? setModal('collab') : openAuth('register')}/ >}
        </>}

        {section === 'account' && user && <>
          <div className="account-header"><div className="avatar large">{initials(user.nickname)}</div><div><div className="eyebrow">SEU ESPAÇO</div><h1>Olá, {user.nickname}!</h1><p>@{user.username} · Membro do Mirapp's</p></div><button className="outline-button logout-button" onClick={logout}><LogOut size={16}/> Sair</button></div>
          <div className="account-actions"><button className="action-tile" onClick={() => setModal('company')}><span><Store size={20}/></span><b>Criar empresa</b><small>Monte sua miniempresa</small></button><button className="action-tile" onClick={() => setModal('product')}><span><Plus size={20}/></span><b>Publicar projeto</b><small>Site, app ou os dois</small></button><button className="action-tile" onClick={() => setModal('collab')}><span><Users size={20}/></span><b>Criar COLLAB</b><small>Convide parceiros</small></button></div>
          <section className="account-section"><SectionHeading kicker="SEU NEGÓCIO" title="Minhas empresas"/><div className="account-company-list">{myCompanies.length ? myCompanies.map((company) => <div className="account-company" key={company.id}><div className="company-avatar">{initials(company.name)}</div><div><b>{company.name}</b><span>{company.member_role} · @{company.slug}</span></div><button className="outline-button small" onClick={() => openCompany(company.slug)}>Ver perfil</button><button className="outline-button small" onClick={() => setModal('product')}>Publicar</button></div>) : <p className="muted-text">Você ainda não participa de nenhuma empresa. Crie a primeira!</p>}</div></section>
          {teamInvites.length > 0 && <section className="account-section"><SectionHeading kicker="SUA CAIXA DE ENTRADA" title="Convites de equipe"/><div className="invite-panel">{teamInvites.map((invite) => <div className="invite-row" key={invite.id}><div><b>{invite.company_name}</b><span>@{invite.company_slug} · convite de @{invite.invited_by_username}</span></div><div className="invite-actions"><button className="outline-button small" disabled={busy} onClick={() => respondTeam(invite.id, 'declined')}>Recusar</button><button className="primary-button small" disabled={busy} onClick={() => respondTeam(invite.id, 'accepted')}>Aceitar</button></div></div>)}</div></section>}
          {myCompanies.length > 0 && <section className="account-section"><SectionHeading kicker="GESTÃO DE EQUIPE" title="Convidar alguém para uma empresa"/><TeamInviteForm companies={myCompanies} busy={busy} onSubmit={async (companyId, username) => {const result = await perform(() => post(`/companies/${companyId}/invitations`, { username })); if (result) setNotice(`Convite enviado para @${username}.`);}}/></section>}
        </>}
      </main>

      <footer className="footer"><div className="footer-brand"><span className="brand-symbol"><Sparkles size={16}/></span><b>Mirapp's</b></div><span>Uma plataforma independente feita pela comunidade Miraculous.</span><span>© 2026 Mirapp's · Não afiliado oficialmente à franquia Miraculous.</span></footer>

      {modal && <Modal onClose={() => setModal(null)} error={error}>
        {modal === 'login' && <AuthForm mode="login" busy={busy} onSubmit={(data) => finishAuth(data, 'login')} onSwitch={() => setModal('register')}/>}
        {modal === 'register' && <AuthForm mode="register" busy={busy} onSubmit={(data) => finishAuth(data, 'register')} onSwitch={() => setModal('login')}/>}
        {modal === 'company' && <CompanyForm busy={busy} onCancel={() => setModal(null)} onSubmit={async (data) => {const result = await perform(() => post('/companies', data) as Promise<{company: Company}>, async (payload) => {setModal(null); await refreshPublic(); await refreshPrivate(); setNotice(`Empresa ${payload.company.name} criada!`);}); return result;}}/>}
        {modal === 'product' && <ProductForm companies={myCompanies} busy={busy} onCancel={() => setModal(null)} onSubmit={async (data) => {const result = await perform(() => post('/products', data), async () => {setModal(null); await refreshPublic(); setNotice('Projeto publicado na vitrine!');}); return result;}}/>}
        {modal === 'collab' && <CollabForm companies={myCompanies} busy={busy} onCancel={() => setModal(null)} onSubmit={async (data) => {const result = await perform(() => post('/collabs', data), async () => {setModal(null); await refreshPublic(); await refreshPrivate(); setNotice('COLLAB criado e convite enviado!');}); return result;}}/>}
      </Modal>}

      {detail && <Modal onClose={() => setDetail(null)} wide error={error}>
        <div className="product-detail">
          <div className="detail-header"><div className="product-icon detail-icon">{detail.product.icon_url ? <img src={detail.product.icon_url} alt=""/> : initials(detail.product.name)}</div><div className="detail-title"><span className="tag">{detail.product.category}</span><h2>{detail.product.name}</h2><p>{detail.product.company_name} · versão {detail.product.version || '1.0.0'}</p></div><button className={detail.userState.favorite ? 'favorite-button active' : 'favorite-button'} onClick={toggleFavorite}><Heart size={19} fill={detail.userState.favorite ? 'currentColor' : 'none'}/></button></div>
          <div className="detail-rating"><Star size={16} fill="#f5b942" stroke="#f5b942"/><b>{detail.product.average_rating || '—'}</b><span>{detail.product.rating_count || 0} avaliações</span><span className="rating-age">Classificação {detail.product.age_rating || 'L'}</span></div>
          <p className="detail-summary">{detail.product.summary}</p><p className="detail-description">{detail.product.description}</p>
          <div className="detail-links">{detail.product.website_url && <button className="primary-button" onClick={() => setPendingExternal({url: detail.product.website_url!, purpose: 'abrir o site'})}><Globe2 size={17}/> Abrir site <ExternalLink size={15}/></button>}{detail.product.download_url && <button className="secondary-button" onClick={() => setPendingExternal({url: detail.product.download_url!, purpose: 'acessar o download do aplicativo'})}><ArrowDownToLine size={17}/> Baixar / acessar app <ExternalLink size={15}/></button>}</div>
          <div className="external-safety"><ShieldAlert size={15}/><span>Links e downloads são hospedados por terceiros. O Mirapp's não garante que um arquivo externo seja seguro.</span></div>
          <div className="detail-feedback"><div><h3>Avalie este projeto</h3><p>Uma avaliação por pessoa; você pode alterá-la depois.</p></div><div className="star-picker">{[1,2,3,4,5].map((n) => <button key={n} onClick={() => rateProduct(n)} aria-label={`${n} estrelas`}><Star size={23} fill={(detail.userState.rating || 0) >= n ? '#f5b942' : 'none'} stroke={(detail.userState.rating || 0) >= n ? '#f5b942' : 'currentColor'}/></button>)}</div></div>
          <CommentForm onSubmit={addComment}/>
          <div className="comments-list">{detail.comments.map((comment) => <div className="comment" key={comment.id}><span className="avatar tiny">{initials(comment.nickname)}</span><div><b>{comment.nickname} <small>@{comment.username}</small></b><p>{comment.body}</p></div></div>)}{detail.comments.length === 0 && <p className="muted-text">Ainda não há comentários. Seja a primeira pessoa a comentar.</p>}</div>
        </div>
      </Modal>}

      {pendingExternal && <Modal onClose={() => setPendingExternal(null)} compact><div className="external-modal"><span className="warning-icon"><ShieldAlert size={25}/></span><h2>Você está saindo do Mirapp's</h2><p>Você está prestes a {pendingExternal.purpose} em um site externo:</p><div className="destination-domain"><Globe2 size={17}/><b>{domainOf(pendingExternal.url)}</b></div><p className="muted-text">Confira o endereço antes de continuar. O Mirapp's não controla esse destino nem verifica a segurança de arquivos hospedados nele.</p><div className="modal-actions"><button className="outline-button" onClick={() => setPendingExternal(null)}>Voltar</button><button className="primary-button" onClick={() => { const url = pendingExternal.url; setPendingExternal(null); window.open(url, '_blank', 'noopener,noreferrer'); }}>Continuar <ArrowUpRight size={16}/></button></div></div></Modal>}
    </div>
  );
}

function NavButton({ icon, label, active, onClick }: {icon?: React.ReactNode; label: string; active: boolean; onClick: () => void}) {
  return <button className={active ? 'nav-button active' : 'nav-button'} onClick={onClick}>{icon}{label}</button>;
}
function Stat({ icon, value, label }: {icon: React.ReactNode; value: string; label: string}) { return <div className="stat"><span>{icon}</span><b>{value}</b><small>{label}</small></div>; }
function SectionHeading({ kicker, title, subtitle, action, onAction }: {kicker?: string; title: string; subtitle?: string; action?: string; onAction?: () => void}) { return <div className="section-heading"><div>{kicker && <div className="eyebrow">{kicker}</div>}<h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action && <button className="plain-link" onClick={onAction}>{action}<ArrowRight size={15}/></button>}</div>; }
function PageIntro({ eyebrow, title, subtitle, action }: {eyebrow: string; title: string; subtitle: string; action?: React.ReactNode}) { return <div className="page-intro"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>; }
function ProductCard({ product, onOpen }: {product: Product; onOpen: () => void}) {
  return <button className="product-card" onClick={onOpen}><div className="product-card-top"><div className="product-icon">{product.icon_url ? <img src={product.icon_url} alt=""/> : initials(product.name)}</div><span className="tag">{product.category}</span></div><h3>{product.name}</h3><p>{product.summary}</p><div className="product-card-meta"><span className="company-mini"><span className="mini-avatar">{initials(product.company_name || 'M')}</span>{product.company_name}</span><span className="rating-mini"><Star size={13} fill="#f5b942" stroke="#f5b942"/>{product.average_rating || '—'}</span></div><div className="product-card-footer"><span>{product.product_type === 'both' ? 'Site + App' : product.product_type === 'app' ? 'Aplicativo' : 'Website'}</span><span>Ver projeto <ArrowUpRight size={14}/></span></div></button>;
}
function CompanyCard({ company, onClick }: {company: Company; onClick: () => void}) {
  return <button className="company-card" onClick={onClick}><div className="company-banner" style={company.banner_url ? {backgroundImage: `linear-gradient(90deg, rgba(27,20,54,.65), rgba(27,20,54,.1)), url(${company.banner_url})`} : undefined}><div className="company-avatar">{company.logo_url ? <img src={company.logo_url} alt=""/> : initials(company.name)}</div><span className="tag light-tag">{company.category}</span></div><div className="company-card-copy"><h3>{company.name}</h3><p>{company.description || 'Uma miniempresa da comunidade Mirapp\'s.'}</p><div className="company-stats"><span><Users size={14}/>{company.member_count || 1} membros</span><span><Layers3 size={14}/>{company.product_count || 0} projetos</span></div><span className="company-founder">Fundada por @{company.founder_username}</span></div></button>;
}
function EmptyState({ icon, title, text, action, onAction }: {icon: React.ReactNode; title: string; text: string; action: string; onAction: () => void}) { return <div className="empty-state"><span className="empty-icon">{icon}</span><h3>{title}</h3><p>{text}</p><button className="primary-button small" onClick={onAction}>{action}<ArrowRight size={15}/></button></div>; }
function Modal({ children, onClose, wide = false, compact = false, error }: {children: React.ReactNode; onClose: () => void; wide?: boolean; compact?: boolean; error?: string}) { return <div className="modal-backdrop" onMouseDown={(e) => {if (e.target === e.currentTarget) onClose();}}><div className={`modal ${wide ? 'wide' : ''} ${compact ? 'compact' : ''}`}><button className="modal-close" onClick={onClose} aria-label="Fechar"><X size={19}/></button>{error && <div className="modal-alert">{error}</div>}{children}</div></div>; }

function AuthForm({ mode, busy, onSubmit, onSwitch }: {mode: 'login' | 'register'; busy: boolean; onSubmit: (data: {username: string; password: string; nickname?: string}, mode: 'login' | 'register') => void; onSwitch: () => void}) {
  const [username, setUsername] = useState(''); const [nickname, setNickname] = useState(''); const [password, setPassword] = useState('');
  const register = mode === 'register';
  return <form className="form-content" onSubmit={(e) => {e.preventDefault();onSubmit({username,password,...(register ? {nickname} : {})}, mode);}}><div className="form-icon"><Sparkles size={23}/></div><div className="eyebrow">BEM-VINDO AO MIRAPP'S</div><h2>{register ? 'Crie sua conta' : 'Que bom ter você de volta'}</h2><p>{register ? 'Entre para criar empresas, publicar projetos e colaborar.' : 'Acesse seu espaço e continue criando.'}</p>{register && <label>Apelido<input required minLength={2} maxLength={40} value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="Como quer ser chamado?"/></label>}<label>Nome de usuário<input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="seu_usuario" autoComplete="username"/></label><label>Senha<input required minLength={register ? 8 : 1} maxLength={72} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={register ? 'Pelo menos 8 caracteres' : 'Sua senha'} autoComplete={register ? 'new-password' : 'current-password'}/></label><div className="privacy-note"><ShieldAlert size={14}/> Não é necessário Gmail nem conta Google.</div><button className="primary-button full" disabled={busy}>{busy ? 'Aguarde...' : register ? 'Criar conta gratuita' : 'Entrar'}<ArrowRight size={16}/></button><div className="switch-auth">{register ? 'Já tem uma conta?' : 'Ainda não tem conta?'} <button type="button" onClick={onSwitch}>{register ? 'Entrar' : 'Criar conta'}</button></div></form>;
}

function CompanyForm({ busy, onCancel, onSubmit }: {busy: boolean; onCancel: () => void; onSubmit: (data: any) => void}) {
  const [name, setName] = useState(''); const [description, setDescription] = useState(''); const [category, setCategory] = useState('Aplicativos'); const [logoUrl, setLogoUrl] = useState(''); const [bannerUrl, setBannerUrl] = useState('');
  return <form className="form-content" onSubmit={(e) => {e.preventDefault();onSubmit({name,description,category,logoUrl,bannerUrl});}}><div className="eyebrow">COMECE A CRIAR</div><h2>Nova miniempresa</h2><p>Qualquer pessoa cadastrada pode criar uma empresa gratuitamente.</p><label>Nome da empresa<input required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Miraculous Studio"/></label><label>Categoria<select value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.filter((c) => c !== 'Todos').map((c) => <option key={c}>{c}</option>)}</select></label><label>Descrição<textarea maxLength={700} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Conte o que sua empresa cria..."/></label><label>Link do logo (opcional)<input type="url" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://..."/></label><label>Link do banner (opcional)<input type="url" value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} placeholder="https://..."/></label><div className="modal-actions"><button type="button" className="outline-button" onClick={onCancel}>Cancelar</button><button className="primary-button" disabled={busy}>{busy ? 'Criando...' : 'Criar empresa'}<ArrowRight size={16}/></button></div></form>;
}

function ProductForm({ companies, busy, onCancel, onSubmit }: {companies: Company[]; busy: boolean; onCancel: () => void; onSubmit: (data: any) => void}) {
  const [companyId, setCompanyId] = useState(companies[0]?.id || ''); const [name, setName] = useState(''); const [summary, setSummary] = useState(''); const [description, setDescription] = useState(''); const [category, setCategory] = useState('Aplicativos'); const [productType, setProductType] = useState<'website'|'app'|'both'>('website'); const [websiteUrl, setWebsiteUrl] = useState(''); const [downloadUrl, setDownloadUrl] = useState(''); const [iconUrl, setIconUrl] = useState(''); const [version, setVersion] = useState('1.0.0'); const [ageRating, setAgeRating] = useState('L'); const [confirmed, setConfirmed] = useState(false);
  if (!companies.length) return <div className="form-content"><h2>Você precisa de uma empresa</h2><p>Crie sua miniempresa antes de publicar o primeiro projeto.</p><button className="primary-button full" onClick={onCancel}>Entendi</button></div>;
  return <form className="form-content" onSubmit={(e) => {e.preventDefault();onSubmit({companyId,name,summary,description,category,productType,websiteUrl,downloadUrl,iconUrl,version,ageRating,miraculousRelated:confirmed,screenshots:[]});}}><div className="eyebrow">VITRINE MIRAPP'S</div><h2>Publicar projeto</h2><p>O projeto precisa ser relacionado ao universo Miraculous. O site ou arquivo fica hospedado no link externo que você informar.</p><label>Publicar em<select required value={companyId} onChange={(e) => setCompanyId(e.target.value)}>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Nome do projeto<input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do app, jogo ou site"/></label><label>Resumo<input required minLength={5} maxLength={180} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Uma frase para apresentar o projeto"/></label><label>Descrição<textarea required minLength={10} maxLength={1800} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Explique o que as pessoas vão encontrar..."/></label><div className="form-grid"><label>Categoria<select value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.filter((c) => c !== 'Todos').map((c) => <option key={c}>{c}</option>)}</select></label><label>Tipo<select value={productType} onChange={(e) => setProductType(e.target.value as any)}><option value="website">Website</option><option value="app">Aplicativo</option><option value="both">Site + App</option></select></label></div>{(productType === 'website' || productType === 'both') && <label>Link do site<input required type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://seusite.com"/></label>}{(productType === 'app' || productType === 'both') && <label>Link de download/acesso do app<input required type="url" value={downloadUrl} onChange={(e) => setDownloadUrl(e.target.value)} placeholder="https://..."/></label>}<div className="form-grid"><label>Versão<input value={version} maxLength={24} onChange={(e) => setVersion(e.target.value)} placeholder="1.0.0"/></label><label>Classificação<select value={ageRating} onChange={(e) => setAgeRating(e.target.value)}>{['L','10','12','14','16','18'].map((v) => <option key={v} value={v}>{v === 'L' ? 'Livre' : `${v} anos`}</option>)}</select></label></div><label>Link do ícone (opcional)<input type="url" value={iconUrl} onChange={(e) => setIconUrl(e.target.value)} placeholder="https://..."/></label><label className="check-label"><input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}/><span>Confirmo que este projeto está relacionado ao universo Miraculous e que tenho direito de compartilhar os links e imagens enviados.</span></label><div className="privacy-note"><ShieldAlert size={14}/> O Mirapp's não verifica automaticamente a segurança de arquivos externos.</div><div className="modal-actions"><button type="button" className="outline-button" onClick={onCancel}>Cancelar</button><button className="primary-button" disabled={busy || !confirmed}>{busy ? 'Publicando...' : 'Publicar projeto'}<ArrowRight size={16}/></button></div></form>;
}

function CollabForm({ companies, busy, onCancel, onSubmit }: {companies: Company[]; busy: boolean; onCancel: () => void; onSubmit: (data: any) => void}) {
  const [companyId, setCompanyId] = useState(companies[0]?.id || ''); const [name, setName] = useState(''); const [description, setDescription] = useState(''); const [targetType, setTargetType] = useState<'user'|'company'>('user'); const [target, setTarget] = useState('');
  if (!companies.length) return <div className="form-content"><h2>Crie uma empresa primeiro</h2><p>Uma empresa será a responsável principal pelo COLLAB.</p><button className="primary-button full" onClick={onCancel}>Entendi</button></div>;
  return <form className="form-content" onSubmit={(e) => {e.preventDefault();onSubmit({companyId,name,description,targetType,target});}}><div className="eyebrow">CRIAÇÃO EM CONJUNTO</div><h2>Propor um COLLAB</h2><p>A empresa principal continua dona do projeto. Aceitar um convite não transfere a propriedade.</p><label>Empresa principal<select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>{companies.filter((c) => ['founder','director','manager'].includes(c.member_role || '')).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Nome do projeto<input required minLength={3} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Enciclopédia Miraculous"/></label><label>Descrição<textarea rows={3} maxLength={900} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="O que vocês pretendem construir juntos?"/></label><label>Convidar<select value={targetType} onChange={(e) => setTargetType(e.target.value as any)}><option value="user">Uma pessoa (usuário)</option><option value="company">Outra miniempresa</option></select></label><label>{targetType === 'user' ? 'Nome de usuário' : 'Identificador da empresa'}<input required value={target} onChange={(e) => setTarget(e.target.value.replace(/^@/, ''))} placeholder={targetType === 'user' ? 'nome_de_usuario' : 'slug-da-empresa'}/></label><div className="privacy-note"><ShieldAlert size={14}/> A parceria só começa depois do aceite. O histórico e a propriedade permanecem com a empresa principal.</div><div className="modal-actions"><button type="button" className="outline-button" onClick={onCancel}>Cancelar</button><button className="primary-button" disabled={busy}>{busy ? 'Enviando...' : 'Criar e convidar'}<ArrowRight size={16}/></button></div></form>;
}

function TeamInviteForm({ companies, busy, onSubmit }: {companies: Company[]; busy: boolean; onSubmit: (companyId: string, username: string) => void}) {
  const manageable = companies.filter((c) => ['founder','director','manager'].includes(c.member_role || ''));
  const [companyId, setCompanyId] = useState(manageable[0]?.id || ''); const [username, setUsername] = useState('');
  if (!manageable.length) return <p className="muted-text">Somente fundadores, diretores ou gerentes podem convidar novos membros.</p>;
  return <form className="inline-form" onSubmit={(e) => {e.preventDefault();onSubmit(companyId, username);setUsername('');}}><select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>{manageable.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><input required minLength={3} maxLength={24} value={username} onChange={(e) => setUsername(e.target.value.replace(/^@/, ''))} placeholder="Nome de usuário"/><button className="primary-button small" disabled={busy}>Enviar convite <ArrowRight size={14}/></button></form>;
}

function CommentForm({ onSubmit }: {onSubmit: (body: string) => void}) {
  const [body, setBody] = useState('');
  return <form className="comment-form" onSubmit={(e) => {e.preventDefault();onSubmit(body);setBody('');}}><input value={body} maxLength={700} onChange={(e) => setBody(e.target.value)} placeholder="Escreva um comentário..."/><button className="primary-button small" disabled={body.trim().length < 2}>Comentar</button></form>;
}

export default App;
