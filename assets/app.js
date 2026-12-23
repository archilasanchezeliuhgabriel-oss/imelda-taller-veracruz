(function () {
  const D = window.IMELDA_DATA;
  if (!D) return;

  // Paleta Pastel ADO diferenciada por Marca Comercial
  const BRAND_PALETTE = {
    "ADO": { fill: "#F28B82", bg: "#FCE8E6", border: "#E57373" },
    "AU (INTERMEDIO)": { fill: "#CE93D8", bg: "#F3E5F5", border: "#BA68C8" },
    "AU (DIRECTO)": { fill: "#9FA8DA", bg: "#E8EAF6", border: "#7986CB" },
    "TEPER": { fill: "#80CBC4", bg: "#E0F2F1", border: "#4DB6AC" },
    "AUTOTUR": { fill: "#FFE082", bg: "#FFF8E1", border: "#FFD54F" },
    "TURIBUS": { fill: "#81D4FA", bg: "#E1F5FE", border: "#4FC3F7" },
    "TRS": { fill: "#F48FB1", bg: "#FCE4EC", border: "#F06292" },
  };

  const fmtMoney = (n) =>
    "$" + Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtPct = (n) => `${Number(n || 0).toFixed(1)}%`;
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const COPY_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  let toastTimer = null;
  function showToast(msg) {
    const t = document.getElementById("m3-toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }
  async function copyText(text, label) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast(label || "Copiado al portapapeles");
    } catch {
      showToast("No se pudo copiar");
    }
  }

  const selPeriod = document.getElementById("sel-period");
  const selUnitStatus = document.getElementById("sel-unit-status");
  const inpUnitSearch = document.getElementById("inp-unit-search");
  const selTior = document.getElementById("sel-tior");
  const inpOtSearch = document.getElementById("inp-ot-search");

  let activeServicio = "ALL";
  const selectedMarcas = new Set(); // vacío = todas

  document.getElementById("hdr-meta").textContent =
    `Taller Veracruz · ${D.parque.total_parque} unidades · Corte ${D.generated_at}`;

  D.period_order.forEach((pk) => {
    const opt = document.createElement("option");
    opt.value = pk;
    opt.textContent = D.periods[pk].label;
    selPeriod.appendChild(opt);
  });
  selPeriod.value = D.default_period;

  // Segmentador de Servicio (Material 3 Segmented)
  document.querySelectorAll("#srv-seg .seg-btn").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("#srv-seg .seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeServicio = btn.dataset.srv;
      render();
    };
  });

  // Segmentadores interactivos de Marca Comercial (Multi-select Filter Chips)
  const chipsContainer = document.getElementById("marca-chips");
  function buildBrandChips() {
    const allBtn = document.createElement("button");
    allBtn.className = "chip-btn active";
    allBtn.textContent = "Todas";
    allBtn.onclick = () => {
      selectedMarcas.clear();
      refreshChipStates();
      render();
    };
    chipsContainer.appendChild(allBtn);

    Object.keys(D.parque.by_marca).forEach((m) => {
      const pal = BRAND_PALETTE[m] || { fill: "#B39DDB", bg: "#EDE7F6", border: "#9575CD" };
      const btn = document.createElement("button");
      btn.className = "chip-btn";
      btn.dataset.marca = m;
      btn.style.setProperty("--chip-bg", pal.bg);
      btn.style.setProperty("--chip-bd", pal.border);
      btn.innerHTML = `<span class="chip-dot" style="background:${pal.fill}"></span>${esc(m)}`;
      btn.onclick = () => {
        if (selectedMarcas.has(m)) selectedMarcas.delete(m);
        else selectedMarcas.add(m);
        refreshChipStates();
        render();
      };
      chipsContainer.appendChild(btn);
    });
  }

  function refreshChipStates() {
    const allBtn = chipsContainer.querySelector(".chip-btn:first-child");
    allBtn.classList.toggle("active", selectedMarcas.size === 0);
    chipsContainer.querySelectorAll(".chip-btn[data-marca]").forEach((b) => {
      b.classList.toggle("active", selectedMarcas.has(b.dataset.marca));
    });
  }
  buildBrandChips();

  // Tabs
  const charts = {};
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
      setTimeout(() => Object.values(charts).forEach((c) => c && c.resize()), 60);
    };
  });

  document.querySelectorAll("[data-chart-svg]").forEach((btn) => {
    btn.onclick = () => {
      const cid = btn.dataset.chartSvg;
      if (charts[cid] && window.TallerExport) window.TallerExport.downloadChartSVG(charts[cid], cid, btn.dataset.name);
    };
  });
  document.querySelectorAll("[data-chart-eps]").forEach((btn) => {
    btn.onclick = () => {
      const cid = btn.dataset.chartEps;
      if (charts[cid] && window.TallerExport) window.TallerExport.downloadChartEPS(charts[cid], cid, btn.dataset.name);
    };
  });

  function getChart(id) {
    const el = document.getElementById(id);
    if (!el || !window.echarts) return null;
    if (!charts[id]) charts[id] = window.echarts.init(el, null, { renderer: "svg" });
    return charts[id];
  }
  window.addEventListener("resize", () => Object.values(charts).forEach((c) => c && c.resize()));

  const modalBg = document.getElementById("modal-bg");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  document.getElementById("modal-close").onclick = () => (modalBg.hidden = true);
  modalBg.onclick = (e) => {
    if (e.target === modalBg) modalBg.hidden = true;
  };

  function openUnitModal(u) {
    modalTitle.textContent = `Autobús ${u.autobus} · ${u.marca} (${u.status_unidad})`;
    const relHtml = (u.ots_relacionadas || []).length
      ? `<h4 style="margin:0 0 8px;">Órdenes de Trabajo Relacionadas</h4>` +
        u.ots_relacionadas
          .map(
            (o) => `
          <div class="match-box">
            <div><strong>OT ${esc(o.ot)} (${esc(o.tior)})</strong> · ${fmtMoney(o.importe)} &nbsp;<span class="badge info">${esc(o.tipo_relacion)}</span></div>
            ${o.coincidencias.length ? `<div style="font-size:12px;margin-top:3px;">Similitudes: <strong>${esc(o.coincidencias.join(", "))}</strong></div>` : ""}
            <div style="margin-top:4px;font-size:12.5px;">${esc(o.resumen || "Sin descripción")}</div>
          </div>`
          )
          .join("")
      : "";

    const repsHtml =
      `<h4 style="margin:12px 0 8px;">Reportes de Imagen Electrónica</h4>` +
      u.reportes
        .map(
          (r) => `
        <div class="anexo-box">
          <div><strong>Fecha:</strong> ${esc(r.fecha)} &nbsp;|&nbsp; <span class="badge ${r.status === "CORREGIDO" ? "ok" : "warn"}">${esc(r.status)}</span></div>
          <div style="margin-top:6px;"><strong>Observaciones:</strong> ${esc(r.observaciones || "—")}</div>
          <div style="margin-top:4px;"><strong>Comentarios:</strong> ${esc(r.comentarios || "—")}</div>
        </div>`
        )
        .join("");
    modalBody.innerHTML = relHtml + repsHtml;
    modalBg.hidden = false;
  }

  function openOtModal(o) {
    modalTitle.textContent = `Orden ${o.ot} (${o.tior}) · Autobús ${o.autobus} · ${o.marca}`;
    const desc = o.anexo_texto || o.descripcion_corta || "Sin anexo registrado en la orden.";
    const rowsHtml = o.items
      .map(
        (it) => `
      <tr>
        <td>${esc(it.fecha)}</td>
        <td>${esc(it.articulo)}</td>
        <td>${esc(it.descripcion)}</td>
        <td>${esc(it.gpo_mec_nombre)}</td>
        <td class="num">${it.cantidad}</td>
        <td class="num">${fmtMoney(it.importe)}</td>
      </tr>`
      )
      .join("");
    modalBody.innerHTML = `
      <div class="anexo-box" style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
        <div><strong>Anexo / Trabajo Reportado:</strong>\n${esc(desc)}</div>
        <button class="btn-copy" id="modal-copy-anexo" title="Copiar anexo">${COPY_SVG}</button>
      </div>
      <table>
        <thead><tr><th>Fecha</th><th>Artículo</th><th>Descripción</th><th>Especialidad</th><th class="num">Cant.</th><th class="num">Importe</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;
    const mCopy = document.getElementById("modal-copy-anexo");
    if (mCopy) mCopy.onclick = () => copyText(desc, "Anexo copiado al portapapeles");
    modalBg.hidden = false;
  }

  function exportSheet(filename, sheetName, rows) {
    if (!window.XLSX) return;
    const ws = window.XLSX.utils.json_to_sheet(rows);
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, sheetName);
    window.XLSX.writeFile(wb, filename);
  }

  function render() {
    const p = D.periods[selPeriod.value];
    const matchScope = (item) =>
      (activeServicio === "ALL" || item.servicio === activeServicio) &&
      (selectedMarcas.size === 0 || selectedMarcas.has(item.marca));

    const marcasFiltered = p.marcas.filter(matchScope);
    const unitsFiltered = p.unidades.filter(matchScope);
    const otsFiltered = p.costos.ots.filter(matchScope);

    const srvForaneo = p.servicios.find((s) => s.servicio === "FORANEO") || {};
    const srvEspec = p.servicios.find((s) => s.servicio === "ESPECIALIZADO") || {};
    const totGasto = otsFiltered.reduce((a, b) => a + b.importe_total, 0);

    document.getElementById("kpi-strip").innerHTML = `
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Foráneo · Meta 20%</span>
          <span class="badge ${srvForaneo.cumple_meta ? "ok" : "bad"}">${srvForaneo.cumple_meta ? "CUMPLE" : "BAJO META"} · ${fmtPct(srvForaneo.pct_meta)}</span>
        </div>
        <div class="kpi-val">${srvForaneo.unidades_reportadas || 0} <span style="font-size:15px;font-weight:500;color:#625B68;">/ ${srvForaneo.meta_20 || 0}</span></div>
        <div class="srv-bar-bg"><div class="srv-bar-fill ${srvForaneo.cumple_meta ? "ok" : ""}" style="width:${Math.min(100, srvForaneo.pct_meta || 0)}%"></div></div>
        <div class="kpi-sub">Parque ${srvForaneo.parque || 0} u. · Realizadas ${srvForaneo.unidades_corregidas || 0} · Pend. ${srvForaneo.unidades_pendientes || 0}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Especializado · Meta 20%</span>
          <span class="badge ${srvEspec.cumple_meta ? "ok" : "bad"}">${srvEspec.cumple_meta ? "CUMPLE" : "BAJO META"} · ${fmtPct(srvEspec.pct_meta)}</span>
        </div>
        <div class="kpi-val">${srvEspec.unidades_reportadas || 0} <span style="font-size:15px;font-weight:500;color:#625B68;">/ ${srvEspec.meta_20 || 0}</span></div>
        <div class="srv-bar-bg"><div class="srv-bar-fill ${srvEspec.cumple_meta ? "ok" : ""}" style="width:${Math.min(100, srvEspec.pct_meta || 0)}%"></div></div>
        <div class="kpi-sub">Parque ${srvEspec.parque || 0} u. · Realizadas ${srvEspec.unidades_corregidas || 0} · Pend. ${srvEspec.unidades_pendientes || 0}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Gasto Imagen (WW·WE·WR·WG)</span>
          <span class="badge info">${otsFiltered.length} OTs</span>
        </div>
        <div class="kpi-val">${fmtMoney(totGasto)}</div>
        <div class="kpi-sub">Hojalatería, Pintura y Telemática</div>
      </div>
    `;

    // Gráfica 2 barras: Meta vs Real (Foráneo vs Especializado)
    const cSrvBar = getChart("chart-srv-bar");
    if (cSrvBar) {
      cSrvBar.setOption({
        textStyle: { fontFamily: "Poppins, sans-serif" },
        tooltip: { trigger: "axis" },
        legend: { top: 0 },
        grid: { left: 42, right: 20, top: 40, bottom: 32 },
        xAxis: { type: "category", data: ["FORÁNEO", "ESPECIALIZADO"] },
        yAxis: { type: "value" },
        series: [
          {
            name: "Meta 20%",
            type: "bar",
            barMaxWidth: 48,
            label: { show: true, position: "top", fontWeight: 700 },
            itemStyle: { color: "#D7C9DE", borderRadius: [10, 10, 0, 0] },
            data: [srvForaneo.meta_20 || 0, srvEspec.meta_20 || 0],
          },
          {
            name: "Real Reportadas",
            type: "bar",
            barMaxWidth: 48,
            label: { show: true, position: "top", fontWeight: 700 },
            itemStyle: { color: "#F28B82", borderRadius: [10, 10, 0, 0] },
            data: [srvForaneo.unidades_reportadas || 0, srvEspec.unidades_reportadas || 0],
          },
        ],
      });
    }

    // Gráfica Pastel: Inversión por Marca (colores pastel diferenciados)
    const cPie = getChart("chart-marca-pie");
    if (cPie) {
      const gastoMarcaMap = {};
      otsFiltered.forEach((o) => {
        gastoMarcaMap[o.marca] = (gastoMarcaMap[o.marca] || 0) + o.importe_total;
      });
      const pieData = Object.entries(gastoMarcaMap)
        .map(([name, value]) => ({
          name,
          value: Math.round(value * 100) / 100,
          itemStyle: { color: (BRAND_PALETTE[name] || {}).fill || "#B39DDB" },
        }))
        .sort((a, b) => b.value - a.value);
      cPie.setOption({
        textStyle: { fontFamily: "Poppins, sans-serif" },
        tooltip: { trigger: "item", formatter: (pr) => `${pr.name}: ${fmtMoney(pr.value)} (${pr.percent}%)` },
        legend: { orient: "vertical", right: 6, top: "middle", textStyle: { fontSize: 11 } },
        series: [
          {
            name: "Inversión Imagen",
            type: "pie",
            radius: ["44%", "74%"],
            center: ["36%", "52%"],
            itemStyle: { borderRadius: 6, borderColor: "#fff", borderWidth: 2 },
            label: { formatter: "{d}%", fontSize: 11, fontWeight: 600 },
            data: pieData,
          },
        ],
      });
    }

    // Gráfica Marcas vs Meta (cada barra con su color pastel de marca)
    const cMarcas = getChart("chart-marcas");
    if (cMarcas) {
      cMarcas.setOption({
        textStyle: { fontFamily: "Poppins, sans-serif" },
        tooltip: { trigger: "axis" },
        legend: { top: 0 },
        grid: { left: 40, right: 16, top: 36, bottom: 44 },
        xAxis: { type: "category", data: marcasFiltered.map((m) => m.marca), axisLabel: { rotate: 14, fontSize: 11 } },
        yAxis: { type: "value" },
        series: [
          {
            name: "Reportadas",
            type: "bar",
            label: { show: true, position: "top", fontSize: 11, fontWeight: 600 },
            data: marcasFiltered.map((m) => ({
              value: m.unidades_reportadas,
              itemStyle: { color: (BRAND_PALETTE[m.marca] || {}).fill || "#B39DDB", borderRadius: [8, 8, 0, 0] },
            })),
          },
          {
            name: "Meta 20%",
            type: "bar",
            itemStyle: { color: "#E2D9E5", borderRadius: [8, 8, 0, 0] },
            data: marcasFiltered.map((m) => m.meta_20),
          },
        ],
      });
    }

    // Tabla Marcas
    document.getElementById("tbl-marcas").innerHTML = marcasFiltered
      .map((m) => {
        const pal = BRAND_PALETTE[m.marca] || { fill: "#B39DDB" };
        return `
      <tr>
        <td><span class="chip-dot" style="background:${pal.fill};margin-right:6px;"></span><strong>${esc(m.marca)}</strong></td>
        <td>${esc(m.servicio)}</td>
        <td class="num">${m.parque}</td>
        <td class="num">${m.meta_20}</td>
        <td class="num"><strong>${m.unidades_reportadas}</strong></td>
        <td class="num"><span class="badge ${m.pct_meta >= 100 ? "ok" : "warn"}">${fmtPct(m.pct_meta)}</span></td>
        <td class="num">${m.unidades_corregidas}</td>
        <td class="num">${m.unidades_pendientes}</td>
        <td class="num">${fmtPct(m.pct_cierre)}</td>
        <td class="num">${m.reportes_total}</td>
      </tr>`;
      })
      .join("");
    document.getElementById("btn-xlsx-marcas").onclick = () =>
      exportSheet(`IMELDA_Recuento_${p.period_key}.xlsx`, "Recuento", marcasFiltered);

    // Tabla Unidades
    const uSt = selUnitStatus.value;
    const uQ = inpUnitSearch.value.trim().toLowerCase();
    const uShow = unitsFiltered.filter((u) => {
      if (uSt !== "ALL" && u.status_unidad !== uSt) return false;
      const relStr = (u.ots_relacionadas || []).map((o) => o.ot).join(" ");
      if (uQ && !u.autobus.toLowerCase().includes(uQ) && !u.ots.join(" ").toLowerCase().includes(uQ) && !relStr.toLowerCase().includes(uQ)) return false;
      return true;
    });
    const tbUnid = document.getElementById("tbl-unidades");
    tbUnid.innerHTML = uShow
      .map((u, idx) => {
        const relBadges = (u.ots_relacionadas || [])
          .slice(0, 3)
          .map((o) => `<span class="badge ${o.tipo_relacion.startsWith("Directa") ? "ok" : "info"}" title="${esc(o.resumen)}">${esc(o.ot)}</span>`)
          .join(" ");
        return `
      <tr>
        <td><strong>${esc(u.autobus)}</strong></td>
        <td>${esc(u.marca)}</td>
        <td>${esc(u.servicio)}</td>
        <td><span class="badge ${u.status_unidad === "CORREGIDO" ? "ok" : "warn"}">${esc(u.status_unidad)}</span></td>
        <td class="num">${u.reportes_total}</td>
        <td class="num">${u.reportes_pendientes}</td>
        <td>${relBadges || esc(u.ots.join(", ") || "—")}</td>
        <td><button class="btn-sm" data-uidx="${idx}">Ver</button></td>
      </tr>`;
      })
      .join("");
    tbUnid.querySelectorAll("button[data-uidx]").forEach((b) => (b.onclick = () => openUnitModal(uShow[Number(b.dataset.uidx)])));
    document.getElementById("btn-xlsx-unidades").onclick = () =>
      exportSheet(
        `IMELDA_Unidades_${p.period_key}.xlsx`,
        "Unidades",
        uShow.map((u) => ({
          Autobus: u.autobus,
          Marca: u.marca,
          Servicio: u.servicio,
          Estatus: u.status_unidad,
          Reportes: u.reportes_total,
          Pendientes: u.reportes_pendientes,
          Ordenes_Relacionadas: (u.ots_relacionadas || []).map((o) => `${o.ot} (${o.tipo_relacion})`).join("; "),
        }))
      );

    // Costos
    const byTior = {};
    const byGrp = {};
    otsFiltered.forEach((o) => {
      byTior[o.tior] = (byTior[o.tior] || 0) + o.importe_total;
      o.items.forEach((it) => {
        byGrp[it.gpo_mec_nombre] = (byGrp[it.gpo_mec_nombre] || 0) + it.importe;
      });
    });
    document.getElementById("costos-breakdown").innerHTML = [
      ...Object.entries(byTior).map(([k, v]) => `<div class="mini-box"><div class="lbl">Orden ${esc(k)}</div><div class="val">${fmtMoney(v)}</div></div>`),
      ...Object.entries(byGrp).map(([k, v]) => `<div class="mini-box"><div class="lbl">${esc(k)}</div><div class="val">${fmtMoney(v)}</div></div>`),
    ].join("");

    const fTior = selTior.value;
    const otQ = inpOtSearch.value.trim().toLowerCase();
    const otsShow = otsFiltered.filter((o) => {
      if (fTior !== "ALL" && o.tior !== fTior) return false;
      if (otQ && !o.ot.toLowerCase().includes(otQ) && !o.autobus.toLowerCase().includes(otQ)) return false;
      return true;
    });
    const tbOts = document.getElementById("tbl-ots");
    tbOts.innerHTML = otsShow
      .map(
        (o, idx) => {
          const anexoPreview = o.anexo_texto || o.descripcion_corta || "—";
          return `
      <tr>
        <td><strong class="ot-dbl" data-copy-ot="${esc(o.ot)}" title="Doble clic para copiar orden">${esc(o.ot)}</strong></td>
        <td><span class="badge info">${esc(o.tior)}</span></td>
        <td>${esc(o.autobus)}</td>
        <td>${esc(o.marca)}</td>
        <td>${esc(o.fecha_max)}</td>
        <td>${esc(o.grupos.join(", "))}</td>
        <td>
          <div class="anexo-cell">
            <span class="anexo-txt" title="${esc(anexoPreview)}">${esc(anexoPreview)}</span>
            ${anexoPreview !== "—" ? `<button class="btn-copy" data-copy-anexo="${idx}" title="Copiar anexo">${COPY_SVG}</button>` : ""}
          </div>
        </td>
        <td class="num">${o.partidas}</td>
        <td class="num"><strong>${fmtMoney(o.importe_total)}</strong></td>
        <td><button class="btn-sm" data-oidx="${idx}">Ver partidas</button></td>
      </tr>`;
        }
      )
      .join("");
    tbOts.querySelectorAll("[data-copy-ot]").forEach((el) => {
      el.ondblclick = () => copyText(el.dataset.copyOt, `Orden ${el.dataset.copyOt} copiada al portapapeles`);
    });
    tbOts.querySelectorAll("[data-copy-anexo]").forEach((btn) => {
      btn.onclick = () => {
        const o = otsShow[Number(btn.dataset.copyAnexo)];
        copyText(o.anexo_texto || o.descripcion_corta || "", "Anexo copiado al portapapeles");
      };
    });
    tbOts.querySelectorAll("button[data-oidx]").forEach((b) => (b.onclick = () => openOtModal(otsShow[Number(b.dataset.oidx)])));
    document.getElementById("btn-xlsx-ots").onclick = () =>
      exportSheet(
        `IMELDA_Costos_${p.period_key}.xlsx`,
        "Costos",
        otsShow.map((o) => ({
          Orden: o.ot,
          Tipo: o.tior,
          Autobus: o.autobus,
          Marca: o.marca,
          Fecha: o.fecha_max,
          Especialidad: o.grupos.join(", "),
          Partidas: o.partidas,
          Importe: o.importe_total,
          Anexo: o.anexo_texto || o.descripcion_corta || "",
        }))
      );

    // Tab IMAGEN
    const pAsc = [...D.period_order].reverse();
    const cImgM = getChart("chart-imagen-marca");
    if (cImgM) {
      const mList = marcasFiltered.map((m) => m.marca);
      const grpNames = ["4 · Eléctrico Carrocería", "9 · Hojalatería", "10 · Pintura", "12 · Telemática"];
      const grpColors = ["#FFE082", "#CE93D8", "#81D4FA", "#F28B82"];
      cImgM.setOption({
        textStyle: { fontFamily: "Poppins, sans-serif" },
        tooltip: { trigger: "axis" },
        legend: { top: 0 },
        grid: { left: 65, right: 16, top: 36, bottom: 44 },
        xAxis: { type: "category", data: mList, axisLabel: { rotate: 14, fontSize: 11 } },
        yAxis: { type: "value" },
        series: grpNames.map((gn, gi) => ({
          name: gn,
          type: "bar",
          stack: "gasto",
          itemStyle: { color: grpColors[gi], borderRadius: gi === 3 ? [6, 6, 0, 0] : 0 },
          data: mList.map((m) =>
            Math.round(
              otsFiltered
                .filter((o) => o.marca === m)
                .reduce((acc, o) => acc + o.items.filter((it) => it.gpo_mec_nombre === gn).reduce((s, it) => s + it.importe, 0), 0)
            )
          ),
        })),
      });
    }

    const cImgMes = getChart("chart-imagen-mes");
    if (cImgMes) {
      cImgMes.setOption({
        textStyle: { fontFamily: "Poppins, sans-serif" },
        tooltip: { trigger: "axis" },
        grid: { left: 65, right: 16, top: 24, bottom: 32 },
        xAxis: { type: "category", data: pAsc },
        yAxis: { type: "value" },
        series: [
          {
            name: "Gasto Imagen",
            type: "bar",
            itemStyle: { color: "#9FA8DA", borderRadius: [8, 8, 0, 0] },
            data: pAsc.map((pk) => Math.round(D.periods[pk].costos.total || 0)),
          },
        ],
      });
    }

    const busMap = {};
    otsFiltered.forEach((o) => {
      const k = `${o.marca}|${o.autobus}`;
      if (!busMap[k]) busMap[k] = { autobus: o.autobus, marca: o.marca, servicio: o.servicio, ordenes: 0, total: 0 };
      busMap[k].ordenes += 1;
      busMap[k].total += o.importe_total;
    });
    const topBuses = Object.values(busMap).sort((a, b) => b.total - a.total).slice(0, 15);
    document.getElementById("tbl-top-buses").innerHTML = topBuses
      .map(
        (b, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${esc(b.autobus)}</strong></td>
        <td>${esc(b.marca)}</td>
        <td>${esc(b.servicio)}</td>
        <td class="num">${b.ordenes}</td>
        <td class="num"><strong>${fmtMoney(b.total)}</strong></td>
      </tr>`
      )
      .join("");
  }

  [selPeriod, selUnitStatus, selTior].forEach((el) => (el.onchange = render));
  [inpUnitSearch, inpOtSearch].forEach((el) => (el.oninput = render));
  render();
})();
