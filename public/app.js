const state = {
    token: localStorage.getItem('voteappToken') || '',
    role: localStorage.getItem('voteappRole') || '',
};

const sessionStatus = document.querySelector('#sessionStatus');
const logoutBtn = document.querySelector('#logoutBtn');
const message = document.querySelector('#message');
const candidateList = document.querySelector('#candidateList');
const voteResults = document.querySelector('#voteResults');
const refreshBtn = document.querySelector('#refreshBtn');
const candidateForm = document.querySelector('#candidateForm');

function showMessage(text, type = 'info') {
    message.textContent = text;
    message.className = `message ${type}`;
}

function updateSession() {
    if (state.token) {
        sessionStatus.textContent = `Signed in as ${state.role || 'user'}`;
    } else {
        sessionStatus.textContent = 'Not signed in';
    }

    candidateForm.style.display = state.role === 'admin' ? 'grid' : 'none';
}

async function api(path, options = {}) {
    const headers = {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
        ...options.headers,
    };

    const response = await fetch(path, { ...options, headers });
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : await response.text();

    if (!response.ok) {
        const errorMessage = typeof data === 'string' ? data : data.error || data.message || 'Request failed';
        throw new Error(errorMessage);
    }

    return data;
}

function formDataToObject(form) {
    const values = Object.fromEntries(new FormData(form).entries());

    if (values.age) {
        values.age = Number(values.age);
    }

    return values;
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
    }[char]));
}

async function setSession(token) {
    state.token = token;
    const profile = await api('/user/profile');
    state.role = profile.user.role;
    localStorage.setItem('voteappToken', state.token);
    localStorage.setItem('voteappRole', state.role);
    updateSession();
}

async function login(form) {
    const body = formDataToObject(form);
    const data = await api('/user/login', {
        method: 'POST',
        body: JSON.stringify(body),
    });

    await setSession(data.token);
    showMessage(`Logged in as ${state.role}.`, 'success');
    await loadDashboard();
}

async function signup(form) {
    const body = { ...formDataToObject(form), role: 'voter' };
    const data = await api('/user/signup', {
        method: 'POST',
        body: JSON.stringify(body),
    });

    await setSession(data.token);
    form.reset();
    showMessage('Voter account created. You can vote now.', 'success');
    await loadDashboard();
}

async function addCandidate(form) {
    const body = formDataToObject(form);
    await api('/candidate', {
        method: 'POST',
        body: JSON.stringify(body),
    });

    form.reset();
    showMessage('Candidate added.', 'success');
    await loadDashboard();
}

async function vote(candidateId) {
    await api(`/candidate/vote/${candidateId}`);
    showMessage('Vote recorded successfully.', 'success');
    await loadDashboard();
}

function renderCandidates(candidates) {
    if (!candidates.length) {
        candidateList.innerHTML = '<p class="meta">No candidates added yet.</p>';
        return;
    }

    candidateList.innerHTML = candidates.map((candidate) => `
        <article class="candidate-card">
            <header>
                <div>
                    <h2>${escapeHtml(candidate.name)}</h2>
                    <p class="meta">Age ${escapeHtml(candidate.age ?? '-')}</p>
                </div>
                <span class="party-pill">${escapeHtml(candidate.party)}</span>
            </header>
            <div class="vote-row">
                <div>
                    <p class="meta">Votes</p>
                    <p class="vote-count">${candidate.voteCount ?? 0}</p>
                </div>
                <button type="button" data-vote-id="${candidate._id}" ${state.role === 'admin' ? 'disabled' : ''}>Vote</button>
            </div>
        </article>
    `).join('');
}

function renderResults(results) {
    if (!results.length) {
        voteResults.innerHTML = '<p class="meta">No votes yet.</p>';
        return;
    }

    const maxVotes = Math.max(...results.map((result) => result.count), 1);

    voteResults.innerHTML = results.map((result) => `
        <div class="result-item">
            <div class="result-top">
                <span>${escapeHtml(result.party)}</span>
                <span>${escapeHtml(result.count)}</span>
            </div>
            <div class="bar"><span style="width: ${(result.count / maxVotes) * 100}%"></span></div>
        </div>
    `).join('');
}

async function loadDashboard() {
    const [candidates, results] = await Promise.all([
        api('/candidate'),
        api('/candidate/vote/count'),
    ]);

    renderCandidates(candidates);
    renderResults(results);
}

document.querySelectorAll('.tab-btn').forEach((button) => {
    button.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((tab) => tab.classList.remove('active'));
        document.querySelectorAll('[data-panel]').forEach((panel) => panel.classList.remove('active'));
        button.classList.add('active');
        document.querySelector(`[data-panel="${button.dataset.tab}"]`).classList.add('active');
    });
});

document.querySelector('#loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
        await login(event.currentTarget);
    } catch (error) {
        showMessage(error.message, 'error');
    }
});

document.querySelector('#signupForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
        await signup(event.currentTarget);
    } catch (error) {
        showMessage(error.message, 'error');
    }
});

document.querySelector('#adminForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
        await login(event.currentTarget);
    } catch (error) {
        showMessage(error.message, 'error');
    }
});

candidateForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
        await addCandidate(event.currentTarget);
    } catch (error) {
        showMessage(error.message, 'error');
    }
});

candidateList.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-vote-id]');

    if (!button) {
        return;
    }

    if (!state.token) {
        showMessage('Please login as a voter before voting.', 'error');
        return;
    }

    try {
        await vote(button.dataset.voteId);
    } catch (error) {
        showMessage(error.message, 'error');
    }
});

refreshBtn.addEventListener('click', async () => {
    try {
        await loadDashboard();
        showMessage('Dashboard refreshed.', 'success');
    } catch (error) {
        showMessage(error.message, 'error');
    }
});

logoutBtn.addEventListener('click', () => {
    state.token = '';
    state.role = '';
    localStorage.removeItem('voteappToken');
    localStorage.removeItem('voteappRole');
    updateSession();
    showMessage('Logged out.', 'info');
});

updateSession();
loadDashboard().catch((error) => showMessage(error.message, 'error'));
