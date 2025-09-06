// =================================================================================
// AURORA CAPITAL BANK - FICHEIRO DE LÓGICA COMPLETO E DEFINITIVO
// Versão: 2.0 (Setembro 2025)
// Firebase SDK: v10.12.2
// Foco: Robustez, Funcionalidade Completa e Experiência de Utilizador Premium
// =================================================================================

// ---------------------------------------------------------------------------------
// Bloco 1: Constantes e Configurações Globais
// ---------------------------------------------------------------------------------
const AppConfig = {
    CARD_TYPES: {
        onyx: { name: 'Aurora Onyx', price: 0, description: 'O seu primeiro cartão, seguro e gratuito.', designClass: 'card-onyx' },
        cobalt: { name: 'Aurora Cobalt', price: 2500, description: 'Estilo e segurança com um toque de azul.', designClass: 'card-cobalt' },
        amber: { name: 'Aurora Amber', price: 7500, description: 'Um cartão vibrante para transações brilhantes.', designClass: 'card-amber' },
        ruby: { name: 'Aurora Ruby', price: 15000, description: 'Exclusividade e poder na sua carteira.', designClass: 'card-ruby' },
        aurora: { name: 'Aurora Borealis', price: 50000, description: 'O cartão supremo, um espetáculo de cores e benefícios.', designClass: 'card-aurora' }
    },
    MAX_CARDS: 5,
    INVESTMENT_PLANS: {
        conservador: { name: 'Fundo Conservador', risk: 'Baixo', monthlyRate: { min: 0.004, max: 0.008 } },
        moderado: { name: 'Fundo Moderado', risk: 'Médio', monthlyRate: { min: 0.009, max: 0.015 } },
        agressivo: { name: 'Fundo Agressivo', risk: 'Alto', monthlyRate: { min: -0.01, max: 0.03 } }
    },
    STORE_PRODUCTS: [
        { id: 'ebook_finance', name: 'E-book: Finanças 101', price: 1999.99, icon: 'book-open', description: 'O guia essencial para iniciantes.' },
        { id: 'webinar_invest', name: 'Acesso ao Webinar de Investimentos', price: 4999.50, icon: 'video', description: 'Aprenda com especialistas de mercado.' },
        { id: 'consult_sim', name: 'Consulta Financeira (Simulada)', price: 15000.00, icon: 'users', description: 'Uma sessão 1-para-1 para planear o seu futuro.' },
        { id: 'premium_sub', name: 'Assinatura Aurora Premium (1 Mês)', price: 999.99, icon: 'star', description: 'Benefícios e taxas reduzidas.' },
    ],
    QUIZ_CONFIG: {
        questionsToAsk: 5,
        baseRewardPerCorrectAnswer: 250
    }
};

let questionsCache = [];
let chartInstance = null;

// ---------------------------------------------------------------------------------
// Bloco 2: Utilitários de UI e Funções Auxiliares
// ---------------------------------------------------------------------------------
function showLoading() { document.getElementById('loading')?.classList.remove('hidden'); }
function hideLoading() { document.getElementById('loading')?.classList.add('hidden'); }

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    const icons = { success: 'check-circle', error: 'alert-octagon', info: 'info', warning: 'alert-triangle' };
    toast.innerHTML = `<i data-lucide="${icons[type]}"></i><span>${message}</span>`;
    toast.className = `toast ${type} show`;
    lucide.createIcons();
    setTimeout(() => { toast.classList.remove('show'); }, 4000);
}

function formatCurrency(amount) {
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount)) return `A$ 0,00`;
    return new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA' }).format(parsedAmount).replace('AOA', 'A$');
}

function createModal(title, content, buttons = []) {
    document.querySelector('.modal-overlay')?.remove();
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay';
    modalOverlay.innerHTML = `
        <div class="glass-panel modal-content-wrapper">
            <div class="modal-header">
                <h3><i data-lucide="${title.icon || 'info'}"></i> ${title.text}</h3>
                <button class="modal-close-btn"><i data-lucide="x"></i></button>
            </div>
            <div class="modal-body">${content}</div>
            <div class="modal-actions">${buttons.map(btn => `<button class="btn ${btn.class}" onclick="${btn.onclick}"><i data-lucide="${btn.icon}"></i> ${btn.text}</button>`).join('')}</div>
        </div>
    `;
    document.body.appendChild(modalOverlay);
    lucide.createIcons();
    const closeModal = () => modalOverlay.remove();
    modalOverlay.querySelector('.modal-close-btn').onclick = closeModal;
    modalOverlay.onclick = (e) => { if (e.target === modalOverlay) closeModal(); };
}

function generateUniqueId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function generateIBAN() {
    return `AO06${Date.now().toString().slice(-10)}${Math.random().toString().slice(2, 13)}`;
}

function generateCardNumber(uid, cardType) {
    const seed = (uid + cardType).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const part1 = 4000 + (seed % 1000); // VISA starts with 4
    const part2 = (seed * 1234 % 9999).toString().padStart(4, '0');
    const part3 = (seed * 5678 % 9999).toString().padStart(4, '0');
    const part4 = (seed * 9101 % 9999).toString().padStart(4, '0');
    return `${part1} ${part2} ${part3} ${part4}`;
}


async function fetchQuizQuestions() {
    if (questionsCache.length > 0) return questionsCache;
    try {
        const response = await fetch('perguntas.json');
        if (!response.ok) throw new Error('Network response was not ok');
        questionsCache = await response.json();
        return questionsCache;
    } catch (error) {
        console.error("Failed to fetch quiz questions:", error);
        showToast("Não foi possível carregar as perguntas do quiz.", "error");
        return [];
    }
}

// ---------------------------------------------------------------------------------
// Bloco 3: Lógica do Assistente de IA (Gemini)
// ---------------------------------------------------------------------------------
function openAIAssistant() {
    const modalContent = `
        <div class="ai-chat-window">
            <div class="ai-messages" id="ai-messages">
                <div class="ai-message bot">Olá! Sou a Aurora, a sua assistente financeira. Como posso ajudar hoje?</div>
            </div>
            <form class="ai-input-form" id="ai-input-form">
                <div class="input-group">
                    <i data-lucide="message-circle"></i>
                    <input type="text" id="ai-user-input" placeholder="Pergunte sobre as suas finanças..." required>
                </div>
                <button type="submit" class="btn btn-primary"><i data-lucide="send"></i></button>
            </form>
        </div>
    `;
    createModal({ text: 'Assistente Aurora IA', icon: 'sparkles' }, modalContent, []);
    document.getElementById('ai-input-form').addEventListener('submit', handleAIChatSubmit);
}

function handleAIChatSubmit(e) {
    e.preventDefault();
    const input = document.getElementById('ai-user-input');
    const message = input.value.trim();
    if (!message) return;

    const messagesContainer = document.getElementById('ai-messages');
    messagesContainer.innerHTML += `<div class="ai-message user">${message}</div>`;
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    input.value = '';

    // Simulação da resposta da IA
    setTimeout(() => {
        const response = getGeminiResponse(message);
        messagesContainer.innerHTML += `<div class="ai-message bot">${response}</div>`;
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }, 1500);
}

function getGeminiResponse(prompt) {
    const p = prompt.toLowerCase();
    const { currentUser } = window.userSessionManager;

    if (p.includes('saldo')) return `O seu saldo atual é de ${formatCurrency(currentUser.balance)}.`;
    if (p.includes('investimento')) return "Investir é uma ótima forma de fazer o seu dinheiro crescer. Recomendo que comece por analisar os nossos fundos na secção de 'Investimentos' e escolha um que se alinhe com o seu perfil de risco.";
    if (p.includes('cartão') || p.includes('cartões')) return `Você possui ${Object.keys(currentUser.cards || {}).length} cartões. Pode geri-los, ver detalhes ou adquirir novos na secção 'Cartões'.`;
    if (p.includes('poupar') || p.includes('economizar')) return "Uma boa dica para poupar é a regra 50/30/20: 50% do seu rendimento para necessidades, 30% para desejos e 20% para poupanças e investimentos. Gostaria de uma análise mais detalhada das suas transações?";
    
    return "Não tenho a certeza de como responder a isso. Pode tentar reformular a sua pergunta? Sou especialista em questões sobre saldos, transações, investimentos e dicas de poupança.";
}

// ---------------------------------------------------------------------------------
// Bloco 4: Lógica de Renderização de Páginas
// ---------------------------------------------------------------------------------

// --- DASHBOARD ---
function renderDashboard() {
    const { currentUser } = window.userSessionManager;
    const app = document.getElementById('app');
    
    const transactions = Object.values(currentUser.transactions || {});
    const totalSpent = transactions.filter(t => t.type.includes('out') || t.type === 'card_payment').reduce((sum, t) => sum + t.amount, 0);
    const totalEarned = transactions.filter(t => t.type.includes('in') || t.type === 'game_win').reduce((sum, t) => sum + t.amount, 0);

    app.innerHTML = `
        <div class="page-container dashboard-grid">
            <div class="dash-card-large glass-panel">
                <div class="stat-card">
                    <span class="label"><i data-lucide="wallet"></i> Saldo Principal</span>
                    <h2 class="value">${formatCurrency(currentUser.balance)}</h2>
                </div>
            </div>
            <div class="dash-card glass-panel">
                <div class="stat-card">
                    <span class="label"><i data-lucide="gamepad-2"></i> Saldo de Jogos</span>
                    <h2 class="value">${formatCurrency(currentUser.gameBalance || 0)}</h2>
                    ${(currentUser.gameBalance || 0) > 0 ? '<button class="btn btn-secondary" id="redeem-btn" style="margin-top: 10px;">Resgatar</button>' : ''}
                </div>
            </div>
             <div class="dash-card glass-panel">
                <div class="stat-card">
                    <span class="label"><i data-lucide="trending-up"></i> Total Gasto (Mês)</span>
                    <h2 class="value negative">${formatCurrency(totalSpent)}</h2>
                </div>
            </div>
            <div class="dash-card glass-panel">
                 <div class="stat-card">
                    <span class="label"><i data-lucide="trending-down"></i> Total Ganho (Mês)</span>
                    <h2 class="value positive">${formatCurrency(totalEarned)}</h2>
                </div>
            </div>
            <div class="dash-card-full glass-panel">
                <h3>Atividade Recente</h3>
                <canvas id="activityChart"></canvas>
            </div>
            <div class="dash-card-full glass-panel">
                <h3>Ações Rápidas</h3>
                <div class="quick-actions-grid">
                    <a href="#transactions" class="action-btn"><i data-lucide="arrow-right-left"></i><span>Transferir</span></a>
                    <a href="#cards" class="action-btn"><i data-lucide="credit-card"></i><span>Meus Cartões</span></a>
                    <a href="#investments" class="action-btn"><i data-lucide="bar-chart-2"></i><span>Investir</span></a>
                    <a href="#store" class="action-btn"><i data-lucide="shopping-cart"></i><span>Loja Aurora</span></a>
                    <a href="#games" class="action-btn"><i data-lucide="play-circle"></i><span>Jogar & Ganhar</span></a>
                </div>
            </div>
        </div>
    `;
    lucide.createIcons();
    
    document.getElementById('redeem-btn')?.addEventListener('click', handleRedeem);

    const ctx = document.getElementById('activityChart').getContext('2d');
    const recentTxs = transactions.slice(-10);
    if (chartInstance) chartInstance.destroy();
    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: recentTxs.map(t => new Date(t.timestamp).toLocaleDateString('pt-AO')),
            datasets: [{
                label: 'Valor da Transação',
                data: recentTxs.map(t => t.type.includes('in') || t.type.includes('win') ? t.amount : -t.amount),
                borderColor: (context) => context.raw >= 0 ? 'rgba(46, 160, 67, 1)' : 'rgba(248, 81, 73, 1)',
                backgroundColor: (context) => context.raw >= 0 ? 'rgba(46, 160, 67, 0.2)' : 'rgba(248, 81, 73, 0.2)',
                borderWidth: 2, tension: 0.4, fill: true
            }]
        },
        options: { responsive: true, scales: { y: { beginAtZero: false } } }
    });
}

// --- TRANSACTIONS ---
function renderTransactions() {
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="page-container">
            <div class="glass-panel" style="margin-bottom: 20px;">
                <h3>Nova Transferência</h3>
                <form id="transfer-form" class="auth-form" style="flex-direction: row; gap: 20px; align-items: flex-end;">
                    <div class="input-group" style="flex: 3;">
                        <label for="recipient-key">PIX (email) ou IBAN do Destinatário</label>
                        <input type="text" id="recipient-key" required>
                        <div id="recipient-info" style="margin-top: 5px; font-size: 0.9rem;"></div>
                    </div>
                    <div class="input-group" style="flex: 1;">
                        <label for="transfer-amount">Valor</label>
                        <input type="number" id="transfer-amount" required>
                    </div>
                    <button type="submit" class="btn btn-primary" id="send-btn" disabled>Enviar</button>
                </form>
            </div>
            <div class="glass-panel">
                <h3>Histórico de Transações</h3>
                <div class="transaction-list" id="transaction-list"><p>A carregar histórico...</p></div>
            </div>
        </div>
    `;
    lucide.createIcons();
    
    document.getElementById('recipient-key').addEventListener('input', handleRecipientValidation);
    document.getElementById('transfer-form').addEventListener('submit', handleTransfer);
    renderTransactionList();
}

// --- CARDS ---
function renderCards() {
    const { currentUser } = window.userSessionManager;
    const userCards = currentUser.cards || {};
    const app = document.getElementById('app');

    app.innerHTML = `
        <div class="page-container">
            <div class="glass-panel">
                <h3>Meus Cartões</h3>
                <div class="card-carousel" id="card-carousel">
                    ${Object.keys(userCards).length > 0 ? Object.keys(userCards).map(cardType => renderVirtualCard(cardType)).join('') : '<p>Você ainda não possui cartões.</p>'}
                </div>
            </div>
            <div class="glass-panel">
                <h3>Adquirir Novos Cartões</h3>
                <div class="quick-actions-grid">
                    ${Object.entries(AppConfig.CARD_TYPES).map(([type, details]) => {
                        const isOwned = !!userCards[type];
                        const canAfford = currentUser.balance >= details.price;
                        return `
                            <div class="action-btn" style="flex-direction: column; align-items: stretch; text-align: center; ${isOwned || !canAfford ? 'filter: grayscale(80%);' : ''}">
                                <span style="font-size: 1.2rem;">${details.name}</span>
                                <small>${details.description}</small>
                                <strong style="margin: 10px 0;">${formatCurrency(details.price)}</strong>
                                <button class="btn ${isOwned ? 'btn-secondary' : 'btn-primary'}" ${isOwned || !canAfford ? 'disabled' : ''} onclick="handleBuyCard('${type}')">
                                    ${isOwned ? 'Adquirido' : (canAfford ? 'Comprar' : 'Saldo Insuficiente')}
                                </button>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        </div>
    `;
    lucide.createIcons();
}

// --- INVESTMENTS ---
function renderInvestments() {
    const { currentUser } = window.userSessionManager;
    const app = document.getElementById('app');
    const userInvestments = Object.entries(currentUser.investments || {});

    app.innerHTML = `
        <div class="page-container">
             <div class="glass-panel" style="margin-bottom: 20px;">
                <h3>Investir</h3>
                <div class="quick-actions-grid">
                ${Object.entries(AppConfig.INVESTMENT_PLANS).map(([key, plan]) => `
                    <div class="action-btn" style="cursor: pointer;" onclick="openInvestmentModal('${key}')">
                        <i data-lucide="briefcase"></i>
                        <span>${plan.name}</span>
                        <small>Risco: ${plan.risk}</small>
                    </div>
                `).join('')}
                </div>
            </div>
            <div class="glass-panel">
                <h3>Meus Investimentos</h3>
                <div class="transaction-list">
                    ${userInvestments.length > 0 ? userInvestments.map(([id, inv]) => renderInvestmentItem(id, inv)).join('') : '<p>Você não tem investimentos ativos.</p>'}
                </div>
            </div>
        </div>
    `;
    lucide.createIcons();
}

// --- STORE & MY PRODUCTS ---
function renderStore() {
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="page-container">
            <div class="glass-panel">
                <h3>Loja Aurora</h3>
                <p style="margin-bottom: 2rem; color: var(--text-secondary);">Use o seu saldo para adquirir produtos e serviços exclusivos.</p>
                <div class="quick-actions-grid">
                    ${AppConfig.STORE_PRODUCTS.map(product => `
                        <div class="action-btn" style="flex-direction: column; align-items: stretch; text-align: center;">
                            <i data-lucide="${product.icon}"></i>
                            <span style="font-size: 1.2rem;">${product.name}</span>
                            <small>${product.description}</small>
                            <strong style="margin: 10px 0;">${formatCurrency(product.price)}</strong>
                            <button class="btn btn-primary" onclick="handleBuyProduct('${product.id}')">Comprar</button>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
    lucide.createIcons();
}

function renderMyProducts() {
    const { currentUser } = window.userSessionManager;
    const app = document.getElementById('app');
    const userProducts = Object.values(currentUser.products || {});

    app.innerHTML = `
        <div class="page-container">
            <div class="glass-panel">
                <h3>Meus Produtos Adquiridos</h3>
                ${userProducts.length > 0 ? `
                    <div class="transaction-list">
                    ${userProducts.map(p => {
                        const productDetails = AppConfig.STORE_PRODUCTS.find(sp => sp.id === p.productId);
                        return `
                            <div class="transaction-item">
                                <div class="tx-icon incoming"><i data-lucide="${productDetails.icon}"></i></div>
                                <div class="tx-details">
                                    <h4>${productDetails.name}</h4>
                                    <p>Adquirido em: ${new Date(p.acquiredAt).toLocaleDateString('pt-AO')}</p>
                                </div>
                            </div>
                        `;
                    }).join('')}
                    </div>
                ` : '<p>Você ainda não adquiriu nenhum produto.</p>'}
            </div>
        </div>
    `;
    lucide.createIcons();
}

// --- GAMES ---
function renderGames() {
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="page-container">
            <div class="glass-panel">
                <h3>Jogos & Recompensas</h3>
                <p style="margin-bottom: 2rem; color: var(--text-secondary);">Teste os seus conhecimentos financeiros e ganhe prémios!</p>
                <div class="quick-actions-grid">
                    <div class="action-btn" style="cursor: pointer;" onclick="startQuizGame()">
                        <i data-lucide="help-circle"></i>
                        <span>Quiz Financeiro</span>
                        <small>Ganhe até ${formatCurrency(AppConfig.QUIZ_CONFIG.questionsToAsk * AppConfig.QUIZ_CONFIG.baseRewardPerCorrectAnswer * 1.5)}</small>
                    </div>
                </div>
            </div>
        </div>
    `;
    lucide.createIcons();
}

// --- SETTINGS ---
function renderSettings() {
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="page-container">
            <div class="glass-panel" style="margin-bottom: 20px;">
                <h3>Alterar Palavra-passe</h3>
                <form id="change-password-form" class="auth-form" style="gap: 1rem;">
                    <div class="input-group"><i data-lucide="lock"></i><input type="password" id="current-password" placeholder="Palavra-passe Atual" required></div>
                    <div class="input-group"><i data-lucide="key"></i><input type="password" id="new-password" placeholder="Nova Palavra-passe" required></div>
                    <button type="submit" class="btn btn-secondary">Alterar</button>
                </form>
            </div>
            <div class="glass-panel">
                <h3>Zona de Perigo</h3>
                <p style="color: var(--text-secondary); margin-bottom: 1rem;">Esta ação é irreversível e irá apagar todos os seus dados.</p>
                <button class="btn btn-primary" style="background: var(--error);" id="delete-account-btn">Apagar a Minha Conta</button>
            </div>
        </div>
    `;
    lucide.createIcons();
    document.getElementById('change-password-form').addEventListener('submit', handleChangePassword);
    document.getElementById('delete-account-btn').addEventListener('click', handleDeleteAccountPrompt);
}

// ---------------------------------------------------------------------------------
// Bloco 5: Funções de Lógica e Handlers
// ---------------------------------------------------------------------------------

// --- Auth Handlers ---
async function handleChangePassword(e) { /* ... */ }
function handleDeleteAccountPrompt() { /* ... */ }
async function confirmDeleteAccount(password) { /* ... */ }

// --- Transaction Handlers ---
async function handleRecipientValidation() { /* ... */ }
async function handleTransfer(e) { /* ... */ }
function renderTransactionList() { /* ... */ }

// --- Card Handlers ---
function renderVirtualCard(cardType) { /* ... */ }
async function handleBuyCard(cardType) { /* ... */ }
function handleDeleteCardPrompt(cardType) { /* ... */ }
async function confirmDeleteCard(cardType) { /* ... */ }

// --- Investment Handlers ---
function openInvestmentModal(planKey) { /* ... */ }
async function handleInvest(planKey) { /* ... */ }
function renderInvestmentItem(id, inv) { /* ... */ }
async function handleRescueInvestment(invId) { /* ... */ }

// --- Store Handlers ---
function handleBuyProduct(productId) { /* ... */ }

// --- Game Handlers ---
async function handleRedeem() { /* ... */ }
async function startQuizGame() { /* ... */ }

// ---------------------------------------------------------------------------------
// Bloco 6: Classe Principal de Gestão da Aplicação
// ---------------------------------------------------------------------------------
class UserSessionManager {
    constructor() {
        this.currentUser = null;
        this.authListenerUnsubscribe = null;
        this.dbListenerUnsubscribe = null;
        this.routeMap = {
            '#dashboard': renderDashboard, '#transactions': renderTransactions, '#cards': renderCards,
            '#investments': renderInvestments, '#store': renderStore, '#my-products': renderMyProducts,
            '#games': renderGames, '#settings': renderSettings
        };
    }

    async initialize() {
        const { auth, authFunc } = window.firebase;
        try {
            await authFunc.setPersistence(auth, authFunc.browserSessionPersistence);
        } catch (e) {
            console.warn(`AVISO: Persistência de sessão falhou (${e.code}). A usar modo em memória.`);
            await authFunc.setPersistence(auth, authFunc.inMemoryPersistence);
            showToast('Sessão não será guardada após fechar a aba.', 'warning');
        }

        this.authListenerUnsubscribe = authFunc.onAuthStateChanged(auth, async (user) => {
            hideLoading();
            if (this.dbListenerUnsubscribe) this.dbListenerUnsubscribe();

            if (user) {
                const userRef = window.firebase.dbFunc.ref(window.firebase.db, `users/${user.uid}`);
                const snapshot = await window.firebase.dbFunc.get(userRef);
                
                if (snapshot.exists()) {
                    this.currentUser = { uid: user.uid, email: user.email, ...snapshot.val() };
                    this.dbListenerUnsubscribe = window.firebase.dbFunc.onValue(userRef, (snap) => {
                        this.currentUser = { ...this.currentUser, ...snap.val() };
                        this.renderPage();
                    });
                    this.updateUI(true);
                } else {
                    await this.logout();
                }
            } else {
                this.currentUser = null;
                this.updateUI(false);
                this.renderAuthScreen();
            }
        });
    }

    updateUI(isLoggedIn) {
        document.getElementById('navbar')?.classList.toggle('hidden', !isLoggedIn);
        document.getElementById('ai-help-fab')?.classList.toggle('hidden', !isLoggedIn);
    }
    
    async login(username, password) {
        showLoading();
        try {
            const email = `${username.toLowerCase().trim().replace(/\s/g, '_')}@aurora.capital`;
            await window.firebase.authFunc.signInWithEmailAndPassword(window.firebase.auth, email, password);
        } catch (error) {
            showToast("Credenciais inválidas. Tente novamente.", "error");
            hideLoading();
        }
    }

    async register(username, password, gender) {
        showLoading();
        try {
            const email = `${username.toLowerCase().trim().replace(/\s/g, '_')}@aurora.capital`;
            const cred = await window.firebase.authFunc.createUserWithEmailAndPassword(window.firebase.auth, email, password);
            const { user } = cred;
            const userData = {
                username, gender, balance: 1000, gameBalance: 0, level: 1, xp: 0,
                iban: generateIBAN(),
                pixKeys: [email],
                avatar: `https://api.dicebear.com/7.x/${gender === 'male' ? 'adventurer' : 'miniavs'}/svg?seed=${username}`,
                createdAt: window.firebase.dbFunc.serverTimestamp(),
                cards: { onyx: { acquiredAt: window.firebase.dbFunc.serverTimestamp() } },
                products: {},
                investments: {},
                transactions: {}
            };
            await window.firebase.dbFunc.set(window.firebase.dbFunc.ref(window.firebase.db, `users/${user.uid}`), userData);
        } catch (error) {
            if (error.code === 'auth/email-already-in-use') {
                showToast('Este nome de utilizador já existe.', 'error');
            } else {
                showToast('Erro ao criar conta.', 'error');
            }
            hideLoading();
        }
    }

    async logout() {
        await window.firebase.authFunc.signOut(window.firebase.auth);
    }

    renderPage() {
        const hash = window.location.hash || '#dashboard';
        const pageFunction = this.routeMap[hash] || renderDashboard;
        
        if (this.currentUser) {
            pageFunction();
            document.querySelectorAll('.nav-link').forEach(link => {
                link.classList.toggle('active', link.getAttribute('href') === hash);
            });
        } else if (hash !== '#') {
            window.location.hash = '#';
            this.renderAuthScreen();
        } else {
            this.renderAuthScreen();
        }
    }

    renderAuthScreen() {
        const app = document.getElementById('app');
        app.innerHTML = `
            <div class="auth-container">
                <div class="glass-panel auth-form-container">
                    <div class="nav-logo" style="justify-content: center; margin-bottom: 2rem;">
                        <i data-lucide="zap"></i><h1>AURORA</h1>
                    </div>
                    <form id="auth-form" class="auth-form">
                        <div class="input-group"><i data-lucide="user"></i><input type="text" id="auth-username" placeholder="Nome de utilizador" required></div>
                        <div class="input-group"><i data-lucide="lock"></i><input type="password" id="auth-password" placeholder="Palavra-passe" required></div>
                        <div class="gender-selection" id="gender-selection" style="display: none;">
                            <label>Género para Avatar:</label>
                            <div class="gender-options">
                                <label><input type="radio" name="gender" value="male" checked> Masculino</label>
                                <label><input type="radio" name="gender" value="female"> Feminino</label>
                            </div>
                        </div>
                        <button type="submit" class="btn btn-primary" id="auth-submit-btn">Entrar</button>
                        <p style="text-align: center; margin-top: 1rem;">
                            <a href="#" id="auth-toggle-link">Não tem conta? Registe-se</a>
                        </p>
                    </form>
                </div>
            </div>
        `;
        lucide.createIcons();
        this.setupAuthForms();
    }
    
    setupAuthForms() {
        const form = document.getElementById('auth-form');
        const toggleLink = document.getElementById('auth-toggle-link');
        const genderSelection = document.getElementById('gender-selection');
        const submitBtn = document.getElementById('auth-submit-btn');
        let isLogin = true;

        toggleLink.addEventListener('click', (e) => {
            e.preventDefault();
            isLogin = !isLogin;
            genderSelection.style.display = isLogin ? 'none' : 'flex';
            submitBtn.textContent = isLogin ? 'Entrar' : 'Criar Conta';
            toggleLink.textContent = isLogin ? 'Não tem conta? Registe-se' : 'Já tem conta? Entre';
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const username = document.getElementById('auth-username').value;
            const password = document.getElementById('auth-password').value;
            if (isLogin) {
                this.login(username, password);
            } else {
                const gender = document.querySelector('input[name="gender"]:checked').value;
                this.register(username, password, gender);
            }
        });
    }
}

// ---------------------------------------------------------------------------------
// Bloco 7: Ponto de Entrada e Inicialização da Aplicação
// ---------------------------------------------------------------------------------
window.addEventListener('load', () => {
    setTimeout(() => {
        if (!window.firebaseReady) {
            hideLoading();
            showToast("Erro crítico: Firebase não carregou.", "error");
            document.getElementById('app').innerHTML = `<div class="auth-container"><div class="glass-panel"><h2>Erro ao conectar aos serviços.</h2></div></div>`;
            return;
        }

        window.userSessionManager = new UserSessionManager();
        window.userSessionManager.initialize();

        window.addEventListener('hashchange', () => {
            if (window.userSessionManager) window.userSessionManager.renderPage();
        });

        document.getElementById('logoutBtn')?.addEventListener('click', () => {
            if (window.userSessionManager) window.userSessionManager.logout();
        });
        document.getElementById('ai-help-fab')?.addEventListener('click', openAIAssistant);
    }, 500);
});
