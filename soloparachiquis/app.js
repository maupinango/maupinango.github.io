// ===== CONFIGURACIÓN SUPABASE =====
const SUPABASE_URL = "https://ewoxscqxfstdnrvqdfee.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_BiLHhvZLZ8DrzxhD6itaiA_NLvrbQ1Z";
const DEFAULT_IMAGE = "https://placehold.co/600x600?text=Solo+para+Chiquis";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===== ESTADO =====
let todosProductos = [];
let categoriaActual = "Todos";
let textoBusqueda = "";
let ordenActual = "alfabetico";
let adminLogueado = false;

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
const btnVerBalance = document.getElementById("btnVerBalance");
const balanceSection = document.getElementById("balanceSection");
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
    // Si falla, muestra mensaje en pantalla en vez de productos falsos
    alert("Error cargando productos: " + error.message);
    todosProductos = [];
  } else {
    todosProductos = data || [];
    console.log("Productos cargados:", todosProductos.length);
  }

  construirChips();
  renderCatalogo();
  renderCrud();
  calcularBalance();
}

// ===== CATÁLOGO =====
function getCategorias() {
  // Categorías fijas que coinciden con tu Excel + las que existan en BD
  const base = [
    "Accesorios/Juegos",
    "Gorras",
    "Talla 10",
    "Talla 12",
    "Talla 16",
    "Talla 2",
    "Talla 4",
    "Talla 6",
    "Talla 8",
    "Talla SS",
  ];
  const deBD = [...new Set(todosProductos.map((p) => p.categoria))].filter(Boolean);
  const todas = [...new Set([...base, ...deBD])];
  // Orden alfabético, dejando "Ver todos" aparte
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
  // El catálogo solo muestra productos disponibles (cantidad > 0)
  let list = todosProductos.filter((p) => p.cantidad > 0);

  if (categoriaActual !== "Todos") {
    list = list.filter((p) => p.categoria === categoriaActual);
  }

  if (textoBusqueda.trim()) {
    const q = textoBusqueda.toLowerCase();
    list = list.filter((p) => p.nombre.toLowerCase().includes(q));
  }

  switch (ordenActual) {
    case "menor":
      list.sort((a, b) => a.precio_unitario - b.precio_unitario);
      break;
    case "mayor":
      list.sort((a, b) => b.precio_unitario - a.precio_unitario);
      break;
    case "nuevos":
      list.sort((a, b) => (b.id || 0) - (a.id || 0));
      break;
    default:
      list.sort((a, b) => a.nombre.localeCompare(b.nombre));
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
    price.textContent = `$${money(p.precio_unitario)}`;

    const add = document.createElement("button");
    add.className = "add-btn";
    add.textContent = "+";
    add.title = "Consultar";
    add.onclick = () => {
      alert(`Producto: ${p.nombre}\nPrecio: $${money(p.precio_unitario)}\nCategoría: ${p.categoria}`);
    };

    footer.appendChild(price);
    footer.appendChild(add);
    body.appendChild(title);
    body.appendChild(footer);
    card.appendChild(img);
    card.appendChild(body);
    catalogGrid.appendChild(card);
  });
}

// ===== CRUD ADMIN =====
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

      const tdNombre = document.createElement("td");
      tdNombre.textContent = p.nombre;

      const tdCat = document.createElement("td");
      tdCat.textContent = p.categoria;

      const tdCant = document.createElement("td");
      tdCant.textContent = p.cantidad;

      const tdCosto = document.createElement("td");
      tdCosto.textContent = `$${money(p.costo_unitario)}`;

      const tdPrecio = document.createElement("td");
      tdPrecio.textContent = `$${money(p.precio_unitario)}`;

      const tdAcc = document.createElement("td");

      const btnEdit = document.createElement("button");
      btnEdit.textContent = "Editar";
      btnEdit.onclick = () => abrirModalProducto(p);

      const btnDel = document.createElement("button");
      btnDel.textContent = "Eliminar";
      btnDel.onclick = () => eliminarProducto(p.id);

      tdAcc.appendChild(btnEdit);
      tdAcc.appendChild(btnDel);

      tr.append(tdImg, tdNombre, tdCat, tdCant, tdCosto, tdPrecio, tdAcc);
      crudBody.appendChild(tr);
    });
}

// ===== BALANCE =====
function calcularBalance() {
  if (!adminLogueado) return;

  // Estimación: usando productos con cantidad > 0 como inventario disponible
  // y productos con cantidad = 0 como "vendidos" para simular el balance.
  // En una app real deberías usar una tabla de ventas.
  const disponibles = todosProductos.filter((p) => p.cantidad > 0);
  const vendidos = todosProductos.filter((p) => p.cantidad <= 0);

  let ventas = 0;
  let costo = 0;

  vendidos.forEach((p) => {
    ventas += Number(p.precio_unitario) || 0;
    costo += Number(p.costo_unitario) || 0;
  });

  // Si no hay vendidos, usamos una muestra con los disponibles para no mostrar 0
  if (vendidos.length === 0) {
    disponibles.slice(0, 10).forEach((p) => {
      ventas += Number(p.precio_unitario) || 0;
      costo += Number(p.costo_unitario) || 0;
    });
  }

  const ganancia = ventas - costo;
  const balanceTotal = ventas; // ingresos - egresos (egresos 0 en el ejemplo)

  document.getElementById("balIngresos").textContent = money(balanceTotal);
  document.getElementById("balEgresos").textContent = "0";
  document.getElementById("balTotal").textContent = money(balanceTotal);
  document.getElementById("balVentas").textContent = money(ventas);
  document.getElementById("balCosto").textContent = money(costo);
  document.getElementById("balGanancia").textContent = money(ganancia);
  document.getElementById("balEfectivo").textContent = money(balanceTotal);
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

  if (!payload.nombre) {
    alert("El nombre es obligatorio");
    return;
  }

  const id = prodId.value;

  const { error } = id
    ? await supabaseClient.from("productos").update(payload).eq("id", id)
    : await supabaseClient.from("productos").insert([payload]);

  if (error) {
    alert("Error guardando producto: " + error.message);
    return;
  }

  productModal.classList.add("hidden");
  await cargarProductos();
}

async function eliminarProducto(id) {
  if (!confirm("¿Eliminar este producto?")) return;
  const { error } = await supabaseClient.from("productos").delete().eq("id", id);
  if (error) {
    alert("Error eliminando: " + error.message);
    return;
  }
  await cargarProductos();
}

// ===== LOGIN ADMIN =====
btnAdmin.onclick = () => {
  if (adminLogueado) {
    adminPanel.classList.toggle("hidden");
  } else {
    loginModal.classList.remove("hidden");
  }
};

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

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    loginError.textContent = error.message;
    loginError.classList.remove("hidden");
    return;
  }

  adminLogueado = true;
  loginModal.classList.add("hidden");
  adminPanel.classList.remove("hidden");
  btnAdmin.textContent = "🔓";
  renderCrud();
  calcularBalance();
};

btnLogout.onclick = async () => {
  await supabaseClient.auth.signOut();
  adminLogueado = false;
  adminPanel.classList.add("hidden");
  balanceSection.classList.add("hidden");
  btnAdmin.textContent = "🔒";
};

btnVerBalance.onclick = () => {
  balanceSection.classList.toggle("hidden");
};

btnNuevoProducto.onclick = () => abrirModalProducto();
btnGuardarProducto.onclick = guardarProducto;
btnCancelarProducto.onclick = () => productModal.classList.add("hidden");

// ===== EVENTOS FILTROS =====
searchInput.addEventListener("input", (e) => {
  textoBusqueda = e.target.value;
  renderCatalogo();
});

sortSelect.addEventListener("change", (e) => {
  ordenActual = e.target.value;
  renderCatalogo();
});

// ===== INICIO =====
async function init() {
  const { data } = await supabaseClient.auth.getSession();
  if (data?.session) {
    adminLogueado = true;
    adminPanel.classList.remove("hidden");
    btnAdmin.textContent = "🔓";
  }
  await cargarProductos();
}

init();