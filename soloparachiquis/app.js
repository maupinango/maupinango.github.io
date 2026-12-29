// ===== CONFIGURACIÓN SUPABASE =====
const SUPABASE_URL = "https://ewoxscqxfstdnrvqdfee.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_BiLHhvZLZ8DrzxhD6itaiA_NLvrbQ1Z";
const DEFAULT_IMAGE = "https://placehold.co/600x600?text=Solo+para+Chiquis";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===== ESTADO =====
let todosProductos = [];
let ventas = [];
let categoriaActual = "Todos";
let textoBusqueda = "";
let ordenActual = "alfabetico";
let adminLogueado = false;

// Carrito de venta
let carrito = []; // [{ id, nombre, cantidad, precio_unitario, costo_unitario }]

// ===== DOM =====
const catalogGrid = document.getElementById("catalogGrid");
const categoryChips = document.getElementById("categoryChips");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const emptyMsg = document.getElementById("emptyMsg");

const btnAdmin = document.getElementById("btnAdmin");
const adminPanel = document.getElementById("adminPanel");
const btnNuevoProducto = document.getElementById("btnNuevoProducto");
const btnLogout = document.getElementById("btnLogout");
const crudBody = document.getElementById("crudBody");

const loginModal = document.getElementById("loginModal");
const btnLogin = document.getElementById("btnLogin");
const btnCloseLogin = document.getElementById("btnCloseLogin");
const loginEmail = document.getElementById("loginEmail");
const loginPass = document.getElementById("loginPass");
const loginError = document.getElementById("loginError");

const productModal = document.getElementById("productModal");
const modalTitle = document.getElementById("modalTitle");
const prodId = document.getElementById("prodId");
const prodNombre = document.getElementById("prodNombre");
const prodCategoria = document.getElementById("prodCategoria");
const prodCantidad = document.getElementById("prodCantidad");
const prodCosto = document.getElementById("prodCosto");
const prodPrecio = document.getElementById("prodPrecio");
const prodImagen = document.getElementById("prodImagen");
const btnGuardarProducto = document.getElementById("btnGuardarProducto");
const btnCancelarProducto = document.getElementById("btnCancelarProducto");

const tabPrecios = document.getElementById("tabPrecios");
const preciosBody = document.getElementById("preciosBody");
const preciosSearch = document.getElementById("preciosSearch");
const btnGuardarPrecios = document.getElementById("btnGuardarPrecios");
let cambiosPrecios = new Map();  // Guarda cambios pendientes: Map(id => { precio_unitario, costo_unitario, cantidad })

// Tabs admin
const tabs = document.querySelectorAll(".btn.tab");
const tabInventario = document.getElementById("tabInventario");
const tabVenta = document.getElementById("tabVenta");
const tabBalance = document.getElementById("tabBalance");

// Venta
const ventaSearch = document.getElementById("ventaSearch");
const ventaSuggestions = document.getElementById("ventaSuggestions");
const ventaCarrito = document.getElementById("ventaCarrito");
const ventaTotal = document.getElementById("ventaTotal");
const ventaGanancia = document.getElementById("ventaGanancia");
const btnConfirmarVenta = document.getElementById("btnConfirmarVenta");
const ventaMsg = document.getElementById("ventaMsg");
const ventasRecientes = document.getElementById("ventasRecientes");

// Balance
const balanceMonth = document.getElementById("balanceMonth");

// ===== HELPERS =====
const money = (n) =>
  Number(n || 0).toLocaleString("es-CO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function setImage(imgEl, url) {
  imgEl.src = url || DEFAULT_IMAGE;
  imgEl.onerror = () => (imgEl.src = DEFAULT_IMAGE);
}

// ===== CARGA DE DATOS =====
async function cargarProductos() {
  const { data, error } = await supabaseClient
    .from("productos")
    .select("*")
    .order("nombre", { ascending: true });

  if (error) {
    console.error("Error cargando productos:", error);
    alert("Error cargando productos: " + error.message);
    todosProductos = [];
  } else {
    todosProductos = data || [];
  }

  construirChips();
  renderCatalogo();
  renderCrud();
}

async function cargarVentas() {
  const { data, error } = await supabaseClient
    .from("ventas")
    .select("*")
    .order("fecha", { ascending: false });

  if (error) {
    console.error("Error cargando ventas:", error);
    ventas = [];
  } else {
    ventas = data || [];
  }
  renderVentasRecientes();
  calcularBalance();
}

// ===== CATÁLOGO =====
function getCategorias() {
  const base = [
    "Accesorios/Juegos", "Gorras", "Talla 10", "Talla 12", "Talla 16",
    "Talla 2", "Talla 4", "Talla 6", "Talla 8", "Talla SS",
  ];
  const deBD = [...new Set(todosProductos.map((p) => p.categoria))].filter(Boolean);
  const todas = [...new Set([...base, ...deBD])];
  return ["Ver todos", ...todas.sort((a, b) => a.localeCompare(b))];
}

function construirChips() {
  categoryChips.innerHTML = "";
  getCategorias().forEach((cat) => {
    const btn = document.createElement("button");
    const activa =
      (cat === "Ver todos" && categoriaActual === "Todos") ||
      cat === categoriaActual;
    btn.className = "chip" + (activa ? " active" : "");
    btn.textContent = cat;
    btn.onclick = () => {
      categoriaActual = cat === "Ver todos" ? "Todos" : cat;
      construirChips();
      renderCatalogo();
    };
    categoryChips.appendChild(btn);
  });
}

function filtrarProductos() {
  let list = todosProductos.filter((p) => p.cantidad > 0);
  if (categoriaActual !== "Todos") {
    list = list.filter((p) => p.categoria === categoriaActual);
  }
  if (textoBusqueda.trim()) {
    const q = textoBusqueda.toLowerCase();
    list = list.filter((p) => p.nombre.toLowerCase().includes(q));
  }
  switch (ordenActual) {
    case "menor": list.sort((a, b) => a.precio_unitario - b.precio_unitario); break;
    case "mayor": list.sort((a, b) => b.precio_unitario - a.precio_unitario); break;
    case "nuevos": list.sort((a, b) => (b.id || 0) - (a.id || 0)); break;
    default: list.sort((a, b) => a.nombre.localeCompare(b.nombre));
  }
  return list;
}

function renderCatalogo() {
  const list = filtrarProductos();
  catalogGrid.innerHTML = "";
  if (list.length === 0) {
    emptyMsg.classList.remove("hidden");
    return;
  }
  emptyMsg.classList.add("hidden");

  list.forEach((p) => {
    const card = document.createElement("article");
    card.className = "card";

    const img = document.createElement("img");
    setImage(img, p.imagen_url);

    const body = document.createElement("div");
    body.className = "card-body";

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = p.nombre;

    const footer = document.createElement("div");
    footer.className = "card-footer";

    const price = document.createElement("span");
    price.className = "price";
    price.textContent = `$${money(Math.round(p.precio_unitario))}`;

    footer.append(price);
    body.append(title, footer);
    card.append(img, body);
    catalogGrid.appendChild(card);
  });
}

// ===== CRUD INVENTARIO =====
function renderCrud() {
  if (!adminLogueado) return;
  crudBody.innerHTML = "";
  todosProductos
    .slice()
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
    .forEach((p) => {
      const tr = document.createElement("tr");
      const tdImg = document.createElement("td");
      const img = document.createElement("img");
      setImage(img, p.imagen_url);
      tdImg.appendChild(img);

      const tdNombre = document.createElement("td"); tdNombre.textContent = p.nombre;
      const tdCat = document.createElement("td"); tdCat.textContent = p.categoria;
      const tdCant = document.createElement("td"); tdCant.textContent = p.cantidad;
      const tdCosto = document.createElement("td"); tdCosto.textContent = `$${money(p.costo_unitario)}`;
      const tdPrecio = document.createElement("td"); tdPrecio.textContent = `$${money(p.precio_unitario)}`;

      const tdAcc = document.createElement("td");
      const btnEdit = document.createElement("button");
      btnEdit.textContent = "Editar";
      btnEdit.onclick = () => abrirModalProducto(p);

      const btnDel = document.createElement("button");
      btnDel.textContent = "Eliminar";
      btnDel.onclick = () => eliminarProducto(p.id);

      tdAcc.append(btnEdit, btnDel);
      tr.append(tdImg, tdNombre, tdCat, tdCant, tdCosto, tdPrecio, tdAcc);
      crudBody.appendChild(tr);
    });
}

// ===== MODAL PRODUCTO =====
function abrirModalProducto(p = null) {
  if (p) {
    modalTitle.textContent = "Editar producto";
    prodId.value = p.id;
    prodNombre.value = p.nombre;
    prodCategoria.value = p.categoria;
    prodCantidad.value = p.cantidad;
    prodCosto.value = p.costo_unitario;
    prodPrecio.value = p.precio_unitario;
    prodImagen.value = p.imagen_url || "";
  } else {
    modalTitle.textContent = "Nuevo producto";
    prodId.value = "";
    prodNombre.value = "";
    prodCategoria.value = "Talla 4";
    prodCantidad.value = 1;
    prodCosto.value = 0;
    prodPrecio.value = 0;
    prodImagen.value = "";
  }
  productModal.classList.remove("hidden");
}

async function guardarProducto() {
  const payload = {
    nombre: prodNombre.value.trim(),
    categoria: prodCategoria.value,
    cantidad: Number(prodCantidad.value) || 0,
    costo_unitario: Number(prodCosto.value) || 0,
    precio_unitario: Number(prodPrecio.value) || 0,
    imagen_url: prodImagen.value.trim() || DEFAULT_IMAGE,
  };
  if (!payload.nombre) { alert("El nombre es obligatorio"); return; }

  const id = prodId.value;
  const { error } = id
    ? await supabaseClient.from("productos").update(payload).eq("id", id)
    : await supabaseClient.from("productos").insert([payload]);

  if (error) { alert("Error guardando producto: " + error.message); return; }
  productModal.classList.add("hidden");
  await cargarProductos();
  renderVentaCarrito();
}

async function eliminarProducto(id) {
  if (!confirm("¿Eliminar este producto?")) return;
  const { error } = await supabaseClient.from("productos").delete().eq("id", id);
  if (error) { alert("Error eliminando: " + error.message); return; }
  await cargarProductos();
}

ventaSearch.addEventListener("input", () => {
  const q = ventaSearch.value.trim().toLowerCase();
  ventaSuggestions.innerHTML = "";
  if (!q) {
    ventaSuggestions.classList.add("hidden");
    return;
  }

  const matches = todosProductos
    .filter((p) => p.cantidad > 0 && p.nombre.toLowerCase().includes(q))
    .slice(0, 8);

  if (matches.length === 0) {
    const div = document.createElement("div");
    div.className = "suggestion-item";
    div.textContent = "Sin coincidencias";
    ventaSuggestions.appendChild(div);
  } else {
    matches.forEach((p) => {
      const div = document.createElement("div");
      div.className = "suggestion-item";

      const img = document.createElement("img");
      img.className = "suggestion-img";
      setImage(img, p.imagen_url);

      const info = document.createElement("div");
      info.className = "suggestion-info";
      info.innerHTML = `
        <span class="nombre">${p.nombre}</span>
        <small>${p.categoria}</small>
      `;

      const right = document.createElement("div");
      right.className = "suggestion-right";
      right.innerHTML = `
        <strong>$${money(p.precio_unitario)}</strong>
        <small>Stock: ${p.cantidad}</small>
      `;

      div.append(img, info, right);
      div.onclick = () => agregarAlCarrito(p);
      ventaSuggestions.appendChild(div);
    });
  }
  ventaSuggestions.classList.remove("hidden");
});

document.addEventListener("click", (e) => {
  if (!ventaSuggestions.contains(e.target) && e.target !== ventaSearch) {
    ventaSuggestions.classList.add("hidden");
  }
});

function agregarAlCarrito(p) {
  const existente = carrito.find((c) => c.id === p.id);
  if (existente) {
    if (existente.cantidad < p.cantidad) existente.cantidad++;
    else alert("No hay más stock disponible de este producto");
  } else {
    carrito.push({
      id: p.id,
      nombre: p.nombre,
      cantidad: 1,
      precio_unitario: Number(p.precio_unitario) || 0,
      costo_unitario: Number(p.costo_unitario) || 0,
      stock: p.cantidad,
    });
  }
  ventaSearch.value = "";
  ventaSuggestions.classList.add("hidden");
  renderVentaCarrito();
}

function renderVentaCarrito() {
  ventaCarrito.innerHTML = "";
  if (carrito.length === 0) {
    ventaCarrito.innerHTML = `<p class="muted">Agrega productos usando el buscador.</p>`;
  }

  carrito.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "carrito-item";

    const nombre = document.createElement("span");
    nombre.className = "nombre";
    nombre.textContent = item.nombre;

    const cant = document.createElement("input");
    cant.type = "number";
    cant.min = 1;
    cant.max = item.stock;
    cant.value = item.cantidad;
    cant.onchange = () => {
      const v = Math.max(1, Math.min(item.stock, Number(cant.value) || 1));
      item.cantidad = v;
      cant.value = v;
      renderVentaCarrito();
    };

    const subtotal = document.createElement("strong");
    subtotal.textContent = `$${money(item.cantidad * item.precio_unitario)}`;

    const remove = document.createElement("button");
    remove.className = "remove";
    remove.textContent = "×";
    remove.onclick = () => {
      carrito.splice(idx, 1);
      renderVentaCarrito();
    };

    row.append(nombre, cant, subtotal, remove);
    ventaCarrito.appendChild(row);
  });

  const total = carrito.reduce((s, i) => s + i.cantidad * i.precio_unitario, 0);
  const ganancia = carrito.reduce(
    (s, i) => s + i.cantidad * (i.precio_unitario - i.costo_unitario), 0
  );

  ventaTotal.textContent = money(total);
  ventaGanancia.textContent = money(ganancia);
  btnConfirmarVenta.disabled = carrito.length === 0;
}

btnConfirmarVenta.onclick = async () => {
  if (carrito.length === 0) return;
  btnConfirmarVenta.disabled = true;
  ventaMsg.textContent = "Procesando venta...";

  // 1. Validar stock actualizado
  for (const item of carrito) {
    const prod = todosProductos.find((p) => p.id === item.id);
    if (!prod || prod.cantidad < item.cantidad) {
      ventaMsg.textContent = `Stock insuficiente para ${item.nombre}`;
      btnConfirmarVenta.disabled = false;
      return;
    }
  }

  // 2. Armar payload
  const productosVendidos = carrito.map((i) => ({
    id: i.id,
    nombre: i.nombre,
    cantidad: i.cantidad,
    precio_unitario: i.precio_unitario,
    costo_unitario: i.costo_unitario,
    subtotal: i.cantidad * i.precio_unitario,
  }));

  const monto_total = productosVendidos.reduce((s, i) => s + i.subtotal, 0);
  const ganancia = carrito.reduce(
    (s, i) => s + i.cantidad * (i.precio_unitario - i.costo_unitario), 0
  );

  // 3. Insertar venta
  const { error: errorVenta } = await supabaseClient.from("ventas").insert([{
    productos: productosVendidos,
    monto_total,
    ganancia,
  }]);

  if (errorVenta) {
    ventaMsg.textContent = "Error registrando venta: " + errorVenta.message;
    btnConfirmarVenta.disabled = false;
    return;
  }

  // 4. Descontar inventario
  for (const item of carrito) {
    const prod = todosProductos.find((p) => p.id === item.id);
    const nuevaCant = prod.cantidad - item.cantidad;
    const { error: errorStock } = await supabaseClient
      .from("productos")
      .update({ cantidad: nuevaCant })
      .eq("id", item.id);
    if (errorStock) {
      console.error("Error actualizando stock:", errorStock);
    }
  }

  // 5. Limpiar y refrescar
  carrito = [];
  ventaMsg.textContent = "✅ Venta registrada correctamente";
  renderVentaCarrito();
  await cargarProductos();
  await cargarVentas();
  setTimeout(() => (ventaMsg.textContent = ""), 3000);
};

function renderVentasRecientes() {
  ventasRecientes.innerHTML = "";
  if (ventas.length === 0) {
    ventasRecientes.innerHTML = `<p class="muted">Aún no hay ventas registradas.</p>`;
    return;
  }
  ventas.slice(0, 8).forEach((v) => {
    const div = document.createElement("div");
    div.className = "venta-row";
    const fecha = new Date(v.fecha).toLocaleString("es-CO");
    const nombres = (v.productos || []).map((p) => `${p.nombre} x${p.cantidad}`).join(", ");
    div.innerHTML = `<div><strong>$${money(v.monto_total)}</strong> · ${fecha}</div>
                     <div class="muted">${nombres}</div>`;
    ventasRecientes.appendChild(div);
  });
}

// ===== BALANCE MENSUAL =====
function inicializarMesActual() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  balanceMonth.value = `${yyyy}-${mm}`;
}

function calcularBalance() {
  if (!adminLogueado) return;

  const mesSeleccionado = balanceMonth.value || "";
  const filtradas = ventas.filter((v) => {
    const f = new Date(v.fecha);
    const key = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}`;
    return key === mesSeleccionado;
  });

  let ventasTotal = 0;
  let costoTotal = 0;

  filtradas.forEach((v) => {
    ventasTotal += Number(v.monto_total) || 0;
    // Costo = monto_total - ganancia
    const gananciaVenta = Number(v.ganancia) || 0;
    costoTotal += (Number(v.monto_total) || 0) - gananciaVenta;
  });

  const ganancia = ventasTotal - costoTotal;
  const balanceTotal = ventasTotal; // egresos = 0 en el diseño actual

  document.getElementById("balIngresos").textContent = money(balanceTotal);
  document.getElementById("balEgresos").textContent = "0";
  document.getElementById("balTotal").textContent = money(balanceTotal);
  document.getElementById("balVentas").textContent = money(ventasTotal);
  document.getElementById("balCosto").textContent = money(costoTotal);
  document.getElementById("balGanancia").textContent = money(ganancia);
  document.getElementById("balEfectivo").textContent = money(balanceTotal);
}

balanceMonth.addEventListener("change", calcularBalance);

// ===== TABS ADMIN =====
tabs.forEach((tab) => {
  tab.onclick = () => {
    tabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    const target = tab.dataset.tab;

    tabInventario.classList.add("hidden");
    tabVenta.classList.add("hidden");
    tabBalance.classList.add("hidden");
    tabPrecios.classList.add("hidden");

    if (target === "inventario") tabInventario.classList.remove("hidden");
    if (target === "venta") tabVenta.classList.remove("hidden");
    if (target === "balance") tabBalance.classList.remove("hidden");
    if (target === "precios") {
      tabPrecios.classList.remove("hidden");
      renderPrecios();
    }
  };
});

// ===== LOGIN OCULTO (solo por URL ?admin=1) =====
function abrirLogin() {
  if (adminLogueado) {
    adminPanel.classList.toggle("hidden");
  } else {
    loginModal.classList.remove("hidden");
  }
}

if (new URLSearchParams(window.location.search).get("admin") === "1") {
  abrirLogin();
}

btnCloseLogin.onclick = () => loginModal.classList.add("hidden");

btnLogin.onclick = async () => {
  const email = loginEmail.value.trim();
  const password = loginPass.value;
  loginError.classList.add("hidden");

  if (!email || !password) {
    loginError.textContent = "Ingresa correo y contraseña";
    loginError.classList.remove("hidden");
    return;
  }

  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) {
    loginError.textContent = error.message;
    loginError.classList.remove("hidden");
    return;
  }

  adminLogueado = true;
  cambiosPrecios.clear();

  loginModal.classList.add("hidden");
  adminPanel.classList.remove("hidden");
  renderCrud();
  await cargarVentas();
  inicializarMesActual();
  calcularBalance();
};

btnLogout.onclick = async () => {
  await supabaseClient.auth.signOut();
  adminLogueado = false;
  cambiosPrecios.clear();
  adminPanel.classList.add("hidden");
  balanceSection?.classList.add("hidden");
};

// ===== MODAL PRODUCTO EVENTOS =====
btnNuevoProducto.onclick = () => abrirModalProducto();
btnGuardarProducto.onclick = guardarProducto;
btnCancelarProducto.onclick = () => productModal.classList.add("hidden");

// ===== FILTROS CATÁLOGO =====
searchInput.addEventListener("input", (e) => {
  textoBusqueda = e.target.value;
  renderCatalogo();
});

sortSelect.addEventListener("change", (e) => {
  ordenActual = e.target.value;
  renderCatalogo();
});

// ===== ACTUALIZADO DE PRECIOS ====

// ===== ACTUALIZAR PRECIOS (MASIVO) =====
function renderPrecios() {
  if (!adminLogueado) return;

  const q = (preciosSearch?.value || "").trim().toLowerCase();
  let list = todosProductos.slice().sort((a, b) => a.nombre.localeCompare(b.nombre));

  if (q) {
    list = list.filter((p) => p.nombre.toLowerCase().includes(q));
  }

  preciosBody.innerHTML = "";

  list.forEach((p) => {
    const pendiente = cambiosPrecios.get(p.id) || {};
    const precio = (pendiente.precio_unitario ?? Number(p.precio_unitario)) || 0;
    const costo = (pendiente.costo_unitario ?? Number(p.costo_unitario)) || 0;
    const cantidad = (pendiente.cantidad ?? Number(p.cantidad)) || 0;

    const tr = document.createElement("tr");
    if (cambiosPrecios.has(p.id)) tr.classList.add("modified");

    // Producto
    const tdProd = document.createElement("td");
    const wrap = document.createElement("div");
    wrap.className = "precio-prod";

    const img = document.createElement("img");
    setImage(img, p.imagen_url);

    const span = document.createElement("span");
    span.textContent = p.nombre;

    wrap.append(img, span);

    if (cantidad > 0 && cantidad <= 3) {
      const badge = document.createElement("span");
      badge.className = "badge-bajas";
      badge.textContent = "⚠ Unidades bajas";
      wrap.appendChild(badge);
    }

    tdProd.appendChild(wrap);

    // Inputs
    const tdPrecio = document.createElement("td");
    const inPrecio = document.createElement("input");
    inPrecio.type = "number";
    inPrecio.step = "1";
    inPrecio.value = precio;
    tdPrecio.appendChild(inPrecio);

    const tdCosto = document.createElement("td");
    const inCosto = document.createElement("input");
    inCosto.type = "number";
    inCosto.step = "0.01";
    inCosto.value = costo;
    tdCosto.appendChild(inCosto);

    const tdCant = document.createElement("td");
    const inCant = document.createElement("input");
    inCant.type = "number";
    inCant.step = "1";
    inCant.min = "0";
    inCant.value = cantidad;
    tdCant.appendChild(inCant);

    // Ganancia y %
    const tdGanancia = document.createElement("td");
    tdGanancia.className = "ganancia-cell";

    const tdPct = document.createElement("td");

    const actualizarCalculo = () => {
      const pr = Number(inPrecio.value) || 0;
      const co = Number(inCosto.value) || 0;
      const cant = Number(inCant.value) || 0;

      const ganancia = pr - co;
      const pct = pr > 0 ? Math.round((ganancia / pr) * 100) : 0;

      tdGanancia.textContent = `$${money(ganancia)}`;
      tdPct.innerHTML = `<span class="pct-badge">${pct}%</span>`;
    };
    actualizarCalculo();

    const registrarCambio = () => {
      const pr = Number(inPrecio.value) || 0;
      const co = Number(inCosto.value) || 0;
      const cant = Number(inCant.value) || 0;

      const cambioPrecio = pr !== Number(p.precio_unitario);
      const cambioCosto = co !== Number(p.costo_unitario);
      const cambioCant = cant !== Number(p.cantidad);

      if (cambioPrecio || cambioCosto || cambioCant) {
        cambiosPrecios.set(p.id, {
          precio_unitario: pr,
          costo_unitario: co,
          cantidad: cant,
        });
        tr.classList.add("modified");
      } else {
        cambiosPrecios.delete(p.id);
        tr.classList.remove("modified");
      }
      btnGuardarPrecios.disabled = cambiosPrecios.size === 0;
      actualizarCalculo();
    };

    inPrecio.addEventListener("input", registrarCambio);
    inCosto.addEventListener("input", registrarCambio);
    inCant.addEventListener("input", registrarCambio);

    tr.append(tdProd, tdPrecio, tdCosto, tdCant, tdGanancia, tdPct);
    preciosBody.appendChild(tr);
  });

  btnGuardarPrecios.disabled = cambiosPrecios.size === 0;
}

async function guardarCambiosPrecios() {
  if (cambiosPrecios.size === 0) return;

  btnGuardarPrecios.disabled = true;
  btnGuardarPrecios.textContent = "Guardando...";

  let errores = 0;

  for (const [id, valores] of cambiosPrecios.entries()) {
    const { error } = await supabaseClient
      .from("productos")
      .update(valores)
      .eq("id", id);

    if (error) {
      console.error("Error actualizando producto", id, error);
      errores++;
    }
  }

  cambiosPrecios.clear();
  btnGuardarPrecios.textContent = "Guardar todo";
  btnGuardarPrecios.disabled = true;

  await cargarProductos();
  renderPrecios();

  if (errores > 0) {
    alert(`Se actualizaron la mayoría, pero hubo ${errores} errores.`);
  }
}

if (preciosSearch) {
  preciosSearch.addEventListener("input", renderPrecios);
}
if (btnGuardarPrecios) {
  btnGuardarPrecios.addEventListener("click", guardarCambiosPrecios);
}

// ===== INICIO =====
async function init() {
  const { data } = await supabaseClient.auth.getSession();
  if (data?.session) {
    adminLogueado = true;
    adminPanel.classList.remove("hidden");
  }
  inicializarMesActual();
  await cargarProductos();
  if (adminLogueado) {
    await cargarVentas();
    calcularBalance();
  }
}

init();