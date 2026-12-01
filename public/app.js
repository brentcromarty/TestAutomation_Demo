(() => {
  const elements = {
    healthPanel: document.querySelector('[data-testid="health-banner"]'),
    healthIcon: document.getElementById('health-icon'),
    healthHeading: document.getElementById('health-heading'),
    healthDetail: document.getElementById('health-detail'),
    healthUpdated: document.getElementById('health-updated'),
    healthAlert: document.getElementById('health-alert'),
    refreshHealth: document.getElementById('refresh-health'),
    headerDate: document.getElementById('header-date'),
    loginForm: document.getElementById('login-form'),
    username: document.getElementById('username'),
    role: document.getElementById('role'),
    authSession: document.getElementById('auth-session'),
    sessionAvatar: document.getElementById('session-avatar'),
    sessionUsername: document.getElementById('session-username'),
    sessionRole: document.getElementById('session-role'),
    logout: document.getElementById('logout-button'),
    authAlert: document.getElementById('auth-alert'),
    filterForm: document.getElementById('filter-form'),
    statusFilter: document.getElementById('status-filter'),
    severityFilter: document.getElementById('severity-filter'),
    clearFilters: document.getElementById('clear-filters'),
    resultLabel: document.getElementById('result-label'),
    pageAlert: document.getElementById('page-alert'),
    incidentCount: document.getElementById('incident-count'),
    createForm: document.getElementById('create-form'),
    createTitle: document.getElementById('incident-title'),
    createService: document.getElementById('incident-service'),
    createSeverity: document.getElementById('incident-severity'),
    createSubmit: document.getElementById('create-submit'),
    createHint: document.getElementById('create-permission-hint'),
    createError: document.getElementById('create-error'),
    incidentBody: document.getElementById('incidents-body'),
    emptyState: document.getElementById('empty-state'),
    refreshIncidents: document.getElementById('refresh-incidents'),
    dialog: document.getElementById('status-dialog'),
    statusForm: document.getElementById('status-form'),
    dialogIncidentId: document.getElementById('dialog-incident-id'),
    dialogIncidentTitle: document.getElementById('dialog-incident-title'),
    dialogStatus: document.getElementById('dialog-status'),
    resolutionNote: document.getElementById('resolution-note'),
    dialogError: document.getElementById('dialog-error'),
    closeDialog: document.getElementById('close-dialog'),
    cancelDialog: document.getElementById('cancel-dialog'),
  };

  const state = {
    token: localStorage.getItem('incident-tracker-token'),
    role: localStorage.getItem('incident-tracker-role'),
    username: localStorage.getItem('incident-tracker-username'),
    incidents: [],
  };

  class ApiError extends Error {
    constructor(response, payload) {
      super(payload?.error || `Request failed (${response.status})`);
      this.status = response.status;
      this.payload = payload;
      this.headers = response.headers;
    }
  }

  function setAlert(element, message) {
    element.textContent = message;
    element.hidden = !message;
  }

  function clearAlerts() {
    setAlert(elements.authAlert, '');
    setAlert(elements.pageAlert, '');
  }

  async function apiRequest(url, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (options.auth && state.token) {
      headers.set('Authorization', `Bearer ${state.token}`);
    }
    const response = await fetch(url, { ...options, headers });
    let payload = null;
    if (response.status !== 204) {
      payload = await response.json().catch(() => null);
    }
    if (!response.ok) {
      throw new ApiError(response, payload);
    }
    return { payload, response };
  }

  function handleApiError(error) {
    if (error.status === 401 || error.status === 403) {
      setAlert(
        elements.authAlert,
        `${error.message}. Please log in with a responder account to manage incidents.`,
      );
      return;
    }
    setAlert(elements.pageAlert, error.message || 'Something went wrong. Please try again.');
  }

  function canManage() {
    return Boolean(state.token && state.role === 'responder');
  }

  function updateAuthView() {
    const loggedIn = Boolean(state.token && state.role && state.username);
    elements.loginForm.hidden = loggedIn;
    elements.authSession.hidden = !loggedIn;
    elements.sessionUsername.textContent = state.username || '';
    elements.sessionRole.textContent = state.role || '';
    elements.sessionAvatar.textContent = (state.username || '?').trim().slice(0, 1).toUpperCase();
    elements.createSubmit.disabled = !canManage();
    elements.createTitle.disabled = !canManage();
    elements.createService.disabled = !canManage();
    elements.createSeverity.disabled = !canManage();
    elements.createHint.hidden = canManage();
    elements.dialogStatus.disabled = !canManage();
    elements.resolutionNote.disabled = !canManage();
    renderIncidents();
  }

  function displayDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  }

  function makeBadge(value, type) {
    const badge = document.createElement('span');
    const safeValue = String(value || 'Unknown');
    badge.className = `badge ${type}-${safeValue.toLowerCase()}`;
    badge.dataset.testid = type === 'severity' ? 'severity-badge' : 'status-badge';
    badge.textContent = safeValue;
    return badge;
  }

  function makeCell(content, className = '') {
    const cell = document.createElement('td');
    if (className) cell.className = className;
    if (content instanceof Node) cell.append(content);
    else cell.textContent = content;
    return cell;
  }

  function renderIncidents() {
    elements.incidentBody.replaceChildren();
    const incidents = state.incidents;
    elements.incidentCount.textContent = incidents.length;
    elements.emptyState.hidden = incidents.length > 0;
    elements.incidentBody.closest('table').hidden = incidents.length === 0;

    if (incidents.length === 0) {
      const filters = [];
      if (elements.statusFilter.value) filters.push(elements.statusFilter.value);
      if (elements.severityFilter.value) filters.push(elements.severityFilter.value);
      elements.resultLabel.textContent = filters.length ? 'Filtered results' : 'All incidents';
      return;
    }

    elements.resultLabel.textContent =
      [elements.statusFilter.value, elements.severityFilter.value].filter(Boolean).join(' · ') ||
      'All incidents';

    for (const incident of incidents) {
      const row = document.createElement('tr');
      row.dataset.testid = 'incident-row';
      row.dataset.incidentId = incident.id;
      row.append(
        makeCell(`#${incident.id}`, 'incident-id'),
        makeCell(incident.title, 'incident-title'),
        makeCell(incident.service, 'incident-service'),
        makeCell(makeBadge(incident.severity, 'severity')),
        makeCell(makeBadge(incident.status, 'status')),
        makeCell(displayDate(incident.updated_at), 'updated-cell'),
      );

      const actions = document.createElement('div');
      actions.className = 'row-actions';
      const updateButton = document.createElement('button');
      updateButton.className = 'small-button';
      updateButton.type = 'button';
      updateButton.textContent = 'Update status';
      updateButton.dataset.testid = 'update-status-button';
      updateButton.disabled = !canManage();
      updateButton.setAttribute('aria-label', `Update status for ${incident.title}`);
      updateButton.addEventListener('click', () => openStatusDialog(incident));

      const deleteButton = document.createElement('button');
      deleteButton.className = 'small-button delete-button';
      deleteButton.type = 'button';
      deleteButton.textContent = 'Delete';
      deleteButton.dataset.testid = 'delete-incident-button';
      deleteButton.disabled = !canManage();
      deleteButton.setAttribute('aria-label', `Delete ${incident.title}`);
      deleteButton.addEventListener('click', () => deleteIncident(incident));

      actions.append(updateButton, deleteButton);
      row.append(makeCell(actions));
      elements.incidentBody.append(row);
    }
  }

  async function loadIncidents() {
    const params = new URLSearchParams();
    if (elements.statusFilter.value) params.set('status', elements.statusFilter.value);
    if (elements.severityFilter.value) params.set('severity', elements.severityFilter.value);
    const query = params.toString() ? `?${params}` : '';
    try {
      const { payload } = await apiRequest(`/api/incidents${query}`);
      state.incidents = Array.isArray(payload) ? payload : [];
      setAlert(elements.pageAlert, '');
      renderIncidents();
    } catch (error) {
      state.incidents = [];
      renderIncidents();
      handleApiError(error);
    }
  }

  async function loadHealth() {
    elements.refreshHealth.disabled = true;
    elements.healthAlert.hidden = true;
    elements.healthPanel.dataset.status = 'checking';
    elements.healthHeading.textContent = 'Checking service health…';
    elements.healthDetail.textContent = 'Connecting to the health endpoint.';
    elements.healthIcon.textContent = '…';
    try {
      const { payload } = await apiRequest('/api/health');
      elements.healthUpdated.textContent = `Checked ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date())}`;
      if (payload?.status === 'degraded') {
        elements.healthPanel.dataset.status = 'degraded';
        elements.healthHeading.textContent = 'Degraded';
        elements.healthDetail.textContent = 'One or more services may be experiencing issues.';
        elements.healthIcon.textContent = '!';
        setAlert(
          elements.healthAlert,
          'The platform is reporting degraded health. Check back after the service recovers.',
        );
      } else {
        elements.healthPanel.dataset.status = 'healthy';
        elements.healthHeading.textContent = 'Healthy';
        elements.healthDetail.textContent = 'All monitored systems are responding normally.';
        elements.healthIcon.textContent = '✓';
      }
    } catch (error) {
      elements.healthUpdated.textContent = `Checked ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date())}`;
      if (error.status === 429) {
        const retryAfter = error.headers.get('Retry-After') || 'a few';
        elements.healthPanel.dataset.status = 'ratelimited';
        elements.healthHeading.textContent = 'Rate Limited';
        elements.healthDetail.textContent = 'Health checks are temporarily being throttled.';
        elements.healthIcon.textContent = '!';
        setAlert(
          elements.healthAlert,
          `The health endpoint is rate limited. Try refreshing again in ${retryAfter} seconds.`,
        );
      } else if (error.status === 503 || error.payload?.status === 'degraded') {
        elements.healthPanel.dataset.status = 'degraded';
        elements.healthHeading.textContent = 'Degraded';
        elements.healthDetail.textContent = 'One or more services may be experiencing issues.';
        elements.healthIcon.textContent = '!';
        setAlert(
          elements.healthAlert,
          'The platform is reporting degraded health. Check back after the service recovers.',
        );
      } else {
        elements.healthPanel.dataset.status = 'unavailable';
        elements.healthHeading.textContent = 'Unavailable';
        elements.healthDetail.textContent = 'The health endpoint could not be reached.';
        elements.healthIcon.textContent = '!';
        setAlert(elements.healthAlert, `${error.message} Retry when the API is available.`);
      }
    } finally {
      elements.refreshHealth.disabled = false;
    }
  }

  function openStatusDialog(incident) {
    if (!canManage()) return;
    elements.dialogIncidentId.value = incident.id;
    elements.dialogIncidentTitle.textContent = incident.title;
    elements.dialogStatus.value = incident.status;
    elements.resolutionNote.value = incident.resolution_note || '';
    setAlert(elements.dialogError, '');
    elements.dialog.showModal();
    elements.dialogStatus.focus();
  }

  async function deleteIncident(incident) {
    if (!canManage()) return;
    if (!window.confirm(`Delete "${incident.title}"? This cannot be undone.`)) return;
    try {
      await apiRequest(`/api/incidents/${incident.id}`, { method: 'DELETE', auth: true });
      setAlert(elements.pageAlert, '');
      await loadIncidents();
    } catch (error) {
      handleApiError(error);
    }
  }

  elements.headerDate.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  elements.loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setAlert(elements.authAlert, '');
    const username = elements.username.value.trim();
    if (!username) {
      setAlert(elements.authAlert, 'Enter a username to log in.');
      elements.username.focus();
      return;
    }
    const button = elements.loginForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const { payload } = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, role: elements.role.value }),
      });
      state.token = payload.token;
      state.role = payload.role;
      state.username = payload.username;
      localStorage.setItem('incident-tracker-token', state.token);
      localStorage.setItem('incident-tracker-role', state.role);
      localStorage.setItem('incident-tracker-username', state.username);
      updateAuthView();
      await loadIncidents();
    } catch (error) {
      setAlert(elements.authAlert, error.message);
    } finally {
      button.disabled = false;
    }
  });

  elements.logout.addEventListener('click', () => {
    state.token = null;
    state.role = null;
    state.username = null;
    localStorage.removeItem('incident-tracker-token');
    localStorage.removeItem('incident-tracker-role');
    localStorage.removeItem('incident-tracker-username');
    setAlert(elements.authAlert, '');
    updateAuthView();
  });

  elements.filterForm.addEventListener('change', loadIncidents);
  elements.clearFilters.addEventListener('click', () => {
    elements.statusFilter.value = '';
    elements.severityFilter.value = '';
    loadIncidents();
  });
  elements.refreshIncidents.addEventListener('click', loadIncidents);
  elements.refreshHealth.addEventListener('click', loadHealth);

  elements.createForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setAlert(elements.createError, '');
    if (!canManage()) {
      setAlert(elements.authAlert, 'Log in as a responder to create incidents.');
      return;
    }
    elements.createSubmit.disabled = true;
    try {
      await apiRequest('/api/incidents', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({
          title: elements.createTitle.value.trim(),
          service: elements.createService.value.trim(),
          severity: elements.createSeverity.value,
        }),
      });
      elements.createForm.reset();
      elements.createSeverity.value = 'P3';
      await loadIncidents();
      setAlert(elements.pageAlert, 'Incident created successfully.');
    } catch (error) {
      if (error.status === 400) {
        const details = error.payload?.details;
        setAlert(elements.createError, Array.isArray(details) ? details.join('. ') : error.message);
      } else {
        handleApiError(error);
      }
    } finally {
      elements.createSubmit.disabled = !canManage();
    }
  });

  elements.statusForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setAlert(elements.dialogError, '');
    const status = elements.dialogStatus.value;
    const body = { status };
    if (status === 'Resolved') body.resolution_note = elements.resolutionNote.value;
    const saveButton = document.getElementById('save-status');
    saveButton.disabled = true;
    try {
      await apiRequest(`/api/incidents/${elements.dialogIncidentId.value}`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify(body),
      });
      elements.dialog.close();
      await loadIncidents();
      setAlert(elements.pageAlert, 'Incident status updated.');
    } catch (error) {
      if (error.status === 422) {
        setAlert(elements.dialogError, error.message);
      } else if (error.status === 401 || error.status === 403) {
        handleApiError(error);
        setAlert(elements.dialogError, error.message);
      } else {
        setAlert(elements.dialogError, error.message);
      }
    } finally {
      saveButton.disabled = !canManage();
    }
  });

  elements.closeDialog.addEventListener('click', () => elements.dialog.close());
  elements.cancelDialog.addEventListener('click', () => elements.dialog.close());
  elements.dialog.addEventListener('click', (event) => {
    if (event.target === elements.dialog) elements.dialog.close();
  });

  updateAuthView();
  loadHealth();
  loadIncidents();
})();
