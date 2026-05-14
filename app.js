// ===== ESTADO GLOBAL =====
let state = {
  desayunos: [],
  egresos: [],
  tarifa: 25000,
  hotel: 'Mi Hotel'
};

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  initNav();
  initForms();
  initFilters();
  initConfig();
  initExport();
  setDefaultDates();
  render();
});

// ===== PERSISTENCIA =====
function saveState() {
  localStorage.setItem('hotelControl', JSON.stringify(state));
}

function loadState() {
  const raw = localStorage.getItem('hotelControl');
  if (raw) {
    try {
      const saved = JSON.parse(raw);
      state = { ...state, ...saved };
    } catch {}
  }
}

// ===== NAVEGACIÓN =====
function initNav() {
  const items = document.querySelectorAll('.nav-item');
  const tabs = document.querySelectorAll('.tab-content');
  const titles = {
    dashboard: 'Dashboard',
    desayunos: 'Desayunos',
    egresos: 'Egresos',
    reportes: 'Reportes'
  };

  items.forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      const tab = item.dataset.tab;
      items.forEach(i => i.classList.remove('active'));
      tabs.forEach(t => t.classList.remove('active'));
      item.classList.add('active');
      document.getElementById('tab-' + tab).classList.add('active');
      document.getElementById('pageTitle').textContent = titles[tab];
      if (tab === 'reportes') renderReportePreview();
    });
  });
}

// ===== FECHAS POR DEFECTO =====
function setDefaultDates() {
  const today = new Date().toISOString().split('T')[0];
  const month = today.slice(0, 7);
  document.getElementById('inFecha').value = today;
  document.getElementById('egFecha').value = today;
  document.getElementById('dashMonth').value = month;
  document.getElementById('filtroMes').value = month;
  document.getElementById('filtroEgresosMes').value = month;
  document.getElementById('reporteMes').value = month;
}

// ===== FORMS =====
function initForms() {
  // Preview de cálculo en tiempo real
  const adultos = document.getElementById('inAdultos');
  const infantes = document.getElementById('inInfantes');
  const preview = document.getElementById('previewMonto');

  function updatePreview() {
    const total = (parseInt(adultos.value) || 0) + (parseInt(infantes.value) || 0);
    const monto = total * state.tarifa;
    preview.textContent = '₲ ' + formatNum(monto);
  }

  adultos.addEventListener('input', updatePreview);
  infantes.addEventListener('input', updatePreview);

  // Form desayuno
  document.getElementById('formDesayuno').addEventListener('submit', e => {
    e.preventDefault();
    const fecha = document.getElementById('inFecha').value;
    const a = parseInt(document.getElementById('inAdultos').value) || 0;
    const inf = parseInt(document.getElementById('inInfantes').value) || 0;
    const notas = document.getElementById('inNotas').value.trim();

    if (!fecha) return toast('Seleccioná una fecha', 'error');
    if (a + inf === 0) return toast('Ingresá al menos 1 persona', 'error');

    // Si existe registro para esa fecha, acumular
    const existente = state.desayunos.find(d => d.fecha === fecha);
    if (existente) {
      existente.adultos += a;
      existente.infantes += inf;
      existente.total = existente.adultos + existente.infantes;
      existente.monto = existente.total * state.tarifa;
      if (notas) existente.notas = notas;
      toast('Registro actualizado para ' + formatFecha(fecha), 'success');
    } else {
      state.desayunos.push({
        id: Date.now(),
        fecha,
        adultos: a,
        infantes: inf,
        total: a + inf,
        monto: (a + inf) * state.tarifa,
        notas
      });
      toast('Desayuno registrado correctamente', 'success');
    }

    saveState();
    render();
    document.getElementById('inAdultos').value = 0;
    document.getElementById('inInfantes').value = 0;
    document.getElementById('inNotas').value = '';
    preview.textContent = '₲ 0';
  });

  // Form egreso
  document.getElementById('formEgreso').addEventListener('submit', e => {
    e.preventDefault();
    const fecha = document.getElementById('egFecha').value;
    const concepto = document.getElementById('egConcepto').value.trim();
    const monto = parseInt(document.getElementById('egMonto').value) || 0;
    const categoria = document.getElementById('egCategoria').value;

    if (!fecha || !concepto || monto <= 0) return toast('Completá todos los campos', 'error');

    state.egresos.push({ id: Date.now(), fecha, concepto, monto, categoria });
    saveState();
    render();
    toast('Egreso registrado', 'success');
    document.getElementById('egConcepto').value = '';
    document.getElementById('egMonto').value = '';
  });
}

// ===== FILTROS =====
function initFilters() {
  document.getElementById('dashMonth').addEventListener('change', render);
  document.getElementById('filtroMes').addEventListener('change', renderDesayunosTable);
  document.getElementById('filtroTipo').addEventListener('change', renderDesayunosTable);
  document.getElementById('filtroEgresosMes').addEventListener('change', renderEgresosTable);
}

// ===== CONFIG TARIFA =====
function initConfig() {
  const btn = document.getElementById('configBtn');
  const modal = document.getElementById('modalTarifa');
  const close = document.getElementById('closeTarifa');
  const save = document.getElementById('saveTarifa');

  btn.addEventListener('click', () => {
    document.getElementById('inputTarifa').value = state.tarifa;
    document.getElementById('inputHotel').value = state.hotel;
    modal.style.display = 'flex';
  });

  close.addEventListener('click', () => modal.style.display = 'none');
  modal.addEventListener('click', e => { if (e.target === modal) modal.style.display = 'none'; });

  save.addEventListener('click', () => {
    const t = parseInt(document.getElementById('inputTarifa').value);
    const h = document.getElementById('inputHotel').value.trim();
    if (!t || t <= 0) return toast('Tarifa inválida', 'error');
    state.tarifa = t;
    state.hotel = h || 'Mi Hotel';
    // Recalcular montos
    state.desayunos = state.desayunos.map(d => ({ ...d, monto: d.total * state.tarifa }));
    saveState();
    render();
    document.getElementById('tarifaDisplay').textContent = '₲ ' + formatNum(state.tarifa);
    modal.style.display = 'none';
    toast('Tarifa actualizada a ₲ ' + formatNum(state.tarifa), 'success');
  });
}

// ===== EXPORT =====
function initExport() {
  document.getElementById('exportBtn').addEventListener('click', () => exportExcel('completo'));
  document.getElementById('btnGenerarReporte').addEventListener('click', () => {
    const tipo = document.getElementById('reporteTipo').value;
    exportExcel(tipo);
  });
}

// ===== RENDER PRINCIPAL =====
function render() {
  document.getElementById('tarifaDisplay').textContent = '₲ ' + formatNum(state.tarifa);
  renderDashboard();
  renderDesayunosTable();
  renderEgresosTable();
}

// ===== DASHBOARD =====
function renderDashboard() {
  const mes = document.getElementById('dashMonth').value;
  const desFiltered = state.desayunos.filter(d => d.fecha.startsWith(mes));
  const egFiltered = state.egresos.filter(e => e.fecha.startsWith(mes));

  const totalAdultos = desFiltered.reduce((s, d) => s + d.adultos, 0);
  const totalInfantes = desFiltered.reduce((s, d) => s + d.infantes, 0);
  const totalPersonas = totalAdultos + totalInfantes;
  const totalMonto = totalPersonas * state.tarifa;
  const totalEgresos = egFiltered.reduce((s, e) => s + e.monto, 0);

  document.getElementById('stat-adultos').textContent = totalAdultos;
  document.getElementById('stat-infantes').textContent = totalInfantes;
  document.getElementById('stat-personas').textContent = totalPersonas;
  document.getElementById('stat-deuda').textContent = '₲ ' + formatNum(totalMonto);

  // Tabla dashboard
  const tbody = document.getElementById('dashTableBody');
  const sorted = [...desFiltered].sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (sorted.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-row">No hay registros para este período</td></tr>';
  } else {
    tbody.innerHTML = sorted.map(d => `
      <tr>
        <td>${formatFecha(d.fecha)}</td>
        <td>${d.adultos}</td>
        <td>${d.infantes}</td>
        <td><strong>${d.total}</strong></td>
        <td style="color:var(--accent)">₲ ${formatNum(d.monto)}</td>
        <td>
          <button class="btn btn-danger" onclick="deleteDesayuno(${d.id})">🗑</button>
        </td>
      </tr>
    `).join('');
  }

  // Egresos resumen
  const egDiv = document.getElementById('egresosResumen');
  const egTotal = document.getElementById('egresosTotal');
  const egSum = document.getElementById('egresosSum');
  if (egFiltered.length === 0) {
    egDiv.innerHTML = '<div class="empty-state">Sin egresos este mes</div>';
    egTotal.style.display = 'none';
  } else {
    egDiv.innerHTML = egFiltered.slice(-5).map(e => `
      <div class="egreso-item-small">
        <span class="egreso-concepto">${e.concepto}</span>
        <span class="egreso-monto-sm">₲ ${formatNum(e.monto)}</span>
      </div>
    `).join('');
    egSum.textContent = '₲ ' + formatNum(totalEgresos);
    egTotal.style.display = 'flex';
  }

  // Balance
  document.getElementById('balRestaurante').textContent = '₲ ' + formatNum(totalMonto);
  document.getElementById('balEgresos').textContent = '₲ ' + formatNum(totalEgresos);
  const neto = totalMonto - totalEgresos;
  const netoEl = document.getElementById('balNeto');
  netoEl.textContent = '₲ ' + formatNum(Math.abs(neto));
  netoEl.style.color = neto > 0 ? 'var(--red)' : neto < 0 ? 'var(--green)' : 'var(--text2)';
}

// ===== TABLA DESAYUNOS =====
function renderDesayunosTable() {
  const mes = document.getElementById('filtroMes').value;
  const tipo = document.getElementById('filtroTipo').value;
  let data = [...state.desayunos].sort((a, b) => b.fecha.localeCompare(a.fecha));

  if (mes) data = data.filter(d => d.fecha.startsWith(mes));
  if (tipo === 'adultos') data = data.filter(d => d.adultos > 0);
  if (tipo === 'infantes') data = data.filter(d => d.infantes > 0);

  const tbody = document.getElementById('desayunosBody');
  if (data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-row">No hay registros para los filtros aplicados</td></tr>';
  } else {
    tbody.innerHTML = data.map(d => `
      <tr>
        <td>${formatFecha(d.fecha)}</td>
        <td>${d.adultos}</td>
        <td>${d.infantes}</td>
        <td><strong>${d.total}</strong></td>
        <td style="color:var(--accent)">₲ ${formatNum(d.monto)}</td>
        <td style="color:var(--text2);font-style:italic">${d.notas || '—'}</td>
        <td style="display:flex;gap:4px">
          <button class="btn btn-edit" onclick="editDesayuno(${d.id})">✏</button>
          <button class="btn btn-danger" onclick="deleteDesayuno(${d.id})">🗑</button>
        </td>
      </tr>
    `).join('');
  }

  const totalA = data.reduce((s, d) => s + d.adultos, 0);
  const totalI = data.reduce((s, d) => s + d.infantes, 0);
  const totalM = data.reduce((s, d) => s + d.monto, 0);
  document.getElementById('totalDesayunos').innerHTML = `
    Adultos: <strong>${totalA}</strong> &nbsp;|&nbsp;
    Infantes: <strong>${totalI}</strong> &nbsp;|&nbsp;
    Total personas: <strong>${totalA + totalI}</strong> &nbsp;|&nbsp;
    Monto total: <strong>₲ ${formatNum(totalM)}</strong>
  `;
}

// ===== TABLA EGRESOS =====
function renderEgresosTable() {
  const mes = document.getElementById('filtroEgresosMes').value;
  let data = [...state.egresos].sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (mes) data = data.filter(e => e.fecha.startsWith(mes));

  const tbody = document.getElementById('egresosBody');
  if (data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-row">No hay egresos registrados</td></tr>';
  } else {
    tbody.innerHTML = data.map(e => `
      <tr>
        <td>${formatFecha(e.fecha)}</td>
        <td>${e.concepto}</td>
        <td><span class="badge badge-${e.categoria}">${e.categoria}</span></td>
        <td style="color:var(--red)">₲ ${formatNum(e.monto)}</td>
        <td><button class="btn btn-danger" onclick="deleteEgreso(${e.id})">🗑</button></td>
      </tr>
    `).join('');
  }

  const total = data.reduce((s, e) => s + e.monto, 0);
  document.getElementById('totalEgresos').innerHTML =
    `Total egresos: <strong>₲ ${formatNum(total)}</strong>`;
}

// ===== REPORTE PREVIEW =====
function renderReportePreview() {
  const mes = document.getElementById('reporteMes').value;
  if (!mes) return;
  const des = state.desayunos.filter(d => d.fecha.startsWith(mes));
  const eg = state.egresos.filter(e => e.fecha.startsWith(mes));
  const totalDes = des.reduce((s, d) => s + d.monto, 0);
  const totalEg = eg.reduce((s, e) => s + e.monto, 0);

  document.getElementById('reportePreview').innerHTML = `
    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:20px">
      <div style="flex:1;min-width:140px;background:var(--bg3);border-radius:8px;padding:14px;text-align:center">
        <div style="font-size:11px;color:var(--text2);text-transform:uppercase;margin-bottom:6px">Registros</div>
        <div style="font-size:24px;font-family:var(--font-display);color:var(--blue)">${des.length}</div>
      </div>
      <div style="flex:1;min-width:140px;background:var(--bg3);border-radius:8px;padding:14px;text-align:center">
        <div style="font-size:11px;color:var(--text2);text-transform:uppercase;margin-bottom:6px">Total Monto Rest.</div>
        <div style="font-size:20px;font-family:var(--font-display);color:var(--accent)">₲ ${formatNum(totalDes)}</div>
      </div>
      <div style="flex:1;min-width:140px;background:var(--bg3);border-radius:8px;padding:14px;text-align:center">
        <div style="font-size:11px;color:var(--text2);text-transform:uppercase;margin-bottom:6px">Total Egresos</div>
        <div style="font-size:20px;font-family:var(--font-display);color:var(--green)">₲ ${formatNum(totalEg)}</div>
      </div>
      <div style="flex:1;min-width:140px;background:rgba(245,166,35,0.08);border:1px solid rgba(245,166,35,0.2);border-radius:8px;padding:14px;text-align:center">
        <div style="font-size:11px;color:var(--text2);text-transform:uppercase;margin-bottom:6px">Saldo a Pagar</div>
        <div style="font-size:20px;font-family:var(--font-display);color:var(--red)">₲ ${formatNum(totalDes - totalEg)}</div>
      </div>
    </div>
    <p style="color:var(--text2);font-size:12px">✅ El reporte Excel incluirá todas las hojas con detalle completo. Hacé clic en "Generar y Descargar Excel".</p>
  `;
}

document.getElementById('reporteMes').addEventListener('change', renderReportePreview);

// ===== ELIMINAR =====
function deleteDesayuno(id) {
  if (!confirm('¿Eliminar este registro?')) return;
  state.desayunos = state.desayunos.filter(d => d.id !== id);
  saveState();
  render();
  toast('Registro eliminado', 'info');
}

function deleteEgreso(id) {
  if (!confirm('¿Eliminar este egreso?')) return;
  state.egresos = state.egresos.filter(e => e.id !== id);
  saveState();
  render();
  toast('Egreso eliminado', 'info');
}

// ===== EDITAR DESAYUNO =====
function editDesayuno(id) {
  const d = state.desayunos.find(x => x.id === id);
  if (!d) return;
  document.getElementById('inFecha').value = d.fecha;
  document.getElementById('inAdultos').value = d.adultos;
  document.getElementById('inInfantes').value = d.infantes;
  document.getElementById('inNotas').value = d.notas || '';
  document.getElementById('previewMonto').textContent = '₲ ' + formatNum(d.monto);
  // Eliminar el original para que se reemplace
  state.desayunos = state.desayunos.filter(x => x.id !== id);
  saveState();
  render();
  // Ir a tab desayunos
  document.querySelector('[data-tab="desayunos"]').click();
  toast('Editando registro — guardá para confirmar', 'info');
}

// ===== EXPORT EXCEL =====
function exportExcel(tipo = 'completo') {
  const mes = document.getElementById('reporteMes').value || document.getElementById('dashMonth').value;
  const wb = XLSX.utils.book_new();

  const desData = mes
    ? state.desayunos.filter(d => d.fecha.startsWith(mes))
    : state.desayunos;
  const egData = mes
    ? state.egresos.filter(e => e.fecha.startsWith(mes))
    : state.egresos;

  // Hoja 1: Desayunos
  if (tipo === 'completo' || tipo === 'desayunos') {
    const rows = [
      [`${state.hotel} — Control de Desayunos`],
      [`Período: ${mes || 'Todos'}`],
      [`Tarifa por persona: ₲ ${formatNum(state.tarifa)}`],
      [],
      ['Fecha', 'Adultos', 'Infantes', 'Total Personas', 'Monto (₲)', 'Notas']
    ];

    const sorted = [...desData].sort((a, b) => a.fecha.localeCompare(b.fecha));
    sorted.forEach(d => {
      rows.push([d.fecha, d.adultos, d.infantes, d.total, d.monto, d.notas || '']);
    });

    rows.push([]);
    rows.push(['TOTALES', '', '', '', '']);
    const totalA = sorted.reduce((s, d) => s + d.adultos, 0);
    const totalI = sorted.reduce((s, d) => s + d.infantes, 0);
    const totalP = totalA + totalI;
    const totalM = totalP * state.tarifa;
    rows.push(['Total Adultos:', totalA]);
    rows.push(['Total Infantes:', totalI]);
    rows.push(['Total Personas:', totalP]);
    rows.push(['Total a Pagar (₲):', totalM]);

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 14 }, { wch: 10 }, { wch: 10 }, { wch: 16 }, { wch: 16 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Desayunos');
  }

  // Hoja 2: Egresos
  if (tipo === 'completo' || tipo === 'egresos') {
    const egRows = [
      [`${state.hotel} — Egresos`],
      [`Período: ${mes || 'Todos'}`],
      [],
      ['Fecha', 'Concepto', 'Categoría', 'Monto (₲)']
    ];

    const sortedEg = [...egData].sort((a, b) => a.fecha.localeCompare(b.fecha));
    sortedEg.forEach(e => {
      egRows.push([e.fecha, e.concepto, e.categoria, e.monto]);
    });

    egRows.push([]);
    egRows.push(['TOTAL EGRESOS:', '', '', sortedEg.reduce((s, e) => s + e.monto, 0)]);

    const wsEg = XLSX.utils.aoa_to_sheet(egRows);
    wsEg['!cols'] = [{ wch: 14 }, { wch: 32 }, { wch: 14 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsEg, 'Egresos');
  }

  // Hoja 3: Resumen
  if (tipo === 'completo') {
    const totalDes = desData.reduce((s, d) => s + d.monto, 0);
    const totalEg = egData.reduce((s, e) => s + e.monto, 0);
    const resRows = [
      [`${state.hotel} — Resumen`],
      [`Período: ${mes || 'Todos'}`],
      [],
      ['Concepto', 'Valor'],
      ['Total Adultos', desData.reduce((s, d) => s + d.adultos, 0)],
      ['Total Infantes', desData.reduce((s, d) => s + d.infantes, 0)],
      ['Total Personas', desData.reduce((s, d) => s + d.total, 0)],
      ['Tarifa por persona (₲)', state.tarifa],
      ['Monto a pagar al restaurante (₲)', totalDes],
      [],
      ['Total Egresos / Pagos (₲)', totalEg],
      [],
      ['SALDO PENDIENTE (₲)', totalDes - totalEg],
    ];

    const wsRes = XLSX.utils.aoa_to_sheet(resRows);
    wsRes['!cols'] = [{ wch: 36 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsRes, 'Resumen');
  }

  const filename = `hotel_desayunos_${mes || 'completo'}.xlsx`;
  XLSX.writeFile(wb, filename);
  toast('Excel generado: ' + filename, 'success');
}

// ===== TOAST =====
function toast(msg, type = 'info') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show ' + type;
  setTimeout(() => el.className = 'toast', 3000);
}

// ===== FORMATO =====
function formatNum(n) {
  return Number(n).toLocaleString('es-PY');
}

function formatFecha(f) {
  if (!f) return '';
  const [y, m, d] = f.split('-');
  return `${d}/${m}/${y}`;
}
