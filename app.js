// ---------- Datos ----------
var CATEGORIAS = ["Gasolina", "Compras", "Comida", "Hogar", "Ocio", "Salud", "Otros"];
var CLAVE = "misgastos";
var datos = cargar();            // { gastos: [...], limites: {...} }
var mes = mesDe(new Date());     // mes que se está viendo, ej "2026-11"
var editandoId = null;           // null = gasto nuevo
var catElegida = "Comida";
var paraCopiar = [];

function cargar() {
  try {
    var d = JSON.parse(localStorage.getItem(CLAVE));
    if (d && Array.isArray(d.gastos)) return { gastos: d.gastos, limites: d.limites || {} };
  } catch (e) {}
  return { gastos: [], limites: {} };
}
function guardarDatos() {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); }
  catch (e) { alert("No se pudo guardar. Descarga una copia de seguridad."); }
}

// ---------- Ayudas ----------
function $(id) { return document.getElementById(id); }
function mesDe(f) { return f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0"); }
function hoy() { return mesDe(new Date()) + "-" + String(new Date().getDate()).padStart(2, "0"); }
function mesMas(m, n) { var p = m.split("-"); return mesDe(new Date(+p[0], +p[1] - 1 + n, 1)); }
function nombreMes(m) {
  var p = m.split("-");
  var t = new Date(+p[0], +p[1] - 1, 1).toLocaleDateString("es-ES", { month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function euros(n) { return n.toLocaleString("es-ES", { style: "currency", currency: "EUR" }); }
function limpiar(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function gastosDe(m) { return datos.gastos.filter(function (g) { return g.fecha.indexOf(m) === 0; }); }
function suma(lista) { return lista.reduce(function (s, g) { return s + g.importe; }, 0); }
function aNumero(t) { var n = parseFloat(String(t).replace(",", ".")); return isFinite(n) ? Math.round(n * 100) / 100 : NaN; }

// ---------- Pintar pantalla ----------
function pintar() {
  var lista = gastosDe(mes).sort(function (a, b) { return b.fecha.localeCompare(a.fecha) || b.id - a.id; });
  var total = suma(lista);
  var anterior = suma(gastosDe(mesMas(mes, -1)));

  $("mesNombre").textContent = nombreMes(mes);
  $("total").textContent = euros(total);
  $("comparar").textContent = anterior ? "Mes anterior: " + euros(anterior) : "Sin datos del mes anterior";
  $("reutilizar").textContent = "Reutilizar " + nombreMes(mesMas(mes, -1));

  // Resumen por categoría (de más a menos gasto)
  var porCat = {};
  lista.forEach(function (g) { porCat[g.cat] = (porCat[g.cat] || 0) + g.importe; });
  var cats = CATEGORIAS.filter(function (c) { return porCat[c] || datos.limites[c]; })
    .sort(function (a, b) { return (porCat[b] || 0) - (porCat[a] || 0); });
  var max = Math.max(1, Math.max.apply(null, cats.map(function (c) { return porCat[c] || 0; })));

  $("categorias").innerHTML = cats.length ? cats.map(function (c) {
    var gastado = porCat[c] || 0, limite = datos.limites[c] || 0;
    var pasado = limite && gastado > limite;
    var ancho = limite ? Math.min(100, gastado / limite * 100) : gastado / max * 100;
    var extra = limite ? "<small> de " + euros(limite) + "</small>" : "";
    var aviso = pasado ? "<small>Te has pasado " + euros(gastado - limite) + "</small>" : "";
    return '<div class="cat' + (pasado ? " pasado" : "") + '"><div class="fila"><span>' + c +
      "</span><span><b>" + euros(gastado) + "</b>" + extra + '</span></div><div class="barra"><i style="width:' + ancho + '%"></i></div>' + aviso + "</div>";
  }).join("") : '<div class="vacio">Todavía no hay gastos este mes.<br>Pulsa “+ Añadir gasto” para empezar.</div>';

  // Lista de gastos
  $("lista").innerHTML = lista.length ? lista.map(function (g) {
    var dia = g.fecha.slice(8) + "/" + g.fecha.slice(5, 7);
    return '<button class="gasto" data-id="' + g.id + '"><span>' + limpiar(g.nota || g.cat) +
      "<small>" + dia + " · " + g.cat + (g.fijo ? " · fijo" : "") + '</small></span><span class="imp">' + euros(g.importe) + "</span></button>";
  }).join("") : '<div class="vacio">No hay gastos en este mes.</div>';
}

// ---------- Pestañas y meses ----------
function ir(nombre) {
  document.querySelectorAll(".pestana").forEach(function (p) { p.classList.remove("activa"); });
  $("p-" + nombre).classList.add("activa");
  document.querySelectorAll("nav button").forEach(function (b) { b.classList.toggle("activa", b.dataset.ir === nombre); });
  $("anadir").style.display = nombre === "mas" ? "none" : "block";
}
document.querySelectorAll("nav button").forEach(function (b) { b.onclick = function () { ir(b.dataset.ir); }; });
$("mesAnt").onclick = function () { mes = mesMas(mes, -1); pintar(); };
$("mesSig").onclick = function () { mes = mesMas(mes, 1); pintar(); };

// ---------- Añadir / editar gasto ----------
function pintarBotonesCat() {
  $("botonesCat").innerHTML = CATEGORIAS.map(function (c) {
    return '<button data-cat="' + c + '" class="' + (c === catElegida ? "elegida" : "") + '">' + c + "</button>";
  }).join("");
}
$("botonesCat").onclick = function (e) {
  if (!e.target.dataset.cat) return;
  catElegida = e.target.dataset.cat;
  pintarBotonesCat();
};
function abrirGasto(g) {
  editandoId = g ? g.id : null;
  $("dTitulo").textContent = g ? "Editar gasto" : "Nuevo gasto";
  $("importe").value = g ? String(g.importe).replace(".", ",") : "";
  $("nota").value = g ? g.nota : "";
  $("fecha").value = g ? g.fecha : (mes === mesDe(new Date()) ? hoy() : mes + "-01");
  $("fijo").checked = g ? !!g.fijo : false;
  if (g) catElegida = g.cat;
  $("borrar").style.display = g ? "block" : "none";
  pintarBotonesCat();
  $("dGasto").showModal();
}
$("anadir").onclick = function () { abrirGasto(null); };
$("lista").onclick = function (e) {
  var boton = e.target.closest(".gasto");
  if (!boton) return;
  var g = datos.gastos.filter(function (x) { return String(x.id) === boton.dataset.id; })[0];
  if (g) abrirGasto(g);
};
$("cancelar").onclick = function () { $("dGasto").close(); };
$("guardar").onclick = function () {
  var importe = aNumero($("importe").value);
  if (!(importe > 0)) { alert("Escribe un importe válido, por ejemplo 12,50"); return; }
  if (!$("fecha").value) { alert("Elige una fecha."); return; }
  var nuevo = { id: editandoId || Date.now(), fecha: $("fecha").value, importe: importe, cat: catElegida, nota: $("nota").value.trim(), fijo: $("fijo").checked };
  if (editandoId) {
    datos.gastos = datos.gastos.map(function (g) { return g.id === editandoId ? nuevo : g; });
  } else {
    datos.gastos.push(nuevo);
  }
  guardarDatos();
  mes = nuevo.fecha.slice(0, 7);
  $("dGasto").close();
  pintar();
};
$("borrar").onclick = function () {
  if (!confirm("¿Borrar este gasto?")) return;
  datos.gastos = datos.gastos.filter(function (g) { return g.id !== editandoId; });
  guardarDatos();
  $("dGasto").close();
  pintar();
};

// ---------- Reutilizar mes anterior ----------
$("reutilizar").onclick = function () {
  var anterior = mesMas(mes, -1);
  paraCopiar = gastosDe(anterior);
  if (!paraCopiar.length) { alert("No hay gastos guardados en " + nombreMes(anterior) + "."); return; }
  $("cTitulo").textContent = "Copiar de " + nombreMes(anterior);
  $("listaCopiar").innerHTML = paraCopiar.map(function (g, i) {
    return '<label class="fijo"><input type="checkbox" data-i="' + i + '"' + (g.fijo ? " checked" : "") + "> " +
      limpiar(g.nota || g.cat) + " · " + euros(g.importe) + "</label>";
  }).join("");
  $("dCopiar").showModal();
};
$("cancelarCopia").onclick = function () { $("dCopiar").close(); };
$("confirmarCopia").onclick = function () {
  var p = mes.split("-");
  var diasMes = new Date(+p[0], +p[1], 0).getDate();
  var n = 0;
  document.querySelectorAll("#listaCopiar input:checked").forEach(function (c) {
    var g = paraCopiar[+c.dataset.i];
    var dia = Math.min(+g.fecha.slice(8), diasMes);
    datos.gastos.push({ id: Date.now() + n++, fecha: mes + "-" + String(dia).padStart(2, "0"), importe: g.importe, cat: g.cat, nota: g.nota, fijo: g.fijo });
  });
  guardarDatos();
  $("dCopiar").close();
  ir("gastos");
  pintar();
};

// ---------- Límites ----------
$("limites").innerHTML = CATEGORIAS.map(function (c) {
  return '<div class="limite"><span>' + c + '</span><input inputmode="decimal" placeholder="Sin límite" data-lim="' + c + '" value="' + (datos.limites[c] || "") + '"></div>';
}).join("");
$("limites").onchange = function (e) {
  var c = e.target.dataset.lim;
  if (!c) return;
  var n = aNumero(e.target.value);
  if (n > 0) { datos.limites[c] = n; } else { delete datos.limites[c]; e.target.value = ""; }
  guardarDatos();
  pintar();
};

// ---------- Copia de seguridad ----------
$("exportar").onclick = function () {
  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }));
  a.download = "mis-gastos-" + hoy() + ".json";
  a.click();
};
$("importar").onclick = function () { $("archivo").click(); };
$("archivo").onchange = function (e) {
  var f = e.target.files[0];
  if (!f) return;
  var lector = new FileReader();
  lector.onload = function () {
    try {
      var d = JSON.parse(lector.result);
      if (!Array.isArray(d.gastos)) throw new Error("formato");
      if (confirm("Esto reemplaza los datos actuales. ¿Continuar?")) {
        datos = { gastos: d.gastos, limites: d.limites || {} };
        guardarDatos();
        location.reload();
      }
    } catch (err) { alert("Ese archivo no es una copia válida."); }
  };
  lector.readAsText(f);
  e.target.value = "";
};

pintar();
